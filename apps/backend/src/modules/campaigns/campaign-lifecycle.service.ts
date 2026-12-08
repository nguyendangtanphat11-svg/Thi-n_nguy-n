import {recordOrganizationCampaignStarted} from '../notifications/organization-notification.service.js';

import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {profileTransaction,lockOrganization,assertOne} from '../organizations/profile.repository.js';
import {latestVerification} from '../organizations/verification.repository.js';
import {managedContext,managedCampaign} from './campaign.repository.js';
import {latestCampaignVerification} from './campaign-verification.repository.js';
import {canReadCampaignReviewQueue} from './campaign-verification.policy.js';
import {isCampaignCategoryEligible} from './campaign.policy.js';
import {campaignDraftDto} from './campaign.dto.js';
import {campaignLifecycleSchema} from './campaign-lifecycle.validator.js';
import {lifecycleTarget} from './campaign-lifecycle.policy.js';
import type {MembershipFacts} from '../organizations/foundation.types.js';

// All mutations acquire the same organization lock as draft edits and verification.
// Future registration/task mutations must honor the same lock and lifecycle status.
// No public routes or automatic state changes in this task.
export function changeCampaignLifecycle(actor:CommunityActor,orgId:bigint,id:bigint,input:unknown){
 const x=campaignLifecycleSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  let org:Awaited<ReturnType<typeof lockOrganization>>;
  let member:MembershipFacts|null=null;
  if(x.action==='SUSPEND'){
   if(!canReadCampaignReviewQueue(p))throw new CommunityError('FORBIDDEN');
   org=await lockOrganization(tx,orgId);
  }else{
   const ctx=await managedContext(tx,p,orgId);org=ctx.row;member=ctx.m;
  }
  const row=await managedCampaign(tx,orgId,id);
  if(row.updated_at.toISOString()!==x.expectedUpdatedAt)throw new CommunityError('CONFLICT');
  const v=await latestCampaignVerification(tx,id);
  const ov=await latestVerification(tx,orgId);
  // Conservative: any nonterminal or unknown dependent status blocks closure.
  const registrations=await tx.campaign_members.findFirst({where:{campaign_id:id,status:{notIn:['REJECTED','CANCELLED','REMOVED']}},select:{id:true}});
  const tasks=await tx.volunteer_tasks.findFirst({where:{campaign_id:id,status:{notIn:['COMPLETED','CANCELLED','REJECTED']}},select:{id:true}});
  const area=row.area_id!==null&&row.area_id===org.area_id?await tx.administrative_areas.findFirst({where:{id:row.area_id,is_active:true},select:{id:true}}):null;
  const category=await tx.campaign_categories.findUnique({where:{id:row.category_id},select:{name:true,is_active:true}});
  const target=lifecycleTarget(x.action,p,{id:org.id,createdBy:org.created_by,status:org.status},member,{
   status:row.status,startsAt:row.starts_at,endsAt:row.ends_at,now:new Date(),latestVerificationStatus:v?.status??null,
   hasOpenDependencies:!!registrations||!!tasks,areaAndCategoryEligible:!!area&&isCampaignCategoryEligible(category),
   organizationVerification:ov?{status:ov.status,reviewedAt:ov.reviewed_at,expiresAt:ov.expires_at}:null,
   campaignVerification:v?{status:v.status,reviewedAt:v.reviewed_at,expiresAt:v.expires_at}:null,
  });
  if(!target)throw new CommunityError('CONFLICT');
  assertOne(await tx.$executeRaw`UPDATE campaigns SET status=${target},updated_at=GREATEST(CURRENT_TIMESTAMP(3),updated_at+INTERVAL 1000 MICROSECOND) WHERE id=${id} AND organization_id=${orgId} AND status=${row.status} AND updated_at=${row.updated_at}`);
  const details=JSON.stringify({organizationId:String(orgId),from:row.status,to:target});
  assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${p.userId},'CAMPAIGN',${id},${'CAMPAIGN_LIFECYCLE_'+x.action},${details})`);
  if(target==='ACTIVE'&&row.status!=='ACTIVE'){
   await recordOrganizationCampaignStarted(
    tx,
    orgId,
    id,
    p.userId
   );
  }

  return campaignDraftDto(await managedCampaign(tx,orgId,id));
 });
}
