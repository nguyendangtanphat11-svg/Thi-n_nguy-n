import { getPrismaClient } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';
import type { AdminSessionFacts } from '../administration/administration.policy.js';
import { isAdminId } from '../administration/administration.policy.js';
import { listRevocationCandidates, requireRoleRevocationAccess, revokeRole, RoleRevocationError, type TargetFacts, type RevocationTx } from './admin-role-revocation.core.js';

// Default off. Production remains closed until integration acceptance.
// PROD-02.12B.1D
function gate(): void {

  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_ADMIN_ACCOUNT_WRITE_ENABLED !== "true" ||
      process.env.ADMIN_ROLE_REVOCATION_ENABLED !== "true"
    ) {
      throw new CommunityError(
        "COMMUNITY_SERVICE_UNAVAILABLE"
      );
    }

    return;
  }

  if (!['development','test'].includes(process.env.NODE_ENV ?? '') ||
      process.env.MODERATION_REVIEW_ENABLED !== 'true' || process.env.ADMIN_ROLE_REVOCATION_ENABLED !== 'true') throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
}
function mapError(error: unknown): never {
  if (error instanceof RoleRevocationError) throw new CommunityError(error.code);
  throw mapInteractionDatabaseError(error);
}
async function freshFacts(tx: Prisma.TransactionClient, actor: CommunityActor): Promise<AdminSessionFacts> {
  gate();
  const fresh = await requireCommunityActionSession(tx,actor);
  const p = fresh.principal;
  // requireCommunityActionSession checks the live, non-revoked session and
  // preserves trusted MFA assurance. Do not construct an authentication principal.
  return {userId:p.user.id,sessionId:p.session.id,status:p.user.status,emailVerified:p.user.emailVerified,
    revoked:false,expiresAt:p.session.expiresAt,mfaVerifiedAt:p.mfaVerifiedAt,roles:p.user.roles,permissions:p.permissions};
}
async function loadLockedTarget(tx: Prisma.TransactionClient, id: string): Promise<TargetFacts | null> {
  const userId = BigInt(id);
  const locked = await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  if (locked.length !== 1 || locked[0]?.id !== userId) return null;
  const user = await tx.users.findUnique({where:{id:userId},select:{id:true,status:true,deleted_at:true,
    user_roles_user_roles_user_idTousers:{select:{id:true,roles:{select:{code:true,is_active:true}}},take:6}}});
  if (!user) return null;
  return {id:String(user.id),status:user.status,deleted:user.deleted_at!==null,assignments:user.user_roles_user_roles_user_idTousers.map(a=>({id:String(a.id),code:a.roles.code,active:a.roles.is_active}))};
}
export async function readAdminRoleRevocationCandidates(actor: CommunityActor, id: unknown) {
  gate(); if (!isAdminId(id)) throw new CommunityError('INVALID_REQUEST_BODY');
  try {
    return await getPrismaClient().$transaction(async tx => {
      const current = await freshFacts(tx,actor);
      requireRoleRevocationAccess(current,id,new Date());
      const target = await loadLockedTarget(tx,id);
      const final = await freshFacts(tx,actor);
      return {userId:id,items:listRevocationCandidates(final,id,target,new Date())};
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",timeout:15000});
  } catch(error) { return mapError(error); }
}
export async function revokeAdminUserRole(actor: CommunityActor, id: unknown, raw: unknown) {
  gate(); if (!isAdminId(id)) throw new CommunityError('INVALID_REQUEST_BODY');
  try {
    return await revokeRole(fn => getPrismaClient().$transaction(async tx => {
      const port: RevocationTx = {
        revalidate: () => freshFacts(tx,actor),
        lockTarget: targetId => loadLockedTarget(tx,targetId),
        removeAssignment: async (targetId,assignmentId,roleCode) => (await tx.user_roles.deleteMany({where:{id:BigInt(assignmentId),user_id:BigInt(targetId),roles:{is:{code:roleCode}}}})).count,
        revokeSessions: async (targetId,now) => {
          const userId=BigInt(targetId);
          await tx.$queryRaw`SELECT id FROM user_sessions WHERE user_id = ${userId} ORDER BY id FOR UPDATE`;
          const count=(await tx.user_sessions.updateMany({where:{user_id:userId,revoked_at:null},data:{revoked_at:now}})).count;
          await tx.session_refresh_tokens.updateMany({where:{user_sessions:{user_id:userId},revoked_at:null},data:{revoked_at:now}});
          return count;
        },
        audit: async (actorId,targetId,input,sessionsRevoked) => {
          await tx.audit_logs.create({data:{actor_id:BigInt(actorId),entity_type:'USER',entity_id:BigInt(targetId),action:'USER_ROLE_REVOKED',details:{assignmentId:input.assignmentId,roleCode:input.roleCode,sessionsRevoked}},select:{id:true}});
        },
      };
      return fn(port);
    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",timeout:15000}),id,raw);
  } catch(error) { return mapError(error); }
}
