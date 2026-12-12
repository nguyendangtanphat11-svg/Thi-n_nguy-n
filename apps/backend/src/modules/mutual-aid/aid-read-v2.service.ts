import {aidV2DevelopmentEnabled,aidV2ProductionEnabled,aidV2WriteRoutesEnabled} from './aid-workflow-v2.guard.js';
import {directPublishEnabled} from '../support/direct-publish.policy.js';
import {resourceDirectPublishEnabled} from '../resources/policy.js';

// QA-MA-005.7
import {z} from 'zod';

import {mutualAidPageSchema}
  from './validator.js';

import {
  buildCommunityPageWindow,
  finishCommunityPage
} from '../community/community-pagination.js';

import {
  registrationApplicantNames,
  registrationContactableIds
} from './registration-applicant.js';


// QA-MA-005.6A

import type {Prisma}
  from '../../generated/prisma/client.js';

import type {RequestHandler}
  from 'express';

import type {CommunityActor}
  from '../community/community.types.js';

import {CommunityError}
  from '../../errors/community.error.js';

import {readSupport as writeSupport}
  from '../support/repository.js';

import {readResource as transaction}
  from '../resources/repository.js';

import {
  aidBalanceV2,
  parseAidProfileV2,
  mayRevealAidEmail
} from './aid-registration-v2.policy.js';

import {readResourceItemBalanceV2,aidVerifiedContactEnabled}
  from './aid-registration-v2.service.js';

import {quantityToMillis}
  from './quantity.js';

type Tx=Prisma.TransactionClient;

type Kind='SUPPORT'|'RESOURCE';

function notFound():never{
  throw new CommunityError('NOT_FOUND');
}

function conflict():never{
  throw new CommunityError('CONFLICT');
}

function forbidden():never{
  throw new CommunityError('FORBIDDEN');
}

export function aidV2ReadRoutesEnabled(){
      if(aidV2ProductionEnabled())return true;

  if(aidV2DevelopmentEnabled())return true;

  return process.env.NODE_ENV==='test'&&
    process.env.AID_V2_TEST_ROUTES_ENABLED==='true';
}

function requireRuntime(kind:Kind){

  const enabled=kind==='SUPPORT'
    ?process.env.SUPPORT_MANAGEMENT_ENABLED
    :process.env.RESOURCE_MANAGEMENT_ENABLED;

  if(!aidV2ReadRoutesEnabled()||enabled!=='true'){

    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );

  }

}

export const aidV2NoStore:RequestHandler=
  (_req,res,next)=>{

    res.setHeader(
      'Cache-Control',
      'private, no-store'
    );

    next();

  };

async function blocked(
  tx:Tx,
  first:bigint,
  second:bigint
){

  if(first===second)return false;

  return !!await tx.user_blocks.findFirst({
    where:{
      OR:[
        {blocker_id:first,blocked_id:second},
        {blocker_id:second,blocked_id:first}
      ]
    },
    select:{id:true}
  });

}

async function verifiedContactAvailable(tx:Tx,actor:bigint){
  return aidVerifiedContactEnabled()&&aidV2WriteRoutesEnabled()&&!!await tx.users.findFirst({
    where:{id:actor,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null},email:{not:null}},select:{id:true}
  });
}

async function sharedEmailForOwner(tx:Tx,owner:bigint,applicant:bigint,status:string,consent:string|undefined,hide:boolean):Promise<string|null>{
  if(!aidVerifiedContactEnabled()||hide||!consent||!['APPROVED','IN_PROGRESS'].includes(status)||!await activeUser(tx,owner))return null;
  const account=await tx.users.findFirst({where:{id:applicant,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null},email:{not:null}},select:{email:true,email_verified_at:true}});
  if(!account?.email||!account.email_verified_at)return null;
  return mayRevealAidEmail(status,consent,account.email_verified_at.toISOString(),hide,true)?account.email:null;
}

async function activeUser(
  tx:Tx,
  id:bigint
){

  return !!await tx.users.findFirst({
    where:{
      id,
      status:'ACTIVE',
      deleted_at:null,
      email_verified_at:{not:null}
    },
    select:{id:true}
  });

}

// ==========================================
// 3. SUPPORT ITEM AVAILABILITY
// ==========================================

