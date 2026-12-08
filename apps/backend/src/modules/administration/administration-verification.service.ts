import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {requireCommunityActionSession} from '../community/community-action-session.repository.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import {readVerificationAdministration,VerificationAdministrationError,type VerificationReadTx} from './administration-verification.core.js';
// Default closed until workspace/DB acceptance. No changes to existing review routes.
function gate():void {
  if(!['development','test'].includes(process.env.NODE_ENV??'')||process.env.ADMIN_VERIFICATION_SUMMARY_ENABLED!=='true') throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
}
export async function getAdminVerificationSummary(actor:CommunityActor,raw:unknown) {
  gate();
  try {
    return await readVerificationAdministration(fn=>getPrismaClient().$transaction(async tx=>{
      const port:VerificationReadTx={
        async revalidate(){gate();const {principal:p}=await requireCommunityActionSession(tx,actor);return {userId:p.user.id,sessionId:p.session.id,status:p.user.status,emailVerified:p.user.emailVerified,revoked:false,expiresAt:p.session.expiresAt,mfaVerifiedAt:p.mfaVerifiedAt,roles:p.user.roles,permissions:p.permissions};},
        async countOwnReviews(kind,outcome,reviewerId,from,until){
          const where={reviewed_by:reviewerId,status:outcome,reviewed_at:{gte:from,lt:until}};
          return kind==='ORGANIZATION'?tx.organization_verifications.count({where}):tx.campaign_verifications.count({where});
        },
        async loadOwnActiveScopes(reviewerId,now){
          const rows=await tx.area_coordinators.findMany({where:{user_id:reviewerId,status:'ACTIVE',starts_at:{lte:now},OR:[{expires_at:null},{expires_at:{gt:now}}],administrative_areas:{is:{is_active:true}}},select:{area_id:true,user_id:true,status:true,starts_at:true,expires_at:true,administrative_areas:{select:{is_active:true}}},orderBy:{area_id:'asc'},take:101});
          return rows.map(r=>({areaId:r.area_id,userId:r.user_id,status:r.status,startsAt:r.starts_at,expiresAt:r.expires_at,areaActive:r.administrative_areas.is_active}));
        }
      };
      const result=await fn(port);gate();return result;
    },{isolationLevel:'Serializable',timeout:15000}),raw);
  } catch(error){if(error instanceof VerificationAdministrationError)throw new CommunityError(error.code);throw mapInteractionDatabaseError(error);}
}
