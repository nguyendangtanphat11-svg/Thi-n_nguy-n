// COMMUNITY CONNECT V1.2 — B04.10 / D04
import type { Prisma } from "../../generated/prisma/client.js";
import { ROLES } from "../../constants/roles.js";
import { PERMISSIONS } from "../../constants/permissions.js";
import { AuthError } from "../../errors/auth.error.js";
import { CommunityError } from "../../errors/community.error.js";
import { getSessionAccessPolicyFailure, lockSession, loadPrincipal } from "../auth/session.repository.js";
import type { SessionPrincipal } from "../auth/session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema } from "../community/community.validator.js";

export const COMMUNITY_MODERATION_PERMISSION = PERMISSIONS.COMMUNITY_MODERATE;

function invalidSession(): never {
  throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
}
function assertModerator(principal: SessionPrincipal): void {
  if (!principal.user.roles.includes(ROLES.ADMIN) ||
      !principal.permissions.includes(COMMUNITY_MODERATION_PERMISSION) ||
      getSessionAccessPolicyFailure(principal) !== null || !principal.mfaVerifiedAt) {
    throw new CommunityError("FORBIDDEN");
  }
}
function identity(actor: CommunityActor) {
  if (actor.kind !== "AUTHENTICATED") return invalidSession();
  const principal = actor.principal;
  const userId = communityIdSchema.safeParse(principal.user.id);
  const sessionId = communityIdSchema.safeParse(principal.session.id);
  if (!userId.success || !sessionId.success || principal.user.status !== "ACTIVE" ||
      principal.user.emailVerified !== true || !Number.isFinite(Date.parse(principal.session.expiresAt)) ||
      Date.parse(principal.session.expiresAt) <= Date.now()) return invalidSession();
  assertModerator(principal);
  return { principal, userId: BigInt(userId.data), sessionId: BigInt(sessionId.data) };
}
export function requireModerationServiceAuthorization(actor: CommunityActor): bigint {
  return identity(actor).userId;
}
function sameSet(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && new Set(left).size === left.length && left.every(code => right.includes(code));
}
export async function requireModerationTransactionAuthorization(
  db: Prisma.TransactionClient, actor: CommunityActor,
): Promise<bigint> {
  const { principal, userId, sessionId } = identity(actor);
  const row = await lockSession(db, userId, sessionId);
  const current = row ? await loadPrincipal(db, row, new Date()) : null;
  if (!current || current.user.id !== principal.user.id || current.session.id !== principal.session.id ||
      current.session.platform !== principal.session.platform || current.mfaVerifiedAt !== principal.mfaVerifiedAt ||
      !sameSet(current.user.roles, principal.user.roles) || !sameSet(current.permissions, principal.permissions)) {
    return invalidSession();
  }
  assertModerator(current);
  return userId;
}
