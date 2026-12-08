import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import type {PrincipalFacts} from '../organizations/foundation.types.js';
import {CommunityError} from '../../errors/community.error.js';
import {profileTransaction} from '../organizations/profile.repository.js';
import {managedContext,managedCampaign} from './campaign.repository.js';
import {registrationContext} from './campaign-registration.repository.js';
import {latestVerification} from '../organizations/verification.repository.js';
import {latestCampaignVerification} from './campaign-verification.repository.js';
import {MAX_PROGRESS_STATISTICS_ROWS} from './campaign-progress-statistics.dto.js';
import {campaignProgressWriteEnabled,canReadCampaignProgress,eligibleForProgressEntry} from './campaign-progress.policy.js';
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
  if(!campaignProgressWriteEnabled())throw new CommunityError('FORBIDDEN');
  const {managed,row}=await updateContext(tx,p,organizationId,campaignId);
  const ctx=await registrationContext(tx,{organization:managed.row,campaign:row});

  if(process.env.NODE_ENV==='production'){

   const officialOrg=await latestVerification(tx,organizationId);
   const officialCampaign=await latestCampaignVerification(tx,campaignId);

   if(
    officialOrg?.review_note!=='PRODUCTION_INDEPENDENT_REVIEW'||
    officialCampaign?.review_note!=='ORGANIZATION_DIRECT_PRODUCTION'
   ){
    throw new CommunityError('FORBIDDEN');
   }

  }
  if(!ctx.areaAndCategoryEligible||!eligibleForProgressEntry('UPDATE',p,ctx.organization,managed.m,ctx.campaign,ctx.organizationVerification,ctx.campaignVerification,ctx.now))throw new CommunityError('FORBIDDEN');
  // The organization lock serializes all official appends.
  const total=await tx.campaign_updates.count({
   where:{campaign_id:campaignId}
  });

  if(total>=MAX_PROGRESS_STATISTICS_ROWS){
   throw new CommunityError('CONFLICT');
  }

  if(!campaignProgressWriteEnabled()){
   throw new CommunityError('FORBIDDEN');
  }

  const entry=await appendCampaignUpdate(tx,campaignId,p.userId,{version:1,kind:'UPDATE',milestone:x.milestone});
  await auditCampaignUpdate(tx,p.userId,organizationId,campaignId,entry.id);
  return dto(entry,campaignId);
 });
}
