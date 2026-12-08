import { CAMPAIGN_MEMBER_STATUSES, CAMPAIGN_STATUSES } from './campaign.constants.js';
import { campaignProgressDto, UPDATE_MILESTONES, REPORT_OUTCOMES, type ProgressRow } from './campaign-progress.dto.js';
import type { ProgressKind } from './campaign-progress.policy.js';
export const MAX_PROGRESS_STATISTICS_ROWS = 2000;
export interface MemberStatusCount { status:string; _count:{_all:number}; }
function counts<K extends string>(keys:readonly K[]):Record<K,number> {
 return Object.fromEntries(keys.map(k=>[k,0])) as Record<K,number>;
}
function entryStats(rows:readonly ProgressRow[],campaignId:bigint,kind:ProgressKind){
 if(rows.length>MAX_PROGRESS_STATISTICS_ROWS)throw new Error('Statistics limit exceeded');
 const milestones=counts(UPDATE_MILESTONES),outcomes=counts(REPORT_OUTCOMES);
 const seen=new Set<bigint>();
 let unavailable=0,latest:ReturnType<typeof campaignProgressDto>|null=null;
 for(const row of rows){
  if(seen.has(row.id))throw new Error('Duplicate progress row');
  seen.add(row.id);
  const dto=campaignProgressDto(row,campaignId,kind);
  if(dto.entry?.kind==='UPDATE')milestones[dto.entry.milestone]++;
  else if(dto.entry?.kind==='REPORT')outcomes[dto.entry.outcome]++;
  else unavailable++;
  if(!latest||dto.createdAt>latest.createdAt||(dto.createdAt===latest.createdAt&&BigInt(dto.id)>BigInt(latest.id)))latest=dto;
 }
 return {total:rows.length,unavailable,milestones,outcomes,latest};
}
export function campaignProgressStatisticsDto(campaign:{id:bigint;organization_id:bigint;status:string},organizationId:bigint,campaignId:bigint,members:readonly MemberStatusCount[],updates:readonly ProgressRow[],reports:readonly ProgressRow[]){
 if(organizationId<=0n||campaignId<=0n||campaign.id!==campaignId||campaign.organization_id!==organizationId||!CAMPAIGN_STATUSES.some(s=>s===campaign.status))throw new Error('Invalid campaign scope or status');
 const byStatus=counts(CAMPAIGN_MEMBER_STATUSES);let total=0,unknown=0;
 const seen=new Set<string>();
 for(const row of members){
  const n=row._count._all;
  if(seen.has(row.status)||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(total+n))throw new Error('Invalid member counts');
  seen.add(row.status);total+=n;
  const key=CAMPAIGN_MEMBER_STATUSES.find(s=>s===row.status);
  if(key)byStatus[key]+=n;else unknown+=n;
 }
 const u=entryStats(updates,campaignId,'UPDATE'),r=entryStats(reports,campaignId,'REPORT');
 return {organizationId:String(organizationId),campaignId:String(campaignId),campaignStatus:campaign.status,
  registrations:{total,byStatus,unknown},
  updates:{total:u.total,unavailable:u.unavailable,byMilestone:u.milestones,latest:u.latest},
  reports:{total:r.total,unavailable:r.unavailable,byOutcome:r.outcomes,latest:r.latest,assessmentSource:'SELF_REPORTED' as const}};
}
