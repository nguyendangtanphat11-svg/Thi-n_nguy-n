import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import type { PrincipalFacts, MembershipFacts } from './foundation.types.js';
import { canReadCoordination, canReadOperationalCoordination, validCoordinationId, MAX_COORDINATION_ROWS } from './coordination.policy.js';

// All callers must use profileTransaction with a fresh principal. No mutation.
export async function requireCoordinationScope(tx:Prisma.TransactionClient,p:PrincipalFacts,organizationId:bigint){
 if(!validCoordinationId(organizationId))throw new CommunityError('NOT_FOUND');
 const row=await tx.organizations.findUnique({where:{id:organizationId},select:{id:true,created_by:true,status:true}});
 if(!row||row.id!==organizationId)throw new CommunityError('NOT_FOUND');
 const o={id:row.id,createdBy:row.created_by,status:row.status};
 const member=await tx.organization_members.findFirst({where:{organization_id:organizationId,user_id:p.userId},select:{organization_id:true,user_id:true,member_role:true,status:true}});
 const m:MembershipFacts|null=member?{organizationId:member.organization_id,userId:member.user_id,memberRole:member.member_role,status:member.status}:null;
 if(!canReadCoordination(p,o,m))throw new CommunityError('NOT_FOUND');
 return {o,m};
}
export async function requireOperationalCoordinationScope(tx:Prisma.TransactionClient,p:PrincipalFacts,organizationId:bigint){
 const scope=await requireCoordinationScope(tx,p,organizationId);
 const row=await tx.organization_verifications.findFirst({where:{organization_id:organizationId},orderBy:{id:'desc'},select:{status:true,reviewed_at:true,expires_at:true}});
 const v=row?{status:row.status,reviewedAt:row.reviewed_at,expiresAt:row.expires_at}:null;
 if(!canReadOperationalCoordination(p,scope.o,scope.m,v,new Date()))throw new CommunityError('NOT_FOUND');
 return {...scope,v};
}
// Bound number of distinct status groups, not number of member/campaign records.
// Never silently truncate aggregates.
export async function coordinationCounts(tx:Prisma.TransactionClient,organizationId:bigint){
 if(!validCoordinationId(organizationId))throw new CommunityError('NOT_FOUND');
 const members=await tx.organization_members.groupBy({by:['status'],where:{organization_id:organizationId},_count:{_all:true},orderBy:{status:'asc'},take:MAX_COORDINATION_ROWS+1});
 if(members.length>MAX_COORDINATION_ROWS)throw new CommunityError('CONFLICT');
 const campaigns=await tx.campaigns.groupBy({by:['status'],where:{organization_id:organizationId},_count:{_all:true},orderBy:{status:'asc'},take:MAX_COORDINATION_ROWS+1});
 if(campaigns.length>MAX_COORDINATION_ROWS)throw new CommunityError('CONFLICT');
 return {members,campaigns};
}
