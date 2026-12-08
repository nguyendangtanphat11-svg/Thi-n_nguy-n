import type { Prisma } from '../../generated/prisma/client.js';
import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import { profileTransaction } from './profile.repository.js';
import { coordinationSummaryQuerySchema } from './coordination.validator.js';
import { requireCoordinationScope, coordinationCounts } from './coordination.repository.js';
import { canReadOperationalCoordination } from './coordination.policy.js';
import { CAMPAIGN_STATUSES } from './foundation.constants.js';
import { coordinationDashboardDto, type DashboardOperationalCounts } from './coordination-dashboard.dto.js';

// Same disjoint task scopes as coordinationVolunteerPage; no support-linked tasks.
async function operationalCounts(tx: Prisma.TransactionClient, orgId: bigint): Promise<DashboardOperationalCounts> {
  const organizationTasks = await tx.volunteer_tasks.count({where:{organization_id:orgId,campaign_id:null,support_request_id:null}});
  const campaignTasks = await tx.volunteer_tasks.count({where:{
    campaign_id:{not:null}, support_request_id:null,
    campaigns:{is:{organization_id:orgId,status:{in:[...CAMPAIGN_STATUSES]}}},
    OR:[{organization_id:null},{organization_id:orgId}],
  }});
  const resourceRecords = await tx.donation_resources.count({where:{organization_id:orgId,sponsor_id:null}});
  return {organizationTasks,campaignTasks,resourceRecords};
}
export function getOrganizationCoordinationDashboard(actor:CommunityActor,orgId:bigint,input:unknown={}) {
  coordinationSummaryQuerySchema.parse(input);
  return profileTransaction(actor,async(tx,p)=>{
    const scope=await requireCoordinationScope(tx,p,orgId);
    const {members,campaigns}=await coordinationCounts(tx,orgId);
    const updates=await tx.campaign_updates.count({where:{campaigns:{is:{organization_id:orgId}}}});
    const reports=await tx.campaign_reports.count({where:{campaigns:{is:{organization_id:orgId}}}});
    let operational:DashboardOperationalCounts|null=null;
    if(scope.o.status==='APPROVED'){
      const row=await tx.organization_verifications.findFirst({where:{organization_id:orgId},orderBy:{id:'desc'},select:{status:true,reviewed_at:true,expires_at:true}});
      const v=row?{status:row.status,reviewedAt:row.reviewed_at,expiresAt:row.expires_at}:null;
      if(canReadOperationalCoordination(p,scope.o,scope.m,v,new Date())) operational=await operationalCounts(tx,orgId);
    }
    try{return coordinationDashboardDto(orgId,members,campaigns,updates,reports,operational);}
    catch{throw new CommunityError('CONFLICT');}
  });
}
