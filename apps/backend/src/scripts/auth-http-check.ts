
import assert from "node:assert/strict";

import {
  randomUUID,
  randomBytes,
} from "node:crypto";

import {
  getPrismaClient,
  disconnectPrisma,
} from "../config/prisma.js";

import { getAuthConfig } from "../config/auth.js";

import { createOpaqueToken } from "../utils/crypto.js";

import {
  hashPassword,
} from "../modules/auth/password.service.js";

import {
  hashRefreshToken,
  verifyAccessToken,
} from "../modules/auth/token.service.js";

import {
  createRegistration,
  verifyEmailByTokenHash,
} from "../modules/auth/auth.repository.js";

import {
  revokeLoginSession,
} from "../modules/auth/session.repository.js";

import {
  refreshCookieName,
} from "../modules/auth/session-http.middleware.js";

import type {
  LoginResponseDto,
} from "../modules/auth/auth.dto.js";

// ==================================================
// TEST CONFIGURATION
// ==================================================

const TOTAL_TESTS = 21;

let passed = 0;

type HttpResponse =
  Awaited<ReturnType<typeof fetch>>;

function pass(name: string): void {
  passed++;
  console.log(`[PASS ${passed}] ${name}`);
}

// ==================================================
// TEST API BASE URL
// ==================================================

function getApiBaseUrl(): string {
  const configured =
    process.env.AUTH_TEST_BASE_URL ??
    "http://localhost:3000";

  const url = new URL(configured);

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(
      url.hostname
    ) ||
    url.username ||
    url.password
  ) {
    throw new Error(
      "HTTP tests require a local development server."
    );
  }

  return `${url.origin}/api/v1/auth`;
}

// ==================================================
// ASSERT HTTP ERROR
// ==================================================

async function expectError(
  response: HttpResponse,
  status: number,
  code: string,
): Promise<void> {
  assert.equal(response.status, status);

  const body = await response.json() as {
    error?: {
      code?: string;
    };
  };

  assert.equal(body.error?.code, code);
}

// ==================================================
// READ TEST COOKIE
// ==================================================

function getCookiePair(
  response: HttpResponse,
): string {
  const header =
    response.headers.get("set-cookie");

  assert.ok(header);

  const pair = header.split(";")[0];

  assert.ok(pair);

  return pair;
}

function getCookieToken(
  cookie: string,
): string {
  const separator = cookie.indexOf("=");

  assert.ok(separator > 0);

  return cookie.slice(separator + 1);
}

// ==================================================
// MAIN TEST
// ==================================================

