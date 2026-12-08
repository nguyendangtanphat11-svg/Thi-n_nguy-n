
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
  ROLES,
} from "../constants/roles.js";

import {
  PERMISSIONS,
} from "../constants/permissions.js";

import {
  registerUser,
} from "../modules/auth/auth.service.js";

import {
  findActiveSession,
} from "../modules/auth/session.repository.js";

import {
  hashRefreshToken,
  verifyAccessToken,
} from "../modules/auth/token.service.js";

import {
  refreshCookieName,
} from "../modules/auth/session-http.middleware.js";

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

interface VerificationResponse {
  user: {
    id: string;
    status: string;
    emailVerified: boolean;
  };
}

interface ExpectedAuditEvent {
  action: string;
  actorId: bigint | null;
  entityType: "USER" | "USER_SESSION";
  entityId: bigint;
}

// ==================================================
// AUTHENTICATION LIFECYCLE TEST
// ==================================================

await runSecuritySuite(
  "AUTHENTICATION LIFECYCLE CHECK",
  async (check) => {

    assertAuthTestEnvironment();

    const prisma = getPrismaClient();
    const config = getAuthConfig();
    const identity = createAuthTestIdentity();

    let userId: bigint | null = null;

    try {

      await withLocalServer(
        app,
        async (baseUrl) => {

          const http =
            createAuthTestHttpClient(baseUrl);

          const input = {
            email: identity.email,
            password: identity.password,
            platform: "WEB",
            deviceName: "Lifecycle Test",
            rememberMe: false,
          };

          let registration!:
            Awaited<ReturnType<typeof registerUser>>;

          let accountId!: bigint;

          let verification!: VerificationResponse;

          let login!: LoginResponseDto;

          let loginResponse!: Response;

          let principal!: SessionPrincipal;

          let me!: SessionPrincipal;

          let refreshed!: LoginResponseDto;

          let refreshedResponse!: Response;

          let sessionId!: bigint;

          let firstCookie!: string;
          let secondCookie!: string;

          let firstToken!: string;
          let secondToken!: string;

          let firstHash!: string;
          let secondHash!: string;

          // ========================================
          // LC01: REGISTER ACCOUNT
          // ========================================

          await check(
            "LC01 - Register isolated test account",
            async () => {

              registration = await registerUser({
                email: identity.email,
                password: identity.password,
                fullName: "Authentication Lifecycle Test",
              });

              accountId =
                BigInt(registration.response.user.id);

              userId = accountId;

              assert.equal(
                registration.response.user.email,
                identity.email,
              );

              assert.equal(
                registration.response.user.status,
                "PENDING",
              );

              assert.equal(
                registration.response.user.emailVerified,
                false,
              );

              assert.equal(
                registration.response.emailVerificationRequired,
                true,
              );

              assertSecretNotExposed(
                registration.response,
                identity.password,
              );

              assertSecretNotExposed(
                registration.response,
                registration.verification.token,
              );
            },
          );

          // ========================================
          // LC02: REGISTRATION DATABASE
          // ========================================

          await check(
            "LC02 - Registration database consistency",
            async () => {

              const user = await prisma.users.findUnique({
                where: {
                  id: accountId,
                },
                select: {
                  email: true,
                  status: true,
                  password_hash: true,
                  email_verified_at: true,
                },
              });

              assert.ok(user);

              assert.equal(user.email, identity.email);

              assert.equal(user.status, "PENDING");

              assert.equal(user.email_verified_at, null);

              assert.ok(user.password_hash);

              assert.ok(
                user.password_hash.startsWith("$argon2id$"),
                "Password must use Argon2id.",
              );

              assert.ok(
                user.password_hash !== identity.password,
                "Plain-text password stored.",
              );

              const profileCount =
                await prisma.user_profiles.count({
                  where: {
                    user_id: accountId,
                  },
                });

              assert.equal(profileCount, 1);

              const tokenCount =
                await prisma.auth_tokens.count({
                  where: {
                    user_id: accountId,
                    token_type: "VERIFY_EMAIL",
                    used_at: null,
                    revoked_at: null,
                  },
                });

              assert.equal(tokenCount, 1);
            },
          );

          // ========================================
          // LC03: REJECT PENDING LOGIN
          // ========================================

          await check(
            "LC03 - Reject login before verification",
            async () => {

              const response =
                await http.post("/login", input);

              await expectHttpError(
                response,
                401,
                "INVALID_CREDENTIALS",
              );
            },
          );

          // ========================================
          // LC04: NO SESSION BEFORE VERIFICATION
          // ========================================

          await check(
            "LC04 - Pending account has no session",
            async () => {

              const count =
                await prisma.user_sessions.count({
                  where: {
                    user_id: accountId,
                  },
                });

              assert.equal(count, 0);
            },
          );

          // ========================================
          // LC05: VERIFY EMAIL
          // ========================================

          await check(
            "LC05 - Verify email and activate account",
            async () => {

              const response =
                await http.post("/verify-email", {
                  token: registration.verification.token,
                });

              verification =
                await readAuthTestJson<
                  VerificationResponse
                >(response);

              assert.equal(
                verification.user.id,
                accountId.toString(),
              );

              assert.equal(
                verification.user.status,
                "ACTIVE",
              );

              assert.equal(
                verification.user.emailVerified,
                true,
              );

              const user = await prisma.users.findUnique({
                where: {
                  id: accountId,
                },
                select: {
                  status: true,
                  email_verified_at: true,
                },
              });

              assert.ok(user);

              assert.equal(user.status, "ACTIVE");

              assert.ok(user.email_verified_at);
            },
          );

          // ========================================
          // LC06: REJECT REUSED VERIFICATION TOKEN
          // ========================================

          await check(
            "LC06 - Reject reused verification token",
            async () => {

              await expectHttpError(
                await http.post("/verify-email", {
                  token: registration.verification.token,
                }),
                400,
                "INVALID_EMAIL_VERIFICATION_TOKEN",
              );
            },
          );

          // ========================================
          // LC07: SUCCESSFUL LOGIN
          // ========================================

          await check(
            "LC07 - Login after verification",
            async () => {

              loginResponse =
                await http.post("/login", input);

              login =
                await readAuthTestJson<LoginResponseDto>(
                  loginResponse,
                );

              assert.equal(
                login.user.id,
                accountId.toString(),
              );

              assert.equal(login.tokenType, "Bearer");

              assert.equal(login.session.platform, "WEB");

              assert.equal(
                login.session.deviceName,
                "Lifecycle Test",
              );

              assert.ok(
                typeof login.accessToken === "string" &&
                login.accessToken.length > 0,
              );

              sessionId = BigInt(login.session.id);
            },
          );

          // ========================================
          // LC08: VALIDATE JWT
          // ========================================

          await check(
            "LC08 - Validate access token claims",
            () => {

              const claims = verifyAccessToken(
                login.accessToken,
                config,
              );

              assert.equal(
                claims.sub,
                accountId.toString(),
              );

              assert.equal(
                claims.sid,
                sessionId.toString(),
              );
            },
          );

          // ========================================
          // LC09: REFRESH COOKIE
          // ========================================

          await check(
            "LC09 - Secure refresh cookie delivery",
            () => {

              firstCookie =
                getRefreshCookie(loginResponse);

              firstToken =
                getRefreshCookieToken(firstCookie);

              firstHash =
                hashRefreshToken(firstToken);

              assert.equal(firstToken.length, 43);

              assert.equal(
                Object.hasOwn(login, "refreshToken"),
                false,
              );

              assertSecretNotExposed(login, firstToken);

              assertSecretNotExposed(
                login,
                identity.password,
              );

              assert.equal(
                loginResponse.headers.get("cache-control"),
                "no-store",
              );
            },
          );

          // ========================================
          // LC10: SESSION DATABASE CONSISTENCY
          // ========================================

          await check(
            "LC10 - Active session database consistency",
            async () => {

              const session =
                await prisma.user_sessions.findUnique({
                  where: {
                    id: sessionId,
                  },
                });

              assert.ok(session);

              assert.equal(session.user_id, accountId);

              assert.equal(session.revoked_at, null);

              assert.ok(
                session.refresh_token_hash === firstHash,
                "Session refresh hash mismatch.",
              );

              assert.ok(
                session.expires_at.getTime() > Date.now(),
              );

              const activeTokens =
                await prisma.session_refresh_tokens.count({
                  where: {
                    session_id: sessionId,
                    used_at: null,
                    revoked_at: null,
                    replaced_by_id: null,
                  },
                });

              assert.equal(activeTokens, 1);
            },
          );

          // ========================================
          // LC11: GET CURRENT USER
          // ========================================

          await check(
            "LC11 - Get authenticated user",
            async () => {

              const response = await http.get("/me", {
                accessToken: login.accessToken,
              });

              me =
                await readAuthTestJson<SessionPrincipal>(
                  response,
                );

              assert.equal(
                me.user.id,
                accountId.toString(),
              );

              assert.equal(
                me.session.id,
                sessionId.toString(),
              );

              assert.equal(me.user.email, identity.email);

              assert.equal(me.user.status, "ACTIVE");

              assert.equal(me.user.emailVerified, true);
            },
          );

          // ========================================
          // LC12: ROLES AND PERMISSIONS
          // ========================================

          await check(
            "LC12 - Role and permission consistency",
            async () => {

              const result = await findActiveSession(
                accountId,
                sessionId,
              );

              assert.ok(result);

              principal = result;

              assert.deepEqual(
                [...me.user.roles].sort(),
                [...principal.user.roles].sort(),
              );

              assert.deepEqual(
                [...me.permissions].sort(),
                [...principal.permissions].sort(),
              );

              assert.deepEqual(
                me.user.roles,
                [ROLES.USER],
              );

              assert.ok(
                me.permissions.includes(
                  PERMISSIONS.PROFILE_READ,
                ),
              );

              assert.equal(
                new Set<string>(me.user.roles).has(ROLES.ADMIN),
                false,
              );

              assert.equal(
                me.permissions.includes(
                  PERMISSIONS.USER_MANAGE,
                ),
                false,
              );
            },
          );

          // ========================================
          // LC13: REFRESH SESSION
          // ========================================

          await check(
            "LC13 - Refresh authentication session",
            async () => {

              refreshedResponse =
                await http.post("/refresh", {}, {
                  cookie: firstCookie,
                });

              refreshed =
                await readAuthTestJson<LoginResponseDto>(
                  refreshedResponse,
                );

              assert.equal(
                refreshed.user.id,
                accountId.toString(),
              );

              assert.equal(
                refreshed.session.id,
                login.session.id,
              );

              assert.equal(
                refreshed.session.expiresAt,
                login.session.expiresAt,
              );

              const claims = verifyAccessToken(
                refreshed.accessToken,
                config,
              );

              assert.equal(
                claims.sub,
                accountId.toString(),
              );

              assert.equal(
                claims.sid,
                sessionId.toString(),
              );
            },
          );

          // ========================================
          // LC14: REFRESH TOKEN ROTATION
          // ========================================

          await check(
            "LC14 - Verify refresh token rotation",
            async () => {

              secondCookie =
                getRefreshCookie(refreshedResponse);

              secondToken =
                getRefreshCookieToken(secondCookie);

              secondHash =
                hashRefreshToken(secondToken);

              assert.ok(
                firstToken !== secondToken,
                "Refresh token was not rotated.",
              );

              assertSecretNotExposed(
                refreshed,
                secondToken,
              );

              assert.equal(
                Object.hasOwn(refreshed, "refreshToken"),
                false,
              );

              const oldToken =
                await prisma.session_refresh_tokens.findUnique({
                  where: {
                    token_hash: firstHash,
                  },
                });

              const newToken =
                await prisma.session_refresh_tokens.findUnique({
                  where: {
                    token_hash: secondHash,
                  },
                });

              assert.ok(oldToken);
              assert.ok(newToken);

              assert.equal(
                oldToken.session_id,
                sessionId,
              );

              assert.equal(
                newToken.session_id,
                sessionId,
              );

              assert.ok(oldToken.used_at);

              assert.equal(
                oldToken.replaced_by_id,
                newToken.id,
              );

              assert.equal(newToken.used_at, null);

              assert.equal(newToken.revoked_at, null);

              const session =
                await prisma.user_sessions.findUnique({
                  where: {
                    id: sessionId,
                  },
                });

              assert.ok(session);

              assert.ok(
                session.refresh_token_hash === secondHash,
                "Rotated session hash mismatch.",
              );
            },
          );

          // ========================================
          // LC15: ACCESS AFTER REFRESH
          // ========================================

          await check(
            "LC15 - Access with refreshed access token",
            async () => {

              const response = await http.get("/me", {
                accessToken: refreshed.accessToken,
              });

              const current =
                await readAuthTestJson<SessionPrincipal>(
                  response,
                );

              assert.equal(
                current.user.id,
                accountId.toString(),
              );

              assert.equal(
                current.session.id,
                sessionId.toString(),
              );

              assert.deepEqual(
                [...current.permissions].sort(),
                [...principal.permissions].sort(),
              );
            },
          );

          // ========================================
          // LC16: LOGOUT
          // ========================================

          await check(
            "LC16 - Logout and clear refresh cookie",
            async () => {

              const response =
                await http.post("/logout", {}, {
                  cookie: secondCookie,
                });

              assert.equal(response.status, 204);

              assert.equal(await response.text(), "");

              const cookieName =
                refreshCookieName(config);

              const cleared = response.headers
                .getSetCookie()
                .some(header =>
                  header.startsWith(`${cookieName}=;`),
                );

              assert.ok(
                cleared,
                "Refresh cookie was not cleared.",
              );
            },
          );

          // ========================================
          // LC17: SESSION REVOCATION
          // ========================================

          await check(
            "LC17 - Session and token family revoked",
            async () => {

              const session =
                await prisma.user_sessions.findUnique({
                  where: {
                    id: sessionId,
                  },
                });

              assert.ok(session);

              assert.ok(session.revoked_at);

              const activeTokens =
                await prisma.session_refresh_tokens.count({
                  where: {
                    session_id: sessionId,
                    revoked_at: null,
                  },
                });

              assert.equal(activeTokens, 0);

              const activeSession =
                await findActiveSession(
                  accountId,
                  sessionId,
                );

              assert.equal(activeSession, null);
            },
          );

          // ========================================
          // LC18: REJECT ACCESS AFTER LOGOUT
          // ========================================

          await check(
            "LC18 - Reject access after logout",
            async () => {

              await expectHttpError(
                await http.get("/me", {
                  accessToken: refreshed.accessToken,
                }),
                401,
                "INVALID_ACCESS_TOKEN",
              );

              await expectHttpError(
                await http.get("/me", {
                  accessToken: login.accessToken,
                }),
                401,
                "INVALID_ACCESS_TOKEN",
              );
            },
          );

          // ========================================
          // LC19: REJECT REFRESH AFTER LOGOUT
          // ========================================

          await check(
            "LC19 - Reject refresh after logout",
            async () => {

              await expectHttpError(
                await http.post("/refresh", {}, {
                  cookie: secondCookie,
                }),
                401,
                "INVALID_REFRESH_TOKEN",
              );
            },
          );

          // ========================================
          // LC20: COMPLETE AUDIT TRAIL
          // FIX: SUPPORT UNAUTHENTICATED ACTOR
          // ========================================

          await check(
            "LC20 - Complete authentication audit trail",
            async () => {

              // ------------------------------------
              // 1. EXPECTED AUDIT CONTRACT
              // ------------------------------------

              const expectedEvents:
                ExpectedAuditEvent[] = [

                {
                  action: "USER_REGISTERED",
                  actorId: accountId,
                  entityType: "USER",
                  entityId: accountId,
                },

                {
                  action: "USER_LOGIN_FAILED",

                  // Failed login has no authenticated actor.
                  actorId: null,

                  entityType: "USER",
                  entityId: accountId,
                },

                {
                  action: "USER_EMAIL_VERIFIED",
                  actorId: accountId,
                  entityType: "USER",
                  entityId: accountId,
                },

                {
                  action: "USER_LOGIN_SUCCESS",
                  actorId: accountId,
                  entityType: "USER_SESSION",
                  entityId: sessionId,
                },

                {
                  action: "USER_SESSION_REFRESHED",
                  actorId: accountId,
                  entityType: "USER_SESSION",
                  entityId: sessionId,
                },

                {
                  action: "USER_SESSION_REVOKED",
                  actorId: accountId,
                  entityType: "USER_SESSION",
                  entityId: sessionId,
                },
              ];

              const expectedActions =
                expectedEvents.map(
                  event => event.action,
                );

              // ------------------------------------
              // 2. QUERY ACCOUNT AND SESSION EVENTS
              // ------------------------------------

              const logs =
                await prisma.audit_logs.findMany({
                  where: {

                    action: {
                      in: expectedActions,
                    },

                    OR: [

                      {
                        actor_id: accountId,
                      },

                      {
                        entity_type: "USER",
                        entity_id: accountId,
                      },

                      {
                        entity_type: "USER_SESSION",
                        entity_id: sessionId,
                      },
                    ],
                  },

                  select: {
                    id: true,
                    actor_id: true,
                    action: true,
                    entity_type: true,
                    entity_id: true,
                    details: true,
                  },

                  orderBy: {
                    id: "asc",
                  },
                });

              // ------------------------------------
              // 3. SAFE DIAGNOSTIC OUTPUT
              // ------------------------------------

              console.info(
                "[INFO] Lifecycle audit events:",
                logs.length,
              );

              for (const log of logs) {

                console.info(

                  `[AUDIT] ${log.action}` +

                  ` | Actor: ${
                    log.actor_id === null
                      ? "NULL"
                      : log.actor_id === accountId
                        ? "TEST_USER"
                        : "UNEXPECTED"
                  }` +

                  ` | Entity: ${log.entity_type}`,
                );
              }

              // ------------------------------------
              // 4. VERIFY EACH EXPECTED EVENT
              // ------------------------------------

              let previousIndex = -1;

              for (const expected of expectedEvents) {

                const entries = logs.filter(
                  log => log.action === expected.action,
                );

                assert.equal(
                  entries.length,
                  1,
                  `Unexpected audit count: ${expected.action}`,
                );

                const entry = entries[0];

                assert.ok(entry);

                assert.equal(
                  entry.actor_id,
                  expected.actorId,
                  `Invalid actor: ${expected.action}`,
                );

                assert.equal(
                  entry.entity_type,
                  expected.entityType,
                  `Invalid entity type: ${expected.action}`,
                );

                assert.equal(
                  entry.entity_id,
                  expected.entityId,
                  `Invalid entity ID: ${expected.action}`,
                );

                const index = logs.findIndex(
                  log => log.id === entry.id,
                );

                assert.ok(
                  index > previousIndex,
                  `Unexpected audit order: ${expected.action}`,
                );

                previousIndex = index;
              }

              assert.equal(
                logs.length,
                expectedEvents.length,
                "Unexpected lifecycle audit event count.",
              );

              // ------------------------------------
              // 5. VERIFY FAILED LOGIN REASON
              // ------------------------------------

              const failedLogin = logs.find(
                log =>
                  log.action === "USER_LOGIN_FAILED",
              );

              assert.ok(failedLogin);

              assert.equal(
                failedLogin.actor_id,
                null,
                "Failed login must not authenticate an actor.",
              );

              assert.deepEqual(
                failedLogin.details,
                {
                  reason: "ACCOUNT_NOT_ACTIVE",
                },
                "Unexpected internal login failure reason.",
              );

              // ------------------------------------
              // 6. VERIFY SUCCESSFUL LOGIN METADATA
              // ------------------------------------

              const successfulLogin = logs.find(
                log =>
                  log.action === "USER_LOGIN_SUCCESS",
              );

              assert.ok(successfulLogin);

              assert.deepEqual(
                successfulLogin.details,
                {
                  platform: "WEB",
                  roles: login.user.roles,
                  sessionExpiresAt:
                    login.session.expiresAt,
                },
                "Invalid successful login audit metadata.",
              );

              // ------------------------------------
              // 7. VERIFY REFRESH METADATA
              // ------------------------------------

              const refreshEvent = logs.find(
                log =>
                  log.action === "USER_SESSION_REFRESHED",
              );

              assert.ok(refreshEvent);

              assert.deepEqual(
                refreshEvent.details,
                {
                  expiresAt: login.session.expiresAt,
                },
                "Invalid refresh audit metadata.",
              );

              // ------------------------------------
              // 8. VERIFY LOGOUT REASON
              // ------------------------------------

              const logoutEvent = logs.find(
                log =>
                  log.action === "USER_SESSION_REVOKED",
              );

              assert.ok(logoutEvent);

              assert.deepEqual(
                logoutEvent.details,
                {
                  reason: "LOGOUT",
                },
                "Invalid session revocation reason.",
              );

              // ------------------------------------
              // 9. CHECK SENSITIVE DATA EXPOSURE
              // ------------------------------------

              const details = logs.map(
                log => log.details,
              );

              for (const secret of [

                identity.password,

                registration.verification.token,

                login.accessToken,

                refreshed.accessToken,

                firstToken,

                secondToken,

                firstHash,

                secondHash,

              ]) {

                assertSecretNotExposed(
                  details,
                  secret,
                );
              }

              console.info(
                "[INFO] Audit actor policy validated.",
              );

              console.info(
                "[INFO] Audit entity consistency validated.",
              );

              console.info(
                "[INFO] Audit chronological order validated.",
              );

              console.info(
                "[INFO] Audit metadata validated.",
              );

              console.info(
                "[INFO] Audit sensitive-data check passed.",
              );
            },
          );
        },
      );

    } finally {

      // ============================================
      // CLEAN UP ISOLATED TEST SESSIONS
      // ============================================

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