export function readSupportItemsV2(
  actor:CommunityActor,
  sourceId:bigint
){

  requireRuntime('SUPPORT');

  return writeSupport(actor,async(tx,user)=>{

    if(user.principal.user.roles.includes('ADMIN'))
      forbidden();

    const source=await tx.support_requests.findUnique({
      where:{id:sourceId},
      select:{
        id:true,
        title:true,
        requester_id:true,
        workflow_version:true,
        status:true,
        category_id:true,
        area_id:true
      }
    });

    if(!source||source.workflow_version!==2)
      notFound();

    const isOwner=source.requester_id===user.userId;

    const open=['APPROVED','IN_PROGRESS']
      .includes(source.status);

    if(!isOwner){

      if(!open||
         await blocked(
           tx,user.userId,source.requester_id
         )||
         !await activeUser(tx,source.requester_id)){

        notFound();

      }

    }

    const category=await tx.support_categories.findFirst({
      where:{
        id:source.category_id,
        is_active:true
      },
      select:{id:true}
    });

    const area=source.area_id===null?null:
      await tx.administrative_areas.findFirst({
        where:{
          id:source.area_id,
          is_active:true
        },
        select:{id:true}
      });

    if(!isOwner&&(!category||!area))
      notFound();

    const legacy=await tx.$queryRaw<{id:bigint}[]>`
      SELECT p.id
      FROM support_pledges p
      WHERE p.support_request_id=${sourceId}
        AND p.status IN (
          'PENDING','APPROVED',
          'IN_PROGRESS','COMPLETED'
        )
        AND (
          NOT EXISTS (
            SELECT 1
            FROM support_pledge_items i
            WHERE i.pledge_id=p.id
          )
          OR EXISTS (
            SELECT 1
            FROM support_pledge_items i
            WHERE i.pledge_id=p.id
              AND i.quantity_completed IS NULL
          )
        )
      LIMIT 1
    `;

    if(legacy.length)conflict();

    const rows=await tx.support_request_items.findMany({
      where:{support_request_id:sourceId},
      orderBy:{id:'asc'},
      take:51,
      select:{
        id:true,
        name:true,
        unit:true,
        quantity_needed:true,
        quantity_reserved:true,
        quantity_received:true
      }
    });

    if(!rows.length||rows.length>50)
      conflict();

    const items=rows.map(row=>({

      itemId:String(row.id),

      name:row.name,

      unit:row.unit,

      ...aidBalanceV2(
        row.quantity_needed.toFixed(3),
        row.quantity_reserved.toFixed(3),
        row.quantity_received.toFixed(3)
      )

    }));

    const existing=
      await tx.support_pledges.findFirst({
        where:{
          support_request_id:sourceId,
          pledger_id:user.userId,
          status:{
            in:['PENDING','APPROVED','IN_PROGRESS']
          }
        },
        select:{id:true,status:true}
      });

    return {

      id:String(source.id),

      kind:'SUPPORT',

      title:source.title,

      workflowVersion:2,

      status:source.status,

      isOwner,

      canClose:isOwner&&aidV2WriteRoutesEnabled()&&directPublishEnabled()&&['APPROVED','IN_PROGRESS'].includes(source.status),

      items,

      activeRegistration:existing?{
        id:String(existing.id),
        status:existing.status
      }:null,

      canShareVerifiedEmail:!isOwner&&await verifiedContactAvailable(tx,user.userId),

      canRegister:
        !isOwner&&open&&!!category&&!!area&&
        !existing&&
        user.principal.permissions.includes(
          'support.pledge'
        )&&
        items.some(item=>
          quantityToMillis(item.available)>0n
        )

    };

  });

}

// ==========================================
// 4. RESOURCE ITEM AVAILABILITY
// ==========================================

