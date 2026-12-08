import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import type {PrincipalFacts} from '../organizations/foundation.types.js';
import {CommunityError} from '../../errors/community.error.js';
import {profileTransaction} from '../organizations/profile.repository.js';
import {managedContext,managedCampaign} from './campaign.repository.js';
import {registrationContext} from './campaign-registration.repository.js';
import {CAMPAIGN_PROGRESS_WRITE_ENABLED,canReadCampaignProgress,eligibleForProgressEntry} from './campaign-progress.policy.js';
import {campaignProgressQuerySchema,campaignReportCreateSchema} from './campaign-progress.validator.js';
import {campaignProgressDto,type ProgressRow} from './campaign-progress.dto.js';
import {campaignReportPage,campaignReportRow,appendCampaignReport,auditCampaignReport} from './campaign-report.repository.js';

async function reportContext(tx:Prisma.TransactionClient,p:PrincipalFacts,organizationId:bigint,campaignId:bigint){
 const managed=await managedContext(tx,p,organizationId);
 const row=await managedCampaign(tx,organizationId,campaignId);
 const campaign={id:row.id,organizationId:row.organization_id,status:row.status,startsAt:row.starts_at,endsAt:row.ends_at};
 if(!canReadCampaignProgress(p,managed.o,managed.m,campaign))throw new CommunityError('NOT_FOUND');
 return {managed,row,campaign};
}
function dto(row:ProgressRow,campaignId:bigint){
 try{return campaignProgressDto(row,campaignId,'REPORT');}catch{throw new CommunityError('CONFLICT');}
}
export function listCampaignReports(actor:CommunityActor,organizationId:bigint,campaignId:bigint,input:unknown){
 const q=campaignProgressQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await reportContext(tx,p,organizationId,campaignId);
  const rows=await campaignReportPage(tx,campaignId,{...q,limit});
  const page=rows.slice(0,limit),hasMore=rows.length>limit;
  return {items:page.map(r=>dto(r,campaignId)),hasMore,nextCursor:hasMore?String(page[page.length-1]!.id):null};
 });
}
export function campaignReportDetail(actor:CommunityActor,organizationId:bigint,campaignId:bigint,reportId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  await reportContext(tx,p,organizationId,campaignId);
  const row=await campaignReportRow(tx,campaignId,reportId);
  if(!row)throw new CommunityError('NOT_FOUND');
  return dto(row,campaignId);
 });
}
export function createCampaignReport(actor:CommunityActor,organizationId:bigint,campaignId:bigint,input:unknown){
 const x=campaignReportCreateSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  if(!CAMPAIGN_PROGRESS_WRITE_ENABLED)throw new CommunityError('FORBIDDEN');
  const {managed,row}=await reportContext(tx,p,organizationId,campaignId);
  const ctx=await registrationContext(tx,{organization:managed.row,campaign:row});
  if(!ctx.areaAndCategoryEligible||!eligibleForProgressEntry('REPORT',p,ctx.organization,managed.m,ctx.campaign,ctx.organizationVerification,ctx.campaignVerification,ctx.now))throw new CommunityError('FORBIDDEN');
  const entry=await appendCampaignReport(tx,campaignId,p.userId,{version:1,kind:'REPORT',outcome:x.outcome});
  await auditCampaignReport(tx,p.userId,organizationId,campaignId,entry.id);
  return dto(entry,campaignId);
 });
}
