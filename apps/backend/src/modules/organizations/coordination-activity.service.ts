import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import { profileTransaction } from './profile.repository.js';
import { requireCoordinationScope, requireOperationalCoordinationScope } from './coordination.repository.js';
import { coordinationCampaignQuerySchema, coordinationTaskQuerySchema } from './coordination-activity.validator.js';
import { coordinationCampaignPage, coordinationVolunteerPage, requireCoordinationCampaign } from './coordination-activity.repository.js';
import { coordinationCampaignDto, coordinationTaskDto } from './coordination.dto.js';

function page<R extends {id:bigint},T>(rows:readonly R[],limit:number,beforeId:bigint|string|undefined,map:(r:R)=>T){
 try{
  if(rows.length>limit+1)throw Error('Unexpected page size');
  let prev=beforeId===undefined?null:BigInt(beforeId);
  const mapped=rows.map(r=>{if(prev!==null&&r.id>=prev)throw Error('Invalid cursor order');prev=r.id;return map(r);});
  const hasMore=rows.length>limit;
  return {items:mapped.slice(0,limit),hasMore,nextCursor:hasMore?String(rows[limit-1]!.id):null};
 }catch{throw new CommunityError('CONFLICT');}
}
export function listCoordinationCampaigns(actor:CommunityActor,orgId:bigint,input:unknown){
 const q=coordinationCampaignQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await requireCoordinationScope(tx,p,orgId);
  const rows=await coordinationCampaignPage(tx,orgId,{...q,limit});
  return page(rows,limit,q.beforeId,r=>{if(q.status!==undefined&&r.status!==q.status)throw Error('Invalid status');return coordinationCampaignDto(orgId,r);});
 });
}
export function listCoordinationVolunteerTasks(actor:CommunityActor,orgId:bigint,input:unknown){
 const q=coordinationTaskQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await requireOperationalCoordinationScope(tx,p,orgId);
  const campaign=q.campaignId===undefined?null:await requireCoordinationCampaign(tx,orgId,q.campaignId);
  const rows=await coordinationVolunteerPage(tx,orgId,{...q,limit});
  return page(rows,limit,q.beforeId,r=>{if(campaign&&r.campaign_id!==campaign.id)throw Error('Invalid campaign filter');return {...coordinationTaskDto(orgId,r,r.campaigns),title:r.title,status:r.status,startsAt:r.starts_at?.toISOString()??null,endsAt:r.ends_at?.toISOString()??null};});
 });
}
