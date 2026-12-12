
// QA-MA-005.6B
import {requireRuntimeAidV2,aidV2ProductionEnabled}
  from './aid-workflow-v2.guard.js';


// QA-MA-005.3B
// Staged service. Not exposed by HTTP routes.

import type {Prisma}
  from '../../generated/prisma/client.js';

import type {CommunityActor}
  from '../community/community.types.js';

import {CommunityError}
  from '../../errors/community.error.js';

import {
  writeSupportRegistration as writeSupport,
  audit
} from '../support/repository.js';

import {
  writeResourceRegistration as transaction,
  record
} from '../resources/repository.js';

import {recordAidNotice}
  from './notice.js';

import {

  aidRegistrationV2Schema,

  aidBalanceV2,

  canRegisterQuantityV2,

  serializeAidProfileV2,
  parseAidProfileV2,

  type AidRegistrationV2Input

} from './aid-registration-v2.policy.js';

type Tx=Prisma.TransactionClient;

type Kind='SUPPORT'|'RESOURCE';

function conflict():never{

  throw new CommunityError('CONFLICT');

}

function requireRuntime(kind:Kind){
          if (process.env.NODE_ENV === "production") {
            if (!aidV2ProductionEnabled()) {
              throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
            }
            return;
          }

  // Preserve the existing development/test boundary.

  if(!['development','test'].includes(

    process.env.NODE_ENV??''

  )){

    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );

  }

  const enabled=kind==='SUPPORT'

    ?process.env.SUPPORT_MANAGEMENT_ENABLED

    :process.env.RESOURCE_MANAGEMENT_ENABLED;

  if(enabled!=='true'){

    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );

  }

}

export function aidVerifiedContactEnabled():boolean{
  return process.env.NODE_ENV==='development'||process.env.NODE_ENV==='test'||
    (process.env.NODE_ENV==='production'&&process.env.PROD_AID_VERIFIED_CONTACT_ENABLED==='true');
}

async function serializeRegistrationContact(tx:Tx,applicant:bigint,input:AidRegistrationV2Input):Promise<string>{
  if(input.shareVerifiedEmail!==true)return serializeAidProfileV2(input);
  if(!aidVerifiedContactEnabled()||input.confirmedInformation!==true)throw new CommunityError('INVALID_REQUEST_BODY');
  const account=await tx.users.findFirst({where:{id:applicant,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null},email:{not:null}},select:{email_verified_at:true}});
  if(!account?.email_verified_at)throw new CommunityError('CONFLICT');
  return serializeAidProfileV2(input,account.email_verified_at.toISOString());
}

function assertRevokeBody(body:unknown):void{
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==0)throw new CommunityError('INVALID_REQUEST_BODY');
}

