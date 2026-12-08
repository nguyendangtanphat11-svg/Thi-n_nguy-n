
import assert from "node:assert/strict";

import { app } from "../app.js";

import {
  getPrismaClient,
  disconnectPrisma,
} from "../config/prisma.js";

import {
  getAuthConfig,
} from "../config/auth.js";

import {
  verifyEmailByTokenHash,
} from "../modules/auth/auth.repository.js";

import {
  findActiveSession,
} from "../modules/auth/session.repository.js";

import {
  hashRefreshToken,
  verifyAccessToken,
} from "../modules/auth/token.service.js";

import type {
  LoginResponseDto,
} from "../modules/auth/auth.dto.js";

import {
  runSecuritySuite,
  withLocalServer,
  expectHttpError,
} from "./auth-security-test.helpers.js";

import {
  assertAuthTestEnvironment,
} from "./auth-test.config.js";

import {
  createAuthTestIdentity,
  createPendingTestAccount,
  createAuthTestHttpClient,
  readAuthTestJson,
  getRefreshCookie,
  getRefreshCookieToken,
  assertSecretNotExposed,
  revokeTestSessions,
} from "./auth-test.helpers.js";

// ==================================================
// TEST TYPES
// ==================================================

type TestPlatform = "WEB" | "ANDROID";

interface ConcurrentSession {

  platform: TestPlatform;

  login: LoginResponseDto;

  sessionId: bigint;

  cookie: string;

  token: string;

  tokenHash: string;
}

// ==================================================
// EXECUTE TWO CONCURRENT OPERATIONS
// ==================================================

async function executeConcurrently<T>(

  first: Promise<T>,

  second: Promise<T>,

): Promise<[T, T]> {

  // Wait for both operations before cleanup,
  // including when either operation fails.

  const [left, right] =
    await Promise.allSettled(
      [first, second] as const,
    );

  if (
    left.status !== "fulfilled" ||
    right.status !== "fulfilled"
  ) {

    throw new Error(
      "Concurrent test operation failed.",
    );
  }

  return [
    left.value,
    right.value,
  ];
}

// ==================================================
// CONCURRENCY TEST SUITE
// ==================================================

