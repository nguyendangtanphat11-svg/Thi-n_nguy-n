import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import type { PrincipalFacts, MembershipFacts } from '../organizations/foundation.types.js';
import { canListOrganizationResources, type OrganizationResourceStatus } from './organization-resource.policy.js';

export const organizationResourceSelection={id:true,organization_id:true,sponsor_id:true,category_id:true,area_id:true,
 quantity_total:true,quantity_reserved:true,quantity_delivered:true,status:true,available_until:true,updated_at:true} as const;
export interface OrganizationResourceQuery { categoryId?:string; areaId?:string; status?:OrganizationResourceStatus; beforeId?:string; limit:number }

// All reads run inside profileTransaction (Serializable). No raw locks or writes needed here.
export async function requireOrganizationResourceScope(tx:Prisma.TransactionClient,p:PrincipalFacts,organizationId:bigint){
 const row=await tx.organizations.findUnique({where:{id:organizationId},select:{id:true,created_by:true,status:true}});
 if(!row||row.id!==organizationId)throw new CommunityError('NOT_FOUND');
 const member=await tx.organization_members.findFirst({where:{organization_id:organizationId,user_id:p.userId},select:{organization_id:true,user_id:true,member_role:true,status:true}});
 const m:MembershipFacts|null=member?{organizationId:member.organization_id,userId:member.user_id,memberRole:member.member_role,status:member.status}:null;
 const v=await tx.organization_verifications.findFirst({where:{organization_id:organizationId},orderBy:{id:'desc'},select:{status:true,reviewed_at:true,expires_at:true}});
 const o={id:row.id,createdBy:row.created_by,status:row.status};
 if(!canListOrganizationResources(p,o,m,v?{status:v.status,reviewedAt:v.reviewed_at,expiresAt:v.expires_at}:null,new Date()))throw new CommunityError('NOT_FOUND');
 return o;
}
export function organizationResourcePage(tx:Prisma.TransactionClient,organizationId:bigint,q:OrganizationResourceQuery){
 if(!Number.isInteger(q.limit)||q.limit<1||q.limit>50||organizationId<=0n)throw new CommunityError('CONFLICT');
 return tx.donation_resources.findMany({where:{organization_id:organizationId,sponsor_id:null,
  ...(q.categoryId&&{category_id:BigInt(q.categoryId)}),...(q.areaId&&{area_id:BigInt(q.areaId)}),
  ...(q.status&&{status:q.status}),...(q.beforeId&&{id:{lt:BigInt(q.beforeId)}})},select:organizationResourceSelection,orderBy:{id:'desc'},take:q.limit+1});
}
export function organizationResourceById(tx:Prisma.TransactionClient,organizationId:bigint,resourceId:bigint){
 return tx.donation_resources.findFirst({where:{id:resourceId,organization_id:organizationId,sponsor_id:null},select:organizationResourceSelection});
}