// Parent-first lock order matches V2 registration/review/completion.
// Only applicant may erase consent. No quantity, registration status or history is removed.
export function revokeSupportContactV2(actor:CommunityActor,id:bigint,body:unknown){
  requireRuntime('SUPPORT');assertRevokeBody(body);
  return writeSupport(actor,async(tx,user)=>{
    await requireRuntimeAidV2(tx);
    if(user.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    const initial=await tx.support_pledges.findFirst({where:{id,organization_id:null,pledger_id:user.userId},select:{support_request_id:true}});
    if(!initial)throw new CommunityError('NOT_FOUND');
    await tx.$queryRaw`SELECT id FROM support_requests WHERE id=${initial.support_request_id} FOR UPDATE`;
    const row=await tx.support_pledges.findFirst({where:{id,organization_id:null,pledger_id:user.userId,support_request_id:initial.support_request_id,support_requests:{workflow_version:2}},select:{message:true}});
    if(!row)throw new CommunityError('NOT_FOUND');
    const profile=parseAidProfileV2(row.message);
    if(!profile)conflict();
    if(profile.contactEmailVerifiedAt!==undefined){
      delete profile.contactEmailVerifiedAt;
      const changed=await tx.support_pledges.updateMany({where:{id,pledger_id:user.userId,message:row.message},data:{message:JSON.stringify(profile)}});
      if(changed.count!==1)conflict();
      await audit(tx,user.userId,id,'CONTACT_REVOKED','SUPPORT_PLEDGE');
    }
    return {id:String(id),revoked:true};
  });
}

export function revokeResourceContactV2(actor:CommunityActor,id:bigint,body:unknown){
  requireRuntime('RESOURCE');assertRevokeBody(body);
  return transaction(actor,async(tx,user)=>{
    await requireRuntimeAidV2(tx);
    if(user.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    const initial=await tx.resource_requests.findFirst({where:{id,requester_id:user.userId,donation_resources:{organization_id:null,sponsor_id:null}},select:{resource_id:true}});
    if(!initial)throw new CommunityError('NOT_FOUND');
    await tx.$queryRaw`SELECT id FROM donation_resources WHERE id=${initial.resource_id} FOR UPDATE`;
    const row=await tx.resource_requests.findFirst({where:{id,requester_id:user.userId,resource_id:initial.resource_id,donation_resources:{workflow_version:2,organization_id:null,sponsor_id:null}},select:{message:true}});
    if(!row)throw new CommunityError('NOT_FOUND');
    const profile=parseAidProfileV2(row.message);
    if(!profile)conflict();
    if(profile.contactEmailVerifiedAt!==undefined){
      delete profile.contactEmailVerifiedAt;
      const changed=await tx.resource_requests.updateMany({where:{id,requester_id:user.userId,message:row.message},data:{message:JSON.stringify(profile)}});
      if(changed.count!==1)conflict();
      await record(tx,user.userId,initial.resource_id,'CONTACT_REVOKED',id);
    }
    return {id:String(id),revoked:true};
  });
}

function parse(input:unknown){

  const result=
    aidRegistrationV2Schema.safeParse(input);

  if(!result.success){

    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );

  }

  return result.data;

}

async function checkArea(

  tx:Tx,

  input:AidRegistrationV2Input

){

  const area=

    await tx.administrative_areas.findFirst({

      where:{

        id:BigInt(input.areaId),

        is_active:true

      },

      select:{id:true}

    });

  if(!area){

    throw new CommunityError('NOT_FOUND');

  }

}

async function checkParties(

  tx:Tx,

  actorId:bigint,

  ownerId:bigint

){

  if(actorId===ownerId){

    throw new CommunityError('FORBIDDEN');

  }

  const active=await tx.users.count({

    where:{

      id:{in:[actorId,ownerId]},

      status:'ACTIVE',

      deleted_at:null,

      email_verified_at:{not:null}

    }

  });

  if(active!==2)conflict();

  const block=await tx.user_blocks.findFirst({

    where:{

      OR:[

        {
          blocker_id:actorId,
          blocked_id:ownerId
        },

        {
          blocker_id:ownerId,
          blocked_id:actorId
        }

      ]

    },

    select:{id:true}

  });

  if(block){

    throw new CommunityError('FORBIDDEN');

  }

}

function checkQuantity(

  quantity:string,

  total:string,

  reserved:string,

  completed:string

){

  try{

    const balance=aidBalanceV2(

      total,reserved,completed

    );

    if(!canRegisterQuantityV2(

      quantity,balance

    ))conflict();

  }catch{

    conflict();

  }

}

// ==========================================
// SUPPORT REGISTRATION
// ==========================================

export function createSupportRegistrationV2(

  actor:CommunityActor,

  sourceId:bigint,

  body:unknown

){

  requireRuntime('SUPPORT');

  const input=parse(body);

  return writeSupport(actor,async(tx,user)=>{

    await requireRuntimeAidV2(tx);

    if(

      user.principal.user.roles.includes('ADMIN')||

      !user.principal.permissions.includes(
        'support.pledge'
      )

    ){

      throw new CommunityError('FORBIDDEN');

    }

    // Every registration mutation must lock
    // the same parent in future V2 commands.

    await tx.$queryRaw`
      SELECT id
      FROM support_requests
      WHERE id=${sourceId}
      FOR UPDATE
    `;

    const source=

      await tx.support_requests.findUnique({

        where:{id:sourceId},

        select:{

          id:true,

          requester_id:true,

          workflow_version:true,

          status:true,

          category_id:true,

          area_id:true

        }

      });

    if(!source){

      throw new CommunityError('NOT_FOUND');

    }

    if(

      source.workflow_version!==2||

      !['APPROVED','IN_PROGRESS']
        .includes(source.status)

    )conflict();

    await checkParties(

      tx,user.userId,source.requester_id

    );

    await checkArea(tx,input);

    if(source.area_id===null)conflict();

    const category=

      await tx.support_categories.findFirst({

        where:{

          id:source.category_id,

          is_active:true

        },

        select:{id:true}

      });

    const sourceArea=

      await tx.administrative_areas.findFirst({

        where:{

          id:source.area_id,

          is_active:true

        },

        select:{id:true}

      });

    if(!category||!sourceArea)conflict();

    const existing=

      await tx.support_pledges.findFirst({

        where:{

          support_request_id:sourceId,

          pledger_id:user.userId,

          status:{

            in:[
              'PENDING',
              'APPROVED',
              'IN_PROGRESS'
            ]

          }

        },

        select:{id:true}

      });

    if(existing)conflict();

    const lines=

      await tx.support_request_items.findMany({

        where:{

          support_request_id:sourceId,

          id:{

            in:input.items.map(
              item=>BigInt(item.itemId)
            )

          }

        }

      });

    if(lines.length!==input.items.length){

      throw new CommunityError('NOT_FOUND');

    }

    for(const requested of input.items){

      const item=lines.find(

        line=>String(line.id)===requested.itemId

      );

      if(!item)conflict();

      checkQuantity(

        requested.quantity,

        item.quantity_needed.toFixed(3),

        item.quantity_reserved.toFixed(3),

        item.quantity_received.toFixed(3)

      );

    }

    const pledge=

      await tx.support_pledges.create({

        data:{

          support_request_id:sourceId,

          pledger_id:user.userId,

          message:await serializeRegistrationContact(tx,user.userId,input)

        },

        select:{id:true,status:true}

      });

    for(const requested of input.items){

      await tx.support_pledge_items.create({

        data:{

          pledge_id:pledge.id,

          support_request_id:sourceId,

          request_item_id:
            BigInt(requested.itemId),

          quantity_pledged:
            requested.quantity,

          quantity_completed:'0.000'

        },

        select:{id:true}

      });

    }

    await audit(

      tx,

      user.userId,

      pledge.id,

      'PLEDGE_CREATE',

      'SUPPORT_PLEDGE'

    );

    await recordAidNotice(

      tx,

      user.userId,

      source.requester_id,

      'AID_V2_SUPPORT_CREATED'

    );

    return {

      id:String(pledge.id),

      status:pledge.status,

      workflowVersion:2,

      wholePackage:false

    };

  });

}

// ==========================================
// RESOURCE ITEM BALANCES
// ==========================================

export async function readResourceItemBalanceV2(

  tx:Tx,

  resourceId:bigint,

  itemId:bigint,

  total:string

){

  const rows=await tx.$queryRaw<{

    reserved:string;

    completed:string;

  }[]>`

    SELECT

      CAST(

        COALESCE(SUM(

          CASE

            WHEN r.status='APPROVED'

            THEN i.quantity_requested
                 - i.quantity_completed

            ELSE 0

          END

        ),0)

      AS CHAR) AS reserved,

      CAST(

        COALESCE(
          SUM(i.quantity_completed),0
        )

      AS CHAR) AS completed

    FROM resource_request_items i

    INNER JOIN resource_requests r

      ON r.id=i.request_id

      AND r.resource_id=i.resource_id

    WHERE i.resource_id=${resourceId}

      AND i.package_item_id=${itemId}

  `;

  const row=rows[0];

  if(!row)conflict();

  try{

    return aidBalanceV2(

      total,

      row.reserved,

      row.completed

    );

  }catch{

    return conflict();

  }

}

// ==========================================
// RESOURCE REGISTRATION
// ==========================================

export function createResourceRegistrationV2(

  actor:CommunityActor,

  sourceId:bigint,

  body:unknown

){

  requireRuntime('RESOURCE');

  const input=parse(body);

  return transaction(actor,async(tx,user)=>{

    await requireRuntimeAidV2(tx);

    if(user.principal.user.roles.includes('ADMIN')){

      throw new CommunityError('FORBIDDEN');

    }

    await tx.$queryRaw`
      SELECT id
      FROM donation_resources
      WHERE id=${sourceId}
      FOR UPDATE
    `;

    const source=

      await tx.donation_resources.findFirst({

        where:{

          id:sourceId,

          organization_id:null,

          sponsor_id:null

        },

        select:{

          id:true,

          donor_id:true,

          workflow_version:true,

          status:true,

          available_until:true,

          category_id:true,

          area_id:true

        }

      });

    if(!source){

      throw new CommunityError('NOT_FOUND');

    }

    if(

      source.workflow_version!==2||

      !['AVAILABLE','RESERVED','IN_PROGRESS']
        .includes(source.status)||

      (
        source.available_until!==null&&

        source.available_until<=new Date()
      )

    )conflict();

    await checkParties(

      tx,user.userId,source.donor_id

    );

    await checkArea(tx,input);

    if(source.area_id===null)conflict();

    const category=

      await tx.resource_categories.findFirst({

        where:{

          id:source.category_id,

          is_active:true

        },

        select:{id:true}

      });

    const sourceArea=

      await tx.administrative_areas.findFirst({

        where:{

          id:source.area_id,

          is_active:true

        },

        select:{id:true}

      });

    if(!category||!sourceArea)conflict();

    const existing=

      await tx.resource_requests.findFirst({

        where:{

          resource_id:sourceId,

          requester_id:user.userId,

          status:{

            in:['PENDING','APPROVED','IN_PROGRESS']

          }

        },

        select:{id:true}

      });

    if(existing)conflict();

    // Fail closed if legacy active/completed
    // registrations have no V2 item details.

    const legacy=await tx.$queryRaw<{

      id:bigint

    }[]>`

      SELECT r.id

      FROM resource_requests r

      WHERE r.resource_id=${sourceId}

        AND r.status IN (

          'PENDING',

          'APPROVED',

          'IN_PROGRESS',

          'COMPLETED'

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

    const lines=

      await tx.resource_package_items.findMany({

        where:{

          resource_id:sourceId,

          id:{

            in:input.items.map(

              item=>BigInt(item.itemId)

            )

          }

        },

        select:{

          id:true,

          quantity:true

        }

      });

    if(lines.length!==input.items.length){

      throw new CommunityError('NOT_FOUND');

    }

    for(const requested of input.items){

      const item=lines.find(

        line=>String(line.id)===requested.itemId

      );

      if(!item)conflict();

      const balance=

        await readResourceItemBalanceV2(

          tx,

          sourceId,

          item.id,

          item.quantity.toFixed(3)

        );

      if(!canRegisterQuantityV2(

        requested.quantity,balance

      ))conflict();

    }

    // Legacy parent quantity is only a compatibility
    // placeholder for V2.
    // V2 inventory must use registration item rows.

    const registration=

      await tx.resource_requests.create({

        data:{

          resource_id:sourceId,

          requester_id:user.userId,

          quantity:'1.000',

          message:await serializeRegistrationContact(tx,user.userId,input)

        },

        select:{id:true,status:true}

      });

    for(const item of input.items){

      const changed=await tx.$executeRaw`

        INSERT INTO resource_request_items (

          request_id,

          resource_id,

          package_item_id,

          quantity_requested,

          quantity_completed

        )

        VALUES (

          ${registration.id},

          ${sourceId},

          ${BigInt(item.itemId)},

          ${item.quantity},

          0.000

        )

      `;

      if(changed!==1)conflict();

    }

    await record(

      tx,

      user.userId,

      sourceId,

      'REQUEST_CREATE',

      registration.id

    );

    await recordAidNotice(

      tx,

      user.userId,

      source.donor_id,

      'AID_V2_RESOURCE_CREATED'

    );

    return {

      id:String(registration.id),

      status:registration.status,

      workflowVersion:2,

      wholePackage:false

    };

  });

}
