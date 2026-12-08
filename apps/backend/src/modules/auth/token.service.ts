import jwt from "jsonwebtoken";

import {
  getAuthConfig,
} from "../../config/auth.js";

import type {
  AuthConfig,
} from "../../config/auth.js";

import {
  AuthError,
} from "../../errors/auth.error.js";

import {
  createOpaqueToken,
  hashOpaqueToken,
} from "../../utils/crypto.js";

import {
  AUTH_CONSTANTS,
} from "./auth.constants.js";

import type {
  AccessTokenClaims,
  SessionIdentity,
} from "./auth.types.js";

// ==================================================
// TOKEN SECURITY CONSTANTS
// ==================================================

export const TOKEN_SECURITY_CONFIG =
  Object.freeze({

    maxAccessTokenLength: 4096,

    refreshTokenLength: 43,

    refreshTokenHashLength: 64,
  });

// ==================================================
// TOKEN FORMAT PATTERNS
// ==================================================

const ACCESS_TOKEN_PATTERN =
  /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

// Canonical Base64URL representation of 32 bytes.

const REFRESH_TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

const TOKEN_HASH_PATTERN =
  /^[a-f0-9]{64}$/;

// ==================================================
// VALIDATE DATABASE ID
// ==================================================

function validId(
  value: unknown,
): value is string {

  return (
    typeof value === "string" &&

    /^[1-9][0-9]{0,19}$/.test(value) &&

    BigInt(value) <=
      AUTH_CONSTANTS.maxUnsignedBigInt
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
// VALIDATE ACCESS TOKEN FORMAT
// ==================================================

export function isValidAccessTokenFormat(
  input: unknown,
): input is string {

  return (
    typeof input === "string" &&

    input.length > 0 &&

    input.length <=
      TOKEN_SECURITY_CONFIG.maxAccessTokenLength &&

    ACCESS_TOKEN_PATTERN.test(input)
  );
}

// ==================================================
// VALIDATE REFRESH TOKEN FORMAT
// ==================================================

export function isValidRefreshToken(
  input: unknown,
): input is string {

  return (
    typeof input === "string" &&

    input.length ===
      TOKEN_SECURITY_CONFIG.refreshTokenLength &&

    REFRESH_TOKEN_PATTERN.test(input)
  );
}

// ==================================================
// VALIDATE TOKEN HASH FORMAT
// ==================================================

export function isValidTokenHash(
  input: unknown,
): input is string {

  return (
    typeof input === "string" &&

    input.length ===
      TOKEN_SECURITY_CONFIG.refreshTokenHashLength &&

    TOKEN_HASH_PATTERN.test(input)
  );
}

// ==================================================
// SIGN ACCESS TOKEN
// ==================================================

export function signAccessToken(
  identity: SessionIdentity,

  config: AuthConfig = getAuthConfig(),
): string {

  // ================================================
  // 1. VALIDATE SESSION IDENTITY
  // ================================================

  if (
    !validId(identity.userId) ||

    !validId(identity.sessionId)
  ) {

    throw new Error(
      "Invalid session identity.",
    );
  }

  // ================================================
  // 2. SIGN ACCESS TOKEN
  // ================================================

  return jwt.sign(

    {
      sid: identity.sessionId,
    },

    config.jwtKey,

    {
      algorithm:
        AUTH_CONSTANTS.jwtAlgorithm,

      subject:
        identity.userId,

      issuer:
        config.issuer,

      audience:
        config.audience,

      expiresIn:
        config.accessTtlSeconds,
    },
  );
}

// ==================================================
// VERIFY ACCESS TOKEN
// ==================================================

export function verifyAccessToken(
  token: string,

  config: AuthConfig = getAuthConfig(),
): AccessTokenClaims {

  try {

    // ==============================================
    // 1. VALIDATE TOKEN FORMAT
    // ==============================================

    if (!isValidAccessTokenFormat(token)) {

      throw new Error(
        "Invalid token format.",
      );
    }

    // ==============================================
    // 2. VERIFY SIGNATURE AND STANDARD CLAIMS
    // ==============================================

    const decoded = jwt.verify(

      token,

      config.jwtKey,

      {
        algorithms: [
          AUTH_CONSTANTS.jwtAlgorithm,
        ],

        issuer:
          config.issuer,

        audience:
          config.audience,

        ignoreExpiration: false,

        ignoreNotBefore: false,

        clockTolerance: 0,
      },
    );

    // ==============================================
    // 3. VALIDATE PAYLOAD TYPE
    // ==============================================

    if (
      typeof decoded !== "object" ||

      decoded === null ||

      Array.isArray(decoded)
    ) {

      throw new Error(
        "Invalid token payload.",
      );
    }

    // ==============================================
    // 4. EXTRACT REQUIRED CLAIMS
    // ==============================================

    const {
      sub,
      sid,
      iss,
      aud,
      iat,
      exp,
    } = decoded;

    const now =
      Math.floor(Date.now() / 1000);

    // ==============================================
    // 5. VALIDATE IDENTITY CLAIMS
    // ==============================================

    if (
      !validId(sub) ||

      !validId(sid)
    ) {

      throw new Error(
        "Invalid identity claims.",
      );
    }

    // ==============================================
    // 6. VALIDATE ISSUER AND AUDIENCE
    // ==============================================

    if (
      iss !== config.issuer ||

      aud !== config.audience
    ) {

      throw new Error(
        "Invalid token issuer or audience.",
      );
    }

    // ==============================================
    // 7. VALIDATE ISSUED-AT CLAIM
    // ==============================================

    if (
      typeof iat !== "number" ||

      !Number.isSafeInteger(iat) ||

      iat <= 0 ||

      iat > now
    ) {

      throw new Error(
        "Invalid token issued-at claim.",
      );
    }

    // ==============================================
    // 8. VALIDATE EXPIRATION CLAIM
    // ==============================================

    if (
      typeof exp !== "number" ||

      !Number.isSafeInteger(exp) ||

      exp <= iat ||

      exp <= now ||

      exp - iat >
        config.accessTtlSeconds
    ) {

      throw new Error(
        "Invalid token expiration claim.",
      );
    }

    // ==============================================
    // 9. RETURN VALIDATED CLAIMS ONLY
    // ==============================================

    return {
      sub,
      sid,
      iss,
      aud,
      iat,
      exp,
    };

  } catch {

    // Never expose JWT parsing or
    // signature verification details.

    throw invalidAccessToken();
  }
}

// ==================================================
// GENERATE REFRESH TOKEN
// ==================================================

export function generateRefreshToken():

  ReturnType<typeof createOpaqueToken> {

  const result =
    createOpaqueToken();

  if (
    !isValidRefreshToken(result.token) ||

    !isValidTokenHash(result.tokenHash)
  ) {

    throw new Error(
      "Invalid generated refresh token.",
    );
  }

  return result;
}

// ==================================================
// HASH REFRESH TOKEN
// ==================================================

export function hashRefreshToken(
  token: string,
): string {

  // Validate before processing.

  if (!isValidRefreshToken(token)) {

    throw new AuthError(
      "INVALID_REFRESH_TOKEN",

      401,

      "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
    );
  }

  const tokenHash =
    hashOpaqueToken(token);

  // Verify internal cryptographic output.

  if (!isValidTokenHash(tokenHash)) {

    throw new Error(
      "Invalid refresh token hash.",
    );
  }

  return tokenHash;
}