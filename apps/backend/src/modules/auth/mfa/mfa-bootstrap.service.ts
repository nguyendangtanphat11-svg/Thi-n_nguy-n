import { MFA_CONSTANTS as C } from "./mfa.constants.js";
import { createMfaChallengeToken } from "./mfa-crypto.service.js";
import { MfaRepositoryError, withMfaTransaction } from "./mfa.repository.js";

// Trusted offline operator only. DO NOT expose through HTTP or ordinary ADMIN UI.
// Same user-first lock as enrollment. No role grant, no secret or session issuance.
export async function provisionAdminMfaBootstrap(userId: bigint): Promise<{ token: string; expiresAt: string }> {
  return withMfaTransaction(userId, async (repository, tx) => {
    const method = await repository.findMethod();
    const now = new Date();
    if (method && (method.status === "ACTIVE" ||
      (method.status === "PENDING" && method.enrollment_expires_at !== null && method.enrollment_expires_at > now) ||
      (method.locked_until !== null && method.locked_until > now) ||
      (method.failed_attempts >= C.maxFailedAttempts && method.failure_window_started_at !== null &&
        now.getTime() - method.failure_window_started_at.getTime() < C.failureWindowMs))) throw new MfaRepositoryError();
    const open = { user_id: userId, consumed_at: null, revoked_at: null } as const;
    const outstanding = await tx.user_mfa_challenges.findFirst({ where: { ...open, expires_at: { gt: now } }, select: { id: true } });
    if (outstanding) throw new MfaRepositoryError(); // wait for expiry; never replace live tokens
    await tx.user_mfa_challenges.updateMany({ where: { ...open, expires_at: { lte: now } }, data: { revoked_at: now } });
    const { token, tokenHash } = createMfaChallengeToken();
    const expiresAt = new Date(now.getTime() + C.bootstrapChallengeMs);
    const row = await tx.user_mfa_challenges.create({ data: { user_id: userId, kind: "BOOTSTRAP",
      token_hash: new Uint8Array(tokenHash), created_at: now, expires_at: expiresAt }, select: { id: true } });
    await tx.audit_logs.create({ data: { actor_id: null, action: "MFA_BOOTSTRAP_PROVISIONED", entity_type: "USER_MFA",
      entity_id: row.id, details: { userId: userId.toString(), source: "LOCAL_OPERATOR" } }, select: { id: true } });
    return { token, expiresAt: expiresAt.toISOString() };
  });
}
