import { randomInt } from "node:crypto";
import { getAdminMfaEmail } from "./mfa-email.config.js";
import { sendAdminLoginCode } from "../../../integrations/email/email.service.js";
import { MfaConfigurationError, requireEnabledMfaConfig } from "../../../config/mfa.js";
import { withAccountLoginLimit } from "../account-rate-limit.service.js";
import { MfaRepositoryError, withMfaTransaction } from "./mfa.repository.js";
import { invalidMfaCredentials, verifyMfaPassword } from "./mfa-password.service.js";
import { validateMfaLoginChallenge } from "./mfa-login.validator.js";
import type { MfaLoginChallengeResponseDto } from "./mfa-login.dto.js";

/**
 * Stage 1 of ADMIN login: verify password and issue a short-lived LOGIN challenge.
 * No normal session, refresh token, access token, or permission is issued here.
 * B04.11 must protect the HTTP endpoint with IP limits, TLS in production,
 * trusted-origin/CSRF policy, no-store and no credential/body logging.
 */
export async function beginAdminMfaLogin(raw: unknown): Promise<MfaLoginChallengeResponseDto> {
  requireEnabledMfaConfig();
  const recipient = getAdminMfaEmail();
  const input = validateMfaLoginChallenge(raw);
  return withAccountLoginLimit(input.email, async () => {
    const proof = await verifyMfaPassword(input.email, input.password);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    try {
      const issued = await withMfaTransaction(proof.userId, async repository => {
        // Recheck the verified credential under the user lock, not a stale account read.
        repository.assertPasswordSnapshot(proof.email, proof.passwordHash);
        // Repository verifies current active ADMIN role, method lifecycle, lockout,
        // generation and current credentials; replaces outstanding bound challenges.
        return repository.issueBoundChallenge("LOGIN", input.deviceName ?? null, code);
      });
      if (!issued) throw invalidMfaCredentials();
      // Only return the opaque token once the transaction and email delivery have succeeded.
      try {
        await sendAdminLoginCode(recipient, proof.email, code, issued.expiresAt);
      } catch {
        throw new MfaConfigurationError();
      }
      return {
        status: "MFA_REQUIRED",
        challengeToken: issued.token,
        expiresAt: issued.expiresAt.toISOString(),
        method: "EMAIL_OTP",
      };
    } catch (error: unknown) {
      if (error instanceof MfaRepositoryError) throw invalidMfaCredentials();
      throw error;
    }
  });
}

// Stage 2 deliberately lives in B04.9: verification and session issuance must
// commit atomically. Do not call verifyTotp("LOGIN") or consume a LOGIN challenge
// independently of successful session/history creation and JWT finalization.
