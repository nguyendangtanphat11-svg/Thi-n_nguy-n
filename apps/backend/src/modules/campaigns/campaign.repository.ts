import type {Prisma} from '../../generated/prisma/client.js';
import {CommunityError} from '../../errors/community.error.js';
import {lockOrganization,assertOne} from '../organizations/profile.repository.js';
import {latestVerification} from '../organizations/verification.repository.js';
import {canReadManagedCampaigns,sameCampaignArea} from './campaign-draft.policy.js';
import {canCreateCampaignDraft,isCampaignCategoryEligible,validCampaignWindow} from './campaign.policy.js';
import type {PrincipalFacts,MembershipFacts} from '../organizations/foundation.types.js';
export const campaignSelection={id:true,organization_id:true,category_id:true,area_id:true,title:true,description:true,goal:true,starts_at:true,ends_at:true,status:true,created_at:true,updated_at:true} as const;
export type CampaignRow=Prisma.campaignsGetPayload<{select:typeof campaignSelection}>;
export async function managedContext(tx:Prisma.TransactionClient,p:PrincipalFacts,id:bigint){
 const row=await lockOrganization(tx,id);
 const member=await tx.organization_members.findFirst({where:{organization_id:id,user_id:p.userId},select:{organization_id:true,user_id:true,member_role:true,status:true}});
 const m:MembershipFacts|null=member?{organizationId:member.organization_id,userId:member.user_id,memberRole:member.member_role,status:member.status}:null;
 const o={id:row.id,createdBy:row.created_by,status:row.status};
 if(!canReadManagedCampaigns(p,o,m))throw new CommunityError('NOT_FOUND');
 return {row,o,m};
}
export async function assertDraftEligible(tx:Prisma.TransactionClient,p:PrincipalFacts,c:Awaited<ReturnType<typeof managedContext>>,x:{categoryId:string;areaId:string;startsAt:string;endsAt:string}){
 const area=BigInt(x.areaId),categoryId=BigInt(x.categoryId);
 if(!sameCampaignArea(c.row.area_id,area))throw new CommunityError('FORBIDDEN');
 const activeArea=await tx.administrative_areas.findFirst({where:{id:area,is_active:true},select:{id:true}});
 const category=await tx.campaign_categories.findUnique({where:{id:categoryId},select:{name:true,is_active:true}});
 const v=await latestVerification(tx,c.o.id);

 if (
   process.env.NODE_ENV === "production" &&
   v?.review_note !== "PRODUCTION_INDEPENDENT_REVIEW"
 ) {
   throw new CommunityError("FORBIDDEN");
 }
 const now=new Date(), startsAt=new Date(x.startsAt), endsAt=new Date(x.endsAt);
 if(!validCampaignWindow(startsAt,endsAt,now))throw new CommunityError('CONFLICT');
 if(!canCreateCampaignDraft(p,c.o,c.m,v?{status:v.status,reviewedAt:v.reviewed_at,expiresAt:v.expires_at}:null,now,{organizationAreaActive:!!activeArea,campaignAreaActive:!!activeArea,categoryEligible:isCampaignCategoryEligible(category)}))throw new CommunityError('FORBIDDEN');
 return {area,categoryId,startsAt,endsAt};
}
export async function managedCampaign(tx:Prisma.TransactionClient,orgId:bigint,id:bigint){
 const row=await tx.campaigns.findFirst({where:{id,organization_id:orgId},select:campaignSelection});
 if(!row)throw new CommunityError('NOT_FOUND');
 return row;
}
export async function auditCampaign(tx:Prisma.TransactionClient,actor:bigint,orgId:bigint,id:bigint,action:'CREATE'|'EDIT'){
 const details=JSON.stringify({organizationId:String(orgId)});
 assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actor},'CAMPAIGN',${id},${'CAMPAIGN_'+action},${details})`);
}