await runSecuritySuite(

  "AUTHENTICATION CONCURRENCY CHECK",

  async (check) => {

    assertAuthTestEnvironment();

    const prisma =
      getPrismaClient();

    const config =
      getAuthConfig();

    const identity =
      createAuthTestIdentity();

    let userId: bigint | null = null;

    try {

      await withLocalServer(

        app,

        async (baseUrl) => {

          const http =
            createAuthTestHttpClient(baseUrl);

          let accountId!: bigint;

          let web!: ConcurrentSession;

          let android!: ConcurrentSession;

          // ========================================
          // READ AUTHENTICATION RESPONSE
          // ========================================

          async function readSession(

            response: Response,

            platform: TestPlatform,

          ): Promise<ConcurrentSession> {

            const login =
              await readAuthTestJson<
                LoginResponseDto
              >(response);

            assert.equal(

              login.user.id,

              accountId.toString(),
            );

            assert.equal(

              login.session.platform,

              platform,
            );

            assert.equal(

              login.tokenType,

              "Bearer",
            );

            const claims =
              verifyAccessToken(

                login.accessToken,

                config,
              );

            assert.equal(

              claims.sub,

              accountId.toString(),
            );

            assert.equal(

              claims.sid,

              login.session.id,
            );

            const cookie =
              getRefreshCookie(response);

            const token =
              getRefreshCookieToken(cookie);

            assert.equal(

              Object.hasOwn(
                login,
                "refreshToken",
              ),

              false,
            );

            assertSecretNotExposed(
              login,
              token,
            );

            assertSecretNotExposed(
              login,
              identity.password,
            );

            return {

              platform,

              login,

              sessionId:
                BigInt(login.session.id),

              cookie,

              token,

              tokenHash:
                hashRefreshToken(token),
            };
          }

          // ========================================
          // LOGIN DEVICE
          // ========================================

          async function loginDevice(

            platform: TestPlatform,

          ): Promise<ConcurrentSession> {

            const response =
              await http.post(

                "/login",

                {

                  email: identity.email,

                  password: identity.password,

                  platform,

                  deviceName:
                    `Concurrent ${platform}`,

                  rememberMe: false,
                },
              );

            return readSession(
              response,
              platform,
            );
          }

          // ========================================
          // REFRESH DEVICE
          // ========================================

          async function refreshDevice(

            device: ConcurrentSession,

          ): Promise<ConcurrentSession> {

            const response =
              await http.post(

                "/refresh",

                {},

                {

                  cookie: device.cookie,
                },
              );

            const refreshed =
              await readSession(

                response,

                device.platform,
              );

            assert.equal(

              refreshed.sessionId,

              device.sessionId,
            );

            assert.equal(

              refreshed.login.session.expiresAt,

              device.login.session.expiresAt,
            );

            assert.ok(

              refreshed.token !== device.token,

              "Refresh token was not rotated.",
            );

            return refreshed;
          }

          // ========================================
          // ASSERT ACTIVE SESSION
          // ========================================

          async function assertActiveSession(

            device: ConcurrentSession,

          ): Promise<void> {

            const principal =
              await findActiveSession(

                accountId,

                device.sessionId,
              );

            assert.ok(principal);

            assert.equal(

              principal.user.id,

              accountId.toString(),
            );

            const session =
              await prisma.user_sessions.findUnique({

                where: {

                  id: device.sessionId,
                },
              });

            assert.ok(session);

            assert.equal(

              session.user_id,

              accountId,
            );

            assert.equal(

              session.platform,

              device.platform,
            );

            assert.equal(

              session.revoked_at,

              null,
            );

            assert.ok(

              session.refresh_token_hash ===
                device.tokenHash,

              "Refresh token hash mismatch.",
            );

            const activeTokens =
              await prisma.session_refresh_tokens.findMany({

                where: {

                  session_id: device.sessionId,

                  revoked_at: null,

                  used_at: null,

                  replaced_by_id: null,
                },

                select: {

                  token_hash: true,
                },
              });

            assert.equal(
              activeTokens.length,
              1,
            );

            assert.ok(

              activeTokens[0]?.token_hash ===
                device.tokenHash,

              "Active token history mismatch.",
            );
          }

          // ========================================
          // ASSERT ROTATION HISTORY
          // ========================================

          async function assertRotationHistory(

            previous: ConcurrentSession,

            current: ConcurrentSession,

          ): Promise<void> {

            const oldToken =
              await prisma.session_refresh_tokens.findUnique({

                where: {

                  token_hash:
                    previous.tokenHash,
                },
              });

            const newToken =
              await prisma.session_refresh_tokens.findUnique({

                where: {

                  token_hash:
                    current.tokenHash,
                },
              });

            assert.ok(oldToken);

            assert.ok(newToken);

            assert.equal(

              oldToken.session_id,

              previous.sessionId,
            );

            assert.equal(

              newToken.session_id,

              current.sessionId,
            );

            assert.ok(
              oldToken.used_at,
            );

            assert.equal(

              oldToken.replaced_by_id,

              newToken.id,
            );

            assert.equal(

              newToken.used_at,

              null,
            );

            assert.equal(

              newToken.revoked_at,

              null,
            );
          }

          // ========================================
          // CC01: PREPARE TEST ACCOUNT
          // ========================================

          await check(

            "CC01 - Create isolated verified account",

            async () => {

              const account =
                await createPendingTestAccount(

                  identity,

                  "Authentication Concurrency Test",
                );

              accountId =
                account.userId;

              userId =
                accountId;

              const verified =
                await verifyEmailByTokenHash(

                  account.verification.tokenHash,
                );

              assert.ok(verified);

              assert.equal(

                verified.user.status,

                "ACTIVE",
              );

              assert.equal(

                verified.user.emailVerified,

                true,
              );
            },
          );

          // ========================================
          // CC02: CONCURRENT LOGIN
          // ========================================

          await check(

            "CC02 - Concurrent WEB and ANDROID login",

            async () => {

              [web, android] =
                await executeConcurrently(

                  loginDevice("WEB"),

                  loginDevice("ANDROID"),
                );

              assert.notEqual(

                web.sessionId,

                android.sessionId,
              );

              assert.ok(

                web.token !== android.token,

                "Concurrent sessions share a token.",
              );

              assert.ok(

                web.tokenHash !== android.tokenHash,

                "Concurrent sessions share a token hash.",
              );
            },
          );

          // ========================================
          // CC03: DATABASE CONSISTENCY
          // ========================================

          await check(

            "CC03 - Concurrent login database consistency",

            async () => {

              await assertActiveSession(web);

              await assertActiveSession(android);

              const totalSessions =
                await prisma.user_sessions.count({

                  where: {

                    user_id: accountId,
                  },
                });

              assert.equal(
                totalSessions,
                2,
              );

              const user =
                await prisma.users.findUnique({

                  where: {

                    id: accountId,
                  },

                  select: {

                    status: true,

                    last_login_at: true,
                  },
                });

              assert.ok(user);

              assert.equal(

                user.status,

                "ACTIVE",
              );

              assert.ok(
                user.last_login_at,
              );
            },
          );

          // ========================================
          // CC04: CONCURRENT INDEPENDENT REFRESH
          // ========================================

          await check(

            "CC04 - Concurrent independent session refresh",

            async () => {

              const previousWeb = web;

              const previousAndroid = android;

              [web, android] =
                await executeConcurrently(

                  refreshDevice(previousWeb),

                  refreshDevice(previousAndroid),
                );

              assert.ok(

                web.tokenHash !== android.tokenHash,

                "Rotated tokens are not independent.",
              );

              await assertRotationHistory(

                previousWeb,

                web,
              );

              await assertRotationHistory(

                previousAndroid,

                android,
              );

              await assertActiveSession(web);

              await assertActiveSession(android);

              const [webResponse, androidResponse] =
                await executeConcurrently(

                  http.get(

                    "/me",

                    {
                      accessToken:
                        web.login.accessToken,
                    },
                  ),

                  http.get(

                    "/me",

                    {
                      accessToken:
                        android.login.accessToken,
                    },
                  ),
                );

              const webPrincipal =
                await readAuthTestJson<{
                  user: { id: string };
                  session: { id: string };
                }>(webResponse);

              const androidPrincipal =
                await readAuthTestJson<{
                  user: { id: string };
                  session: { id: string };
                }>(androidResponse);

              assert.equal(

                webPrincipal.user.id,

                accountId.toString(),
              );

              assert.equal(

                androidPrincipal.user.id,

                accountId.toString(),
              );

              assert.equal(

                webPrincipal.session.id,

                web.sessionId.toString(),
              );

              assert.equal(

                androidPrincipal.session.id,

                android.sessionId.toString(),
              );
            },
          );

          // ========================================
          // CC05: CONCURRENT LOGOUT
          // ========================================

          await check(

            "CC05 - Concurrent logout consistency",

            async () => {

              const responses =
                await executeConcurrently(

                  http.post(

                    "/logout",

                    {},

                    {
                      cookie: web.cookie,
                    },
                  ),

                  http.post(

                    "/logout",

                    {},

                    {
                      cookie: android.cookie,
                    },
                  ),
                );

              for (const response of responses) {

                assert.equal(

                  response.status,

                  204,
                );

                assert.equal(

                  await response.text(),

                  "",
                );
              }

              for (const device of [

                web,

                android,

              ]) {

                const session =
                  await prisma.user_sessions.findUnique({

                    where: {

                      id: device.sessionId,
                    },
                  });

                assert.ok(session);

                assert.ok(
                  session.revoked_at,
                );

                const activeTokens =
                  await prisma.session_refresh_tokens.count({

                    where: {

                      session_id:
                        device.sessionId,

                      revoked_at: null,
                    },
                  });

                assert.equal(
                  activeTokens,
                  0,
                );

                assert.equal(

                  await findActiveSession(

                    accountId,

                    device.sessionId,
                  ),

                  null,
                );

                await expectHttpError(

                  await http.get(

                    "/me",

                    {

                      accessToken:
                        device.login.accessToken,
                    },
                  ),

                  401,

                  "INVALID_ACCESS_TOKEN",
                );

                await expectHttpError(

                  await http.post(

                    "/refresh",

                    {},

                    {

                      cookie:
                        device.cookie,
                    },
                  ),

                  401,

                  "INVALID_REFRESH_TOKEN",
                );

                const auditCount =
                  await prisma.audit_logs.count({

                    where: {

                      action:
                        "USER_SESSION_REVOKED",

                      entity_type:
                        "USER_SESSION",

                      entity_id:
                        device.sessionId,
                    },
                  });

                assert.equal(

                  auditCount,

                  1,
                );
              }

              const activeSessions =
                await prisma.user_sessions.count({

                  where: {

                    user_id: accountId,

                    revoked_at: null,
                  },
                });

              assert.equal(

                activeSessions,

                0,
              );
            },
          );
        },
      );

    } finally {

      try {

        if (userId !== null) {

          await revokeTestSessions(

            userId,

            identity.email,
          );
        }

      } finally {

        await disconnectPrisma();
      }
    }
  },
);
