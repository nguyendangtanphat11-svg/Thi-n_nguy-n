import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { PrincipalFacts } from '../organizations/foundation.types.js';
import { profileTransaction } from '../organizations/profile.repository.js';
import { managedContext, managedCampaign } from './campaign.repository.js';
import { registrationContext, type RegistrationRow } from './campaign-registration.repository.js';
import { canReadCampaignRegistrations, registrationDecisionTarget } from './campaign-registration.policy.js';
import { campaignRegistrationQuerySchema, campaignRegistrationDecisionSchema } from './campaign-registration.validator.js';
import { managedCampaignRegistrationDto } from './campaign-registration.dto.js';
import { managedRegistrationPage, managedRegistration, decideManagedRegistration, auditRegistrationDecision } from './campaign-registration-review.repository.js';

async function authorizedContext(tx:Prisma.TransactionClient,p:PrincipalFacts,organizationId:bigint,campaignId:bigint){
 // managedContext takes the same organization lock as self-cancellation and lifecycle operations.
 const managed=await managedContext(tx,p,organizationId);
 const campaign=await managedCampaign(tx,organizationId,campaignId);
 const ctx=await registrationContext(tx,{organization:managed.row,campaign});
 if(!canReadCampaignRegistrations(p,ctx,managed.m))throw new CommunityError('NOT_FOUND');
 return {ctx,m:managed.m};
}
function dto(row:RegistrationRow,campaignId:bigint){
 const result=managedCampaignRegistrationDto(row,campaignId);
 if(!result)throw new CommunityError('CONFLICT');
 return result;
}
export function listManagedCampaignRegistrations(actor:CommunityActor,organizationId:bigint,campaignId:bigint,input:unknown){
 const q=campaignRegistrationQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await authorizedContext(tx,p,organizationId,campaignId);
  const rows=await managedRegistrationPage(tx,campaignId,{...q,limit});
  const page=rows.slice(0,limit),hasMore=rows.length>limit;
  return {items:page.map(r=>dto(r,campaignId)),hasMore,nextCursor:hasMore?String(page[page.length-1]!.id):null};
 });
}
export function managedCampaignRegistrationDetail(actor:CommunityActor,organizationId:bigint,campaignId:bigint,registrationId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  const {ctx,m}=await authorizedContext(tx,p,organizationId,campaignId);
  const row=await managedRegistration(tx,campaignId,registrationId);
  if(!row)throw new CommunityError('NOT_FOUND');
  const canApprove=registrationDecisionTarget(p,ctx,m,{
   campaignId:row.campaign_id,userId:row.user_id,status:row.status,
  },'APPROVE')==='APPROVED';
  return {...dto(row,campaignId),canApprove};
 });
}
export function reviewCampaignRegistration(actor:CommunityActor,organizationId:bigint,campaignId:bigint,registrationId:bigint,input:unknown){
 const q=campaignRegistrationDecisionSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  // Approval is authorized by registrationDecisionTarget.
  const {ctx,m}=await authorizedContext(tx,p,organizationId,campaignId);
  const row=await managedRegistration(tx,campaignId,registrationId);
  if(!row)throw new CommunityError('NOT_FOUND');
  if(row.user_id===p.userId)throw new CommunityError('FORBIDDEN');
  if(row.status!==q.expectedStatus)throw new CommunityError('CONFLICT');
  const target=registrationDecisionTarget(p,ctx,m,{campaignId:row.campaign_id,userId:row.user_id,status:row.status},q.action);
  if(target!=='APPROVED'&&target!=='REJECTED'&&target!=='REMOVED')throw new CommunityError('CONFLICT');
  const updated=await decideManagedRegistration(tx,campaignId,row,p.userId,target);
  await auditRegistrationDecision(tx,p.userId,organizationId,updated,q.action,row.status);
  return dto(updated,campaignId);
 });
}