export function readResourceItemsV2(
  actor:CommunityActor,
  sourceId:bigint
){

  requireRuntime('RESOURCE');

  return transaction(actor,async(tx,user)=>{

    if(user.principal.user.roles.includes('ADMIN'))
      forbidden();

    const source=await tx.donation_resources.findFirst({
      where:{
        id:sourceId,
        organization_id:null,
        sponsor_id:null
      },
      select:{
        id:true,
        name:true,
        donor_id:true,
        status:true,
        workflow_version:true,
        available_until:true,
        category_id:true,
        area_id:true
      }
    });

    if(!source||source.workflow_version!==2)
      notFound();

    const isOwner=source.donor_id===user.userId;

    const open=
      ['AVAILABLE','RESERVED','IN_PROGRESS']
        .includes(source.status)&&
      (
        source.available_until===null||
        source.available_until>new Date()
      );

    if(!isOwner){

      if(!open||
         await blocked(
           tx,user.userId,source.donor_id
         )||
         !await activeUser(tx,source.donor_id)){

        notFound();

      }

    }

    const category=await tx.resource_categories.findFirst({
      where:{
        id:source.category_id,
        is_active:true
      },
      select:{id:true}
    });

    const area=source.area_id===null?null:
      await tx.administrative_areas.findFirst({
        where:{
          id:source.area_id,
          is_active:true
        },
        select:{id:true}
      });

    if(!isOwner&&(!category||!area))
      notFound();

    const legacy=await tx.$queryRaw<{id:bigint}[]>`
      SELECT r.id
      FROM resource_requests r
      WHERE r.resource_id=${sourceId}
        AND r.status IN (
          'PENDING','APPROVED',
          'IN_PROGRESS','COMPLETED'
        )
        AND NOT EXISTS (
          SELECT 1
          FROM resource_request_items i
          WHERE i.request_id=r.id
            AND i.resource_id=r.resource_id
        )
      LIMIT 1
    `;

    if(legacy.length)conflict();

    const rows=await tx.resource_package_items.findMany({
      where:{resource_id:sourceId},
      orderBy:{sort_order:'asc'},
      take:51,
      select:{
        id:true,
        name:true,
        unit:true,
        quantity:true
      }
    });

    if(!rows.length||rows.length>50)
      conflict();

    const items=[];

    for(const row of rows){

      const balance=await readResourceItemBalanceV2(
        tx,
        sourceId,
        row.id,
        row.quantity.toFixed(3)
      );

      items.push({
        itemId:String(row.id),
        name:row.name,
        unit:row.unit,
        ...balance
      });

    }

    const existing=
      await tx.resource_requests.findFirst({
        where:{
          resource_id:sourceId,
          requester_id:user.userId,
          status:{
            in:['PENDING','APPROVED','IN_PROGRESS']
          }
        },
        select:{id:true,status:true}
      });

    return {

      id:String(source.id),

      kind:'RESOURCE',

      title:source.name,

      workflowVersion:2,

      status:source.status,

      isOwner,

      canClose:isOwner&&aidV2WriteRoutesEnabled()&&resourceDirectPublishEnabled()&&['AVAILABLE','RESERVED','IN_PROGRESS'].includes(source.status),

      items,

      activeRegistration:existing?{
        id:String(existing.id),
        status:existing.status
      }:null,

      canShareVerifiedEmail:!isOwner&&await verifiedContactAvailable(tx,user.userId),

      canRegister:
        !isOwner&&open&&!!category&&!!area&&
        !existing&&
        items.some(item=>
          quantityToMillis(item.available)>0n
        )

    };

  });

}

// ==========================================
// 5. PRIVATE SUPPORT REGISTRATION DETAIL
// ==========================================

export function readSupportRegistrationV2(
  actor:CommunityActor,
  id:bigint
){

  requireRuntime('SUPPORT');

  return writeSupport(actor,async(tx,user)=>{

    if(user.principal.user.roles.includes('ADMIN'))
      forbidden();

    const row=await tx.support_pledges.findFirst({
      where:{id,organization_id:null},
      select:{
        id:true,
        pledger_id:true,
        support_request_id:true,
        message:true,
        status:true,
        created_at:true,
        support_requests:{
          select:{
            requester_id:true,
            title:true,
            workflow_version:true
          }
        }
      }
    });

    if(!row||
       row.support_requests.workflow_version!==2)
      notFound();

    const owner=row.support_requests.requester_id;
    const applicant=row.pledger_id;

    const isOwner=user.userId===owner;
    const isApplicant=user.userId===applicant;

    if(!isOwner&&!isApplicant)
      notFound();

    if(owner===applicant)conflict();

    const profile=parseAidProfileV2(row.message);

    if(!profile)conflict();

    const hideProfile=isOwner&&
      await blocked(tx,owner,applicant);

    const lines=await tx.support_pledge_items.findMany({
      where:{
        pledge_id:id,
        support_request_id:row.support_request_id
      },
      orderBy:{request_item_id:'asc'},
      take:51,
      select:{
        request_item_id:true,
        quantity_pledged:true,
        quantity_completed:true,
        support_request_items:{
          select:{name:true,unit:true}
        }
      }
    });

    if(!lines.length||
       lines.length>50||
       lines.some(i=>i.quantity_completed===null))
      conflict();

    return {

      id:String(row.id),

      sourceId:String(row.support_request_id),

      kind:'SUPPORT',

      title:row.support_requests.title,

      workflowVersion:2,

      role:isOwner?'OWNER':'APPLICANT',

      status:row.status,

      createdAt:row.created_at.toISOString(),

      profile:hideProfile?null:{schemaVersion:profile.schemaVersion,introduction:profile.introduction,reason:profile.reason,areaId:profile.areaId,confirmedAt:profile.confirmedAt},

      canRevokeContact:isApplicant&&profile.contactEmailVerifiedAt!==undefined&&aidV2WriteRoutesEnabled(),
      sharedContactEmail:isOwner?await sharedEmailForOwner(tx,owner,applicant,row.status,profile.contactEmailVerifiedAt,hideProfile):null,

      items:lines.map(line=>({

        itemId:String(line.request_item_id),

        name:line.support_request_items.name,

        unit:line.support_request_items.unit,

        requested:line.quantity_pledged.toFixed(3),

        completed:line.quantity_completed!.toFixed(3)

      }))

    };

  });

}

