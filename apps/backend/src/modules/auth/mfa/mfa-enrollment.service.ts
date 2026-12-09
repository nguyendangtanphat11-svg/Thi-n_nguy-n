import { z } from "zod";
import { requireEnabledMfaConfig } from "../../../config/mfa.js";
import type { MfaConfig } from "../../../config/mfa.js";
import { loginSchema } from "../auth.validator.js";
import { withAccountLoginLimit } from "../account-rate-limit.service.js";
import { timingSafeEqual } from "node:crypto";
import { generateMfaSecret, encryptMfaSecret, decryptMfaSecret, hashMfaChallengeToken } from "./mfa-crypto.service.js";
import { createMfaEnrollmentUri, encodeMfaSecretBase32 } from "./mfa-totp.service.js";
import { MFA_CONSTANTS as C } from "./mfa.constants.js";
import { withMfaTransaction, findMfaChallengeOwner, MfaRepositoryError } from "./mfa.repository.js";
import { invalidMfaCredentials, verifyMfaPassword } from "./mfa-password.service.js";

const opaqueTokenSchema = z.string().length(43).regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/);
const startSchema = z.object({ email: loginSchema.shape.email, password: loginSchema.shape.password,
  bootstrapToken: opaqueTokenSchema }).strict();
const confirmSchema = z.object({ enrollmentToken: opaqueTokenSchema, code: z.string().regex(/^[0-9]{6}$/) }).strict();

type LockedRepository = Parameters<Parameters<typeof withMfaTransaction>[1]>[0];
export interface MfaEnrollmentStartResult {
  readonly enrollmentToken: string;
  readonly expiresAt: string;
  readonly secret: string;
  readonly authenticatorUri: string;
}
export interface MfaEnrollmentConfirmResult {
  readonly status: "ENROLLED";
  readonly recoveryCodes: readonly string[];
  readonly signInRequired: true;
}

// Reusable for B04.8 only after recovery proof is consumed in the SAME transaction.
// Repository itself enforces prior bootstrap/recovery authorization.
export async function startAuthorizedMfaEnrollment(repository: LockedRepository, config: MfaConfig,
  accountEmail: string): Promise<MfaEnrollmentStartResult> {
  const current = await repository.findMethod();
  const generation = current ? current.generation + 1n : 1n;
  if (generation > C.maxUnsignedBigInt) throw new MfaRepositoryError();
  const secret = generateMfaSecret();
  try {
    const encrypted = encryptMfaSecret(config, { userId: repository.userId, generation }, secret);
    // FIX-PROD-05.19
    // Verify persisted MFA material before issuing enrollment data.
    await repository.beginEnrollment(generation, encrypted);

    const persisted = await repository.findMethod();

    if (
      !persisted ||
      persisted.generation !== generation ||
      persisted.status !== "PENDING" ||
      !persisted.secret_ciphertext ||
      !persisted.secret_nonce ||
      !persisted.secret_tag ||
      !persisted.key_id
    ) {
      console.error("[MFA ENROLLMENT] READBACK_INVALID");
      throw new Error("MFA enrollment integrity check failed");
    }

    let verifiedSecret: Buffer | undefined;
    let authenticatorUri: string;
    let manualSecret: string;

    try {
      verifiedSecret = decryptMfaSecret(
        config,
        { userId: repository.userId, generation },
        {
          secret_ciphertext: persisted.secret_ciphertext,
          secret_nonce: persisted.secret_nonce,
          secret_tag: persisted.secret_tag,
          key_id: persisted.key_id
        }
      );

      if (
        verifiedSecret.byteLength !== secret.byteLength ||
        !timingSafeEqual(verifiedSecret, secret)
      ) {
        throw new Error("MFA secret mismatch");
      }

      manualSecret = encodeMfaSecretBase32(verifiedSecret);
      authenticatorUri = createMfaEnrollmentUri(
        verifiedSecret,
        config.issuer,
        accountEmail
      );

      if (new URL(authenticatorUri).searchParams.get("secret") !== manualSecret) {
        throw new Error("MFA URI mismatch");
      }

    } catch {
      console.error("[MFA ENROLLMENT] INTEGRITY_FAILED");
      throw new Error("MFA enrollment integrity check failed");
    } finally {
      verifiedSecret?.fill(0);
    }

    console.info("[MFA ENROLLMENT] INTEGRITY_PASS");

    const challenge = await repository.issueBoundChallenge("ENROLL");
    if (!challenge) throw new MfaRepositoryError();
    return { enrollmentToken: challenge.token, expiresAt: challenge.expiresAt.toISOString(),
      secret: manualSecret, authenticatorUri };
  } finally { secret.fill(0); }
}

// No HTTP exposure yet. B04.11 must use IP limits, TLS, no-store and no body logging.
// Never return user/password hashes or a privileged session.
export async function beginAdminMfaEnrollment(raw: unknown): Promise<MfaEnrollmentStartResult> {
  const config = requireEnabledMfaConfig();
  const input = startSchema.parse(raw);
  return withAccountLoginLimit(input.email, async () => {
    const proof = await verifyMfaPassword(input.email, input.password);
    try {
      const result = await withMfaTransaction(proof.userId, async repository => {
        repository.assertPasswordSnapshot(proof.email, proof.passwordHash);
        if (!await repository.consumeBootstrap(input.bootstrapToken)) return null;
        return startAuthorizedMfaEnrollment(repository, config, proof.email);
      });
      if (!result) throw invalidMfaCredentials();
      return result; // returned only after commit
    } catch (error) {
      if (error instanceof MfaRepositoryError) throw invalidMfaCredentials();
      throw error;
    }
  });
}

export async function confirmAdminMfaEnrollment(raw: unknown): Promise<MfaEnrollmentConfirmResult> {
  requireEnabledMfaConfig();
  const input = confirmSchema.parse(raw);
  if (!hashMfaChallengeToken(input.enrollmentToken)) throw invalidMfaCredentials();
  const userId = await findMfaChallengeOwner(input.enrollmentToken);
  if (userId === null) throw invalidMfaCredentials();
  // Return INVALID/LOCKED to let the transaction commit failure counters.
  const outcome = await withMfaTransaction(userId, repository =>
    repository.verifyTotp(input.enrollmentToken, "ENROLL", input.code)).catch((error: unknown) => {
      if (error instanceof MfaRepositoryError) throw invalidMfaCredentials();
      throw error;
    });
  if (outcome.status !== "VERIFIED") throw invalidMfaCredentials();
  return { status: "ENROLLED", recoveryCodes: outcome.recoveryCodes, signInRequired: true };
}
