// PROD-02.9C
import { writeSupportRegistration } from "./repository.js";
// PROD-02.9B
import { writeSupportPublication } from "./repository.js";
// PROD-02.9A
import { readSupport } from "./repository.js";

import {aidV2PublicationEnabled,requireRuntimeAidV2}
  from '../mutual-aid/aid-workflow-v2.guard.js';


// QA-MA-005.6B
import {assertLegacyAidV1}
  from '../mutual-aid/aid-workflow-v2.guard.js';

import {remainingWholeSupport,matchesRemainingSupport} from "../mutual-aid/remaining-support.policy.js";
import {readActivityProgress} from "../mutual-aid/aid-activity-progress.service.js";
import {prepareAidWithdrawal,supportReleaseQuantity} from "../mutual-aid/aid-completion.withdrawal.js";
import {supportCoverage} from '../mutual-aid/aid-coverage.service.js';
import { onAidRegistrationWithdrawn } from "../mutual-aid/aid-agreement.lifecycle.js";
import {markWholePackage,isWholePackage,wholePackageIds} from '../mutual-aid/whole-package.js';
import {z} from 'zod';
import { recordAidNotice } from '../mutual-aid/notice.js';
import {parseAidProfileV2} from '../mutual-aid/aid-registration-v2.policy.js';
import {registrationApplicantNames,registrationContactableIds} from '../mutual-aid/registration-applicant.js';
import type {Prisma} from '../../generated/prisma/client.js';
import {CommunityError} from '../../errors/community.error.js';
import {PERMISSIONS} from '../../constants/permissions.js';
import type {CommunityActor} from '../community/community.types.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {supportDb,getRequest,requestSelect,writeSupport,audit} from './repository.js';
import {itemDto,requestDto} from './dto.js';
import {assertOwner,assertStatus,nextReserved} from './policy.js';
import * as schema from './validator.js';
import {directPublishEnabled,mayCreateSupport,mayPublishSupport,SUPPORT_WINDOW_MS} from './direct-publish.policy.js';

type Identity = Parameters<Parameters<typeof writeSupport>[1]>[1];
async function scope(tx:Prisma.TransactionClient, actor:Identity, area:bigint|null, permission:string) {
  const roles=actor.principal.user.roles;
  const eligible=roles.includes('COORDINATOR') ||
    (permission===PERMISSIONS.COORDINATION_ASSIGN && roles.includes('ADMIN'));
  if (area===null || !actor.principal.permissions.includes(permission) || !eligible) throw new CommunityError('FORBIDDEN');
  const now=new Date();
  if(!await tx.area_coordinators.findFirst({where:{area_id:area,user_id:actor.userId,status:'ACTIVE',starts_at:{lte:now},
    OR:[{expires_at:null},{expires_at:{gt:now}}]},select:{id:true}})) throw new CommunityError('FORBIDDEN');
}
async function activeCategory(tx:Prisma.TransactionClient,id:bigint) {
  if(!await tx.support_categories.findFirst({where:{id,is_active:true},select:{id:true}})) throw new CommunityError('NOT_FOUND');
}
export function categories() {
  return supportDb().support_categories.findMany({where:{is_active:true},select:{id:true,name:true},orderBy:{id:'asc'}})
    .then(rows=>rows.map(row=>({...row,id:String(row.id)})));
}
async function list(db:Prisma.TransactionClient, input:unknown, owner?:bigint) {
  const q=schema.personalStatusQuery.extend({progress:schema.publicFeedQuery.shape.progress}).parse(input);
  if(owner===undefined&&q.status!==undefined)
    schema.publicFeedQuery.parse(input);
  const w=buildCommunityPageWindow(q);
  const rows=await db.support_requests.findMany({where:{
    ...(owner===undefined?{status:'APPROVED',support_categories:{is_active:true},users_support_requests_requester_idTousers:{status:'ACTIVE',deleted_at:null}}:{requester_id:owner,...(q.status&&{status:q.status})}),
    ...(owner===undefined&&'progress' in q&&q.progress==='OPEN'&&{
       support_request_items:{
        some:{},
        none:{OR:[
         {quantity_reserved:{gt:0}},
         {quantity_received:{gt:0}}
        ]}
       }
     }),
     ...(owner===undefined&&'progress' in q&&q.progress==='RESERVED'&&{
       support_request_items:{
        some:{quantity_reserved:{gt:0}}
       }
     }),
     ...(owner===undefined&&'progress' in q&&q.progress==='RECEIVED'&&{
       support_request_items:{
        some:{quantity_received:{gt:0}}
       }
     }),...(q.categoryId&&{category_id:BigInt(q.categoryId)}),...(q.areaId&&{area_id:BigInt(q.areaId)}),
    ...(q.priority&&{priority:q.priority}),...(q.q&&{title:{contains:q.q.replace(/[\\%_]/g,c=>'\\'+c)}}),
    ...(w.beforeId!==null&&{id:{lt:w.beforeId}})}, select:{...requestSelect,support_request_items:{orderBy:{id:'asc'},take:50}},orderBy:{id:'desc'},take:w.take});
  const result=finishCommunityPage(rows,q,r=>r.id);
  const packages=await wholePackageIds(db,'SUPPORT_REQUEST',result.items.map(row=>row.id));
  const coverage=await supportCoverage(db,result.items.map(row=>row.id));
  return {...result,items:result.items.map(row=>({...requestDto(row,owner!==undefined),aidCoverage:coverage.get(row.id)??'UNKNOWN',wholePackage:packages.has(row.id),...(owner===undefined&&{items:row.support_request_items.map(itemDto)})}))};
}
export const browse=(input:unknown)=>supportDb().$transaction(tx=>list(tx,input),{isolationLevel:'RepeatableRead'});
export const mine=(actor:CommunityActor,input:unknown)=>readSupport(actor,(tx,user)=>list(tx,input,user.userId));
export async function publicDetail(
  id:bigint,
  actor?:CommunityActor,
) {
  return supportDb().$transaction(async tx=>{
    const row=await tx.support_requests.findFirst({
      where:{
        id,
        status:'APPROVED',
        support_categories:{is_active:true},
        users_support_requests_requester_idTousers:{
          status:'ACTIVE',
          deleted_at:null
        }
      },
      select:{
        ...requestSelect,
        support_request_items:{
          orderBy:{id:'asc'},
          take:50
        }
      }
    });

    if(!row)throw new CommunityError('NOT_FOUND');

    const wholePackage=await isWholePackage(
      tx,'SUPPORT_REQUEST',id
    );

    const coverage=await supportCoverage(tx,[id]);

    return {
      ...requestDto(row),
      wholePackage,
      aidCoverage:coverage.get(id)??'UNKNOWN',
      isOwner:
        actor?.kind==='AUTHENTICATED' &&
        actor.principal.user.id===String(row.requester_id),
      items:row.support_request_items.map(itemDto)
    };
  },{isolationLevel:'RepeatableRead'});
}

