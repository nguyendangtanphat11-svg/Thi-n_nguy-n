
import assert from "node:assert/strict";

import {
  randomUUID,
  randomBytes,
} from "node:crypto";

import {
  getPrismaClient,
} from "../config/prisma.js";

import {
  getAuthConfig,
} from "../config/auth.js";

import {
  createOpaqueToken,
} from "../utils/crypto.js";

import {
  hashPassword,
} from "../modules/auth/password.service.js";

import {
  createRegistration,
} from "../modules/auth/auth.repository.js";

import {
  revokeLoginSession,
} from "../modules/auth/session.repository.js";

import {
  refreshCookieName,
} from "../modules/auth/session-http.middleware.js";

import {
  assertAuthTestEnvironment,
} from "./auth-test.config.js";

// ==================================================
// TEST CONSTANTS
// ==================================================

const TEST_EMAIL_PREFIX = "auth-v12-";

const TEST_EMAIL_DOMAIN = "example.com";

const HTTP_TIMEOUT_MS = 15_000;

const AUTH_API_PATH = "/api/v1/auth";

// ==================================================
// TEST TYPES
// ==================================================

export interface AuthTestIdentity {

  email: string;

  password: string;
}

export interface AuthTestRequestOptions {

  accessToken?: string;

  cookie?: string;
}

// ==================================================
// VALIDATE TEST EMAIL
// ==================================================

function assertTestEmail(
  email: string,
): void {

  const pattern =
    /^auth-v12-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@example\.com$/i;

  if (!pattern.test(email)) {

    throw new Error(
      "Operation requires an isolated test account.",
    );
  }
}

// ==================================================
// CREATE TEST IDENTITY
// ==================================================

export function createAuthTestIdentity():
  AuthTestIdentity {

  return {

    email:
      `${TEST_EMAIL_PREFIX}${randomUUID()}@${TEST_EMAIL_DOMAIN}`,

    password:
      `Test!${randomBytes(24).toString("hex")}A1`,
  };
}

// ==================================================
// CREATE PENDING TEST ACCOUNT
// ==================================================

export async function createPendingTestAccount(

  identity: AuthTestIdentity,

  fullName = "Authentication Test Account",

) {

  assertAuthTestEnvironment();

  assertTestEmail(identity.email);

  const passwordHash =
    await hashPassword(
      identity.password,
    );

  const verification =
    createOpaqueToken();

  const config =
    getAuthConfig();

  const registration =
    await createRegistration({

      email: identity.email,

      fullName,

      passwordHash,

      tokenHash:
        verification.tokenHash,

      tokenExpiresAt: new Date(
        Date.now() +
        config.emailVerificationTtlMinutes *
        60_000,
      ),
    });

  assert.ok(
    registration,
    "Unable to create isolated test account.",
  );

  return {

    userId:
      BigInt(registration.user.id),

    identity,

    verification,
  };
}

// ==================================================
// VALIDATE LOCAL HTTP ORIGIN
// ==================================================

function validateLocalHttpOrigin(
  origin: string,
): string {

  let url: URL;

  try {

    url = new URL(origin);

  } catch {

    throw new Error(
      "Invalid test HTTP origin.",
    );
  }

  if (

    url.protocol !== "http:" ||

    url.hostname !== "127.0.0.1" ||

    !url.port ||

    url.username ||

    url.password ||

    url.search ||

    url.hash ||

    url.pathname !== "/"

  ) {

    throw new Error(
      "HTTP tests require an isolated loopback server.",
    );
  }

  return url.origin;
}

// ==================================================
// VALIDATE AUTH API PATH
// ==================================================

function validateAuthPath(
  path: string,
): void {

  if (
    !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(path)
  ) {

    throw new Error(
      "Invalid authentication test API path.",
    );
  }
}

// ==================================================
// CREATE HTTP TEST CLIENT
// ==================================================

export function createAuthTestHttpClient(
  origin: string,
) {

  const baseUrl =
    `${validateLocalHttpOrigin(origin)}${AUTH_API_PATH}`;

  // ================================================
  // CREATE REQUEST HEADERS
  // ================================================

  function createHeaders(

    options: AuthTestRequestOptions,

  ): Headers {

    const headers =
      new Headers({

        Accept: "application/json",

        "X-CC-Auth": "1",
      });

    if (options.accessToken !== undefined) {

      headers.set(
        "Authorization",
        `Bearer ${options.accessToken}`,
      );
    }

    if (options.cookie !== undefined) {

      headers.set(
        "Cookie",
        options.cookie,
      );
    }

    return headers;
  }

  // ================================================
  // POST REQUEST
  // ================================================

  async function post(

    path: string,

    body: unknown = {},

    options: AuthTestRequestOptions = {},

  ): Promise<Response> {

    validateAuthPath(path);

    const headers =
      createHeaders(options);

    headers.set(
      "Content-Type",
      "application/json",
    );

    return fetch(
      `${baseUrl}${path}`,
      {
        method: "POST",

        headers,

        body: JSON.stringify(body),

        redirect: "error",

        signal: AbortSignal.timeout(
          HTTP_TIMEOUT_MS,
        ),
      },
    );
  }

  // ================================================
  // GET REQUEST
  // ================================================

  async function get(

    path: string,

    options: AuthTestRequestOptions = {},

  ): Promise<Response> {

    validateAuthPath(path);

    return fetch(
      `${baseUrl}${path}`,
      {
        method: "GET",

        headers:
          createHeaders(options),

        redirect: "error",

        signal: AbortSignal.timeout(
          HTTP_TIMEOUT_MS,
        ),
      },
    );
  }

  // ================================================
  // RETURN HTTP CLIENT
  // ================================================

  return {

    post,

    get,
  };
}

