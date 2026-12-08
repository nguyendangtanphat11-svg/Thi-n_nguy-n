import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {profileTransaction,lockOrganization,assertOne} from '../organizations/profile.repository.js';
import {effectiveVerificationStatus} from '../organizations/verification.policy.js';
import {managedContext,managedCampaign,assertDraftEligible} from './campaign.repository.js';
import {campaignDraftDto} from './campaign.dto.js';
import {canSubmitCampaignVerification,canReadCampaignReviewQueue,canReviewCampaignVerification,campaignSnapshotMatches,CAMPAIGN_APPROVAL_ENABLED} from './campaign-verification.policy.js';
import {campaignVerificationSubmitSchema,campaignVerificationDecisionSchema,campaignVerificationQuerySchema} from './campaign-verification.validator.js';
import {latestCampaignVerification,insertCampaignVerification,touchCampaignVerification,recordCampaignVerification,reviewerInvolved,pendingCampaignReviewIds,campaignVerificationSelection,type CampaignVerificationRow} from './campaign-verification.repository.js';
const reasons=new Set(['INSUFFICIENT_EVIDENCE','INCONSISTENT_INFORMATION','OUT_OF_SCOPE']);
function dto(v:CampaignVerificationRow,now:Date){
 return {id:String(v.id),campaignId:String(v.campaign_id),status:effectiveVerificationStatus({status:v.status,reviewedAt:v.reviewed_at,expiresAt:v.expires_at},now),createdAt:v.created_at.toISOString(),reviewedAt:v.reviewed_at?.toISOString()??null,expiresAt:v.expires_at?.toISOString()??null,reason:v.review_note&&reasons.has(v.review_note)?v.review_note:null};
}
export function submitCampaignVerification(actor:CommunityActor,orgId:bigint,id:bigint,input:unknown){
 const x=campaignVerificationSubmitSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  const c=await managedContext(tx,p,orgId),row=await managedCampaign(tx,orgId,id),prior=await latestCampaignVerification(tx,id);
  if(!canSubmitCampaignVerification(p,c.o,c.m,row.status,!!prior)||row.area_id===null)throw new CommunityError('FORBIDDEN');
  if(row.updated_at.toISOString()!==x.expectedUpdatedAt)throw new CommunityError('CONFLICT');
  await assertDraftEligible(tx,p,c,{categoryId:String(row.category_id),areaId:String(row.area_id),startsAt:row.starts_at.toISOString(),endsAt:row.ends_at.toISOString()});
  const key=await insertCampaignVerification(tx,id);
  await touchCampaignVerification(tx,orgId,id,row.updated_at,'PENDING');
  await recordCampaignVerification(tx,p.userId,id,key,'SUBMIT');
  const v=await latestCampaignVerification(tx,id);
  if(!v||v.id!==key)throw new CommunityError('CONFLICT');
  return {verification:dto(v,new Date()),expectedUpdatedAt:(await managedCampaign(tx,orgId,id)).updated_at.toISOString()};
 });
}
export function managedCampaignVerificationHistory(actor:CommunityActor,orgId:bigint,id:bigint,input:unknown){
 const q=campaignVerificationQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await managedContext(tx,p,orgId);await managedCampaign(tx,orgId,id);
  const rows=await tx.campaign_verifications.findMany({where:{campaign_id:id,...(q.beforeId&&{id:{lt:BigInt(q.beforeId)}})},select:campaignVerificationSelection,orderBy:{id:'desc'},take:limit+1});
  const page=rows.slice(0,limit),now=new Date();
  return {items:page.map(v=>dto(v,now)),hasMore:rows.length>limit,nextCursor:rows.length>limit?String(page[page.length-1]!.id):null};
 });
}
export function campaignReviewQueue(actor:CommunityActor,input:unknown){
 const q=campaignVerificationQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  if(!canReadCampaignReviewQueue(p))throw new CommunityError('FORBIDDEN');
  const keys=await pendingCampaignReviewIds(tx,p.userId,q.beforeId?BigInt(q.beforeId):null,limit),ids=keys.slice(0,limit).map(k=>k.id);
  const rows=await tx.campaign_verifications.findMany({where:{id:{in:ids}},orderBy:{id:'desc'},select:{id:true,campaign_id:true,created_at:true,campaigns:{select:{organization_id:true,title:true,updated_at:true}}}});
  if(rows.length!==ids.length)throw new CommunityError('CONFLICT');
  return {items:rows.map(v=>({verificationId:String(v.id),campaignId:String(v.campaign_id),organizationId:String(v.campaigns.organization_id),title:v.campaigns.title,submittedAt:v.created_at.toISOString(),expectedUpdatedAt:v.campaigns.updated_at.toISOString()})),hasMore:keys.length>limit,nextCursor:keys.length>limit?String(ids[ids.length-1]):null};
 });
}
export function campaignReviewDetail(actor:CommunityActor,orgId:bigint,id:bigint,verificationId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  if(!canReadCampaignReviewQueue(p))throw new CommunityError('FORBIDDEN');
  const org=await lockOrganization(tx,orgId),row=await managedCampaign(tx,orgId,id),v=await latestCampaignVerification(tx,id);
  if(!v||v.id!==verificationId||!canReviewCampaignVerification(p,{id:org.id,createdBy:org.created_by,status:org.status},row.status,v.status,await reviewerInvolved(tx,orgId,id,p.userId)))throw new CommunityError('NOT_FOUND');
  return {campaign:campaignDraftDto(row),verification:dto(v,new Date()),approvalEnabled:CAMPAIGN_APPROVAL_ENABLED};
 });
}
export function rejectCampaignVerification(actor:CommunityActor,orgId:bigint,id:bigint,input:unknown){
 const x=campaignVerificationDecisionSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  if(!canReadCampaignReviewQueue(p))throw new CommunityError('FORBIDDEN');
  const org=await lockOrganization(tx,orgId),row=await managedCampaign(tx,orgId,id),v=await latestCampaignVerification(tx,id);
  if(!v||!canReviewCampaignVerification(p,{id:org.id,createdBy:org.created_by,status:org.status},row.status,v.status,await reviewerInvolved(tx,orgId,id,p.userId)))throw new CommunityError('NOT_FOUND');
  if(!campaignSnapshotMatches(v.id,BigInt(x.verificationId),row.updated_at,x.expectedUpdatedAt))throw new CommunityError('CONFLICT');
  const now=new Date();
  assertOne(await tx.$executeRaw`UPDATE campaign_verifications SET status='REJECTED',reviewed_by=${p.userId},review_note=${x.reason},reviewed_at=${now} WHERE id=${v.id} AND campaign_id=${id} AND status='PENDING'`);
  await touchCampaignVerification(tx,orgId,id,row.updated_at,'REJECTED');await recordCampaignVerification(tx,p.userId,id,v.id,'REJECT');
  const updated=await latestCampaignVerification(tx,id);
  if(!updated||updated.id!==v.id)throw new CommunityError('CONFLICT');
  return dto(updated,now);
 });
}
