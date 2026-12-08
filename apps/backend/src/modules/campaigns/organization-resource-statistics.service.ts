import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { profileTransaction } from '../organizations/profile.repository.js';
import { requireOrganizationResourceScope, organizationResourceSelection } from './organization-resource.repository.js';
import { MAX_STATISTICS_ROWS, organizationResourceStatisticsDto } from './organization-resource-statistics.dto.js';

// No client-provided organization facts, no mutation or per-campaign attribution.
export function getOrganizationResourceStatistics(actor:CommunityActor,organizationId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  await requireOrganizationResourceScope(tx,p,organizationId);
  const rows=await tx.donation_resources.findMany({where:{organization_id:organizationId,sponsor_id:null},
    select:{...organizationResourceSelection,unit:true},orderBy:{id:'desc'},take:MAX_STATISTICS_ROWS+1});
  if(rows.length>MAX_STATISTICS_ROWS)throw new CommunityError('CONFLICT');
  try{return organizationResourceStatisticsDto(rows,organizationId);}catch{throw new CommunityError('CONFLICT');}
 });
}
