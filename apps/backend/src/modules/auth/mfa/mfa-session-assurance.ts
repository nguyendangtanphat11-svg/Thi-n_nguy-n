import { requireEnabledMfaConfig, MfaConfigurationError } from "../../../config/mfa.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { MFA_CONSTANTS as C } from "./mfa.constants.js";

export interface MfaSessionFacts {
  readonly user_id: bigint;
  readonly platform: string;
  readonly created_at: Date;
  readonly expires_at: Date;
  readonly revoked_at: Date | null;
  readonly mfa_verified_at: Date | null;
}

// Internal only: callers pass fresh database session facts from the same transaction.
// The timestamp is not an assertion supplied by JWT, frontend or request body.
export async function readAdminMfaSessionAssurance(tx: Prisma.TransactionClient,
  session: MfaSessionFacts, now: Date): Promise<string | null> {
  const verified = session.mfa_verified_at;
  if (!verified || session.platform !== "WEB" || session.revoked_at !== null) return null;
  const v = verified.getTime(), created = session.created_at.getTime();
  const expires = session.expires_at.getTime(), current = now.getTime();
  if (![v, created, expires, current].every(Number.isFinite) || v !== created ||
      v > current || expires <= current || expires <= v || expires - v > C.adminSessionMs) return null;
  try {
    const config = requireEnabledMfaConfig();
    const method = await tx.user_mfa_methods.findUnique({ where: { user_id: session.user_id }, select: {
      status: true, generation: true, confirmed_at: true, revoked_at: true,
      enrollment_expires_at: true, last_used_step: true, key_id: true,
      secret_ciphertext: true, secret_nonce: true, secret_tag: true,
    } });
    if (!method || method.status !== "ACTIVE" || method.generation < 1n ||
      !method.confirmed_at || method.confirmed_at.getTime() > v || method.revoked_at !== null ||
      method.enrollment_expires_at !== null || method.last_used_step === null || !method.key_id ||
      method.secret_ciphertext?.byteLength !== C.secretBytes ||
      method.secret_nonce?.byteLength !== C.nonceBytes || method.secret_tag?.byteLength !== C.tagBytes) return null;
    // A removed/unknown encryption key fails closed rather than allowing stale assurance.
    const key = config.getKey(method.key_id);
    key.fill(0);
    return verified.toISOString();
  } catch (error: unknown) {
    if (error instanceof MfaConfigurationError) return null;
    throw error;
  }
}