async function main(): Promise<void> {
  console.log(
    "=========================================="
  );

  console.log("AUTH HTTP INTEGRATION CHECK");

  console.log(
    "=========================================="
  );

  if (
    process.env.NODE_ENV === "production" ||
    !process.argv.includes("--allow-test-data")
  ) {
    throw new Error(
      "Use development database and --allow-test-data."
    );
  }

  const baseUrl = getApiBaseUrl();

  console.log("[INFO] API:", baseUrl);

  const prisma = getPrismaClient();

  const config = getAuthConfig();

  const cookieName =
    refreshCookieName(config);

  const email =
    `auth-http-${randomUUID()}@example.com`;

  const password =
    randomBytes(24).toString("hex");

  const passwordHash =
    await hashPassword(password);

  const verification =
    createOpaqueToken();

  const input = {
    email,
    password,
    platform: "WEB",
    deviceName: "HTTP Integration Test",
    rememberMe: false,
  };

  let userId: bigint | null = null;

  // ===============================================
  // HTTP REQUEST HELPERS
  // ===============================================

  async function post(
    path: string,
    body: unknown = {},
    headers: Record<string, string> = {},
  ) {
    return fetch(`${baseUrl}${path}`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "X-CC-Auth": "1",
        ...headers,
      },

      body: JSON.stringify(body),

      redirect: "error",

      signal: AbortSignal.timeout(15000),
    });
  }

  async function getMe(
    token?: string,
  ) {
    const headers: Record<string, string> = {};

    if (token !== undefined) {
      headers.Authorization =
        `Bearer ${token}`;
    }

    return fetch(`${baseUrl}/me`, {
      method: "GET",
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
  }

  try {

    // =============================================
    // CREATE ISOLATED ACTIVE TEST ACCOUNT
    // =============================================

    const registration =
      await createRegistration({
        email,
        passwordHash,

        fullName: "Auth HTTP Test",

        tokenHash:
          verification.tokenHash,

        tokenExpiresAt: new Date(
          Date.now() + 30 * 60 * 1000
        ),
      });

    assert.ok(registration);

    const testUserId = BigInt(
      registration.user.id
    );

    userId = testUserId;

    const verified =
      await verifyEmailByTokenHash(
        verification.tokenHash
      );

    assert.ok(verified);

    // =============================================
    // TEST 1: CSRF HEADER REQUIRED
    // =============================================

    await expectError(
      await post("/login", input, {
        "X-CC-Auth": "",
      }),

      403,
      "AUTH_REQUEST_FORBIDDEN"
    );

    pass("Reject missing CSRF header");

    // =============================================
    // TEST 2: UNTRUSTED ORIGIN
    // =============================================

    await expectError(
      await post("/login", input, {
        Origin:
          "https://untrusted-origin.invalid",
      }),

      403,
      "AUTH_REQUEST_FORBIDDEN"
    );

    pass("Reject untrusted browser origin");

    // =============================================
    // TEST 3: CONTENT TYPE
    // =============================================

    await expectError(
      await post("/login", input, {
        "Content-Type": "text/plain",
      }),

      415,
      "UNSUPPORTED_MEDIA_TYPE"
    );

    pass("Reject unsupported content type");

    // =============================================
    // TEST 4: INVALID JSON
    // =============================================

    const malformed =
      await fetch(`${baseUrl}/login`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "X-CC-Auth": "1",
        },

        body: '{"email":',

        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });

    await expectError(
      malformed,
      400,
      "INVALID_JSON"
    );

    pass("Reject malformed JSON");

    // =============================================
    // TEST 5: INVALID DTO
    // =============================================

    await expectError(
      await post("/login", {
        ...input,
        role: "ADMIN",
      }),

      400,
      "VALIDATION_ERROR"
    );

    pass("Reject invalid login DTO");

    // =============================================
    // TEST 6: INCORRECT PASSWORD
    // =============================================

    await expectError(
      await post("/login", {
        ...input,
        password: "WrongPassword123!",
      }),

      401,
      "INVALID_CREDENTIALS"
    );

    pass("Reject incorrect credentials");

    // =============================================
    // TEST 7: SUCCESSFUL LOGIN
    // =============================================

    const allowedOrigin =
      (process.env.AUTH_ALLOWED_ORIGINS ?? "")
        .split(",")
        .map((value) => value.trim())
        .find(Boolean);

    const loginResponse = await post(
      "/login",
      input,

      allowedOrigin
        ? { Origin: allowedOrigin }
        : {}
    );

    assert.equal(
      loginResponse.status,
      200
    );

   const login = (await loginResponse.json()) as LoginResponseDto;

    assert.equal(
      login.user.id,
      testUserId.toString()
    );

    assert.equal(
      login.tokenType,
      "Bearer"
    );

    const claims = verifyAccessToken(
      login.accessToken,
      config
    );

    assert.equal(
      claims.sid,
      login.session.id
    );

    pass("Successful HTTP login and JWT");

    // =============================================
    // TEST 8: SECURE COOKIE DELIVERY
    // =============================================

    const cookieHeader =
      loginResponse.headers.get(
        "set-cookie"
      );

    assert.ok(cookieHeader);

    assert.ok(
      cookieHeader.startsWith(
        `${cookieName}=`
      )
    );

    assert.match(
      cookieHeader,
      /;\s*HttpOnly(?:;|$)/i
    );

    assert.match(
      cookieHeader,
      /;\s*Path=\/api\/v1\/auth(?:;|$)/i
    );

    assert.match(
      cookieHeader,
      new RegExp(
        `;\\s*SameSite=${config.cookieSameSite}(?:;|$)`,
        "i"
      )
    );

    assert.equal(
      /;\s*Secure(?:;|$)/i.test(
        cookieHeader
      ),
      config.cookieSecure
    );

    assert.equal(
      /;\s*Domain=/i.test(cookieHeader),
      false
    );

    assert.equal(
      loginResponse.headers.get(
        "cache-control"
      ),
      "no-store"
    );

    const firstCookie =
      getCookiePair(loginResponse);

    const firstToken =
      getCookieToken(firstCookie);

    assert.equal(
      firstToken.length,
      43
    );

    const firstHash =
      hashRefreshToken(firstToken);

    const serializedLogin =
      JSON.stringify(login);

    assert.equal(
      Object.hasOwn(
        login,
        "refreshToken"
      ),
      false
    );

    assert.ok(
      !serializedLogin.includes(firstToken)
    );

    assert.ok(
      !serializedLogin.includes(password)
    );

    assert.ok(
      !serializedLogin.includes(passwordHash)
    );

    const session =
      await prisma.user_sessions.findUnique({
        where: {
          id: BigInt(login.session.id),
        },
      });

    assert.ok(session);

    assert.equal(
      session.refresh_token_hash,
      firstHash
    );

    pass("HttpOnly refresh cookie and safe login response");

    // =============================================
    // TEST 9: ME WITHOUT TOKEN
    // =============================================

    await expectError(
      await getMe(),

      401,
      "INVALID_ACCESS_TOKEN"
    );

    pass("Reject unauthenticated me request");

    // =============================================
    // TEST 10: ME INVALID TOKEN
    // =============================================

    await expectError(
      await getMe("invalid.jwt.token"),

      401,
      "INVALID_ACCESS_TOKEN"
    );

    pass("Reject invalid Bearer token");

    // =============================================
    // TEST 11: VALID ME REQUEST
    // =============================================

    const meResponse =
      await getMe(login.accessToken);

    assert.equal(
      meResponse.status,
      200
    );

    const me = await meResponse.json() as {
      user: {
        id: string;
        roles: string[];
      };

      session: {
        id: string;
      };

      permissions: string[];
    };

    assert.equal(
      me.user.id,
      testUserId.toString()
    );

    assert.equal(
      me.session.id,
      login.session.id
    );

    assert.ok(
      me.user.roles.includes("USER")
    );

    assert.ok(
      Array.isArray(me.permissions)
    );

    pass("Get current user and permissions");

    // =============================================
    // TEST 12: REFRESH WITHOUT COOKIE
    // =============================================

    await expectError(
      await post("/refresh"),

      401,
      "INVALID_REFRESH_TOKEN"
    );

    pass("Reject refresh without cookie");

    // =============================================
    // TEST 13: REFRESH TOKEN IN JSON
    // =============================================

    await expectError(
      await post(
        "/refresh",

        {
          refreshToken: firstToken,
        },

        {
          Cookie: firstCookie,
        }
      ),

      400,
      "VALIDATION_ERROR"
    );

    pass("Reject refresh token supplied in JSON");

    // =============================================
    // TEST 14: SUCCESSFUL REFRESH
    // =============================================

    const refreshResponse =
      await post("/refresh", {}, {
        Cookie: firstCookie,
      });

    assert.equal(
      refreshResponse.status,
      200
    );

const refreshed = (await refreshResponse.json()) as LoginResponseDto;
    const secondCookie =
      getCookiePair(refreshResponse);

    const secondToken =
      getCookieToken(secondCookie);

    assert.notEqual(
      secondCookie,
      firstCookie
    );

    assert.equal(
      refreshed.session.id,
      login.session.id
    );

    assert.equal(
      refreshed.session.expiresAt,
      login.session.expiresAt
    );

    assert.ok(
      !JSON.stringify(refreshed)
        .includes(secondToken)
    );

    assert.equal(
      Object.hasOwn(
        refreshed,
        "refreshToken"
      ),
      false
    );

    const refreshedClaims =
      verifyAccessToken(
        refreshed.accessToken,
        config
      );

    assert.equal(
      refreshedClaims.sid,
      login.session.id
    );

    pass("Rotate cookie and issue access token");

    // =============================================
    // TEST 15: REFRESH TOKEN REUSE
    // =============================================

    await expectError(
      await post("/refresh", {}, {
        Cookie: firstCookie,
      }),

      401,
      "INVALID_REFRESH_TOKEN"
    );

    const revokedSession =
      await prisma.user_sessions.findUnique({
        where: {
          id: BigInt(login.session.id),
        },
      });

    assert.ok(
      revokedSession?.revoked_at
    );

    pass("Detect refresh token reuse through HTTP");

    // =============================================
    // TEST 16: REVOKED ACCESS TOKEN
    // =============================================

    await expectError(
      await getMe(
        refreshed.accessToken
      ),

      401,
      "INVALID_ACCESS_TOKEN"
    );

    pass("Reject access after session revocation");

    // =============================================
    // TEST 17: MOBILE LOGIN COOKIE DELIVERY
    // =============================================

    const mobileResponse =
      await post("/login", {
        ...input,
        platform: "ANDROID",
      });

    assert.equal(
      mobileResponse.status,
      200
    );

   const mobile = (await mobileResponse.json()) as LoginResponseDto;

    assert.equal(
      mobile.session.platform,
      "ANDROID"
    );

    assert.equal(
      Object.hasOwn(
        mobile,
        "refreshToken"
      ),
      false
    );

    const mobileCookie =
      getCookiePair(mobileResponse);

    assert.notEqual(
      mobile.session.id,
      login.session.id
    );

    pass("Mobile platform does not bypass cookie policy");

    // =============================================
    // TEST 18: LOGOUT WITHOUT ACCESS TOKEN
    // =============================================

    const logoutResponse =
      await post("/logout", {}, {
        Cookie: mobileCookie,
      });

    assert.equal(
      logoutResponse.status,
      204
    );

    assert.equal(
      await logoutResponse.text(),
      ""
    );

    const clearedCookie =
      logoutResponse.headers.get(
        "set-cookie"
      );

    assert.ok(clearedCookie);

    assert.ok(
      clearedCookie.startsWith(
        `${cookieName}=;`
      )
    );

    const loggedOut =
      await prisma.user_sessions.findUnique({
        where: {
          id: BigInt(mobile.session.id),
        },
      });

    assert.ok(loggedOut?.revoked_at);

    pass("Logout without JWT and clear cookie");

    // =============================================
    // TEST 19: ME AFTER LOGOUT
    // =============================================

    await expectError(
      await getMe(mobile.accessToken),

      401,
      "INVALID_ACCESS_TOKEN"
    );

    pass("Reject access after logout");

    // =============================================
    // TEST 20: IDEMPOTENT LOGOUT
    // =============================================

    const repeatedLogout =
      await post("/logout");

    assert.equal(
      repeatedLogout.status,
      204
    );

    pass("Idempotent logout without cookie");

    // =============================================
    // TEST 21: REFRESH AFTER LOGOUT
    // =============================================

    await expectError(
      await post("/refresh", {}, {
        Cookie: mobileCookie,
      }),

      401,
      "INVALID_REFRESH_TOKEN"
    );

    pass("Reject refresh after logout");

  } finally {

    // Revoke sessions belonging only to test user.

    if (userId !== null) {
      const testUserId: bigint = userId;

      const sessions =
        await prisma.user_sessions.findMany({
          where: {
            user_id: testUserId,
            revoked_at: null,
          },

          select: {
            id: true,
          },
        });

      for (const session of sessions) {
        await revokeLoginSession(
          testUserId,
          session.id
        );
      }

      console.log(
        "[INFO] Test sessions revoked."
      );

      console.log(
        "[INFO] Test account retained:",
        email
      );
    }
  }
}

// ==================================================
// TEST RUNNER
// ==================================================

main()
  .catch((error: unknown) => {

    // Never print tokens or assertion payloads.

    console.error(
      "[FAIL] After test",
      passed,

      error instanceof Error
        ? error.name
        : "UnknownError"
    );

    process.exitCode = 1;
  })

  .finally(async () => {
    try {
      await disconnectPrisma();
    } catch {
      console.error(
        "[FAIL] Database disconnect failed."
      );

      process.exitCode = 1;
    }

    console.log(
      "=========================================="
    );

    console.log(`TOTAL  : ${TOTAL_TESTS}`);

    console.log(`PASSED : ${passed}`);

    console.log(
      `NOT PASSED : ${TOTAL_TESTS - passed}`
    );

    console.log(
      `RESULT : ${
        passed === TOTAL_TESTS &&
        !process.exitCode
          ? "PASS"
          : "FAIL"
      }`
    );

    console.log(
      "=========================================="
    );
  });
