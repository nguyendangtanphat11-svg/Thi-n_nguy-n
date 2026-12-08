import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {organizationPageSchema} from './foundation.validator.js';
import {profileTransaction,lockOrganization,assertOne} from './profile.repository.js';
import {latestVerification} from './verification.repository.js';
import {ORGANIZATION_APPROVAL_ENABLED} from './verification.policy.js';
import {canRequestMembership,ORGANIZATION_ENROLLMENT_ENABLED} from './membership-registration.policy.js';
import {ownMembershipDto} from './membership-identity.dto.js';
const select={id:true,organization_id:true,user_id:true,member_role:true,status:true,created_at:true} as const;
// No caller-provided user ID, role, status, message or contact details. No router yet.
export function requestMembership(actor:CommunityActor,id:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  if(!ORGANIZATION_ENROLLMENT_ENABLED || !ORGANIZATION_APPROVAL_ENABLED)throw new CommunityError('FORBIDDEN');
  const o=await lockOrganization(tx,id);
  const v=await latestVerification(tx,id);
  const area=o.area_id===null?null:await tx.administrative_areas.findFirst({where:{id:o.area_id,is_active:true},select:{id:true}});
  const existing=await tx.organization_members.findFirst({where:{organization_id:id,user_id:p.userId},select:{id:true}});
  if(!canRequestMembership(p,{id:o.id,createdBy:o.created_by,status:o.status},v?{status:v.status,reviewedAt:v.reviewed_at,expiresAt:v.expires_at}:null,Boolean(area),Boolean(existing),new Date(),ORGANIZATION_ENROLLMENT_ENABLED))throw new CommunityError('FORBIDDEN');
  assertOne(await tx.$executeRaw`INSERT INTO organization_members (organization_id,user_id,member_role,status) VALUES (${id},${p.userId},'MEMBER','PENDING')`);
  const row=await tx.organization_members.findFirst({where:{organization_id:id,user_id:p.userId},select});
  if(!row)throw new CommunityError('CONFLICT');
  const details=JSON.stringify({membershipId:String(row.id)});
  assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${p.userId},'ORGANIZATION',${id},'ORGANIZATION_MEMBER_REQUEST',${details})`);
  const dto=ownMembershipDto(row,p.userId);if(!dto)throw new CommunityError('CONFLICT');return dto;
 });
}
export function ownMembershipDetail(actor:CommunityActor,id:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  const row=await tx.organization_members.findFirst({where:{organization_id:id,user_id:p.userId},select});
  const dto=row?ownMembershipDto(row,p.userId):null;
  if(!dto)throw new CommunityError('NOT_FOUND');return dto;
 });
}
export function ownMembershipList(actor:CommunityActor,input:unknown){
 const q=organizationPageSchema.parse(input),w=buildCommunityPageWindow(q);
 return profileTransaction(actor,async(tx,p)=>{
  const rows=await tx.organization_members.findMany({where:{user_id:p.userId,...(w.beforeId!==null&&{id:{lt:w.beforeId}})},select,orderBy:{id:'desc'},take:w.take});
  const page=finishCommunityPage(rows,q,r=>r.id);
  return {...page,items:page.items.map(r=>{const dto=ownMembershipDto(r,p.userId);if(!dto)throw new CommunityError('CONFLICT');return dto;})};
 });
}
