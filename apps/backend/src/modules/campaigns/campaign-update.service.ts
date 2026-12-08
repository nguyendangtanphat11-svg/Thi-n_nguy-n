import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import type {PrincipalFacts} from '../organizations/foundation.types.js';
import {CommunityError} from '../../errors/community.error.js';
import {profileTransaction} from '../organizations/profile.repository.js';
import {managedContext,managedCampaign} from './campaign.repository.js';
import {registrationContext} from './campaign-registration.repository.js';
import {CAMPAIGN_PROGRESS_WRITE_ENABLED,canReadCampaignProgress,eligibleForProgressEntry} from './campaign-progress.policy.js';
import {campaignProgressQuerySchema,campaignUpdateCreateSchema} from './campaign-progress.validator.js';
import {campaignProgressDto,type ProgressRow} from './campaign-progress.dto.js';
import {campaignUpdatePage,campaignUpdateRow,appendCampaignUpdate,auditCampaignUpdate} from './campaign-update.repository.js';

async function updateContext(tx:Prisma.TransactionClient,p:PrincipalFacts,organizationId:bigint,campaignId:bigint){
 const managed=await managedContext(tx,p,organizationId);
 const row=await managedCampaign(tx,organizationId,campaignId);
 const campaign={id:row.id,organizationId:row.organization_id,status:row.status,startsAt:row.starts_at,endsAt:row.ends_at};
 if(!canReadCampaignProgress(p,managed.o,managed.m,campaign))throw new CommunityError('NOT_FOUND');
 return {managed,row,campaign};
}
function dto(row:ProgressRow,campaignId:bigint){
 try{return campaignProgressDto(row,campaignId,'UPDATE');}catch{throw new CommunityError('CONFLICT');}
}
export function listCampaignUpdates(actor:CommunityActor,organizationId:bigint,campaignId:bigint,input:unknown){
 const q=campaignProgressQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await updateContext(tx,p,organizationId,campaignId);
  const rows=await campaignUpdatePage(tx,campaignId,{...q,limit});
  const page=rows.slice(0,limit),hasMore=rows.length>limit;
  return {items:page.map(r=>dto(r,campaignId)),hasMore,nextCursor:hasMore?String(page[page.length-1]!.id):null};
 });
}
export function campaignUpdateDetail(actor:CommunityActor,organizationId:bigint,campaignId:bigint,updateId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  await updateContext(tx,p,organizationId,campaignId);
  const row=await campaignUpdateRow(tx,campaignId,updateId);
  if(!row)throw new CommunityError('NOT_FOUND');
  return dto(row,campaignId);
 });
}
export function createCampaignUpdate(actor:CommunityActor,organizationId:bigint,campaignId:bigint,input:unknown){
 const x=campaignUpdateCreateSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  if(!CAMPAIGN_PROGRESS_WRITE_ENABLED)throw new CommunityError('FORBIDDEN');
  const {managed,row}=await updateContext(tx,p,organizationId,campaignId);
  const ctx=await registrationContext(tx,{organization:managed.row,campaign:row});
  if(!ctx.areaAndCategoryEligible||!eligibleForProgressEntry('UPDATE',p,ctx.organization,managed.m,ctx.campaign,ctx.organizationVerification,ctx.campaignVerification,ctx.now))throw new CommunityError('FORBIDDEN');
  const entry=await appendCampaignUpdate(tx,campaignId,p.userId,{version:1,kind:'UPDATE',milestone:x.milestone});
  await auditCampaignUpdate(tx,p.userId,organizationId,campaignId,entry.id);
  return dto(entry,campaignId);
 });
}
