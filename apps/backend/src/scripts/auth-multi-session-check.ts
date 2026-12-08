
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

import type {
  SessionPrincipal,
} from "../modules/auth/session.repository.js";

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

type TestPlatform =
  | "WEB"
  | "ANDROID"
  | "IOS";

interface DeviceSession {

  platform: TestPlatform;

  login: LoginResponseDto;

  sessionId: bigint;

  cookie: string;

  token: string;

  tokenHash: string;

  loginStartedAt: number;

  loginFinishedAt: number;

  rememberMe: boolean;
}

// ==================================================
// TEST CONSTANTS
// ==================================================

const DAY_MS = 24 * 60 * 60 * 1000;

const TIME_TOLERANCE_MS = 5_000;

// ==================================================
// MULTI-SESSION TEST SUITE
// ==================================================

await runSecuritySuite(

  "AUTHENTICATION MULTI-SESSION CHECK",

  async (check) => {

    // ==============================================
    // ENVIRONMENT SAFETY
    // ==============================================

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

          let web!: DeviceSession;

          let android!: DeviceSession;

          let ios!: DeviceSession;

          let originalWeb!: DeviceSession;

          let originalAndroid!: DeviceSession;

          // ========================================
          // LOGIN DEVICE HELPER
          // ========================================

          async function loginDevice(

            platform: TestPlatform,

            rememberMe: boolean,

          ): Promise<DeviceSession> {

            const loginStartedAt =
              Date.now();

            const response =
              await http.post(

                "/login",

                {
                  email: identity.email,

                  password: identity.password,

                  platform,

                  deviceName:
                    `Multi-session ${platform}`,

                  rememberMe,
                },
              );

            const login =
              await readAuthTestJson<
                LoginResponseDto
              >(response);

            const loginFinishedAt =
              Date.now();

            assert.equal(

              login.user.id,

              accountId.toString(),
            );

            assert.equal(

              login.session.platform,

              platform,
            );

            assert.equal(

              login.session.deviceName,

              `Multi-session ${platform}`,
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

              loginStartedAt,

              loginFinishedAt,

              rememberMe,
            };
          }

          // ========================================
          // ASSERT DEVICE ACCESS
          // ========================================

          async function assertDeviceAccess(

            device: DeviceSession,

          ): Promise<void> {

            const response =
              await http.get(

                "/me",

                {

                  accessToken:
                    device.login.accessToken,
                },
              );

            const principal =
              await readAuthTestJson<
                SessionPrincipal
              >(response);

            assert.equal(

              principal.user.id,

              accountId.toString(),
            );

            assert.equal(

              principal.session.id,

              device.sessionId.toString(),
            );

            assert.equal(

              principal.session.platform,

              device.platform,
            );

            assert.equal(

              principal.user.status,

              "ACTIVE",
            );

            assert.equal(

              principal.user.emailVerified,

              true,
            );
          }

          // ========================================
          // ASSERT ACTIVE DATABASE SESSION
          // ========================================

          async function assertActiveSession(

            device: DeviceSession,

          ): Promise<void> {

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

              "Unexpected session refresh hash.",
            );

            assert.ok(

              session.expires_at.getTime() >
                Date.now(),
            );

            const activeTokens =
              await prisma.session_refresh_tokens.count({

                where: {

                  session_id:
                    device.sessionId,

                  used_at: null,

                  revoked_at: null,

                  replaced_by_id: null,
                },
              });

            assert.equal(

              activeTokens,

              1,
            );
          }

          // ========================================
          // ASSERT REVOKED SESSION
          // ========================================

          async function assertRevokedSession(

            device: DeviceSession,

          ): Promise<void> {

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

            assert.ok(

              session.revoked_at,
            );

            const remainingTokens =
              await prisma.session_refresh_tokens.count({

                where: {

                  session_id:
                    device.sessionId,

                  revoked_at: null,
                },
              });

            assert.equal(

              remainingTokens,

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
          }

          // ========================================
          // REFRESH DEVICE SESSION
          // ========================================

          async function refreshDevice(

            device: DeviceSession,

          ): Promise<DeviceSession> {

            const response =
              await http.post(

                "/refresh",

                {},

                {

                  cookie:
                    device.cookie,
                },
              );

            const login =
              await readAuthTestJson<
                LoginResponseDto
              >(response);

            assert.equal(

              login.user.id,

              accountId.toString(),
            );

            assert.equal(

              login.session.id,

              device.sessionId.toString(),
            );

            assert.equal(

              login.session.platform,

              device.platform,
            );

            assert.equal(

              login.session.expiresAt,

              device.login.session.expiresAt,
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

              device.sessionId.toString(),
            );

            const cookie =
              getRefreshCookie(response);

            const token =
              getRefreshCookieToken(cookie);

            const tokenHash =
              hashRefreshToken(token);

            assert.ok(

              token !== device.token,

              "Refresh token must be rotated.",
            );

            assertSecretNotExposed(

              login,

              token,
            );

            const oldToken =
              await prisma.session_refresh_tokens.findUnique({

                where: {

                  token_hash:
                    device.tokenHash,
                },
              });

            const newToken =
              await prisma.session_refresh_tokens.findUnique({

                where: {

                  token_hash: tokenHash,
                },
              });

            assert.ok(oldToken);

            assert.ok(newToken);

            assert.equal(

              oldToken.session_id,

              device.sessionId,
            );

            assert.equal(

              newToken.session_id,

              device.sessionId,
            );

            assert.ok(

              oldToken.used_at,
            );

            assert.equal(

              oldToken.replaced_by_id,

              newToken.id,
            );

            return {

              ...device,

              login,

              cookie,

              token,

              tokenHash,
            };
          }

          // ========================================
          // LOGOUT DEVICE
          // ========================================

          async function logoutDevice(

            device: DeviceSession,

          ): Promise<void> {

            const response =
              await http.post(

                "/logout",

                {},

                {

                  cookie:
                    device.cookie,
                },
              );

            assert.equal(

              response.status,

              204,
            );

            assert.equal(

              await response.text(),

              "",
            );

            await assertRevokedSession(device);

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
          }

          // ========================================
          // MS01: CREATE TEST ACCOUNT
          // ========================================

          await check(

            "MS01 - Create verified test account",

            async () => {

              const account =
                await createPendingTestAccount(

                  identity,

                  "Multi-session Test Account",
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
          // MS02: LOGIN WEB
          // ========================================

          await check(

            "MS02 - Login WEB session",

            async () => {

              web =
                await loginDevice(

                  "WEB",

                  false,
                );

              originalWeb = web;

              await assertActiveSession(web);
            },
          );

          // ========================================
          // MS03: LOGIN ANDROID
          // ========================================

          await check(

            "MS03 - Login ANDROID session",

            async () => {

              android =
                await loginDevice(

                  "ANDROID",

                  false,
                );

              originalAndroid = android;

              await assertActiveSession(android);
            },
          );

          // ========================================
          // MS04: LOGIN IOS WITH REMEMBER ME
          // ========================================

          await check(

            "MS04 - Login IOS with Remember Me",

            async () => {

              ios =
                await loginDevice(

                  "IOS",

                  true,
                );

              await assertActiveSession(ios);
            },
          );

          // ========================================
          // MS05: SESSION ISOLATION
          // ========================================

          await check(

            "MS05 - Unique session and refresh tokens",

            async () => {

              const devices = [

                web,

                android,

                ios,
              ];

              const sessionIds =
                new Set(

                  devices.map(

                    device => device.sessionId,
                  ),
                );

              const refreshTokens =
                new Set(

                  devices.map(

                    device => device.token,
                  ),
                );

              assert.equal(

                sessionIds.size,

                3,
              );

              assert.equal(

                refreshTokens.size,

                3,
              );

              const activeSessions =
                await prisma.user_sessions.count({

                  where: {

                    user_id: accountId,

                    revoked_at: null,
                  },
                });

              assert.equal(

                activeSessions,

                3,
              );
            },
          );

          // ========================================
          // MS06: SESSION LIFETIME
          // ========================================

          await check(

            "MS06 - Standard and Remember Me TTL",

            async () => {

              for (const device of [

                web,

                android,

                ios,

              ]) {

                const ttlDays =
                  device.rememberMe

                    ? config.rememberTtlDays

                    : config.refreshTtlDays;

                const expiresAt =
                  Date.parse(

                    device.login.session.expiresAt,
                  );

                assert.ok(

                  Number.isFinite(expiresAt),
                );

                const minimumExpiry =

                  device.loginStartedAt +

                  ttlDays * DAY_MS -

                  TIME_TOLERANCE_MS;

                const maximumExpiry =

                  device.loginFinishedAt +

                  ttlDays * DAY_MS +

                  TIME_TOLERANCE_MS;

                assert.ok(

                  expiresAt >= minimumExpiry &&

                  expiresAt <= maximumExpiry,

                  `Unexpected ${device.platform} session TTL.`,
                );

                const session =
                  await prisma.user_sessions.findUnique({

                    where: {

                      id: device.sessionId,
                    },
                  });

                assert.ok(session);

                assert.equal(

                  session.expires_at.toISOString(),

                  device.login.session.expiresAt,
                );
              }
            },
          );

          // ========================================
          // MS07: ALL DEVICES AUTHENTICATED
          // ========================================

          await check(

            "MS07 - All device sessions authenticated",

            async () => {

              for (const device of [

                web,

                android,

                ios,

              ]) {

                await assertDeviceAccess(device);
              }
            },
          );

          // ========================================
          // MS08: REFRESH WEB ONLY
          // ========================================

          await check(

            "MS08 - Refresh WEB without affecting others",

            async () => {

              web =
                await refreshDevice(web);

              await assertActiveSession(web);

              await assertActiveSession(android);

              await assertActiveSession(ios);

              await assertDeviceAccess(web);

              await assertDeviceAccess(android);

              await assertDeviceAccess(ios);
            },
          );

          // ========================================
          // MS09: LOGOUT WEB
          // ========================================

          await check(

            "MS09 - Logout WEB session only",

            async () => {

              await logoutDevice(web);

              await expectHttpError(

                await http.get(

                  "/me",

                  {

                    accessToken:
                      originalWeb.login.accessToken,
                  },
                ),

                401,

                "INVALID_ACCESS_TOKEN",
              );
            },
          );

          // ========================================
          // MS10: OTHER DEVICES REMAIN ACTIVE
          // ========================================

          await check(

            "MS10 - ANDROID and IOS remain active",

            async () => {

              await assertActiveSession(android);

              await assertActiveSession(ios);

              await assertDeviceAccess(android);

              await assertDeviceAccess(ios);

              const activeSessions =
                await prisma.user_sessions.count({

                  where: {

                    user_id: accountId,

                    revoked_at: null,
                  },
                });

              assert.equal(

                activeSessions,

                2,
              );
            },
          );

          // ========================================
          // MS11: REFRESH ANDROID
          // ========================================

          await check(

            "MS11 - Refresh ANDROID independently",

            async () => {

              android =
                await refreshDevice(android);

              await assertActiveSession(android);

              await assertDeviceAccess(android);

              await assertActiveSession(ios);

              await assertDeviceAccess(ios);

              await assertRevokedSession(web);
            },
          );

          // ========================================
          // MS12: ANDROID REFRESH TOKEN REUSE
          // ========================================

          await check(

            "MS12 - Detect ANDROID refresh token reuse",

            async () => {

              await expectHttpError(

                await http.post(

                  "/refresh",

                  {},

                  {

                    cookie:
                      originalAndroid.cookie,
                  },
                ),

                401,

                "INVALID_REFRESH_TOKEN",
              );

              await assertRevokedSession(android);

              await expectHttpError(

                await http.get(

                  "/me",

                  {

                    accessToken:
                      originalAndroid.login.accessToken,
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
                      android.cookie,
                  },
                ),

                401,

                "INVALID_REFRESH_TOKEN",
              );
            },
          );

          // ========================================
          // MS13: IOS SURVIVES TOKEN REUSE EVENT
          // ========================================

          await check(

            "MS13 - IOS survives ANDROID revocation",

            async () => {

              await assertActiveSession(ios);

              await assertDeviceAccess(ios);

              const activeSessions =
                await prisma.user_sessions.count({

                  where: {

                    user_id: accountId,

                    revoked_at: null,
                  },
                });

              assert.equal(

                activeSessions,

                1,
              );

              ios =
                await refreshDevice(ios);

              await assertActiveSession(ios);

              await assertDeviceAccess(ios);
            },
          );

          // ========================================
          // MS14: LOGOUT FINAL DEVICE
          // ========================================

          await check(

            "MS14 - Logout IOS and verify all sessions",

            async () => {

              await logoutDevice(ios);

              for (const device of [

                web,

                android,

                ios,

              ]) {

                await assertRevokedSession(device);
              }

              const totalSessions =
                await prisma.user_sessions.count({

                  where: {

                    user_id: accountId,
                  },
                });

              const activeSessions =
                await prisma.user_sessions.count({

                  where: {

                    user_id: accountId,

                    revoked_at: null,
                  },
                });

              assert.equal(

                totalSessions,

                3,
              );

              assert.equal(

                activeSessions,

                0,
              );
            },
          );

          // ========================================
          // MS15: SESSION AUDIT LOG
          // ========================================

          await check(

            "MS15 - Independent session audit trails",

            async () => {

              const expectations = [

                {

                  device: web,

                  finalAction:
                    "USER_SESSION_REVOKED",
                },

                {

                  device: android,

                  finalAction:
                    "REFRESH_TOKEN_REUSE_DETECTED",
                },

                {

                  device: ios,

                  finalAction:
                    "USER_SESSION_REVOKED",
                },
              ];

              for (const item of expectations) {

                const logs =
                  await prisma.audit_logs.findMany({

                    where: {

                      entity_type:
                        "USER_SESSION",

                      entity_id:
                        item.device.sessionId,

                      action: {

                        in: [

                          "USER_SESSION_REFRESHED",

                          "USER_SESSION_REVOKED",

                          "REFRESH_TOKEN_REUSE_DETECTED",
                        ],
                      },
                    },

                    select: {

                      action: true,

                      details: true,
                    },

                    orderBy: {

                      id: "asc",
                    },
                  });

                assert.deepEqual(

                  logs.map(

                    log => log.action,
                  ),

                  [

                    "USER_SESSION_REFRESHED",

                    item.finalAction,
                  ],
                );

                const details =
                  logs.map(

                    log => log.details,
                  );

                for (const secret of [

                  identity.password,

                  originalWeb.token,

                  originalWeb.tokenHash,

                  originalAndroid.token,

                  originalAndroid.tokenHash,

                  web.token,

                  web.tokenHash,

                  android.token,

                  android.tokenHash,

                  ios.token,

                  ios.tokenHash,

                  web.login.accessToken,

                  android.login.accessToken,

                  ios.login.accessToken,

                ]) {

                  assertSecretNotExposed(

                    details,

                    secret,
                  );
                }
              }
            },
          );
        },
      );

    } finally {

      // ============================================
      // CLEAN UP ISOLATED TEST ACCOUNT SESSIONS
      // ============================================

      try {

        if (userId !== null) {

          await revokeTestSessions(

            userId,

            identity.email,
          );
        }

      } finally {

        // ==========================================
        // DISCONNECT PRISMA
        // ==========================================

        await disconnectPrisma();
      }
    }
  },
);