// ==================================================
// READ JSON RESPONSE
// ==================================================

export async function readAuthTestJson<T>(

  response: Response,

  expectedStatus = 200,

): Promise<T> {

  assert.equal(

    response.status,

    expectedStatus,

    "Unexpected HTTP response status.",

  );

  return (await response.json()) as T;
}

// ==================================================
// READ REFRESH COOKIE
// ==================================================

export function getRefreshCookie(

  response: Response,

): string {

  const config =
    getAuthConfig();

  const cookieName =
    refreshCookieName(config);

  const cookies =
    response.headers.getSetCookie();

  const refreshHeader =
    cookies.find(
      header =>
        header.startsWith(
          `${cookieName}=`,
        ),
    );

  if (!refreshHeader) {

    throw new Error(
      "Refresh cookie is missing.",
    );
  }

  // ================================================
  // CHECK HTTPONLY
  // ================================================

  assert.ok(

    /(?:^|;\s*)HttpOnly(?:;|$)/i.test(
      refreshHeader,
    ),

    "Refresh cookie must be HttpOnly.",

  );

  // ================================================
  // CHECK SECURE POLICY
  // ================================================

  if (config.cookieSecure) {

    assert.ok(

      /(?:^|;\s*)Secure(?:;|$)/i.test(
        refreshHeader,
      ),

      "Refresh cookie must be Secure.",

    );
  }

  // ================================================
  // EXTRACT COOKIE PAIR
  // ================================================

  const pair =
    refreshHeader
      .split(";")[0]
      ?.trim();

  if (
    !pair ||
    !pair.startsWith(`${cookieName}=`) ||
    pair.length <= cookieName.length + 1
  ) {

    throw new Error(
      "Invalid refresh cookie.",
    );
  }

  return pair;
}

// ==================================================
// READ REFRESH COOKIE TOKEN
// ==================================================

export function getRefreshCookieToken(

  cookie: string,

): string {

  const cookieName =
    refreshCookieName(
      getAuthConfig(),
    );

  const prefix =
    `${cookieName}=`;

  if (
    !cookie.startsWith(prefix)
  ) {

    throw new Error(
      "Unexpected refresh cookie name.",
    );
  }

  const token =
    cookie.slice(prefix.length);

  if (!token || /[\s;]/.test(token)) {

    throw new Error(
      "Invalid refresh cookie token.",
    );
  }

  return token;
}

// ==================================================
// ASSERT RESPONSE DOES NOT EXPOSE SECRET
// ==================================================

export function assertSecretNotExposed(

  payload: unknown,

  secret: string,

): void {

  if (!secret) {

    throw new Error(
      "Secret assertion requires a value.",
    );
  }

  const serialized =
    JSON.stringify(payload);

  if (serialized === undefined) {

    throw new Error(
      "Invalid test response payload.",
    );
  }

  // Avoid printing secret values when assertion fails.

  assert.ok(

    !serialized.includes(secret),

    "Sensitive authentication data was exposed.",

  );
}

// ==================================================
// CLEAN UP ISOLATED TEST SESSIONS
// ==================================================

export async function revokeTestSessions(

  userId: bigint,

  expectedEmail: string,

): Promise<number> {

  assertAuthTestEnvironment();

  assertTestEmail(expectedEmail);

  const prisma =
    getPrismaClient();

  // ================================================
  // VERIFY TEST ACCOUNT OWNERSHIP
  // ================================================

  const user =
    await prisma.users.findUnique({

      where: {
        id: userId,
      },

      select: {
        email: true,
      },
    });

  if (
    !user ||
    user.email !== expectedEmail
  ) {

    throw new Error(
      "Test account ownership could not be verified.",
    );
  }

  // ================================================
  // FIND NON-REVOKED TEST SESSIONS
  // ================================================

  const sessions =
    await prisma.user_sessions.findMany({

      where: {

        user_id: userId,

        revoked_at: null,
      },

      select: {

        id: true,
      },
    });

  // ================================================
  // REVOKE TEST SESSIONS
  // ================================================

  let failed = 0;

  for (const session of sessions) {

    try {

      await revokeLoginSession(

        userId,

        session.id,

      );

    } catch {

      failed += 1;
    }
  }

  if (failed > 0) {

    throw new Error(
      "One or more test sessions could not be revoked.",
    );
  }

  // ================================================
  // VERIFY CLEANUP RESULT
  // ================================================

  const remaining =
    await prisma.user_sessions.count({

      where: {

        user_id: userId,

        revoked_at: null,
      },
    });

  assert.equal(

    remaining,

    0,

    "Test session cleanup is incomplete.",

  );

  console.info(
    `[INFO] Revoked ${sessions.length} test session(s).`,
  );

  console.info(
    "[INFO] Test account retained.",
  );

  return sessions.length;
}
