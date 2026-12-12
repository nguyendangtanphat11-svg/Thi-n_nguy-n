import {volunteerProductionEnabled} from './production.config.js';
import {recordAidNotice} from '../mutual-aid/notice.js';
﻿import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {requireCommunityActionIdentity,requireCommunityActionSession} from '../community/community-action-session.repository.js';
import type {CommunityActor} from '../community/community.types.js';
import type {Prisma} from '../../generated/prisma/client.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import * as v from './validator.js';

export const db=getPrismaClient;
type Tx=Prisma.TransactionClient;
type User=ReturnType<typeof requireCommunityActionIdentity>;
const fail=(code:'NOT_FOUND'|'FORBIDDEN'|'CONFLICT'|'INVALID_REQUEST_BODY'):never=>{throw new CommunityError(code);};
const check=(count:number)=>{if(count!==1)fail('CONFLICT');};
// Exact preset whitelist excludes previously stored free-form or organization tasks.
const safe={campaign_id:null,organization_id:null,support_request_id:{not:null},title:{in:[...v.onlineActivities]},description:null} satisfies Prisma.volunteer_tasksWhereInput;
const eligibleSource={status:'APPROVED',administrative_areas:{is_active:true}};
const taskPick={id:true,created_at:true,title:true,capacity:true,starts_at:true,ends_at:true,status:true} as const;
function dto(r:Prisma.volunteer_tasksGetPayload<{select:typeof taskPick}>,used:number){
 return {id:String(r.id),title:r.title,capacity:r.capacity,available:Math.max(0,r.capacity-used),status:r.status,
  createdAt:r.created_at.toISOString(),startsAt:r.starts_at?.toISOString()??null,endsAt:r.ends_at?.toISOString()??null};
}
function paged(input:unknown){
 const q=v.query.parse(input),w=buildCommunityPageWindow(q);
 return {q,w,cursor:w.beforeId===null?{}:{id:{lt:w.beforeId}}};
}
async function tx<T>(actor:CommunityActor,work:(d:Tx,u:User)=>Promise<T>){
 const production = process.env.NODE_ENV === 'production';

 try {
   if (production && !volunteerProductionEnabled()) {
     throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
   }

   return await db().$transaction(async d => {
     const fresh = await requireCommunityActionSession(d, actor);
     const identity = requireCommunityActionIdentity(fresh);

     const result = await work(d, identity);

     if (production) {
       const final = requireCommunityActionIdentity(
         await requireCommunityActionSession(d, fresh)
       );

       if (final.userId !== identity.userId) {
         throw new CommunityError('FORBIDDEN');
       }

       if (!volunteerProductionEnabled()) {
         throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
       }
     }

     return result;
   }, {
     isolationLevel: production
       ? 'ReadCommitted'
       : 'Serializable'
   });
 }
 catch(e){throw mapInteractionDatabaseError(e);}
}
async function audit(d:Tx,u:User,type:string,id:bigint,action:string){
 await d.audit_logs.create({data:{actor_id:u.userId,entity_type:type,entity_id:id,action:'VOLUNTEER_'+action},select:{id:true}});
}
async function areas(d:Tx,u:User){
 if(!u.principal.user.roles.includes('ADMIN')||!u.principal.mfaVerifiedAt||!u.principal.permissions.includes('coordination.assign'))fail('FORBIDDEN');
 const now=new Date();
 return (await d.area_coordinators.findMany({where:{user_id:u.userId,status:'ACTIVE',starts_at:{lte:now},
  OR:[{expires_at:null},{expires_at:{gt:now}}],administrative_areas:{is_active:true}},select:{area_id:true}})).map(a=>a.area_id);
}
async function own(d:Tx,u:User){
 const p=await d.volunteer_profiles.findUnique({where:{user_id:u.userId},select:{id:true,status:true,area_id:true}});
 return p??fail('NOT_FOUND');
}
async function task(d:Tx,id:bigint,lock=false){
 if(lock)await d.$queryRaw`SELECT id FROM volunteer_tasks WHERE id=${id} FOR UPDATE`;
 return await d.volunteer_tasks.findFirst({where:{id,...safe},select:{...taskPick,created_by:true,support_request_id:true,
   support_requests:{select:{area_id:true,status:true}}}})??fail('NOT_FOUND');
}
async function scoped(d:Tx,u:User,t:Awaited<ReturnType<typeof task>>){
 const a=t.support_requests?.area_id;
 if(a==null||!(await areas(d,u)).includes(a))fail('FORBIDDEN');
}
const used=(d:Tx,id:bigint)=>d.volunteer_registrations.count({where:{task_id:id,status:{in:['APPROVED','COMPLETED']}}});
function open(t:Awaited<ReturnType<typeof task>>){
 if(t.status!=='OPEN'||t.support_requests?.status!=='APPROVED'||!t.starts_at||t.starts_at<=new Date())fail('CONFLICT');
}
export async function skills(input:unknown){
 const {q,w,cursor}=paged(input);
 const rows=await db().skills.findMany({where:{...cursor,is_active:true,...(q.q&&{name:{contains:q.q}})},select:{id:true,name:true},orderBy:{id:'desc'},take:w.take});
 const page=finishCommunityPage(rows,q,x=>x.id);return {...page,items:page.items.map(x=>({id:String(x.id),name:x.name}))};
}
export function profile(actor:CommunityActor,input?:unknown,create=false){
 const fields=input===undefined?null:v.profile.parse(input);
 return tx(actor,async(d,u)=>{
  if(fields){
   const area=BigInt(fields.areaId);
   if(!await d.administrative_areas.findFirst({where:{id:area,is_active:true},select:{id:true}}))fail('NOT_FOUND');
   const row=create?await d.volunteer_profiles.create({data:{user_id:u.userId,area_id:area,status:'ACTIVE'}}):
    await d.volunteer_profiles.update({where:{user_id:u.userId},data:{area_id:area,updated_at:new Date()}});
   await audit(d,u,'VOLUNTEER_PROFILE',row.id,create?'PROFILE_CREATE':'PROFILE_EDIT');
  }
  const row=await own(d,u);
  const entries=await d.volunteer_skills.findMany({where:{volunteer_id:row.id,skills:{is_active:true}},take:50,select:{skills:{select:{id:true,name:true}}}});
  return {id:String(row.id),status:row.status,areaId:row.area_id?.toString()??null,skills:entries.map(({skills:s})=>({id:String(s.id),name:s.name}))};
 });
}
export function toggleProfile(actor:CommunityActor,active:boolean){
 return tx(actor,async(d,u)=>{
  const p=await own(d,u);
  const status=active?'ACTIVE':'INACTIVE';
  check((await d.volunteer_profiles.updateMany({where:{id:p.id,status:active?'INACTIVE':'ACTIVE'},data:{status,updated_at:new Date()}})).count);
  await audit(d,u,'VOLUNTEER_PROFILE',p.id,status);return {status};
 });
}
export function changeSkill(actor:CommunityActor,input:unknown,remove=false){
 const skillId=BigInt(v.skill.parse(input).skillId);
 return tx(actor,async(d,u)=>{
  const p=await own(d,u);
  if(remove)check((await d.volunteer_skills.deleteMany({where:{volunteer_id:p.id,skill_id:skillId}})).count);
  else{
   if(!await d.skills.findFirst({where:{id:skillId,is_active:true},select:{id:true}}))fail('NOT_FOUND');
   if(await d.volunteer_skills.count({where:{volunteer_id:p.id}})>=50)fail('CONFLICT');
   await d.volunteer_skills.create({data:{volunteer_id:p.id,skill_id:skillId}});
  }
  await audit(d,u,'VOLUNTEER_PROFILE',p.id,remove?'SKILL_REMOVE':'SKILL_ADD');return {id:String(skillId)};
 });
}
export async function tasks(input:unknown,actor?:CommunityActor,mineOnly=false){
 if(mineOnly&&!actor)fail('FORBIDDEN');
 const {q,w,cursor}=paged(input);
 const read=async(d:Tx,u?:User)=>{
  const scope=u?await areas(d,u):undefined;
  const rows=await d.volunteer_tasks.findMany({where:{...safe,...cursor,status:u?q.status:'OPEN',
   ...(mineOnly&&u?{created_by:u.userId}:{}),
   ...(!u||q.status==='OPEN'?{starts_at:{gt:new Date()}}:{}),...(q.q&&{AND:[{title:{contains:q.q}}]}),
   support_requests:{...eligibleSource,area_id:{...(scope&&{in:scope}),...(q.areaId&&{equals:BigInt(q.areaId)})}}},
   select:{...taskPick,support_requests:{select:{area_id:true}},_count:{select:{volunteer_registrations:{where:{status:{in:['APPROVED','COMPLETED']}}}}}},orderBy:{id:'desc'},take:w.take});
  const page=finishCommunityPage(rows,q,x=>x.id);
  return {...page,items:page.items.map(x=>({...dto(x,x._count.volunteer_registrations),areaId:x.support_requests?.area_id?.toString()??null}))};
 };
 return actor?tx(actor,read):read(db());
}
export async function publicTask(id:bigint){
 const data=await task(db(),id);
 open(data);
 return {...dto(data,await used(db(),id)),areaId:data.support_requests?.area_id?.toString()??null};
}
export function saveTask(actor:CommunityActor,input:unknown,id?:bigint){
 const x=v.task.parse(input);
 return tx(actor,async(d,u)=>{
  const support=await d.support_requests.findFirst({where:{id:BigInt(x.supportId),...eligibleSource},select:{id:true,area_id:true}});
  if(!support||support.area_id===null)return fail('NOT_FOUND');
  if(!(await areas(d,u)).includes(support.area_id))fail('FORBIDDEN');
  if(Date.parse(x.startsAt)<=Date.now())fail('INVALID_REQUEST_BODY');
  const data={title:x.activity,capacity:x.capacity,starts_at:new Date(x.startsAt),ends_at:new Date(x.endsAt)};
  if(id!==undefined){
   const old=await task(d,id,true);await scoped(d,u,old);
   if(old.support_request_id!==support.id||!['OPEN','CLOSED'].includes(old.status)||
     await d.volunteer_registrations.count({where:{task_id:id}})>0)fail('CONFLICT');
   check((await d.volunteer_tasks.updateMany({where:{id,status:old.status},data:{...data,updated_at:new Date()}})).count);
   await audit(d,u,'VOLUNTEER_TASK',id,'TASK_EDIT');
   return dto(await task(d,id),0);
  }
  const row=await d.volunteer_tasks.create({data:{...data,support_request_id:support.id,created_by:u.userId,status:'OPEN'},select:taskPick});
  await audit(d,u,'VOLUNTEER_TASK',row.id,'TASK_CREATE');return dto(row,0);
 });
}
export function transition(actor:CommunityActor,id:bigint,input:unknown){
 const {status}=v.taskAction.parse(input);
 return tx(actor,async(d,u)=>{
  const t=await task(d,id,true);await scoped(d,u,t);
  const allowed=t.status==='OPEN'?['CLOSED','CANCELLED']:t.status==='CLOSED'?['OPEN','CANCELLED','COMPLETED']:[];
  if(!allowed.includes(status))fail('CONFLICT');
  if(status==='OPEN')open({...t,status:'OPEN'});
  if(status==='CANCELLED'&&await used(d,id))fail('CONFLICT');
  if(['COMPLETED','CANCELLED'].includes(status)&&await d.volunteer_registrations.count({where:{task_id:id,status:{in:['PENDING','APPROVED']}}}))fail('CONFLICT');
  check((await d.volunteer_tasks.updateMany({where:{id,status:t.status},data:{status,updated_at:new Date()}})).count);
  await audit(d,u,'VOLUNTEER_TASK',id,status);return {id:String(id),status};
 });
}
export function register(actor:CommunityActor,id:bigint){
 return tx(actor,async(d,u)=>{
  const t=await task(d,id,true);open(t);
  if(t.created_by===u.userId)fail('FORBIDDEN');
  const p=await own(d,u);
  if(p.status!=='ACTIVE'||await used(d,id)>=t.capacity)fail('CONFLICT');
  if(await d.volunteer_registrations.count({where:{task_id:id,volunteer_id:p.id}}))fail('CONFLICT');
  const r=await d.volunteer_registrations.create({data:{task_id:id,volunteer_id:p.id,status:'PENDING'}});
  await audit(d,u,'VOLUNTEER_REGISTRATION',r.id,'REGISTER');
  if(t.created_by!==null)await recordAidNotice(d,u.userId,t.created_by,'AID_VOLUNTEER_REGISTERED');
  return {id:String(r.id),status:r.status};
 });
}
const registrationDto=(r:{id:bigint;task_id:bigint;status:string})=>({id:String(r.id),taskId:String(r.task_id),status:r.status});
export function registrations(actor:CommunityActor,input:unknown,taskId?:bigint){
 const q=v.registrationQuery.parse(input),w=buildCommunityPageWindow(q);
 const cursor=w.beforeId===null?{}:{id:{lt:w.beforeId}};
 return tx(actor,async(d,u)=>{
  if(taskId!==undefined)await scoped(d,u,await task(d,taskId));
  const rows=await d.volunteer_registrations.findMany({where:{...cursor,volunteer_tasks:safe,
    ...(q.status?{status:q.status}:{}),
    ...(taskId===undefined?{volunteer_profiles:{user_id:u.userId}}:{task_id:taskId})},
    select:{id:true,task_id:true,status:true,created_at:true,volunteer_tasks:{select:{title:true}}},orderBy:{id:'desc'},take:w.take});
  const page=finishCommunityPage(rows,q,x=>x.id);
  return {...page,items:page.items.map(r=>({...registrationDto(r),title:r.volunteer_tasks.title,createdAt:r.created_at.toISOString()}))};
 });
}
async function registration(d:Tx,id:bigint){
 return await d.volunteer_registrations.findUnique({where:{id},include:{volunteer_profiles:{select:{user_id:true,status:true,users:{select:{status:true,deleted_at:true}}}}}})??fail('NOT_FOUND');
}
export function registrationAction(actor:CommunityActor,id:bigint,input?:unknown,cancel=false){
 const next=cancel?'CANCELLED':input===undefined?null:v.review.parse(input).status;
 return tx(actor,async(d,u)=>{
  let r=await registration(d,id);
   const t=await task(d,r.task_id,next!==null);

   if(next!==null && process.env.NODE_ENV==='production'){
     r=await registration(d,id);
     if(r.task_id!==t.id)fail('CONFLICT');
   }
  if(cancel||next===null){
   if(r.volunteer_profiles.user_id!==u.userId)fail('NOT_FOUND');
   if(next===null)return registrationDto(r);
   if(!['PENDING','APPROVED'].includes(r.status)||!t.starts_at||t.starts_at<=new Date())fail('CONFLICT');
  }else{
   await scoped(d,u,t);
   if(r.volunteer_profiles.user_id===u.userId)fail('FORBIDDEN');
   if(next==='COMPLETED'){
    if(r.status!=='APPROVED'||t.status!=='CLOSED'||!t.starts_at||t.starts_at>new Date())fail('CONFLICT');
   }else if(r.status!=='PENDING')fail('CONFLICT');
   if(next==='APPROVED'){
    open(t);
    const p=r.volunteer_profiles;
    if(p.status!=='ACTIVE'||p.users.status!=='ACTIVE'||p.users.deleted_at!==null||await used(d,t.id)>=t.capacity)fail('CONFLICT');
   }
  }
  check((await d.volunteer_registrations.updateMany({where:{id,status:r.status},data:{status:next,...(!cancel&&{reviewed_by:u.userId})}})).count);
  await audit(d,u,'VOLUNTEER_REGISTRATION',id,next);
  const recipient=cancel?t.created_by:r.volunteer_profiles.user_id;
  if(recipient!==null)await recordAidNotice(d,u.userId,recipient,`AID_VOLUNTEER_${next}`);
  return {...registrationDto(r),status:next};
 });
}
export function updates(actor:CommunityActor,id:bigint,input?:unknown){
 const payload=input===undefined?null:v.update.parse(input);
 return tx(actor,async(d,u)=>{
  const r=await registration(d,id),t=await task(d,r.task_id,payload!==null);
  if(r.volunteer_profiles.user_id!==u.userId)await scoped(d,u,t);
  if(payload){
   if(r.status!=='APPROVED'||!['OPEN','CLOSED'].includes(t.status)||!t.starts_at||t.starts_at>new Date()||!t.ends_at||t.ends_at<=new Date())fail('CONFLICT');
   const row=await d.volunteer_task_updates.create({data:{registration_id:id,author_id:u.userId,content:payload.milestone}});
   await audit(d,u,'VOLUNTEER_REGISTRATION',id,'UPDATE');
   const recipient=r.volunteer_profiles.user_id===u.userId?t.created_by:r.volunteer_profiles.user_id;
   if(recipient!==null)await recordAidNotice(d,u.userId,recipient,'AID_VOLUNTEER_PROGRESS');
   return {id:String(row.id)};
  }
  const rows=await d.volunteer_task_updates.findMany({where:{registration_id:id,content:{in:[...v.update.shape.milestone.options]}},orderBy:{id:'desc'},take:50,select:{id:true,content:true,created_at:true}});
  return rows.map(r=>({id:String(r.id),milestone:r.content,createdAt:r.created_at.toISOString()}));
 });
}



