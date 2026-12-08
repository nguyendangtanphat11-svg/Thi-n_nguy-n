// COMMUNITY CONNECT V1.2 — D06.2
// Reuse Authentication's existing user-first lock order and database principal.
// Write transactions take UPDATE locks before resource reads/mutations; the
// SHARE option is reserved for read-only Serializable transactions.
// Actor must originate from verified server middleware; never from HTTP input.
import type { Prisma } from "../../generated/prisma/client.js";
import { AuthError } from "../../errors/auth.error.js";
import { getSessionAccessPolicyFailure, loadPrincipal, lockSession, lockSessionShared } from "../auth/session.repository.js";
import type { SessionPrincipal } from "../auth/session.repository.js";
import type { CommunityActor } from "./community.types.js";
import { communityIdSchema } from "./community.validator.js";

export type AuthenticatedCommunityActor = Extract<CommunityActor, { kind: "AUTHENTICATED" }>;
function invalidSession(): never {
  throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
}
export function requireCommunityActionIdentity(actor: CommunityActor): Readonly<{
  principal: SessionPrincipal; userId: bigint; sessionId: bigint;
}> {
  if (actor.kind !== "AUTHENTICATED") return invalidSession();
  const principal = actor.principal;
  const user = communityIdSchema.safeParse(principal.user.id);
  const session = communityIdSchema.safeParse(principal.session.id);
  const expires = Date.parse(principal.session.expiresAt);
  if (!user.success || !session.success || principal.user.status !== "ACTIVE" ||
      principal.user.emailVerified !== true || !Number.isFinite(expires) || expires <= Date.now() ||
      !["WEB", "ANDROID", "IOS"].includes(principal.session.platform) ||
      getSessionAccessPolicyFailure(principal) !== null) return invalidSession();
  return { principal, userId: BigInt(user.data), sessionId: BigInt(session.data) };
}
function sameSet(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && new Set(left).size === left.length &&
    new Set(right).size === right.length && left.every(value => right.includes(value));
}
/** Revalidate inside the same tx; do not cache or serialize the returned actor. */
export async function requireCommunityActionSession(
  tx: Prisma.TransactionClient, actor: CommunityActor,
  lockMode:'UPDATE'|'SHARE'='UPDATE',
): Promise<AuthenticatedCommunityActor> {
  const { principal, userId, sessionId } = requireCommunityActionIdentity(actor);
  const row = lockMode==='SHARE'
    ? await lockSessionShared(tx,userId,sessionId)
    : await lockSession(tx,userId,sessionId);
  if (row === null || row.user_id !== userId || row.id !== sessionId) return invalidSession();
  const current = await loadPrincipal(tx, row, new Date());
  if (current === null || current.user.id !== principal.user.id ||
      current.user.email !== principal.user.email || current.session.id !== principal.session.id ||
      current.session.platform !== principal.session.platform || current.mfaVerifiedAt !== principal.mfaVerifiedAt ||
      !sameSet(current.user.roles, principal.user.roles) || !sameSet(current.permissions, principal.permissions)) {
    return invalidSession();
  }
  // Check both original and reloaded principal again after asynchronous work.
  requireCommunityActionIdentity(actor);
  const fresh: AuthenticatedCommunityActor = { kind: "AUTHENTICATED", principal: current };
  requireCommunityActionIdentity(fresh);
  // Preserve the exact principal object registered by loadPrincipal for ADMIN MFA.
  return Object.freeze(fresh);
}
