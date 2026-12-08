import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { profileTransaction } from '../organizations/profile.repository.js';
import { isCurrentVerification } from '../organizations/foundation.policy.js';
import { campaignEnrollmentEnabled,campaignEnrollmentEligible,canRequestCampaignRegistration,canReadOwnCampaignRegistration,selfCancellationTarget } from './campaign-registration.policy.js';
import { campaignRegistrationQuerySchema,campaignRegistrationRequestSchema,campaignRegistrationCancelSchema } from './campaign-registration.validator.js';
import { ownCampaignRegistrationDto } from './campaign-registration.dto.js';
import { ownRegistration,ownRegistrationPage,lockRegistrationCampaign,registrationContext,insertCampaignRegistration,readVolunteerCapacity,cancelOwnRegistration,auditCampaignRegistration } from './campaign-registration.repository.js';
import type { RegistrationRow } from './campaign-registration.repository.js';
import type { PrincipalFacts } from '../organizations/foundation.types.js';

function ownDto(row:RegistrationRow,p:PrincipalFacts){
 if(!canReadOwnCampaignRegistration(p,{campaignId:row.campaign_id,userId:row.user_id,status:row.status}))throw new CommunityError('NOT_FOUND');
 const dto=ownCampaignRegistrationDto(row,p.userId);
 if(!dto)throw new CommunityError('CONFLICT');
 return dto;
}
export function listOwnCampaignRegistrations(actor:CommunityActor,input:unknown){
 const q=campaignRegistrationQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  const rows=await ownRegistrationPage(tx,p.userId,{...q,limit});
  const page=rows.slice(0,limit),hasMore=rows.length>limit;
  return {items:page.map(r=>ownDto(r,p)),hasMore,nextCursor:hasMore?String(page[page.length-1]!.id):null};
 });
}
export function ownCampaignRegistrationDetail(actor:CommunityActor,campaignId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  const row=await ownRegistration(tx,campaignId,p.userId);
  if(!row)throw new CommunityError('NOT_FOUND');
  return ownDto(row,p);
 });
}
export function getCampaignEnrollmentSummary(
 actor:CommunityActor,
 campaignId:bigint
){

 if(!campaignEnrollmentEnabled()){
  throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
 }

 return profileTransaction(actor,async(tx,p)=>{

  if(!campaignEnrollmentEnabled()){
   throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }

  const locked=await lockRegistrationCampaign(tx,campaignId);
  const ctx=await registrationContext(tx,locked);

  if(
   ctx.organization.status!=='APPROVED'||
   ctx.campaign.status!=='ACTIVE'||
   !ctx.areaAndCategoryEligible||
   !isCurrentVerification(ctx.organizationVerification,ctx.now)||
   !isCurrentVerification(ctx.campaignVerification,ctx.now)
  ){
   throw new CommunityError('NOT_FOUND');
  }

  const capacity=await readVolunteerCapacity(tx,campaignId);
  const existing=await ownRegistration(tx,campaignId,p.userId);

  return {
   campaignId:String(campaignId),
   simulation:false,
   targetVolunteers:capacity.target,
   registeredCount:capacity.occupied,
   approvedCount:capacity.approved,
   status:existing?.status??null,
   accepting:
    campaignEnrollmentEnabled()&&
    campaignEnrollmentEligible(ctx)&&
    !p.roles.includes('ADMIN')&&
    p.userId!==ctx.organization.createdBy&&
    existing===null&&
    capacity.occupied<capacity.target
  };

 });
}

export function requestCampaignRegistration(actor:CommunityActor,campaignId:bigint,input:unknown){
 campaignRegistrationRequestSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  if(!campaignEnrollmentEnabled())throw new CommunityError('FORBIDDEN');
  const locked=await lockRegistrationCampaign(tx,campaignId);
  const ctx=await registrationContext(tx,locked),existing=await ownRegistration(tx,campaignId,p.userId);
  if(!canRequestCampaignRegistration(p,ctx,existing?{campaignId:existing.campaign_id,userId:existing.user_id,status:existing.status}:null))throw new CommunityError('FORBIDDEN');
  const row=await insertCampaignRegistration(tx,campaignId,p.userId);
  await auditCampaignRegistration(tx,p.userId,row,'REQUEST',null);
  return ownDto(row,p);
 });
}
// Cancellation does not depend on current campaign/organization approval, so a participant can withdraw.
export function cancelCampaignRegistration(actor:CommunityActor,campaignId:bigint,input:unknown){
 campaignRegistrationCancelSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  const initial=await ownRegistration(tx,campaignId,p.userId);
  if(!initial||initial.user_id!==p.userId)throw new CommunityError('NOT_FOUND');
  await lockRegistrationCampaign(tx,campaignId);
  const row=await ownRegistration(tx,campaignId,p.userId);
  if(!row||row.id!==initial.id||row.user_id!==p.userId)throw new CommunityError('NOT_FOUND');
  if(selfCancellationTarget(p,{campaignId:row.campaign_id,userId:row.user_id,status:row.status})!=='CANCELLED')throw new CommunityError('CONFLICT');
  const updated=await cancelOwnRegistration(tx,row,p.userId);
  await auditCampaignRegistration(tx,p.userId,updated,'CANCEL',row.status);
  return ownDto(updated,p);
 });
}