export function options(actor:CommunityActor) {
 return tx(actor,async(d,u)=>{
  const ids=await areas(d,u);
  const sources=await d.support_requests.findMany({where:{...eligibleSource,area_id:{in:ids}},
   select:{id:true,area_id:true},orderBy:{id:'desc'},take:100});
  return {activities:v.onlineActivities,sources:sources.map(r=>({id:String(r.id),areaId:String(r.area_id)}))};
 });
}

export function summary(actor:CommunityActor) {
 return tx(actor,async(d,u)=>{
  const ids=await areas(d,u),now=new Date();
  const where={...safe,support_requests:{...eligibleSource,area_id:{in:ids}}};
  const [total,openCount,running,completed,pending,openTasks]=await Promise.all([
   d.volunteer_tasks.count({where}),
   d.volunteer_tasks.count({where:{...where,status:'OPEN',starts_at:{gt:now}}}),
   d.volunteer_tasks.count({where:{...where,status:{in:['OPEN','CLOSED']},starts_at:{lte:now},ends_at:{gt:now}}}),
   d.volunteer_tasks.count({where:{...where,status:'COMPLETED'}}),
   d.volunteer_registrations.count({where:{status:'PENDING',volunteer_tasks:where}}),
   d.volunteer_tasks.findMany({where:{...where,status:'OPEN',starts_at:{gt:now}},select:{capacity:true,
    _count:{select:{volunteer_registrations:{where:{status:{in:['APPROVED','COMPLETED']}}}}}}}),
  ]);
  return {total,open:openCount,running,completed,pending,seats:openTasks.reduce((n,t)=>n+Math.max(0,t.capacity-t._count.volunteer_registrations),0)};
 });
}
export function managedDetail(actor:CommunityActor,id:bigint) {
 return tx(actor,async(d,u)=>{
  const t=await task(d,id);await scoped(d,u,t);
  return {...dto(t,await used(d,id)),supportId:String(t.support_request_id)};
 });
}
