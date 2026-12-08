import { z } from 'zod';
import { getPrismaClient } from '../../config/prisma.js';
import { getAuthConfig } from '../../config/auth.js';
import { CommunityError } from '../../errors/community.error.js';
import { AuthError } from '../../errors/auth.error.js';
import { createOpaqueToken } from '../../utils/crypto.js';
import { createVerificationMailer } from '../../integrations/email/email.service.js';
import { hashPassword } from '../auth/password.service.js';
import { registerSchema } from '../auth/auth.validator.js';
import { assertRoleManagementAccess } from '../roles/roles.service.js';
import { requireCommunityActionSession } from '../community/community-action-session.repository.js';
import type { CommunityActor } from '../community/community.types.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';
import { verifiedSessionMfa } from './account-action.policy.js';

const plain = /^[^\u0000-\u001f\u007f]+$/u;
const schema = z.strictObject({email:registerSchema.shape.email,fullName:registerSchema.shape.fullName.regex(plain),password:registerSchema.shape.password,reason:z.string().trim().min(10).max(300).regex(plain)});
// FIX-PROD-02.12B.1B.1
function gate() {

  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_ADMIN_USER_READ_ENABLED !== "true" ||
      process.env.PROD_ADMIN_ACCOUNT_WRITE_ENABLED !== "true" ||
      process.env.PROD_ADMIN_USER_INVITE_ENABLED !== "true"
    ) {

      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }

    return;
  }

  if (process.env.MODERATION_REVIEW_ENABLED!=='true'||!['development','test'].includes(process.env.NODE_ENV??'')) throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
}
export async function inviteAdminUser(actor:CommunityActor, raw:unknown) {
  gate();
  if (actor.kind!=='AUTHENTICATED') throw new CommunityError('FORBIDDEN');
  assertRoleManagementAccess(actor.principal);

  if (
    process.env.NODE_ENV === "production" &&
    !actor.principal.user.roles.includes("ADMIN")
  ) {

    throw new CommunityError("FORBIDDEN");
  }
  if (!actor.principal.permissions.includes('community.moderate')) throw new CommunityError('FORBIDDEN');
  if (!verifiedSessionMfa(actor.principal.mfaVerifiedAt,Date.now())) throw new AuthError('MFA_REQUIRED',403,'Phiên ADMIN chưa được xác minh MFA.');
  const input=schema.parse(raw);
  // Prepare verification delivery before creating the pending account. Never send or log the password.
  let mailer:ReturnType<typeof createVerificationMailer>;
  try {mailer=createVerificationMailer();} catch {throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');}
  const config=getAuthConfig();
  const passwordHash=await hashPassword(input.password);
  const {token,tokenHash}=createOpaqueToken();
  let created:{userId:string;expiresAt:Date};
  try {
    created=await getPrismaClient().$transaction(async tx=>{
      const fresh=await requireCommunityActionSession(tx,actor);
      const check=(principal:typeof fresh.principal)=>{
        gate();

        assertRoleManagementAccess(principal);

        if (
          process.env.NODE_ENV === "production" &&
          !principal.user.roles.includes("ADMIN")
        ) {

          throw new CommunityError("FORBIDDEN");
        }
        if(!principal.permissions.includes('community.moderate'))throw new CommunityError('FORBIDDEN');
        if(!verifiedSessionMfa(principal.mfaVerifiedAt,Date.now()))throw new AuthError('MFA_REQUIRED',403,'Phiên ADMIN chưa được xác minh MFA.');
      };
      check(fresh.principal);
      if(await tx.users.findUnique({where:{email:input.email},select:{id:true}}))throw new CommunityError('CONFLICT');
      const role=await tx.roles.findUnique({where:{code:'USER'},select:{id:true,is_active:true}});
      if(!role?.is_active)throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
      const user=await tx.users.create({data:{email:input.email,password_hash:passwordHash,status:'PENDING',email_verified_at:null},select:{id:true}});
      await tx.user_profiles.create({data:{user_id:user.id,full_name:input.fullName,profile_visibility:'PRIVATE'}});
      const actorId=BigInt(fresh.principal.user.id);
      await tx.user_roles.create({data:{user_id:user.id,role_id:role.id,assigned_by:actorId}});
      const expiresAt=new Date(Date.now()+config.emailVerificationTtlMinutes*60_000);
      await tx.auth_tokens.create({data:{user_id:user.id,token_hash:tokenHash,token_type:'VERIFY_EMAIL',expires_at:expiresAt,used_at:null,revoked_at:null}});
      await tx.audit_logs.create({data:{actor_id:actorId,action:'ADMIN_ACCOUNT_INVITED',entity_type:'USER',entity_id:user.id,details:{reason:input.reason,status:'PENDING',role:'USER',emailVerificationRequired:true}},select:{id:true}});
      const current=await requireCommunityActionSession(tx,fresh);check(current.principal);
      return {userId:user.id.toString(),expiresAt};
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",timeout:15000});
  } catch(error) {
    if(typeof error==='object'&&error!==null&&'code' in error&&error.code==='P2002')throw new CommunityError('CONFLICT');
    throw mapInteractionDatabaseError(error);
  }
  // Commit precedes SMTP. A failed send leaves a normal PENDING account eligible for resend.
  let emailDelivery:'ACCEPTED'|'FAILED'='ACCEPTED';
  try {await mailer({email:input.email,token,expiresAt:created.expiresAt});}catch {emailDelivery='FAILED';}
  return {userId:created.userId,status:'PENDING' as const,emailDelivery};
}
