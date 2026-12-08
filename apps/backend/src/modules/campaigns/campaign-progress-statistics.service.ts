import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import { profileTransaction } from '../organizations/profile.repository.js';
import { managedContext, managedCampaign } from './campaign.repository.js';
import { canReadCampaignProgress } from './campaign-progress.policy.js';
import { campaignUpdateSelection } from './campaign-update.repository.js';
import { campaignReportSelection } from './campaign-report.repository.js';
import { campaignProgressStatisticsDto, MAX_PROGRESS_STATISTICS_ROWS } from './campaign-progress-statistics.dto.js';
export function getCampaignProgressStatistics(actor:CommunityActor,organizationId:bigint,campaignId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  const managed=await managedContext(tx,p,organizationId);
  const row=await managedCampaign(tx,organizationId,campaignId);
  const campaign={id:row.id,organizationId:row.organization_id,status:row.status,startsAt:row.starts_at,endsAt:row.ends_at};
  if(!canReadCampaignProgress(p,managed.o,managed.m,campaign))throw new CommunityError('NOT_FOUND');
  const members=await tx.campaign_members.groupBy({by:['status'],where:{campaign_id:campaignId},_count:{_all:true}});
  const updates=await tx.campaign_updates.findMany({where:{campaign_id:campaignId},select:campaignUpdateSelection,orderBy:[{created_at:'desc'},{id:'desc'}],take:MAX_PROGRESS_STATISTICS_ROWS+1});
  if(updates.length>MAX_PROGRESS_STATISTICS_ROWS)throw new CommunityError('CONFLICT');
  const reports=await tx.campaign_reports.findMany({where:{campaign_id:campaignId},select:campaignReportSelection,orderBy:[{created_at:'desc'},{id:'desc'}],take:MAX_PROGRESS_STATISTICS_ROWS+1});
  if(reports.length>MAX_PROGRESS_STATISTICS_ROWS)throw new CommunityError('CONFLICT');
  try{return campaignProgressStatisticsDto(row,organizationId,campaignId,members,updates,reports);}catch{throw new CommunityError('CONFLICT');}
 });
}