// ==========================================
// 6. PRIVATE RESOURCE REGISTRATION DETAIL
// ==========================================

export function readResourceRegistrationV2(
  actor:CommunityActor,
  id:bigint
){

  requireRuntime('RESOURCE');

  return transaction(actor,async(tx,user)=>{

    if(user.principal.user.roles.includes('ADMIN'))
      forbidden();

    const row=await tx.resource_requests.findFirst({
      where:{
        id,
        donation_resources:{
          organization_id:null,
          sponsor_id:null
        }
      },
      select:{
        id:true,
        requester_id:true,
        resource_id:true,
        message:true,
        status:true,
        created_at:true,
        donation_resources:{
          select:{
            donor_id:true,
            name:true,
            workflow_version:true
          }
        }
      }
    });

    if(!row||
       row.donation_resources.workflow_version!==2)
      notFound();

    const owner=row.donation_resources.donor_id;
    const applicant=row.requester_id;

    const isOwner=user.userId===owner;
    const isApplicant=user.userId===applicant;

    if(!isOwner&&!isApplicant)
      notFound();

    if(owner===applicant)conflict();

    const profile=parseAidProfileV2(row.message);

    if(!profile)conflict();

    const hideProfile=isOwner&&
      await blocked(tx,owner,applicant);

    const lines=await tx.$queryRaw<{

      itemId:bigint;

      name:string;

      unit:string;

      requested:string;

      completed:string;

    }[]>`
      SELECT
        p.id AS itemId,
        p.name,
        p.unit,
        CAST(i.quantity_requested AS CHAR)
          AS requested,
        CAST(i.quantity_completed AS CHAR)
          AS completed
      FROM resource_request_items i
      INNER JOIN resource_package_items p
        ON p.id=i.package_item_id
        AND p.resource_id=i.resource_id
      WHERE i.request_id=${id}
        AND i.resource_id=${row.resource_id}
      ORDER BY p.sort_order,p.id
      LIMIT 51
    `;

    if(!lines.length||lines.length>50)
      conflict();

    return {

      id:String(row.id),

      sourceId:String(row.resource_id),

      kind:'RESOURCE',

      title:row.donation_resources.name,

      workflowVersion:2,

      role:isOwner?'OWNER':'APPLICANT',

      status:row.status,

      createdAt:row.created_at.toISOString(),

      profile:hideProfile?null:{schemaVersion:profile.schemaVersion,introduction:profile.introduction,reason:profile.reason,areaId:profile.areaId,confirmedAt:profile.confirmedAt},

      canRevokeContact:isApplicant&&profile.contactEmailVerifiedAt!==undefined&&aidV2WriteRoutesEnabled(),
      sharedContactEmail:isOwner?await sharedEmailForOwner(tx,owner,applicant,row.status,profile.contactEmailVerifiedAt,hideProfile):null,

      items:lines.map(line=>({
        ...line,
        itemId:String(line.itemId)
      }))

    };

  });

}


const ownerRegistrationQueryV2=
  mutualAidPageSchema.extend({

    status:z.enum([
      'PENDING',
      'APPROVED',
      'IN_PROGRESS',
      'COMPLETED',
      'REJECTED',
      'CANCELLED'
    ]).optional()

  });

