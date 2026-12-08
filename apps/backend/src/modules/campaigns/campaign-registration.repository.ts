import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import { assertOne, lockOrganization } from '../organizations/profile.repository.js';
import { latestVerification } from '../organizations/verification.repository.js';
import { managedCampaign } from './campaign.repository.js';
import { latestCampaignVerification } from './campaign-verification.repository.js';
import { isCampaignCategoryEligible } from './campaign.policy.js';
import type { RegistrationContext } from './campaign-registration.policy.js';
import type { CampaignMemberStatus } from '../organizations/foundation.types.js';

export const registrationSelection={id:true,campaign_id:true,user_id:true,status:true,created_at:true} as const;
export type RegistrationRow=Prisma.campaign_membersGetPayload<{select:typeof registrationSelection}>;
export function ownRegistration(tx:Prisma.TransactionClient,campaignId:bigint,userId:bigint){
 return tx.campaign_members.findFirst({where:{campaign_id:campaignId,user_id:userId},select:registrationSelection});
}
export function ownRegistrationPage(tx:Prisma.TransactionClient,userId:bigint,q:{status?:CampaignMemberStatus;beforeId?:string;limit:number}){
 return tx.campaign_members.findMany({where:{user_id:userId,...(q.status&&{status:q.status}),...(q.beforeId&&{id:{lt:BigInt(q.beforeId)}})},select:registrationSelection,orderBy:{id:'desc'},take:q.limit+1});
}
// Acquire the same organization lock as campaign lifecycle mutations. Never trust organization ID from a body.
export async function lockRegistrationCampaign(tx:Prisma.TransactionClient,campaignId:bigint){
 const link=await tx.campaigns.findUnique({where:{id:campaignId},select:{organization_id:true}});
 if(!link)throw new CommunityError('NOT_FOUND');
 const organization=await lockOrganization(tx,link.organization_id);
 const campaign=await managedCampaign(tx,organization.id,campaignId);
 return {organization,campaign};
}
export async function registrationContext(tx:Prisma.TransactionClient,locked:Awaited<ReturnType<typeof lockRegistrationCampaign>>):Promise<RegistrationContext>{
 const {organization:o,campaign:c}=locked;
 const ov=await latestVerification(tx,o.id),cv=await latestCampaignVerification(tx,c.id);
 const area=c.area_id!==null && o.area_id===c.area_id ? await tx.administrative_areas.findFirst({where:{id:c.area_id,is_active:true},select:{id:true}}):null;
 const category=await tx.campaign_categories.findUnique({where:{id:c.category_id},select:{name:true,is_active:true}});
 return {organization:{id:o.id,createdBy:o.created_by,status:o.status},campaign:{id:c.id,organizationId:c.organization_id,status:c.status,startsAt:c.starts_at,endsAt:c.ends_at},organizationVerification:ov?{status:ov.status,reviewedAt:ov.reviewed_at,expiresAt:ov.expires_at}:null,campaignVerification:cv?{status:cv.status,reviewedAt:cv.reviewed_at,expiresAt:cv.expires_at}:null,areaAndCategoryEligible:!!area&&isCampaignCategoryEligible(category)&&(
  process.env.NODE_ENV!=='production'||(
   ov?.review_note==='PRODUCTION_INDEPENDENT_REVIEW'&&
   cv?.review_note==='ORGANIZATION_DIRECT_PRODUCTION'
  )
 ),now:new Date()};
}
// Future use only: service enrollment is hard-disabled until acceptance.
// Caller must hold the shared organization lock.
export async function readVolunteerCapacity(
 tx:Prisma.TransactionClient,
 campaignId:bigint
){

 const config=await tx.campaign_contribution_config.findUnique({
  where:{campaign_id:campaignId},
  select:{
   campaign_type:true,
   target_volunteers:true
  }
 });

 const target=config?.target_volunteers;

 if(
  config?.campaign_type!=='VOLUNTEER'||
  typeof target!=='number'||
  !Number.isSafeInteger(target)||
  target<=0
 ){
  throw new CommunityError('CONFLICT');
 }

 const occupied=await tx.campaign_members.count({
  where:{
   campaign_id:campaignId,
   status:{in:['PENDING','APPROVED']}
  }
 });

 const approved=await tx.campaign_members.count({
  where:{
   campaign_id:campaignId,
   status:'APPROVED'
  }
 });

 return {target,occupied,approved};
}

export async function insertCampaignRegistration(tx:Prisma.TransactionClient,campaignId:bigint,userId:bigint){

 const capacity=await readVolunteerCapacity(tx,campaignId);

 if(capacity.occupied>=capacity.target){
  throw new CommunityError('CONFLICT');
 }
 assertOne(await tx.$executeRaw`INSERT INTO campaign_members (campaign_id,user_id,status) VALUES (${campaignId},${userId},'PENDING')`);
 const row=await ownRegistration(tx,campaignId,userId);
 if(!row||row.status!=='PENDING')throw new CommunityError('CONFLICT');
 return row;
}
export async function cancelOwnRegistration(tx:Prisma.TransactionClient,row:RegistrationRow,userId:bigint){
 if(row.user_id!==userId||!['PENDING','APPROVED'].includes(row.status))throw new CommunityError('CONFLICT');
 assertOne(await tx.$executeRaw`UPDATE campaign_members SET status='CANCELLED' WHERE id=${row.id} AND campaign_id=${row.campaign_id} AND user_id=${userId} AND status=${row.status}`);
 const updated=await ownRegistration(tx,row.campaign_id,userId);
 if(!updated||updated.id!==row.id||updated.status!=='CANCELLED')throw new CommunityError('CONFLICT');
 return updated;
}
export async function auditCampaignRegistration(tx:Prisma.TransactionClient,actor:bigint,row:RegistrationRow,action:'REQUEST'|'CANCEL',previous:string|null){
 const details=JSON.stringify({registrationId:String(row.id),from:previous,to:row.status});
 assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actor},'CAMPAIGN',${row.campaign_id},${'CAMPAIGN_REGISTRATION_'+action},${details})`);
}
