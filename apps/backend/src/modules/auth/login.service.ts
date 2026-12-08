import { randomBytes } from "node:crypto";

import { isIP } from "node:net";

import { getAuthConfig } from "../../config/auth.js";

import { AuthError } from "../../errors/auth.error.js";

import {
  hashPassword,
  verifyPassword,
} from "./password.service.js";

import {
  generateRefreshToken,
  signAccessToken,
} from "./token.service.js";

import {
  validateLoginInput,
} from "./auth.validator.js";

import {
  withAccountLoginLimit,
} from "./account-rate-limit.service.js";

import {
  findLoginAccount,
  createLoginSession,
  recordLoginFailure,
  LoginSessionPolicyError,
} from "./login.repository.js";

import type {
  LoginFailureReason,
} from "./login.repository.js";

import type {
  LoginResponseDto,
} from "./auth.dto.js";

// ==================================================
// LOGIN REQUEST CONTEXT
// ==================================================

export interface LoginContext {
  allowAdminMfaChallenge?: boolean;
  ipAddress?: string | null | undefined;
  userAgent?: string | null | undefined;
}

// ==================================================
// INTERNAL LOGIN RESULT
// ==================================================

export interface LoginResult {
  response: LoginResponseDto;

  // Internal delivery data.
  // Never serialize the entire LoginResult.

  refreshToken: string;
  refreshExpiresAt: Date;
}

// ==================================================
// VALIDATED LOGIN INPUT
// ==================================================

type ValidatedLoginInput =
  ReturnType<typeof validateLoginInput>;

// ==================================================
// ACCOUNT STATE TYPE
// ==================================================

type LoginAccount = NonNullable<
  Awaited<ReturnType<typeof findLoginAccount>>
>;

type LoginAccountState = Pick<
  LoginAccount,
  | "status"
  | "email_verified_at"
  | "deleted_at"
>;

// ==================================================
// GENERIC AUTHENTICATION ERROR
// ==================================================

const INVALID_CREDENTIALS_MESSAGE =
  "Email hoặc mật khẩu không hợp lệ.";

// ==================================================
// DUMMY PASSWORD HASH
// ==================================================

let dummyHashPromise:
  Promise<string> | undefined;

function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {

    const dummyPassword =
      randomBytes(32).toString("hex");

    dummyHashPromise =
      hashPassword(dummyPassword);
  }

  return dummyHashPromise;
}

// ==================================================
// INITIALIZE LOGIN SERVICE
// ==================================================

// Call before accepting authentication traffic.

export async function initializeLoginService():
  Promise<void> {

  await getDummyPasswordHash();
}

// ==================================================
// NORMALIZE IP ADDRESS
// ==================================================

function normalizeIpAddress(
  value: string | null | undefined,
): string | null {

  if (
    !value ||
    value.length > 45 ||
    isIP(value) === 0
  ) {
    return null;
  }

  return value;
}

// ==================================================
// NORMALIZE USER AGENT
// ==================================================

function normalizeUserAgent(
  value: string | null | undefined,
): string | null {

  if (!value) {
    return null;
  }

  const normalized = value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 512);

  return normalized || null;
}

// ==================================================
// CHECK ACCOUNT ELIGIBILITY
// ==================================================

export function getLoginAccountFailure(
  account: LoginAccountState,
): LoginFailureReason | null {

  if (account.deleted_at !== null) {
    return "ACCOUNT_DELETED";
  }

  if (account.status !== "ACTIVE") {
    return "ACCOUNT_NOT_ACTIVE";
  }

  if (account.email_verified_at === null) {
    return "EMAIL_NOT_VERIFIED";
  }

  return null;
}

// ==================================================
// REJECT LOGIN AND RECORD FAILURE
// ==================================================

async function rejectLogin(
  userId: bigint | null,
  reason: LoginFailureReason,
): Promise<never> {

  await recordLoginFailure(
    userId,
    reason,
  );

  // Return a generic authentication error.
  // Never expose internal account status.

  throw new AuthError(
    "INVALID_CREDENTIALS",
    401,
    INVALID_CREDENTIALS_MESSAGE,
  );
}

// ==================================================
// INTERNAL LOGIN SERVICE
// ==================================================

