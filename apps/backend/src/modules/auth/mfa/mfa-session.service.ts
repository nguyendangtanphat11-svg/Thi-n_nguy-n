import { isIP } from "node:net";
import { getAuthConfig } from "../../../config/auth.js";
import { requireEnabledMfaConfig } from "../../../config/mfa.js";
import { generateRefreshToken, signAccessToken } from "../token.service.js";
import type { LoginContext, LoginResult } from "../login.service.js";
import { validateMfaLoginVerification } from "./mfa-login.validator.js";
import { invalidMfaCredentials } from "./mfa-password.service.js";
import { findMfaChallengeOwner, MfaRepositoryError, withMfaTransaction } from "./mfa.repository.js";

// Internal only. B04.11 must provide trusted HTTP context, IP limits, CSRF,
// TLS and no-store; never serialize the complete LoginResult.
export async function completeAdminMfaLogin(raw: unknown, context: LoginContext = {}): Promise<LoginResult> {
  requireEnabledMfaConfig();
  const input = validateMfaLoginVerification(raw);
  const config = getAuthConfig();
  const userId = await findMfaChallengeOwner(input.challengeToken);
  if (userId === null) throw invalidMfaCredentials();
  const { token: refreshToken, tokenHash: refreshTokenHash } = generateRefreshToken();
  const ip = context.ipAddress;
  const ipAddress = typeof ip === "string" && ip.length <= 45 && isIP(ip) !== 0 ? ip : null;
  const userAgent = typeof context.userAgent === "string"
    ? context.userAgent.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 512) || null : null;
  try {
    const outcome = await withMfaTransaction(userId, repository => repository.completeLogin(
      input.challengeToken, input.code, { refreshTokenHash, ipAddress, userAgent },
      (principal): LoginResult => {
        const remaining = Math.floor((Date.parse(principal.session.expiresAt) - Date.now()) / 1000);
        const expiresIn = Math.min(config.accessTtlSeconds, remaining);
        if (!Number.isSafeInteger(expiresIn) || expiresIn < 1) throw new MfaRepositoryError();
        const accessToken = signAccessToken({ userId: principal.user.id, sessionId: principal.session.id },
          { ...config, accessTtlSeconds: expiresIn });
        return { response: { user: principal.user, session: principal.session, accessToken,
          tokenType: "Bearer", expiresIn }, refreshToken, refreshExpiresAt: new Date(principal.session.expiresAt) };
      }));
    // Failure counters must commit before returning authentication error.
    if (outcome.status !== "SUCCESS") throw invalidMfaCredentials();
    return outcome.result;
  } catch (error: unknown) {
    if (error instanceof MfaRepositoryError) throw invalidMfaCredentials();
    throw error;
  }
}