export function ownDetail(actor:CommunityActor,id:bigint) {
  return readSupport(actor,async(tx,user)=>{
    const row=await getRequest(tx,id);assertOwner(user.userId,row.requester_id);
    const items=await tx.support_request_items.findMany({where:{support_request_id:id},orderBy:{id:'asc'}});
    const images=await tx.support_request_media.findMany({where:{support_request_id:id,media_files:{uploaded_by:user.userId,deleted_at:null,status:'APPROVED'}},select:{media_id:true,sort_order:true},orderBy:[{sort_order:'asc'},{media_id:'asc'}]});
    const updates=await tx.support_updates.findMany({where:{support_request_id:id},select:{id:true,content:true,created_at:true},take:50,orderBy:{id:'desc'}});
    return {...requestDto(row,true),aidCoverage:(await supportCoverage(tx,[id])).get(id)??'UNKNOWN',wholePackage:await isWholePackage(tx,'SUPPORT_REQUEST',id),items:items.map(itemDto),images:images.map(m=>({id:String(m.media_id),order:m.sort_order})),
      updates:updates.map(u=>({id:String(u.id),content:u.content,createdAt:u.created_at.toISOString()}))};
  });
}
export function saveRequest(actor:CommunityActor,input:unknown,id?:bigint) {
  const v=schema.requestBody.parse(input);
  return writeSupportPublication(actor,async(tx,user)=>{
    await activeCategory(tx,BigInt(v.categoryId));
    if(!await tx.administrative_areas.findFirst({where:{id:BigInt(v.areaId),is_active:true},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    const data={title:v.title,description:v.description,category_id:BigInt(v.categoryId),area_id:BigInt(v.areaId),priority:v.priority};
    if(id!==undefined){
      await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);assertOwner(user.userId,row.requester_id);
      const changed=await tx.support_requests.updateMany({where:{id,status:'PENDING'},data:{...data,updated_at:new Date()}});
      if(changed.count!==1)throw new CommunityError('CONFLICT');
      await audit(tx,user.userId,id,'UPDATE');
      return requestDto(await getRequest(tx,id),true);
    }
    if(directPublishEnabled()){
      const count=await tx.support_requests.count({where:{requester_id:user.userId,created_at:{gte:new Date(Date.now()-SUPPORT_WINDOW_MS)}}});
      if(!mayCreateSupport(count))throw new CommunityError('RATE_LIMIT_EXCEEDED');
    }
    const affected=await tx.$executeRaw`
       INSERT INTO support_requests
         (requester_id,category_id,area_id,title,description,priority,status)
       VALUES (${user.userId},${data.category_id},${data.area_id},${data.title},${data.description},${data.priority},'PENDING')`;
     if(affected!==1)throw new CommunityError('CONFLICT');
     const inserted=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
     const newId=inserted[0]?.id;
     if(!newId||!/^[1-9][0-9]*$/.test(newId))throw new CommunityError('CONFLICT');
     const row=await getRequest(tx,BigInt(newId));
    await audit(tx,user.userId,row.id,'CREATE');
    await markWholePackage(tx,'SUPPORT_REQUEST',row.id,user.userId);
    return requestDto(row,true);
  });
}
// AID.02: one transaction for the request and every item. Files remain a separate private upload step.
export function createCompleteRequest(actor:CommunityActor,input:unknown){
  const v=schema.completeRequestBody.parse(input);
  return writeSupportPublication(actor,async(tx,user)=>{
    if(user.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    const direct=directPublishEnabled();
    if(v.publish&&!direct)throw new CommunityError('CONFLICT');
    await activeCategory(tx,BigInt(v.categoryId));
    if(!await tx.administrative_areas.findFirst({where:{id:BigInt(v.areaId),is_active:true},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    if(direct){
      const count=await tx.support_requests.count({where:{requester_id:user.userId,created_at:{gte:new Date(Date.now()-SUPPORT_WINDOW_MS)}}});
      if(!mayCreateSupport(count))throw new CommunityError('RATE_LIMIT_EXCEEDED');
    }
    if(v.publish){
      const open=await tx.support_requests.count({where:{requester_id:user.userId,status:{in:['APPROVED','IN_PROGRESS']}}});
      if(!mayPublishSupport('PENDING',open,v.items.length))throw new CommunityError('CONFLICT');
    }
    const affected=await tx.$executeRaw`INSERT INTO support_requests
      (requester_id,category_id,area_id,title,description,priority,status)
      VALUES (${user.userId},${BigInt(v.categoryId)},${BigInt(v.areaId)},${v.title},${v.description},${v.priority},'PENDING')`;
    if(affected!==1)throw new CommunityError('CONFLICT');
    const ids=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
    const value=ids[0]?.id;
    if(!value||!/^[1-9][0-9]*$/.test(value))throw new CommunityError('CONFLICT');
    const id=BigInt(value);
    await audit(tx,user.userId,id,'CREATE');
    await markWholePackage(tx,'SUPPORT_REQUEST',id,user.userId);
    for(const item of v.items){
      if(await tx.$executeRaw`INSERT INTO support_request_items (support_request_id,resource_category_id,name,unit,quantity_needed)
        VALUES (${id},${null},${item.name},${item.unit},${item.quantity})`!==1)throw new CommunityError('CONFLICT');
      await audit(tx,user.userId,id,'ITEM_CREATE');
    }
    if(v.publish){
      const changed=await tx.support_requests.updateMany({where:{id,requester_id:user.userId,status:'PENDING'},data:{
        status:'APPROVED',
        ...(aidV2PublicationEnabled()&&{
          workflow_version:2
        }),
        updated_at:new Date()
      }});
      if(changed.count!==1)throw new CommunityError('CONFLICT');
      await audit(tx,user.userId,id,'DIRECT_PUBLISH');
    }
    return requestDto(await getRequest(tx,id),true);
  });
}
// Direct publication of a complete owner draft. Existing moderation routes remain available.
export function publishRequest(actor:CommunityActor,id:bigint){
  if(!directPublishEnabled())throw new CommunityError('NOT_FOUND');
  return writeSupportPublication(actor,async(tx,user)=>{
    if(!directPublishEnabled())throw new CommunityError('NOT_FOUND');
    await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);assertOwner(user.userId,row.requester_id);assertStatus(row.status,['PENDING']);
    if(user.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    await activeCategory(tx,row.category_id);
    if(row.area_id===null||!await tx.administrative_areas.findFirst({where:{id:row.area_id,is_active:true},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    const open=await tx.support_requests.count({where:{requester_id:user.userId,status:{in:['APPROVED','IN_PROGRESS']}}});
    const items=await tx.support_request_items.count({where:{support_request_id:id,quantity_needed:{gt:0}}});
    if(!mayPublishSupport(row.status,open,items))throw new CommunityError('CONFLICT');
    const changed=await tx.support_requests.updateMany({where:{id,requester_id:user.userId,status:'PENDING'},data:{
        status:'APPROVED',
        ...(aidV2PublicationEnabled()&&{
          workflow_version:2
        }),
        updated_at:new Date()
      }});
    if(changed.count!==1)throw new CommunityError('CONFLICT');
    await audit(tx,user.userId,id,'DIRECT_PUBLISH');
    return {id:String(id),status:'APPROVED'};
  });
}
// CHAT04_C0402B: close intake without altering existing registrations or quantities.
// CHAT04_C0405A: dedicated metadata editor; never use draft replacement on published posts.
export function publishedSupportContentV2(actor:CommunityActor,id:bigint,input?:unknown){
  if(!directPublishEnabled())throw new CommunityError('NOT_FOUND');
  const patch=input===undefined?null:schema.publishedContentBody.parse(input);
  return writeSupportPublication(actor,async(tx,user)=>{
    await requireRuntimeAidV2(tx);
    if(user.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    await tx.$queryRaw`SELECT id FROM support_requests WHERE id=${id} AND requester_id=${user.userId} FOR UPDATE`;
    const row=await tx.support_requests.findFirst({where:{id,requester_id:user.userId},select:{id:true,workflow_version:true,status:true,title:true,description:true,updated_at:true}});
    if(!row)throw new CommunityError('NOT_FOUND');
    const canEdit=row.workflow_version===2&&row.status==='APPROVED'&&
      !await tx.support_pledges.findFirst({where:{support_request_id:id},select:{id:true}})&&
      !await tx.support_request_items.findFirst({where:{support_request_id:id,OR:[{quantity_reserved:{gt:0}},{quantity_received:{gt:0}}]},select:{id:true}})&&
      !await tx.support_assignments.findFirst({where:{support_request_id:id},select:{id:true}});
    const view={id:String(id),canEdit,title:row.title,description:row.description,expectedUpdatedAt:row.updated_at.toISOString()};
    if(!patch)return view;
    if(!canEdit||patch.expectedUpdatedAt!==view.expectedUpdatedAt)throw new CommunityError('CONFLICT');
    const updatedAt=new Date(Math.max(Date.now(),row.updated_at.getTime()+1));
    const changed=await tx.support_requests.updateMany({where:{id,requester_id:user.userId,workflow_version:2,status:'APPROVED',updated_at:row.updated_at},data:{title:patch.title,description:patch.description,updated_at:updatedAt}});
    if(changed.count!==1)throw new CommunityError('CONFLICT');
    await audit(tx,user.userId,id,'PUBLISHED_CONTENT_EDIT');
    return {...view,title:patch.title,description:patch.description,expectedUpdatedAt:updatedAt.toISOString()};
  });
}

export function stopAcceptingSupportV2(actor:CommunityActor,id:bigint){
  if(!directPublishEnabled())throw new CommunityError('NOT_FOUND');
  return writeSupportPublication(actor,async(tx,user)=>{
    await requireRuntimeAidV2(tx);
    if(user.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    await tx.$queryRaw`SELECT id FROM support_requests WHERE id=${id} FOR UPDATE`;
    const row=await getRequest(tx,id);
    assertOwner(user.userId,row.requester_id);
    if(row.workflow_version!==2)throw new CommunityError('CONFLICT');
    if(row.status==='CLOSED')return {id:String(id),status:'CLOSED',workflowVersion:2};
    assertStatus(row.status,['APPROVED','IN_PROGRESS']);
    const result=await tx.support_requests.updateMany({
      where:{id,requester_id:user.userId,workflow_version:2,status:row.status},
      data:{status:'CLOSED',updated_at:new Date()}
    });
    if(result.count!==1)throw new CommunityError('CONFLICT');
    await audit(tx,user.userId,id,'INTAKE_CLOSED');
    return {id:String(id),status:'CLOSED',workflowVersion:2};
  });
}

export function withdrawPublishedRequest(
  actor:CommunityActor,
  id:bigint
){
  if(!directPublishEnabled())
    throw new CommunityError('NOT_FOUND');

  return writeSupportPublication(actor,async(tx,user)=>{

    await tx.$queryRaw`SELECT id FROM support_requests
      WHERE id=${id} FOR UPDATE`;

    const row=await getRequest(tx,id);

    assertOwner(user.userId,row.requester_id);
    assertStatus(row.status,['APPROVED']);

    if(row.workflow_version===2){
      await requireRuntimeAidV2(tx);
      // CHAT04_C0402A: only reject uncommitted registrations when cancelling.
      const registration=await tx.support_pledges.findFirst({
        where:{support_request_id:id,status:{notIn:['PENDING','REJECTED','CANCELLED']}},
        select:{id:true}
      });
      const progress=await tx.support_request_items.findFirst({
        where:{support_request_id:id,OR:[{quantity_reserved:{gt:0}},{quantity_received:{gt:0}}]},
        select:{id:true}
      });
      const completedLine=await tx.support_pledge_items.findFirst({
        where:{support_request_id:id,quantity_completed:{gt:0}},select:{id:true}
      });
      const assignment=await tx.support_assignments.findFirst({where:{support_request_id:id},select:{id:true}});
      if(registration||progress||completedLine||assignment)throw new CommunityError('CONFLICT');
      const pendingEntries=await tx.support_pledges.findMany({
        where:{support_request_id:id,status:'PENDING'},
        select:{id:true,pledger_id:true,organization_id:true,message:true,
          support_pledge_items:{select:{quantity_completed:true,quantity_pledged:true}},
          aid_agreements:{select:{id:true}},resource_handovers:{select:{id:true},take:1}},
        orderBy:{id:'asc'},take:101
      });
      if(pendingEntries.length>100||pendingEntries.some(p=>
        p.pledger_id===user.userId||p.organization_id!==null||!parseAidProfileV2(p.message)||
        p.aid_agreements!==null||p.resource_handovers.length!==0||!p.support_pledge_items.length||
        p.support_pledge_items.some(line=>line.quantity_completed===null||!line.quantity_completed.isZero()||line.quantity_pledged.lte(0))
      ))throw new CommunityError('CONFLICT');
      const now=new Date();
      for(const entry of pendingEntries){
        const changed=await tx.support_pledges.updateMany({
          where:{id:entry.id,support_request_id:id,status:'PENDING'},
          data:{status:'REJECTED',reviewed_by:user.userId,reviewed_at:now,updated_at:now}
        });
        if(changed.count!==1)throw new CommunityError('CONFLICT');
        await audit(tx,user.userId,entry.id,'PLEDGE_V2_REJECTED','SUPPORT_PLEDGE');
        await recordAidNotice(tx,user.userId,entry.pledger_id,'AID_V2_REJECTED');
      }
      const withdrawn=await tx.support_requests.updateMany({
        where:{id,requester_id:user.userId,status:'APPROVED',workflow_version:2},
        data:{status:'CANCELLED',updated_at:new Date()}
      });
      if(withdrawn.count!==1)throw new CommunityError('CONFLICT');
      await audit(tx,user.userId,id,'CANCELLED');
      return {id:String(id),status:'CANCELLED'};
    }

    await assertLegacyAidV1(tx,'SUPPORT',id);
    const whole=await isWholePackage(
      tx,'SUPPORT_REQUEST',id
    );

    const pledges=await tx.support_pledges.findMany({
      where:{support_request_id:id},
      select:{
        id:true,
        status:true,
        pledger_id:true,
        organization_id:true
      }
    });

    if(!whole&&pledges.length)
      throw new CommunityError('CONFLICT');

    if(pledges.some(p=>
      ['IN_PROGRESS','COMPLETED'].includes(p.status)||
      p.organization_id!==null
    ))throw new CommunityError('CONFLICT');

    if(await tx.support_assignments.findFirst({
      where:{support_request_id:id},
      select:{id:true}
    }))throw new CommunityError('CONFLICT');

    if(pledges.length&&await tx.resource_handovers.findFirst({
      where:{
        support_pledge_id:{
          in:pledges.map(p=>p.id)
        }
      },
      select:{id:true}
    }))throw new CommunityError('CONFLICT');

    const approved=pledges.filter(
      p=>p.status==='APPROVED'
    );

    if(approved.length>1)
      throw new CommunityError('CONFLICT');

    const items=await tx.support_request_items.findMany({
      where:{support_request_id:id},
      orderBy:{id:'asc'}
    });

    if(items.some(i=>!i.quantity_received.isZero()))
      throw new CommunityError('CONFLICT');

    const now=new Date();

    if(approved.length===1){

      const pledge=approved[0];

      // FIX TS18048
      if(!pledge)
        throw new CommunityError('CONFLICT');

      const lines=await tx.support_pledge_items.findMany({
        where:{
          pledge_id:pledge.id,
          support_request_id:id
        }
      });

      if(!items.length||lines.length!==items.length)
        throw new CommunityError('CONFLICT');

      for(const item of items){

        const matched=lines.filter(
          l=>l.request_item_id===item.id
        );

        if(matched.length!==1)
          throw new CommunityError('CONFLICT');

        const line=matched[0];

        // FIX TS18048
        if(!line)
          throw new CommunityError('CONFLICT');

        if(
          !item.quantity_reserved.equals(line.quantity_pledged)||
          !item.quantity_needed.equals(line.quantity_pledged)
        )throw new CommunityError('CONFLICT');

        const reserved=nextReserved(
          item.quantity_needed.toFixed(3),
          item.quantity_received.toFixed(3),
          item.quantity_reserved.toFixed(3),
          line.quantity_pledged.toFixed(3),
          true
        );

        const changed=await tx.support_request_items.updateMany({
          where:{
            id:item.id,
            support_request_id:id,
            quantity_reserved:item.quantity_reserved,
            quantity_received:item.quantity_received
          },
          data:{
            quantity_reserved:reserved,
            updated_at:now
          }
        });

        if(changed.count!==1)
          throw new CommunityError('CONFLICT');
      }

    }else if(items.some(i=>!i.quantity_reserved.isZero())){
      throw new CommunityError('CONFLICT');
    }

    for(const pledge of pledges){

      if(!['PENDING','APPROVED'].includes(pledge.status))
        continue;

            if (pledge.status === "APPROVED") {
        await onAidRegistrationWithdrawn(
          tx,
          "SUPPORT",
          pledge.id,
          user.userId,
        );
      }

if (pledge.status === "APPROVED") {
        const completion =
          await prepareAidWithdrawal(
            tx,
            "SUPPORT",
            pledge.id,
            id,
            user.userId
          );

        if (
          completion &&
          completion.ledger.appliedRounds !== 0
        ) throw new CommunityError("CONFLICT");
      }

      const next=pledge.status==='APPROVED'
        ?'CANCELLED'
        :'REJECTED';

      const changed=await tx.support_pledges.updateMany({
        where:{
          id:pledge.id,
          status:pledge.status
        },
        data:{
          status:next,
          updated_at:now
        }
      });

      if(changed.count!==1)
        throw new CommunityError('CONFLICT');

      await audit(
        tx,user.userId,pledge.id,
        next==='CANCELLED'
          ?'PLEDGE_CANCELLED'
          :'PLEDGE_REJECTED',
        'SUPPORT_PLEDGE'
      );

      // FIX TS2345: use explicit event literals.
      await recordAidNotice(
        tx,
        user.userId,
        pledge.pledger_id,
        next==='CANCELLED'
          ?'AID_CANCELLED'
          :'AID_REJECTED'
      );
    }

    const changed=await tx.support_requests.updateMany({
      where:{
        id,
        requester_id:user.userId,
        status:'APPROVED'
      },
      data:{
        status:'CANCELLED',
        updated_at:now
      }
    });

    if(changed.count!==1)
      throw new CommunityError('CONFLICT');

    await audit(
      tx,user.userId,id,'DIRECT_WITHDRAW'
    );

    return {
      id:String(id),
      status:'CANCELLED'
    };
  });
}
export function decideRequest(actor:CommunityActor,id:bigint,input:unknown,cancel=false) {
  const next=cancel?'CANCELLED':schema.decisionBody.parse(input).decision;
  return writeSupport(actor,async(tx,user)=>{
    await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);
    if(cancel)assertOwner(user.userId,row.requester_id);
    else{
      if(row.requester_id===user.userId)throw new CommunityError('FORBIDDEN');
      await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_REVIEW_SUPPORT);
    }
    if(next==='APPROVED'){
      if(directPublishEnabled()&&!mayPublishSupport(row.status,await tx.support_requests.count({where:{requester_id:row.requester_id,status:{in:['APPROVED','IN_PROGRESS']}}}),1))throw new CommunityError('CONFLICT');
      await activeCategory(tx,row.category_id);
      if(!await tx.support_request_items.findFirst({where:{support_request_id:id},select:{id:true}}))throw new CommunityError('CONFLICT');
    }
    const result=await tx.support_requests.updateMany({where:{id,status:'PENDING'},data:{status:next,updated_at:new Date(),...(!cancel&&{reviewed_by:user.userId})}});
    if(result.count!==1)throw new CommunityError('CONFLICT');
    await audit(tx,user.userId,id,next);
    return {id:String(id),status:next};
  });
}
export function saveItem(actor:CommunityActor,id:bigint,input:unknown,itemId?:bigint) {
  const v=schema.itemBody.parse(input);
  return writeSupportPublication(actor,async(tx,user)=>{
    await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);assertOwner(user.userId,row.requester_id);assertStatus(row.status,['PENDING']);
    const category=v.categoryId?BigInt(v.categoryId):null;
    if(category&&!await tx.resource_categories.findFirst({where:{id:category,is_active:true},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    const data={name:v.name,unit:v.unit,resource_category_id:category,quantity_needed:v.quantity};
    if(itemId===undefined){
      if(await tx.support_request_items.count({where:{support_request_id:id}})>=50)throw new CommunityError('CONFLICT');
      const affected=await tx.$executeRaw`
         INSERT INTO support_request_items (support_request_id,resource_category_id,name,unit,quantity_needed)
         VALUES (${id},${data.resource_category_id},${data.name},${data.unit},${data.quantity_needed})`;
       if(affected!==1)throw new CommunityError('CONFLICT');
       const inserted=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
       const newId=inserted[0]?.id;
       if(!newId||!/^[1-9][0-9]*$/.test(newId))throw new CommunityError('CONFLICT');
       const item=await tx.support_request_items.findFirst({where:{id:BigInt(newId),support_request_id:id}});
       if(!item)throw new CommunityError('CONFLICT');
      await audit(tx,user.userId,id,'ITEM_CREATE');
      return itemDto(item);
    }
    const changed=await tx.support_request_items.updateMany({where:{id:itemId,support_request_id:id,quantity_reserved:0,quantity_received:0},data:{...data,updated_at:new Date()}});
    if(changed.count!==1)throw new CommunityError('CONFLICT');
    await audit(tx,user.userId,id,'ITEM_UPDATE');
    return itemDto(await tx.support_request_items.findUniqueOrThrow({where:{id:itemId}}));
  });
}
export function linkMedia(actor:CommunityActor,id:bigint,input:unknown) {
  const v=schema.mediaBody.parse(input), mediaId=BigInt(v.mediaId);
  return writeSupport(actor,async(tx,user)=>{
    await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);assertOwner(user.userId,row.requester_id);assertStatus(row.status,['PENDING']);
    if(!await tx.media_files.findFirst({where:{id:mediaId,uploaded_by:user.userId,deleted_at:null,status:'APPROVED',visibility:'PRIVATE',mime_type:{in:['image/jpeg','image/png']}},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    if(await tx.support_request_media.findFirst({where:{support_request_id:id,sort_order:v.order,media_id:{not:mediaId}},select:{media_id:true}}))throw new CommunityError('CONFLICT');
    const existing=await tx.support_request_media.updateMany({where:{support_request_id:id,media_id:mediaId},data:{sort_order:v.order}});
    if(!existing.count)await tx.support_request_media.create({data:{support_request_id:id,media_id:mediaId,sort_order:v.order}});
    await audit(tx,user.userId,id,'MEDIA_LINK');
    return {id:v.mediaId,order:v.order};
  });
}
export function progress(actor:CommunityActor,id:bigint,input:unknown) {
  const {content}=schema.progressBody.parse(input);
  return writeSupport(actor,async(tx,user)=>{
    await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);assertOwner(user.userId,row.requester_id);assertStatus(row.status,['APPROVED','IN_PROGRESS']);
    const update=await tx.support_updates.create({data:{support_request_id:id,author_id:user.userId,content},select:{id:true}});
    await audit(tx,user.userId,id,'PROGRESS');
    return {id:String(update.id)};
  });
}
export function assign(actor:CommunityActor,id:bigint,input:unknown) {
  const assignee=BigInt(schema.assignmentBody.parse(input).assigneeId);
  return writeSupport(actor,async(tx,user)=>{
    await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);assertStatus(row.status,['APPROVED','IN_PROGRESS']);
    await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_ASSIGN);
    const target=await tx.users.findFirst({where:{id:assignee,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null}},select:{id:true}});
    if(!target||assignee===row.requester_id)throw new CommunityError('NOT_FOUND');
    if(await tx.support_assignments.findFirst({where:{support_request_id:id,assignee_id:assignee,status:'PENDING'},select:{id:true}}))throw new CommunityError('CONFLICT');
    const entry=await tx.support_assignments.create({data:{support_request_id:id,assignee_id:assignee,assigned_by:user.userId,status:'PENDING'},select:{id:true}});
    await audit(tx,user.userId,id,'ASSIGN');
    return {id:String(entry.id),status:'PENDING'};
  });
}
export function createPledge(actor:CommunityActor,id:bigint,input:unknown) {
  return writeSupportRegistration(actor,async(tx,user)=>{
    const whole=await isWholePackage(tx,'SUPPORT_REQUEST',id);
    if(whole)await tx.$queryRaw`SELECT id FROM support_requests WHERE id=${id} FOR UPDATE`;
    if (
      process.env.NODE_ENV === "production" &&
      !whole
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }

    await assertLegacyAidV1(tx,'SUPPORT',id);
    const row=await getRequest(tx,id);
    if (process.env.NODE_ENV === "production") {

      const blocked = await tx.user_blocks.findFirst({
        where: {
          OR: [
            {
              blocker_id: user.userId,
              blocked_id: row.requester_id
            },
            {
              blocker_id: row.requester_id,
              blocked_id: user.userId
            }
          ]
        },
        select: { id: true }
      });

      if (blocked) {
        throw new CommunityError("NOT_FOUND");
      }
    }

    if(row.requester_id===user.userId||!user.principal.permissions.includes(PERMISSIONS.SUPPORT_PLEDGE))throw new CommunityError('FORBIDDEN');
    assertStatus(row.status,['APPROVED']);
    if(!await tx.users.findFirst({where:{id:row.requester_id,status:'ACTIVE',deleted_at:null},select:{id:true}}))throw new CommunityError('NOT_FOUND');
    await activeCategory(tx,row.category_id);
    if(await tx.support_pledges.findFirst({where:{support_request_id:id,pledger_id:user.userId,status:{in:['PENDING','APPROVED','IN_PROGRESS']}},select:{id:true}}))throw new CommunityError('CONFLICT');
    let lines;
    if(whole){
      z.strictObject({}).parse(input);
      if(await tx.support_pledges.findFirst({where:{support_request_id:id,status:{in:['APPROVED','IN_PROGRESS','COMPLETED']}},select:{id:true}}))throw new CommunityError('CONFLICT');
      const items=await tx.support_request_items.findMany({where:{support_request_id:id},orderBy:{id:'asc'},take:51});
      // MA11.3B: include only outstanding items.

      const remaining=remainingWholeSupport(
        items.map(item=>({
          itemId:String(item.id),
          needed:item.quantity_needed.toFixed(3),
          reserved:item.quantity_reserved.toFixed(3),
          received:item.quantity_received.toFixed(3)
        }))
      );

      if(!remaining)
        throw new CommunityError('CONFLICT');

      const coverage=await supportCoverage(tx,[id]);

      if(
        !['OPEN','PARTIALLY_SUPPORTED'].includes(
          coverage.get(id)??'UNKNOWN'
        )
      )throw new CommunityError('CONFLICT');

      lines=remaining;
    }else lines=schema.pledgeBody.parse(input).items;
    const pledge=await tx.support_pledges.create({data:{support_request_id:id,pledger_id:user.userId},select:{id:true}});
    for(const i of lines){
      const item=await tx.support_request_items.findFirst({where:{id:BigInt(i.itemId),support_request_id:id}});
      if(!item)throw new CommunityError('NOT_FOUND');
      nextReserved(item.quantity_needed.toFixed(3),item.quantity_received.toFixed(3),item.quantity_reserved.toFixed(3),i.quantity,false);
      await tx.support_pledge_items.create({data:{pledge_id:pledge.id,support_request_id:id,request_item_id:item.id,quantity_pledged:i.quantity}});
    }
    await audit(tx,user.userId,pledge.id,'PLEDGE_CREATE','SUPPORT_PLEDGE');
    await recordAidNotice(tx,user.userId,row.requester_id,'AID_SUPPORT_CREATED');
    return {id:String(pledge.id),status:'PENDING'};
  });
}
export function listPledges(actor:CommunityActor,input:unknown,requestId?:bigint) {
  const query=schema.personalPledgeQuery.parse(input), w=buildCommunityPageWindow(query);
  return readSupport(actor,async(tx,user)=>{
    let ownerOfRequest=false,sourceActive=false;
    if(requestId!==undefined){
      const row=await getRequest(tx,requestId);
      ownerOfRequest=row.requester_id===user.userId;

      // QA-MA-005.9
      // V2 owner records use their dedicated API.
      if(row.workflow_version===2){
        throw new CommunityError('NOT_FOUND');
      }
      sourceActive=['APPROVED','IN_PROGRESS','CLOSED'].includes(row.status);
      if(!ownerOfRequest)await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_REVIEW_PLEDGE);
    }
    const rows=await tx.support_pledges.findMany({where:{
      ...(requestId===undefined?{pledger_id:user.userId}:{support_request_id:requestId}),...(query.status&&{status:query.status}),
      ...(w.beforeId!==null&&{id:{lt:w.beforeId}})},orderBy:{id:'desc'},take:w.take,
      select:{id:true,status:true,pledger_id:true,
        support_request_id:true,created_at:true,
        support_requests:{
          select:{workflow_version:true,title:true}
        },
        support_pledge_items:{select:{request_item_id:true,quantity_pledged:true}}}});
    const page=finishCommunityPage(rows,query,row=>row.id);
    const packages=await wholePackageIds(tx,'SUPPORT_REQUEST',page.items.map(p=>p.support_request_id));
    const mayContact=user.principal.permissions.includes('message.use')&&!user.principal.user.roles.includes('ADMIN');
    const ownerActive=ownerOfRequest&&sourceActive;
    const candidates=page.items.map(p=>({applicantId:p.pledger_id,status:p.status}));
    const names=await registrationApplicantNames(tx,user.userId,!user.principal.user.roles.includes('ADMIN'),ownerActive,candidates);
    const contactable=await registrationContactableIds(tx,user.userId,mayContact,ownerActive,candidates);
    const aidProgress = mayContact
      ? await readActivityProgress(
          tx,"SUPPORT",
          page.items
            .filter(p=>p.support_requests.workflow_version!==2)
            .map(p=>p.id),
          user.userId
        )
      : null;

    return {...page,items:page.items.map(p=>

      p.support_requests.workflow_version===2

       ?{
          id:String(p.id),
          requestId:String(p.support_request_id),
          title:p.support_requests.title,
          status:p.status,
          createdAt:p.created_at.toISOString(),
          workflowVersion:2,
          wholePackage:false,
          aidProgress:null
        }

       :({
          id:String(p.id),
          requestId:String(p.support_request_id),
          status:p.status,
          workflowVersion:1,
      aidProgress:aidProgress?.get(p.id)??null,
      wholePackage:packages.has(p.support_request_id),
      ...(names.get(p.pledger_id)&&{applicantDisplayName:names.get(p.pledger_id),applicantUserId:String(p.pledger_id)}),
      ...(contactable.has(p.pledger_id)&&{canContact:true}),
      items:p.support_pledge_items.map(i=>({itemId:String(i.request_item_id),quantity:i.quantity_pledged.toFixed(3)}))}))};
  });
}
export function decidePledge(actor:CommunityActor,id:bigint,input:unknown,cancel=false) {
  const next=cancel?'CANCELLED':schema.decisionBody.parse(input).decision;
  return writeSupportRegistration(actor,async(tx,user)=>{
    const pledge=await tx.support_pledges.findUnique({where:{id},select:{id:true,status:true,pledger_id:true,support_request_id:true,organization_id:true}});
    if(!pledge||pledge.organization_id!==null)throw new CommunityError('NOT_FOUND');
    const whole=await isWholePackage(tx,'SUPPORT_REQUEST',pledge.support_request_id);
    if(whole)await tx.$queryRaw`SELECT id FROM support_requests WHERE id=${pledge.support_request_id} FOR UPDATE`;
    if (
      process.env.NODE_ENV === "production" &&
      !whole
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }
    if (process.env.NODE_ENV === "production") {

      const current = await tx.support_pledges.findUnique({
        where: { id },
        select: {
          status: true,
          pledger_id: true,
          support_request_id: true,
          organization_id: true
        }
      });

      if (
        !current ||
        current.status !== pledge.status ||
        current.pledger_id !== pledge.pledger_id ||
        current.support_request_id !== pledge.support_request_id ||
        current.organization_id !== null
      ) {
        throw new CommunityError("CONFLICT");
      }
    }

    await assertLegacyAidV1(tx,'SUPPORT',pledge.support_request_id);
    const row=await getRequest(tx,pledge.support_request_id);
    if (
      process.env.NODE_ENV === "production" &&
      next === "APPROVED"
    ) {

      const blocked = await tx.user_blocks.findFirst({
        where: {
          OR: [
            {
              blocker_id: row.requester_id,
              blocked_id: pledge.pledger_id
            },
            {
              blocker_id: pledge.pledger_id,
              blocked_id: row.requester_id
            }
          ]
        },
        select: { id: true }
      });

      if (blocked) {
        throw new CommunityError("CONFLICT");
      }
    }

    if(cancel){assertOwner(user.userId,pledge.pledger_id);if(!user.principal.permissions.includes(PERMISSIONS.SUPPORT_PLEDGE))throw new CommunityError('FORBIDDEN');}
    else{
      if(pledge.pledger_id===user.userId||(!whole&&row.requester_id===user.userId))throw new CommunityError('FORBIDDEN');
      if(whole)assertOwner(user.userId,row.requester_id);
      else await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_REVIEW_PLEDGE);
      assertStatus(row.status,['APPROVED']);
    }
    assertStatus(pledge.status,cancel?['PENDING','APPROVED']:['PENDING']);
        if (cancel && pledge.status === "APPROVED") {
      await onAidRegistrationWithdrawn(
        tx,
        "SUPPORT",
        id,
        user.userId,
      );
    }
const withdrawal =
      cancel && pledge.status === "APPROVED"
        ? await prepareAidWithdrawal(
            tx,
            "SUPPORT",
            pledge.id,
            row.id,
            user.userId
          )
        : null;

    if(cancel&&await tx.resource_handovers.findFirst({where:{support_pledge_id:id},select:{id:true}}))throw new CommunityError('CONFLICT');
    if(whole&&next==='APPROVED'&&await tx.support_pledges.findFirst({where:{support_request_id:row.id,status:{in:['APPROVED','IN_PROGRESS','COMPLETED']}},select:{id:true}}))throw new CommunityError('CONFLICT');
    if(whole&&next==='APPROVED'&&!await tx.users.findFirst({where:{id:pledge.pledger_id,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null}},select:{id:true}}))throw new CommunityError('CONFLICT');
    const now=new Date();
    const changed=await tx.support_pledges.updateMany({where:{id,status:pledge.status},data:{status:next,updated_at:now,...(!cancel&&{reviewed_by:user.userId,reviewed_at:now})}});
    if(changed.count!==1)throw new CommunityError('CONFLICT');
    if(next==='APPROVED'||(cancel&&pledge.status==='APPROVED')){
      const items=await tx.support_pledge_items.findMany({where:{pledge_id:id,support_request_id:row.id},orderBy:{request_item_id:'asc'}});
      if(!items.length)throw new CommunityError('CONFLICT');

      if (
        withdrawal &&
        withdrawal.ledger.items.length !== items.length
      ) throw new CommunityError("CONFLICT");

      if(whole&&next==='APPROVED'){

        const sourceItems=
          await tx.support_request_items.findMany({
            where:{support_request_id:row.id},
            take:51
          });

        if(!matchesRemainingSupport(

          sourceItems.map(item=>({
            itemId:String(item.id),
            needed:item.quantity_needed.toFixed(3),
            reserved:item.quantity_reserved.toFixed(3),
            received:item.quantity_received.toFixed(3)
          })),

          items.map(line=>({
            itemId:String(line.request_item_id),
            quantity:line.quantity_pledged.toFixed(3)
          }))

        ))throw new CommunityError('CONFLICT');
      }
      for(const line of items){
        const item=await tx.support_request_items.findFirst({where:{id:line.request_item_id,support_request_id:row.id}});
        if(!item)throw new CommunityError('CONFLICT');
        if(whole&&next==='APPROVED'){

          const remaining=item.quantity_needed
            .minus(item.quantity_received);

          if(
            item.quantity_received.lessThan(0) ||
            !item.quantity_reserved.isZero() ||
            remaining.lessThanOrEqualTo(0) ||
            !remaining.equals(line.quantity_pledged)
          ){
            throw new CommunityError('CONFLICT');
          }
        }
        const releaseAmount =
          cancel
            ? supportReleaseQuantity(
                withdrawal,
                line.request_item_id,
                line.quantity_pledged.toFixed(3)
              )
            : line.quantity_pledged.toFixed(3);

        if (
          cancel &&
          releaseAmount === "0.000"
        ) continue;

        const reserved=nextReserved(
          item.quantity_needed.toFixed(3),
          item.quantity_received.toFixed(3),
          item.quantity_reserved.toFixed(3),
          releaseAmount,
          cancel
        );
        const result=await tx.support_request_items.updateMany({where:{id:item.id,support_request_id:row.id,
          quantity_needed:item.quantity_needed,quantity_reserved:item.quantity_reserved,quantity_received:item.quantity_received},
          data:{quantity_reserved:reserved,updated_at:now}});
        if(result.count!==1)throw new CommunityError('CONFLICT');
      }
    }
    if(whole&&next==='APPROVED'){
      const others=await tx.support_pledges.findMany({where:{support_request_id:row.id,id:{not:id},status:'PENDING'},select:{id:true,pledger_id:true}});
      for(const other of others){
        if((await tx.support_pledges.updateMany({where:{id:other.id,status:'PENDING'},data:{status:'REJECTED',updated_at:now,reviewed_by:user.userId,reviewed_at:now}})).count!==1)throw new CommunityError('CONFLICT');
        await audit(tx,user.userId,other.id,'PLEDGE_REJECTED','SUPPORT_PLEDGE');
        await recordAidNotice(tx,user.userId,other.pledger_id,'AID_REJECTED');
      }
    }
    await audit(tx,user.userId,id,'PLEDGE_'+next,'SUPPORT_PLEDGE');
    await recordAidNotice(tx,user.userId,cancel?row.requester_id:pledge.pledger_id,`AID_${next}`);
    return {id:String(id),status:next};
  });
}

export function reviewQueue(actor:CommunityActor,input:unknown, pledges=false) {
  const q=schema.browseQuery.parse(input), w=buildCommunityPageWindow(q);
  return writeSupport(actor,async(tx,user)=>{
    const permission=pledges?PERMISSIONS.COORDINATION_REVIEW_PLEDGE:PERMISSIONS.COORDINATION_REVIEW_SUPPORT;
    if(!user.principal.permissions.includes(permission)||!user.principal.user.roles.includes('COORDINATOR'))throw new CommunityError('FORBIDDEN');
    const now=new Date();
    const scopes=await tx.area_coordinators.findMany({where:{user_id:user.userId,status:'ACTIVE',starts_at:{lte:now},
      OR:[{expires_at:null},{expires_at:{gt:now}}]},select:{area_id:true}});
    const where={area_id:{in:scopes.map(row=>row.area_id),...(q.areaId&&{equals:BigInt(q.areaId)})},
      requester_id:{not:user.userId},...(q.categoryId&&{category_id:BigInt(q.categoryId)}),
      ...(q.priority&&{priority:q.priority}),...(q.q&&{title:{contains:q.q.replace(/[\\%_]/g,c=>'\\'+c)}})};
    const cursor=w.beforeId===null?{}:{id:{lt:w.beforeId}};
    if(pledges){
      const rows=await tx.support_pledges.findMany({where:{...cursor,status:'PENDING',organization_id:null,
        pledger_id:{not:user.userId},support_requests:{...where,status:'APPROVED',workflow_version:1}},
        select:{id:true,status:true,support_request_id:true},orderBy:{id:'desc'},take:w.take});
      const page=finishCommunityPage(rows,q,row=>row.id);
      return {...page,items:page.items.map(r=>({id:String(r.id),status:r.status,requestId:String(r.support_request_id)}))};
    }
    const rows=await tx.support_requests.findMany({where:{...where,...cursor,status:'PENDING'},select:requestSelect,orderBy:{id:'desc'},take:w.take});
    const page=finishCommunityPage(rows,q,row=>row.id);
    return {...page,items:page.items.map(r=>requestDto(r))};
  });
}
export function reviewDetail(actor:CommunityActor,id:bigint) {
  return writeSupport(actor,async(tx,user)=>{
    const row=await getRequest(tx,id);
    if(row.requester_id===user.userId)throw new CommunityError('FORBIDDEN');
    await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_REVIEW_SUPPORT);
    const items=await tx.support_request_items.findMany({where:{support_request_id:id},orderBy:{id:'asc'},take:50});
    return {...requestDto(row,true),items:items.map(itemDto)};
  });
}
export function pledgeDetail(actor:CommunityActor,id:bigint) {
  return readSupport(actor,async(tx,user)=>{
    const pledge=await tx.support_pledges.findFirst({where:{id,organization_id:null},select:{id:true,pledger_id:true,
      support_request_id:true,status:true,reviewed_at:true,support_pledge_items:{select:{request_item_id:true,quantity_pledged:true}}}});
    if(!pledge)throw new CommunityError('NOT_FOUND');
    const row=await getRequest(tx,pledge.support_request_id);

    if(row.workflow_version===2){

      if(
        user.principal.user.roles.includes('ADMIN')||
        (
          pledge.pledger_id!==user.userId&&
          row.requester_id!==user.userId
        )
      ){

        throw new CommunityError('NOT_FOUND');

      }

      // Metadata only. Private details use V2 API.

      return {
        id:String(id),
        requestId:String(row.id),
        title:row.title,
        status:pledge.status,
        workflowVersion:2,
        wholePackage:false,
        aidProgress:null
      };

    }
    if(pledge.pledger_id!==user.userId&&row.requester_id!==user.userId)await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_REVIEW_PLEDGE);
    const mayContact=user.principal.permissions.includes('message.use')&&!user.principal.user.roles.includes('ADMIN');
    const ownerActive=row.requester_id===user.userId&&['APPROVED','IN_PROGRESS','CLOSED'].includes(row.status);
    const candidates=ownerActive?[{applicantId:pledge.pledger_id,status:pledge.status}]:[];
    const names=await registrationApplicantNames(tx,user.userId,!user.principal.user.roles.includes('ADMIN'),ownerActive,candidates);
    const contactable=await registrationContactableIds(tx,user.userId,mayContact,ownerActive,candidates);
    const aidProgress = mayContact
      ? await readActivityProgress(
          tx,"SUPPORT",[id],user.userId
        )
      : null;

    return {
      aidProgress:aidProgress?.get(id)??null,
      id:String(id),requestId:String(row.id),status:pledge.status,reviewedAt:pledge.reviewed_at?.toISOString()??null,
      wholePackage:await isWholePackage(tx,'SUPPORT_REQUEST',row.id),
      ...(names.get(pledge.pledger_id)&&{applicantDisplayName:names.get(pledge.pledger_id),applicantUserId:String(pledge.pledger_id)}),
      ...(contactable.has(pledge.pledger_id)&&{canContact:true}),
      items:pledge.support_pledge_items.map(i=>({itemId:String(i.request_item_id),quantity:i.quantity_pledged.toFixed(3)}))};
  });
}
export function assignments(actor:CommunityActor,requestId:bigint,input:unknown) {
  const q=schema.browseQuery.pick({limit:true,cursor:true}).parse(input), w=buildCommunityPageWindow(q);
  return writeSupport(actor,async(tx,user)=>{
    const row=await getRequest(tx,requestId);
    await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_ASSIGN);
    const rows=await tx.support_assignments.findMany({where:{support_request_id:row.id,organization_id:null,
      ...(w.beforeId!==null&&{id:{lt:w.beforeId}})},select:{id:true,status:true,assignee_id:true},orderBy:{id:'desc'},take:w.take});
    const page=finishCommunityPage(rows,q,r=>r.id);
    return {...page,items:page.items.map(a=>({id:String(a.id),status:a.status,assigneeId:a.assignee_id?.toString()??null}))};
  });
}
export function assignmentDetail(actor:CommunityActor,requestId:bigint, assignmentId:bigint, next?:'CANCELLED'|'COMPLETED') {
  return writeSupport(actor,async(tx,user)=>{
    const row=await getRequest(tx,requestId);
    await scope(tx,user,row.area_id,PERMISSIONS.COORDINATION_ASSIGN);
    const a=await tx.support_assignments.findFirst({where:{id:assignmentId,support_request_id:requestId,organization_id:null},
      select:{id:true,status:true,assignee_id:true}});
    if(!a)throw new CommunityError('NOT_FOUND');
    if(next!==undefined){
      await assertLegacyAidV1(tx,'SUPPORT',requestId);
    const updated=await tx.support_assignments.updateMany({where:{id:a.id,support_request_id:requestId,status:'PENDING'},data:{status:next}});
      if(updated.count!==1)throw new CommunityError('CONFLICT');
      await audit(tx,user.userId,a.id,'ASSIGNMENT_'+next,'SUPPORT_ASSIGNMENT');
    }
    return {id:String(a.id),status:next??a.status,assigneeId:a.assignee_id?.toString()??null};
  });
}

/**
 * MA08.3
 * Find the current user's active registration.
 * Never return another applicant's registration.
 */
export function myActivePledge(
 actor:CommunityActor,
 requestId:bigint
){
 return readSupport(actor,async(tx,user)=>{

  if(user.principal.user.roles.includes('ADMIN')){
   throw new CommunityError('FORBIDDEN');
  }

  const pledge=await tx.support_pledges.findFirst({
   where:{
    support_request_id:requestId,
    pledger_id:user.userId,
    organization_id:null,
    status:{
     in:['PENDING','APPROVED','IN_PROGRESS']
    }
   },
   orderBy:{id:'desc'},
   select:{id:true}
  });

  return {
   registrationId:pledge?String(pledge.id):null
  };

 });
}
