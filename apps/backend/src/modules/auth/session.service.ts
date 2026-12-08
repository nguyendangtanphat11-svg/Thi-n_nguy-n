import { ROLES } from "../../constants/roles.js";

import {
  getAuthConfig,
} from "../../config/auth.js";

import {
  AuthError,
} from "../../errors/auth.error.js";

import {
  generateRefreshToken,
  hashRefreshToken,
  signAccessToken,
  verifyAccessToken,
  isValidRefreshToken,
} from "./token.service.js";

import {
  findActiveSession,
  rotateRefreshToken,
  revokeLoginSession,
} from "./session.repository.js";

import {
  revokeSessionByRefreshHash,
} from "./session-logout.repository.js";

import type {
  SessionPrincipal,
} from "./session.repository.js";

import type {
  LoginResponseDto,
} from "./auth.dto.js";

// ==================================================
// REFRESH RESULT
// ==================================================

export interface RefreshResult {

  response: LoginResponseDto;

  // Internal delivery data only.

  refreshToken: string;

  refreshExpiresAt: Date;
}

// ==================================================
// INVALID REFRESH TOKEN ERROR
// ==================================================

function invalidRefreshToken(): AuthError {

  return new AuthError(
    "INVALID_REFRESH_TOKEN",

    401,

    "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
  );
}

// ==================================================
// INVALID ACCESS TOKEN ERROR
// ==================================================

function invalidAccessToken(): AuthError {

  return new AuthError(
    "INVALID_ACCESS_TOKEN",

    401,

    "Phiên xác thực không hợp lệ hoặc đã hết hạn.",
  );
}

// ==================================================
// VALIDATE REFRESH TOKEN
// ==================================================

function validateRefreshToken(
  input: unknown,
): string {

  if (!isValidRefreshToken(input)) {

    throw invalidRefreshToken();
  }

  return input;
}

// ==================================================
// AUTHENTICATE ACCESS TOKEN AND SESSION
// ==================================================

export async function authenticateSession(
  accessToken: string,
): Promise<SessionPrincipal> {

  // ================================================
  // 1. LOAD AUTH CONFIGURATION
  // ================================================

  const config =
    getAuthConfig();

  // ================================================
  // 2. VERIFY ACCESS TOKEN
  // ================================================

  const claims =
    verifyAccessToken(
      accessToken,
      config,
    );

  // ================================================
  // 3. VALIDATE CURRENT DATABASE SESSION
  // ================================================

  const principal =
    await findActiveSession(

      BigInt(claims.sub),

      BigInt(claims.sid),
    );

  // ================================================
  // 4. REJECT INVALID SESSION
  // ================================================

  if (!principal) {

    throw invalidAccessToken();
  }

  // ================================================
  // 5. RETURN CURRENT PRINCIPAL
  // ================================================

  return principal;
}

// ==================================================
// REFRESH SESSION
// ==================================================

export async function refreshSession(
  input: unknown,
): Promise<RefreshResult> {

  // ================================================
  // 1. VALIDATE REFRESH TOKEN
  // ================================================

  const currentToken =
    validateRefreshToken(input);

  // ================================================
  // 2. LOAD AUTH CONFIGURATION
  // ================================================

  const config =
    getAuthConfig();

  // ================================================
  // 3. HASH CURRENT REFRESH TOKEN
  // ================================================

  const currentHash =
    hashRefreshToken(
      currentToken,
    );

  // ================================================
  // 4. GENERATE REPLACEMENT REFRESH TOKEN
  // ================================================

  const {
    token: replacementToken,

    tokenHash: replacementHash,

  } = generateRefreshToken();

  // Prevent accidental reuse of the same hash.

  if (replacementHash === currentHash) {

    throw new Error(
      "Refresh token generation conflict.",
    );
  }

  // ================================================
  // 5. ROTATE REFRESH TOKEN IN TRANSACTION
  // ================================================

  const result =
    await rotateRefreshToken(

      currentHash,

      replacementHash,

      (principal): RefreshResult => {
        const expiresIn = principal.user.roles.includes(ROLES.ADMIN)
          ? Math.min(config.accessTtlSeconds, Math.floor((Date.parse(principal.session.expiresAt) - Date.now()) / 1000))
          : config.accessTtlSeconds;
        if (!Number.isSafeInteger(expiresIn) || expiresIn < 1) throw invalidRefreshToken();

        // ==========================================
        // 6. GENERATE REPLACEMENT ACCESS TOKEN
        // ==========================================

        const accessToken =
          signAccessToken(
            {
              userId:
                principal.user.id,

              sessionId:
                principal.session.id,
            },

            { ...config, accessTtlSeconds: expiresIn },
          );

        // ==========================================
        // 7. BUILD SAFE RESPONSE
        // ==========================================

        return {

          response: {

            user:
              principal.user,

            session:
              principal.session,

            accessToken,

            tokenType:
              "Bearer",

            expiresIn:
              expiresIn,
          },

          // Never serialize the raw refresh token
          // into the public response object.

          refreshToken:
            replacementToken,

          refreshExpiresAt:
            new Date(
              principal.session.expiresAt,
            ),
        };
      },
    );

  // ================================================
  // 8. HANDLE INVALID OR REUSED TOKEN
  // ================================================

  // The database transaction has completed.
  // Reuse detection can now return HTTP 401
  // without rolling back session revocation.

  if (result.status !== "SUCCESS") {

    throw invalidRefreshToken();
  }

  // ================================================
  // 9. RETURN COMMITTED REFRESH RESULT
  // ================================================

  return result.result;
}

// ==================================================
// LOGOUT BY ACCESS TOKEN
// ==================================================

export async function logoutSession(
  accessToken: string,
): Promise<void> {

  const config =
    getAuthConfig();

  const claims =
    verifyAccessToken(
      accessToken,

      config,
    );

  // Revoke session and its refresh token family.

  await revokeLoginSession(

    BigInt(claims.sub),

    BigInt(claims.sid),
  );
}

// ==================================================
// LOGOUT BY REFRESH TOKEN
// ==================================================

export async function logoutSessionByRefreshToken(
  input: unknown,
): Promise<void> {

  // Preserve logout idempotency.
  // Missing or invalid tokens are ignored.

  if (!isValidRefreshToken(input)) {

    return;
  }

  const tokenHash =
    hashRefreshToken(input);

  await revokeSessionByRefreshHash(
    tokenHash,
  );
}
