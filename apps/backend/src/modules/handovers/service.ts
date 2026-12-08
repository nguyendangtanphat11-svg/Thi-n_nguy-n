
// QA-MA-005.6B
import {assertLegacyAidV1}
  from '../mutual-aid/aid-workflow-v2.guard.js';

import { recordAidNotice } from '../mutual-aid/notice.js';
﻿import {randomUUID} from 'node:crypto';
import {quantityToMillis,millisToQuantity} from '../mutual-aid/quantity.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import type {CommunityActor} from '../community/community.types.js';
import {activeAreas,assertOne,audit,fail,tx,type Tx,type User} from './repository.js';
import * as v from './validator.js';

const statements={
 id:true,status:true,resource_request_id:true,support_pledge_id:true,receipt_code:true,finalized_at:true,created_at:true,
} as const;
const row=(d:Tx,id:bigint)=>d.resource_handovers.findUnique({where:{id},select:statements});
type Handover=NonNullable<Awaited<ReturnType<typeof row>>>;
type Kind='SUPPORT'|'RESOURCE';
function descriptor(h:Handover){
 return {id:String(h.id),kind:h.support_pledge_id===null?'RESOURCE':'SUPPORT',
  sourceId:String(h.support_pledge_id??h.resource_request_id),status:h.status,
  receiptCode:h.status==='COMPLETED'?h.receipt_code:null,finalizedAt:h.finalized_at?.toISOString()??null,createdAt:h.created_at.toISOString()};
}
async function source(d:Tx,kind:Kind,id:bigint,lock=false){
 if(kind==='SUPPORT'){
  if(lock)await d.$queryRaw`SELECT id FROM support_pledges WHERE id=${id} FOR UPDATE`;
  const p=await d.support_pledges.findFirst({where:{id,organization_id:null},select:{id:true,status:true,pledger_id:true,
   support_requests:{select:{id:true,requester_id:true,area_id:true,status:true}},
   support_pledge_items:{orderBy:{request_item_id:'asc'},select:{id:true,request_item_id:true,quantity_pledged:true,
    support_request_items:{select:{name:true,unit:true,quantity_needed:true,quantity_reserved:true,quantity_received:true}}}}}});
  if(!p)return fail('NOT_FOUND');
  await assertLegacyAidV1(
    d,'SUPPORT',p.support_requests.id
  );

  return {kind,donor:p.pledger_id,receiver:p.support_requests.requester_id,area:p.support_requests.area_id,
   ready:p.status==='APPROVED'&&p.support_requests.status==='APPROVED',pledge:p} as const;
 }
 if(lock)await d.$queryRaw`SELECT id FROM resource_requests WHERE id=${id} FOR UPDATE`;
 const p=await d.resource_requests.findFirst({where:{id,donation_resources:{organization_id:null,sponsor_id:null}},select:{id:true,status:true,
  requester_id:true,quantity:true,donation_resources:{select:{id:true,donor_id:true,area_id:true,status:true,name:true,unit:true,
   quantity_total:true,quantity_reserved:true,quantity_delivered:true}}}});
 if(!p)return fail('NOT_FOUND');
 await assertLegacyAidV1(
    d,'RESOURCE',p.donation_resources.id
  );

  return {kind,donor:p.donation_resources.donor_id,receiver:p.requester_id,area:p.donation_resources.area_id,
  ready:p.status==='APPROVED'&&p.donation_resources.status==='AVAILABLE',request:p} as const;
}
type Source=Awaited<ReturnType<typeof source>>;
function coordinates(h:Handover):[Kind,bigint]{
 if(h.support_pledge_id!==null&&h.resource_request_id===null)return ['SUPPORT',h.support_pledge_id];
 if(h.resource_request_id!==null&&h.support_pledge_id===null)return ['RESOURCE',h.resource_request_id];
 return fail('NOT_FOUND');
}
function side(u:User,s:Source){
 if(!u.principal.permissions.includes('handover.participate')||s.donor===s.receiver)return null;
 return u.userId===s.donor?'DONOR':u.userId===s.receiver?'RECEIVER':null;
}
async function canRead(d:Tx,u:User,s:Source){
 if(side(u,s))return;
 if(s.area===null||!(await activeAreas(d,u)).includes(s.area))fail('NOT_FOUND');
}
function assertWorkflow(s:Source){
 // Ledger changes only allowed in the isolated test workflow until operational safeguarding is approved.
 if(process.env.NODE_ENV!=='test'||process.env.HANDOVER_TEST_WRITES!=='true'||
    (s.kind==='RESOURCE'&&process.env.RESOURCE_MANAGEMENT_ENABLED!=='true')||
    (s.kind==='SUPPORT'&&process.env.SUPPORT_MANAGEMENT_ENABLED!=='true'))fail('COMMUNITY_SERVICE_UNAVAILABLE');
}
async function activeParties(d:Tx,s:Source){
 if(s.donor===s.receiver||await d.users.count({where:{id:{in:[s.donor,s.receiver]},status:'ACTIVE',deleted_at:null,email_verified_at:{not:null}}})!==2)
  fail('CONFLICT');
}
function lines(s:Source){
 if(s.kind==='SUPPORT')return s.pledge.support_pledge_items.map(i=>({support_pledge_item_id:i.id,item_name:i.support_request_items.name,
  unit:i.support_request_items.unit,quantity_expected:i.quantity_pledged.toFixed(3),reserved:i.support_request_items.quantity_reserved.toFixed(3)}));
 const r=s.request.donation_resources;
 return [{resource_id:r.id,item_name:r.name,unit:r.unit,quantity_expected:s.request.quantity.toFixed(3),reserved:r.quantity_reserved.toFixed(3)}];
}
export function create(actor:CommunityActor,input:unknown){
 const x=v.createBody.parse(input),id=BigInt(x.sourceId);
 return tx(actor,async(d,u)=>{
  const s=await source(d,x.kind,id,true);assertWorkflow(s);
  if(!side(u,s))fail('FORBIDDEN');
  if(!s.ready)fail('CONFLICT');
  await activeParties(d,s);
  const where=x.kind==='SUPPORT'?{support_pledge_id:id}:{resource_request_id:id};
  if(await d.resource_handovers.findFirst({where:{...where,status:{not:'CANCELLED'}},select:{id:true}}))fail('CONFLICT');
  const expected=lines(s);
  if(!expected.length||expected.some(i=>quantityToMillis(i.quantity_expected)<=0n||quantityToMillis(i.reserved)<quantityToMillis(i.quantity_expected)))fail('CONFLICT');
  const h=await d.resource_handovers.create({data:{...where,status:'PENDING',...(s.kind==='RESOURCE'&&{quantity:s.request.quantity})},select:statements});
  for(const {reserved:_,...line} of expected)await d.handover_items.create({data:{handover_id:h.id,...line}});
  await audit(d,u,h.id,'CREATE');
  await recordAidNotice(d,u.userId,u.userId===s.donor?s.receiver:s.donor,'AID_HANDOVER_CREATED');
  return descriptor(h);
 });
}
export function list(actor:CommunityActor,input:unknown,manager=false){
 const q=v.listQuery.parse(input),w=buildCommunityPageWindow(q);
 return tx(actor,async(d,u)=>{
  const scope=manager?await activeAreas(d,u):null;
  if(manager&&!scope?.length)fail('FORBIDDEN');
  if(!manager&&!u.principal.permissions.includes('handover.participate'))fail('FORBIDDEN');
  const sid=q.sourceId?BigInt(q.sourceId):undefined;
  const rows=await d.resource_handovers.findMany({where:{status:q.status,
    ...(w.beforeId!==null&&{id:{lt:w.beforeId}}),OR:[
     {support_pledge_id:sid,support_pledges:{organization_id:null,...(scope?{support_requests:{area_id:{in:scope}}}:
      {OR:[{pledger_id:u.userId},{support_requests:{requester_id:u.userId}}]})}},
     {resource_request_id:sid,resource_requests:{donation_resources:{organization_id:null,sponsor_id:null,...(scope&&{area_id:{in:scope}})},
      ...(scope?{}:{OR:[{requester_id:u.userId},{donation_resources:{donor_id:u.userId}}]})}},
    ]},select:statements,orderBy:{id:'desc'},take:w.take});
  const page=finishCommunityPage(rows,q,h=>h.id);return {...page,items:page.items.map(descriptor)};
 });
}
async function load(d:Tx,id:bigint,lock=false){
 if(lock)await d.$queryRaw`SELECT id FROM resource_handovers WHERE id=${id} FOR UPDATE`;
 const h=await row(d,id)??fail('NOT_FOUND');
 return {h,s:await source(d,...coordinates(h),lock)};
}
export function detail(actor:CommunityActor,id:bigint,view:'detail'|'receipt'|'history'|'appointments'='detail'){
 return tx(actor,async(d,u)=>{
  const {h,s}=await load(d,id);await canRead(d,u,s);
  if(view==='receipt'&&(h.status!=='COMPLETED'||!h.receipt_code||!h.finalized_at))fail('NOT_FOUND');
  if(view==='appointments')return {enabled:false,items:[]};
  if(view==='history'){
   const rows=await d.audit_logs.findMany({where:{entity_type:'HANDOVER',entity_id:id},orderBy:{id:'desc'},take:50,select:{id:true,action:true,created_at:true}});
   return rows.map(r=>({id:String(r.id),action:r.action,createdAt:r.created_at.toISOString()}));
  }
  const items=await d.handover_items.findMany({where:{handover_id:id},orderBy:{id:'asc'},select:{id:true,item_name:true,unit:true,
   quantity_expected:true,quantity_actual:true}});
  const confirmations=await d.handover_confirmations.findMany({where:{handover_id:id},
    select:{participant_role:true,decision:true,confirmed_at:true}});
  return {...descriptor(h),sourceRecordId:String(s.kind==='SUPPORT'?s.pledge.support_requests.id:s.request.donation_resources.id),role:side(u,s),appointmentsEnabled:false,items:items.map(i=>({id:String(i.id),name:i.item_name,
   unit:i.unit,expected:i.quantity_expected.toFixed(3),actual:i.quantity_actual?.toFixed(3)??null})),
   confirmations:confirmations.map(c=>({role:c.participant_role,decision:c.decision,confirmedAt:c.confirmed_at.toISOString()}))};
 });
}
export function cancel(actor:CommunityActor,id:bigint){
 return tx(actor,async(d,u)=>{
  const {h,s}=await load(d,id,true);assertWorkflow(s);
  if(!side(u,s))fail('FORBIDDEN');
  if(h.status!=='PENDING'||await d.handover_confirmations.count({where:{handover_id:id}}))fail('CONFLICT');
  if(await d.handover_appointments.count({where:{handover_id:id,status:{in:['PROPOSED','CONFIRMED']}}}))fail('CONFLICT');
  assertOne((await d.resource_handovers.updateMany({where:{id,status:'PENDING'},data:{status:'CANCELLED',updated_at:new Date()}})).count);
  await audit(d,u,id,'CANCEL');
  await recordAidNotice(d,u.userId,u.userId===s.donor?s.receiver:s.donor,'AID_HANDOVER_CANCELLED');
  return {id:String(id),status:'CANCELLED'};
 });
}
function amounts(total:string,reserved:string,delivered:string,actual:string){
 const a=quantityToMillis(actual),r=quantityToMillis(reserved)-a,b=quantityToMillis(delivered)+a;
 if(a<=0n||r<0n||r+b>quantityToMillis(total))return fail('CONFLICT');
 return {reserved:millisToQuantity(r),delivered:millisToQuantity(b)};
}
async function reconcile(d:Tx,u:User,s:Source,id:bigint,now:Date){
 const expected=lines(s);
 const stored=await d.handover_items.findMany({where:{handover_id:id},select:{id:true,support_pledge_item_id:true,resource_id:true,quantity_expected:true,quantity_actual:true}});
 if(!expected.length||stored.length!==expected.length)fail('CONFLICT');
 for(const line of expected){
  const exact=stored.find(i=>'support_pledge_item_id' in line?i.support_pledge_item_id===line.support_pledge_item_id:i.resource_id===line.resource_id);
  if(!exact||exact.quantity_actual!==null||exact.quantity_expected.toFixed(3)!==line.quantity_expected)return fail('CONFLICT');
  assertOne((await d.handover_items.updateMany({where:{id:exact.id,quantity_actual:null},data:{quantity_actual:line.quantity_expected,updated_at:now}})).count);
 }
 if(s.kind==='RESOURCE'){
  const r=s.request.donation_resources;
  const n=amounts(r.quantity_total.toFixed(3),r.quantity_reserved.toFixed(3),r.quantity_delivered.toFixed(3),s.request.quantity.toFixed(3));
  assertOne((await d.donation_resources.updateMany({where:{id:r.id,quantity_reserved:r.quantity_reserved,quantity_delivered:r.quantity_delivered,quantity_total:r.quantity_total,status:'AVAILABLE'},
   data:{quantity_reserved:n.reserved,quantity_delivered:n.delivered,updated_at:now}})).count);
  assertOne((await d.resource_requests.updateMany({where:{id:s.request.id,status:'APPROVED'},data:{status:'COMPLETED',updated_at:now}})).count);
  await d.resource_history.create({data:{resource_id:r.id,actor_id:u.userId,action:'HANDOVER_COMPLETED',quantity_delta:s.request.quantity,details:{handoverId:String(id)}}});
 }else{
  for(const line of s.pledge.support_pledge_items){
   const r=line.support_request_items;
   const n=amounts(r.quantity_needed.toFixed(3),r.quantity_reserved.toFixed(3),r.quantity_received.toFixed(3),line.quantity_pledged.toFixed(3));
   assertOne((await d.support_request_items.updateMany({where:{id:line.request_item_id,quantity_reserved:r.quantity_reserved,quantity_received:r.quantity_received,quantity_needed:r.quantity_needed},
    data:{quantity_reserved:n.reserved,quantity_received:n.delivered,updated_at:now}})).count);
  }
  assertOne((await d.support_pledges.updateMany({where:{id:s.pledge.id,status:'APPROVED'},data:{status:'COMPLETED',updated_at:now}})).count);
  // Closing the parent while other pledges remain pending is a separate workflow.
 }
}
export function confirm(actor:CommunityActor,id:bigint,input:unknown){
 const {decision}=v.confirmationBody.parse(input);
 return tx(actor,async(d,u)=>{
  const {h,s}=await load(d,id,true);assertWorkflow(s);
  const role=side(u,s)??fail('FORBIDDEN');
  if(h.status!=='PENDING'||!s.ready)fail('CONFLICT');
  await activeParties(d,s);
  const prior=await d.handover_confirmations.findMany({where:{handover_id:id},select:{participant_role:true,user_id:true,decision:true}});
  if(prior.some(c=>c.user_id===u.userId||c.participant_role===role))fail('CONFLICT');
  const otherRole=role==='DONOR'?'RECEIVER':'DONOR',other=role==='DONOR'?s.receiver:s.donor;
  if(prior.length>1||prior.some(c=>c.participant_role!==otherRole||c.user_id!==other||c.decision!=='CONFIRMED'))fail('CONFLICT');
  await d.handover_confirmations.create({data:{handover_id:id,user_id:u.userId,participant_role:role,decision}});
  const now=new Date();
  const completed=decision==='CONFIRMED'&&prior.length===1;
  const status=decision==='DISPUTED'?'DISPUTED':completed?'COMPLETED':'PENDING';
  if(completed)await reconcile(d,u,s,id,now);
  assertOne((await d.resource_handovers.updateMany({where:{id,status:'PENDING'},data:{status,updated_at:now,
   ...(decision==='CONFIRMED'&&(role==='DONOR'?{donor_confirmed_at:now}:{receiver_confirmed_at:now})),
   ...(completed&&{receipt_code:randomUUID(),finalized_at:now})}})).count);
  await audit(d,u,id,decision);
  if(completed)await audit(d,u,id,'FINALIZE');
  await recordAidNotice(d,u.userId,other,status==='PENDING'?'AID_HANDOVER_CONFIRMED':`AID_HANDOVER_${status}`);
  return {id:String(id),status};
 });
}