type OwnerListIdentityV2=
  Parameters<Parameters<typeof writeSupport>[1]>[1];

async function listOwnerRegistrationsV2(

  tx:Tx,
  user:OwnerListIdentityV2,
  kind:Kind,
  sourceId:bigint,
  input:unknown

){

  if(user.principal.user.roles.includes('ADMIN'))
    forbidden();

  const query=ownerRegistrationQueryV2.parse(input);

  const w=buildCommunityPageWindow(query);

  const source=kind==='SUPPORT'

    ?await tx.support_requests.findFirst({
      where:{
        id:sourceId,
        requester_id:user.userId,
        workflow_version:2
      },
      select:{id:true,status:true}
    })

    :await tx.donation_resources.findFirst({
      where:{
        id:sourceId,
        donor_id:user.userId,
        organization_id:null,
        sponsor_id:null,
        workflow_version:2
      },
      select:{id:true,status:true}
    });

  if(!source)notFound();

  const status=query.status??null;

  const before=w.beforeId;

  type ListRow={
    id:bigint;
    applicantId:bigint;
    status:string;
    createdAt:Date;
  };

  const rows=kind==='SUPPORT'

    ?await tx.$queryRaw<ListRow[]>`

      SELECT

        p.id,

        p.pledger_id AS applicantId,

        p.status,

        p.created_at AS createdAt

      FROM support_pledges p

      WHERE p.support_request_id=${sourceId}

        AND p.organization_id IS NULL

        AND (${status} IS NULL OR p.status=${status})

        AND (${before} IS NULL OR p.id<${before})

        AND EXISTS (

          SELECT 1
          FROM support_pledge_items i

          WHERE i.pledge_id=p.id

            AND i.quantity_completed IS NOT NULL

        )

        AND NOT EXISTS (

          SELECT 1
          FROM support_pledge_items i

          WHERE i.pledge_id=p.id

            AND i.quantity_completed IS NULL

        )

      ORDER BY p.id DESC

      LIMIT ${w.take}

    `

    :await tx.$queryRaw<ListRow[]>`

      SELECT

        r.id,

        r.requester_id AS applicantId,

        r.status,

        r.created_at AS createdAt

      FROM resource_requests r

      WHERE r.resource_id=${sourceId}

        AND (${status} IS NULL OR r.status=${status})

        AND (${before} IS NULL OR r.id<${before})

        AND EXISTS (

          SELECT 1

          FROM resource_request_items i

          WHERE i.request_id=r.id

            AND i.resource_id=r.resource_id

        )

      ORDER BY r.id DESC

      LIMIT ${w.take}

    `;

  const page=finishCommunityPage(

    rows,query,row=>row.id

  );

  const active=kind==='SUPPORT'

    ?['APPROVED','IN_PROGRESS','CLOSED']
      .includes(source.status)

    :['AVAILABLE','RESERVED','IN_PROGRESS','CLOSED']
      .includes(source.status);

  const candidates=page.items.map(row=>({

    applicantId:row.applicantId,

    status:row.status

  }));

  const names=await registrationApplicantNames(

    tx,user.userId,true,active,candidates

  );

  const contactable=await registrationContactableIds(

    tx,

    user.userId,

    user.principal.permissions.includes('message.use'),

    active,

    candidates

  );

  return {

    ...page,

    items:page.items.map(row=>({

      id:String(row.id),

      status:row.status,

      createdAt:row.createdAt.toISOString(),

      workflowVersion:2,

      applicantDisplayName:

        names.get(row.applicantId)??null,

      // QA-MA-006
      applicantUserId:
        names.has(row.applicantId)
          ?String(row.applicantId)
          :null,

      canContact:

        contactable.has(row.applicantId)

    }))

  };

}

export function listSupportOwnerV2(

  actor:CommunityActor,

  id:bigint,

  input:unknown

){

  requireRuntime('SUPPORT');

  return writeSupport(actor,(tx,user)=>

    listOwnerRegistrationsV2(

      tx,user,'SUPPORT',id,input

    )

  );

}

export function listResourceOwnerV2(

  actor:CommunityActor,

  id:bigint,

  input:unknown

){

  requireRuntime('RESOURCE');

  return transaction(actor,(tx,user)=>

    listOwnerRegistrationsV2(

      tx,user,'RESOURCE',id,input

    )

  );

}