async function loginUserInternal(
  data: ValidatedLoginInput,

  context: LoginContext,

): Promise<LoginResult> {

  // ================================================
  // 1. LOAD AUTH CONFIGURATION
  // ================================================

  const config =
    getAuthConfig();

  // ================================================
  // 2. INITIALIZE DUMMY PASSWORD HASH
  // ================================================

  const dummyHash =
    await getDummyPasswordHash();

  // ================================================
  // 3. FIND ACCOUNT BY NORMALIZED EMAIL
  // ================================================

  const account =
    await findLoginAccount(data.email);

  // ================================================
  // 4. SELECT PASSWORD HASH
  // ================================================

  const hasSupportedHash =
    account !== null &&
    account.password_hash.startsWith(
      "$argon2id$",
    );

  const passwordHash =
    account && hasSupportedHash
      ? account.password_hash
      : dummyHash;

  // ================================================
  // 5. VERIFY PASSWORD
  // ================================================

  // Unknown accounts still perform Argon2id work.

  const passwordMatches =
    await verifyPassword(
      data.password,
      passwordHash,
    );

  if (
    !account ||
    !hasSupportedHash ||
    !passwordMatches
  ) {
    return rejectLogin(
      account?.id ?? null,
      "INVALID_CREDENTIALS",
    );
  }

  // ================================================
  // 6. CHECK ACCOUNT ELIGIBILITY
  // ================================================

  // Account status is checked only after successful
  // password verification.

  const accountFailure =
    getLoginAccountFailure(account);

  if (accountFailure !== null) {
    return rejectLogin(
      account.id,
      accountFailure,
    );
  }

  // ================================================
  // 7. CALCULATE SESSION LIFETIME
  // ================================================

  const ttlDays =
    data.rememberMe
      ? config.rememberTtlDays
      : config.refreshTtlDays;

  // ================================================
  // 8. GENERATE OPAQUE REFRESH TOKEN
  // ================================================

  const {
    token: refreshToken,

    tokenHash: refreshTokenHash,

  } = generateRefreshToken();

  // ================================================
  // 9. CREATE SESSION TRANSACTION
  // ================================================

  let result: LoginResult | null;

  try {

    result = await createLoginSession(
      {
        userId: account.id,

        email: data.email,

        expectedPasswordHash:
          account.password_hash,

        refreshTokenHash,

        platform: data.platform,

        deviceName:
          data.deviceName ?? null,

        ipAddress:
          normalizeIpAddress(
            context.ipAddress,
          ),

        userAgent:
          normalizeUserAgent(
            context.userAgent,
          ),

        ttlDays,
      },

      // Execute before transaction commit.

      (sessionResult): LoginResult => {

        // ==========================================
        // 10. GENERATE JWT ACCESS TOKEN
        // ==========================================

        const accessToken =
          signAccessToken(
            {
              userId:
                sessionResult.user.id,

              sessionId:
                sessionResult.session.id,
            },
            config,
          );

        // ==========================================
        // 11. CONSTRUCT SAFE RESPONSE
        // ==========================================

        return {
          response: {
            user:
              sessionResult.user,

            session:
              sessionResult.session,

            accessToken,

            tokenType: "Bearer",

            expiresIn:
              config.accessTtlSeconds,
          },

          // Internal delivery data.
          // Never include in public JSON response.

          refreshToken,

          refreshExpiresAt: new Date(
            sessionResult.session.expiresAt,
          ),
        };
      },
    );

  } catch (error: unknown) {

    // ==============================================
    // 12. HANDLE ROLE-POLICY FAILURES
    // ==============================================

    if (
      error instanceof
        LoginSessionPolicyError
    ) {
      if (error.reason === "MFA_REQUIRED" && context.allowAdminMfaChallenge === true && data.platform === "WEB") {
        throw new AuthError("MFA_REQUIRED", 403, "Cần xác thực quản trị qua email.");
      }
      return rejectLogin(
        account.id,
        error.reason,
      );
    }

    // Unexpected infrastructure errors must not
    // be converted into authentication failures.

    throw error;
  }

  // ================================================
  // 13. REJECT CHANGED ACCOUNT STATE
  // ================================================

  if (!result) {
    return rejectLogin(
      account.id,
      "ACCOUNT_CHANGED",
    );
  }

  // ================================================
  // 14. RETURN COMMITTED LOGIN RESULT
  // ================================================

  return result;
}

// ==================================================
// PUBLIC LOGIN SERVICE
// ==================================================

export async function loginUser(
  input: unknown,

  context: LoginContext = {},

): Promise<LoginResult> {

  // ================================================
  // 1. VALIDATE AND NORMALIZE INPUT
  // ================================================

  const data =
    validateLoginInput(input);

  // ================================================
  // 2. APPLY ACCOUNT RATE LIMITING
  // ================================================

  // Reserve an attempt before database lookup
  // and expensive Argon2id password verification.
  //
  // SUCCESS:
  // Reset failed-attempt counter.
  //
  // AUTHENTICATION FAILURE:
  // Increase failed-attempt counter.
  //
  // INFRASTRUCTURE FAILURE:
  // Release reservation without increasing counter.
  //
  // RATE LIMIT EXCEEDED:
  // Reject request with HTTP 429.

  return withAccountLoginLimit(
    data.email,

    () => loginUserInternal(
      data,
      context,
    ),
  );
}
