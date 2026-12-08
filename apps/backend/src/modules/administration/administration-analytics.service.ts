import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import {requireCommunityActionSession} from '../community/community-action-session.repository.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import {AnalyticsError,readAdminAnalytics,type AnalyticsCountInput,type AnalyticsReadTx} from './administration-analytics.core.js';

// PROD-02.12A.2
function gate(): void {

  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
      process.env.PROD_ADMIN_ANALYTICS_ENABLED !== "true" ||
      process.env.ADMIN_ANALYTICS_ENABLED !== "true"
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }

    return;
  }

  if (
    !["development", "test"].includes(
      process.env.NODE_ENV ?? ""
    ) ||
    process.env.ADMIN_ANALYTICS_ENABLED !== "true"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}
// Fixed Prisma COUNT queries only. The service owns the selector and actor/scope facts.
export async function countAdminAnalytics(tx:Prisma.TransactionClient,input:AnalyticsCountInput):Promise<number>{
  const {metric,actorId,areaIds,from,until}=input;
  const created_at={lt:until,...(from===null?{}:{gte:from})};
  const personalPost:Prisma.postsWhereInput={organization_id:null,group_id:null,deleted_at:null,author_id:{not:actorId},users:{is:{status:'ACTIVE',deleted_at:null}}};
  const area_id={in:[...areaIds]};
  switch(metric){
    case 'users':return tx.users.count({where:{deleted_at:null,created_at}});
    case 'activeUsers':return tx.users.count({where:{deleted_at:null,status:'ACTIVE',created_at}});
    case 'posts':return tx.posts.count({where:{...personalPost,created_at}});
    case 'comments':return tx.comments.count({where:{created_at,deleted_at:null,author_id:{not:actorId},users:{is:{status:'ACTIVE',deleted_at:null}},posts:{is:{...personalPost,status:'APPROVED',post_categories:{is:{is_active:true}}}}}});
    case 'supportRequests':return tx.support_requests.count({where:{created_at,area_id,requester_id:{not:actorId},users_support_requests_requester_idTousers:{is:{status:'ACTIVE',deleted_at:null}}}});
    case 'resources':return tx.donation_resources.count({where:{created_at,area_id,donor_id:{not:actorId},organization_id:null,sponsor_id:null,users:{is:{status:'ACTIVE',deleted_at:null}}}});
    case 'organizations':return tx.organizations.count({where:{created_at,area_id,created_by:{not:actorId},users:{is:{status:'ACTIVE',deleted_at:null}},organization_members:{none:{user_id:actorId}}}});
    case 'campaigns':return tx.campaigns.count({where:{created_at,area_id,organizations:{is:{area_id,created_by:{not:actorId},users:{is:{status:'ACTIVE',deleted_at:null}},organization_members:{none:{user_id:actorId}}}},campaign_members:{none:{user_id:actorId}}}});
    default:throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}
export async function getAdminAnalytics(actor:CommunityActor,raw:unknown){
  gate();
  try{
    return await readAdminAnalytics(fn=>getPrismaClient().$transaction(async tx=>{
      const port:AnalyticsReadTx={
        async revalidate(){gate();const {principal:p}=await requireCommunityActionSession(tx,actor);return {userId:p.user.id,sessionId:p.session.id,status:p.user.status,emailVerified:p.user.emailVerified,revoked:false,expiresAt:p.session.expiresAt,mfaVerifiedAt:p.mfaVerifiedAt,roles:p.user.roles,permissions:p.permissions};},
        async loadOwnScopes(user_id,now){
          const rows=await tx.area_coordinators.findMany({where:{user_id,status:'ACTIVE',starts_at:{lte:now},OR:[{expires_at:null},{expires_at:{gt:now}}],administrative_areas:{is:{is_active:true}}},select:{area_id:true,user_id:true,status:true,starts_at:true,expires_at:true,administrative_areas:{select:{is_active:true}}},orderBy:{area_id:'asc'},take:101});
          return rows.map(r=>({areaId:r.area_id,userId:r.user_id,status:r.status,startsAt:r.starts_at,expiresAt:r.expires_at,areaActive:r.administrative_areas.is_active}));
        },
        count:input=>countAdminAnalytics(tx,input),
      };
      const result=await fn(port);gate();return result;
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",timeout:15000}),raw);
  }catch(error){if(error instanceof AnalyticsError)throw new CommunityError(error.code);throw mapInteractionDatabaseError(error);}
}
