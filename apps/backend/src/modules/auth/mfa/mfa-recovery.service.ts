import { requireEnabledMfaConfig } from "../../../config/mfa.js";
import { withAccountLoginLimit } from "../account-rate-limit.service.js";
import { findMfaChallengeOwner, MfaRepositoryError, withMfaTransaction } from "./mfa.repository.js";
import { invalidMfaCredentials, verifyMfaPassword } from "./mfa-password.service.js";
import { startAuthorizedMfaEnrollment } from "./mfa-enrollment.service.js";
import { validateMfaRecoveryStart, validateMfaRecoveryConfirm } from "./mfa-recovery.validator.js";
import type { MfaRecoveryChallengeResponseDto, MfaRecoveryEnrollmentResponseDto } from "./mfa-recovery.dto.js";

/** Password proof only authorizes a short-lived RECOVERY challenge, never a session. */
export async function beginAdminMfaRecovery(raw: unknown): Promise<MfaRecoveryChallengeResponseDto> {
  requireEnabledMfaConfig();
  const input = validateMfaRecoveryStart(raw);
  return withAccountLoginLimit(input.email, async () => {
    const proof = await verifyMfaPassword(input.email, input.password);
    try {
      const issued = await withMfaTransaction(proof.userId, async repository => {
        repository.assertPasswordSnapshot(proof.email, proof.passwordHash);
        return repository.issueBoundChallenge("RECOVERY");
      });
      if (!issued) throw invalidMfaCredentials();
      return { status: "RECOVERY_REQUIRED", challengeToken: issued.token,
        expiresAt: issued.expiresAt.toISOString(), method: "RECOVERY_CODE" };
    } catch (error: unknown) {
      if (error instanceof MfaRepositoryError) throw invalidMfaCredentials();
      throw error;
    }
  });
}

/**
 * Consume the recovery proof and initialize a replacement MFA method atomically.
 * A successful recovery never authenticates an ADMIN session. Enrollment must
 * be confirmed with a fresh TOTP before the user may start a new login.
 */
export async function confirmAdminMfaRecovery(raw: unknown): Promise<MfaRecoveryEnrollmentResponseDto> {
  const config = requireEnabledMfaConfig();
  const input = validateMfaRecoveryConfirm(raw);
  const userId = await findMfaChallengeOwner(input.challengeToken);
  if (userId === null) throw invalidMfaCredentials();
  try {
    const enrollment = await withMfaTransaction(userId, async (repository, tx) => {
      // Repository rechecks the challenge's user, kind, generation, password
      // binding, expiry, lockout, and current ADMIN access under the user lock.
      const outcome = await repository.consumeRecovery(input.challengeToken, input.recoveryCode);
      // Return, do not throw: wrong-code counters and audit must commit.
      if (outcome.status !== "VERIFIED") return null;
      // Read current account label only within the same locked transaction.
      const account = await tx.users.findUnique({ where: { id: repository.userId }, select: { email: true } });
      if (!account?.email) throw new MfaRepositoryError();
      // Repository requires the new PENDING method and ENROLL challenge to exist
      // before commit. Any encryption/audit/DB failure rolls back recovery use
      // and revocation together. No external IO inside this transaction.
      return startAuthorizedMfaEnrollment(repository, config, account.email);
    });
    if (!enrollment) throw invalidMfaCredentials();
    // Only expose the new enrollment material after the successful commit.
    return { status: "ENROLLMENT_REQUIRED", ...enrollment };
  } catch (error: unknown) {
    if (error instanceof MfaRepositoryError) throw invalidMfaCredentials();
    throw error;
  }
}
