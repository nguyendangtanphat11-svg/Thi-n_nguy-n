import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import { assertOne } from '../organizations/profile.repository.js';
import { registrationSelection, readVolunteerCapacity, type RegistrationRow } from './campaign-registration.repository.js';
import type { CampaignMemberStatus } from '../organizations/foundation.types.js';
import {campaignEnrollmentEnabled} from './campaign-registration.policy.js';

export function managedRegistrationPage(tx:Prisma.TransactionClient,campaignId:bigint,q:{status?:CampaignMemberStatus;beforeId?:string;limit:number}){
 return tx.campaign_members.findMany({where:{campaign_id:campaignId,...(q.status&&{status:q.status}),...(q.beforeId&&{id:{lt:BigInt(q.beforeId)}})},select:registrationSelection,orderBy:{id:'desc'},take:q.limit+1});
}
export function managedRegistration(tx:Prisma.TransactionClient,campaignId:bigint,id:bigint){
 return tx.campaign_members.findFirst({where:{id,campaign_id:campaignId},select:registrationSelection});
}
// Cleanup only. Approval must not be enabled by a direct repository call.
export async function decideManagedRegistration(tx:Prisma.TransactionClient,campaignId:bigint,row:RegistrationRow,actorId:bigint,target:'APPROVED'|'REJECTED'|'REMOVED'){
 if(
  row.campaign_id!==campaignId||
  row.user_id===actorId||
  row.user_id<=0n||
  !(
   (target==='REJECTED'&&row.status==='PENDING')||
   (target==='REMOVED'&&row.status==='APPROVED')||
   (target==='APPROVED'&&row.status==='PENDING')
  )
 ){
  throw new CommunityError('CONFLICT');
 }

 if(target==='APPROVED'){

  if(!campaignEnrollmentEnabled()){
   throw new CommunityError('FORBIDDEN');
  }

  const candidate=await tx.users.findFirst({
   where:{
    id:row.user_id,
    status:'ACTIVE',
    deleted_at:null,
    email_verified_at:{not:null}
   },
   select:{id:true}
  });

  if(!candidate){
   throw new CommunityError('CONFLICT');
  }

  const capacity=await readVolunteerCapacity(tx,campaignId);

  if(
   capacity.approved>=capacity.target||
   capacity.occupied>capacity.target
  ){
   throw new CommunityError('CONFLICT');
  }

 }
 assertOne(await tx.$executeRaw`UPDATE campaign_members SET status=${target} WHERE id=${row.id} AND campaign_id=${campaignId} AND user_id=${row.user_id} AND status=${row.status}`);
 const updated=await managedRegistration(tx,campaignId,row.id);
 if(!updated||updated.user_id!==row.user_id||updated.status!==target)throw new CommunityError('CONFLICT');
 return updated;
}
export async function auditRegistrationDecision(tx:Prisma.TransactionClient,actorId:bigint,organizationId:bigint,row:RegistrationRow,action:'APPROVE'|'REJECT'|'REMOVE',previous:string){
 const details=JSON.stringify({organizationId:String(organizationId),registrationId:String(row.id),from:previous,to:row.status});
 assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actorId},'CAMPAIGN',${row.campaign_id},${'CAMPAIGN_REGISTRATION_'+action},${details})`);
}
