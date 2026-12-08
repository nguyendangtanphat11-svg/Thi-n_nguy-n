import assert from "node:assert/strict";

import {
  randomUUID,
  randomBytes,
} from "node:crypto";

import express from "express";

import {
  app,
} from "../app.js";

import {
  getPrismaClient,
  disconnectPrisma,
} from "../config/prisma.js";

import {
  ROLES,
  ROLE_CODES,
} from "../constants/roles.js";

import {
  PERMISSIONS,
  PERMISSION_CODES,
} from "../constants/permissions.js";

import {
  requireAuthentication,
} from "../middlewares/authentication.middleware.js";

import {
  requirePermission,
} from "../middlewares/authorization.middleware.js";

import {
  errorHandler,
} from "../middlewares/error-handler.js";

import {
  AUTH_IP_RATE_LIMIT_CONFIG,
} from "../modules/auth/auth.routes.js";

import {
  ACCOUNT_RATE_LIMIT_CONFIG,
} from "../modules/auth/account-rate-limit.service.js";

import {
  hashPassword,
} from "../modules/auth/password.service.js";

import {
  createRegistration,
  verifyEmailByTokenHash,
} from "../modules/auth/auth.repository.js";

import {
  revokeLoginSession,
} from "../modules/auth/session.repository.js";

import {
  createOpaqueToken,
} from "../utils/crypto.js";

import type {
  LoginResponseDto,
} from "../modules/auth/auth.dto.js";

import {
  runSecuritySuite,
  withLocalServer,
  expectHttpError,
  requireLocalTestDatabase,
} from "./auth-security-test.helpers.js";

// ==================================================
// EXPECTED DATABASE PERMISSIONS
// ==================================================

const BASE_PERMISSIONS = [

  PERMISSIONS.APPEAL_SUBMIT,

  PERMISSIONS.HANDOVER_PARTICIPATE,

  PERMISSIONS.INCIDENT_CONFIRM,

  PERMISSIONS.INCIDENT_SUBMIT,

  PERMISSIONS.MESSAGE_REPORT,

  PERMISSIONS.MESSAGE_USE,

  PERMISSIONS.PROFILE_READ,

  PERMISSIONS.PROFILE_UPDATE,

  PERMISSIONS.SESSION_MANAGE,

  PERMISSIONS.SUPPORT_PLEDGE,

  PERMISSIONS.USER_BLOCK,

  PERMISSIONS.VERIFICATION_SUBMIT,
];

const COORDINATOR_PERMISSIONS = [

  ...BASE_PERMISSIONS,

  PERMISSIONS.COORDINATION_MANAGE_HANDOVER,

  PERMISSIONS.COORDINATION_REVIEW_INCIDENT,

  PERMISSIONS.COORDINATION_REVIEW_PLEDGE,

  PERMISSIONS.COORDINATION_REVIEW_SUPPORT,
];

// ==================================================
// READ REFRESH COOKIE
// ==================================================

function readCookie(
  response: Response,
): string {

  const header =
    response.headers.get(
      "set-cookie",
    );

  assert.ok(header);

  const cookie =
    header.split(";")[0];

  assert.ok(cookie);

  return cookie;
}

// ==================================================
// TEST APPLICATION
// ==================================================

function createTestApplication() {

  const testApp =
    express();

  // These routes exist only in this test process.

  testApp.get(
    "/__security-test/allowed",

    requireAuthentication,

    requirePermission(
      PERMISSIONS.PROFILE_READ,
    ),

    (_req, res) => {

      res.status(204).end();
    },
  );

  testApp.get(
    "/__security-test/denied",

    requireAuthentication,

    requirePermission(
      PERMISSIONS.USER_MANAGE,
    ),

    (_req, res) => {

      res.status(204).end();
    },
  );

  // Mount the real backend application.

  testApp.use(app);

  testApp.use(errorHandler);

  return testApp;
}

// ==================================================
// TEST RUNNER
// ==================================================

await runSecuritySuite(
  "AUTH AUDIT INTEGRATION CHECK",

  async (check) => {

    requireLocalTestDatabase();

    const prisma =
      getPrismaClient();

    const email =
      `auth-security-${randomUUID()}@example.com`;

    const password =
      randomBytes(24).toString("hex");

    let userId:
      bigint | null = null;

    try {

      // ============================================
      // DATABASE ROLE AND PERMISSION CHECK
      // ============================================

      await check(
        "Database contains exactly five roles",

        async () => {

          const roles =
            await prisma.roles.findMany({
              select: {
                code: true,
              },
            });

          assert.deepEqual(

            roles
              .map((role) => role.code)
              .sort(),

            [...ROLE_CODES].sort(),
          );
        },
      );

      await check(
        "Database contains exactly 23 permissions",

        async () => {

          const permissions =
            await prisma.permissions.findMany({
              select: {
                code: true,
              },
            });

          assert.deepEqual(

            permissions
              .map(
                (permission) =>
                  permission.code,
              )
              .sort(),

            [...PERMISSION_CODES].sort(),
          );
        },
      );

      await check(
        "All 75 role-permission assignments",

        async () => {

          const roles =
            await prisma.roles.findMany({

              select: {

                code: true,

                role_permissions: {

                  select: {

                    permissions: {

                      select: {
                        code: true,
                      },
                    },
                  },
                },
              },
            });

          let assignmentCount = 0;

          for (const role of roles) {

            const actual =
              role.role_permissions.map(

                (assignment) =>
                  assignment.permissions.code,
              );

            assignmentCount +=
              actual.length;

            const expected =

              role.code === ROLES.ADMIN

                ? PERMISSION_CODES

                : role.code === ROLES.COORDINATOR

                  ? COORDINATOR_PERMISSIONS

                  : BASE_PERMISSIONS;

            assert.deepEqual(

              [...actual].sort(),

              [...expected].sort(),
            );
          }

          assert.equal(
            assignmentCount,
            75,
          );
        },
      );

      // ============================================
      // CREATE ISOLATED TEST ACCOUNT
      // ============================================

      const passwordHash =
        await hashPassword(password);

      const verification =
        createOpaqueToken();

      const registration =
        await createRegistration({

          email,

          passwordHash,

          fullName: "Security Integration Test",

          tokenHash:
            verification.tokenHash,

          tokenExpiresAt:
            new Date(
              Date.now() + 30 * 60_000,
            ),
        });

      assert.ok(registration);

      const testUserId =
        BigInt(registration.user.id);

      userId =
        testUserId;

      assert.ok(

        await verifyEmailByTokenHash(
          verification.tokenHash,
        ),
      );

      const auditBaseline =
        await prisma.audit_logs.findFirst({

          orderBy: {
            id: "desc",
          },

          select: {
            id: true,
          },
        });

      // ============================================
      // START ISOLATED HTTP SERVER
      // ============================================

      await withLocalServer(

        createTestApplication(),

        async (baseUrl) => {

          const authUrl =
            `${baseUrl}/api/v1/auth`;

          const input = {

            email,

            password,

            platform: "WEB",

            deviceName:
              "Security Integration Test",

            rememberMe: false,
          };

          const wrongPassword =
            "InvalidPasswordForSecurityTest123!";

          let loginRequests = 0;

          async function post(
            path: string,

            body: unknown = {},

            headers:
              Record<string, string> = {},
          ): Promise<Response> {

            if (path === "/login") {

              loginRequests += 1;
            }

            return fetch(
              `${authUrl}${path}`,

              {
                method: "POST",

                headers: {

                  "Content-Type":
                    "application/json",

                  "X-CC-Auth": "1",

                  ...headers,
                },

                body:
                  JSON.stringify(body),

                redirect: "error",

                signal:
                  AbortSignal.timeout(
                    15000,
                  ),
              },
            );
          }

          async function get(
            path: string,

            token?: string,
          ): Promise<Response> {

            return fetch(
              `${baseUrl}${path}`,

              {
                headers:
                  token
                    ? {
                        Authorization:
                          `Bearer ${token}`,
                      }
                    : {},

                redirect: "error",

                signal:
                  AbortSignal.timeout(
                    15000,
                  ),
              },
            );
          }

          let login!: LoginResponseDto;

          let firstCookie = "";

          let replacementCookie = "";

          let logoutSessionId = "";

          let secondAccessToken = "";

          // ========================================
          // LOGIN FAILURE
          // ========================================

          await check(
            "Invalid login returns HTTP 401",

            async () => {

              await expectHttpError(

                await post(
                  "/login",
                  {
                    ...input,

                    password:
                      wrongPassword,
                  },
                ),

                401,

                "INVALID_CREDENTIALS",
              );
            },
          );

          // ========================================
          // LOGIN SUCCESS
          // ========================================

          await check(
            "Successful login creates session",

            async () => {

              const response =
                await post(
                  "/login",
                  input,
                );

              assert.equal(
                response.status,
                200,
              );

              login =
                (await response.json()) as LoginResponseDto;
              assert.equal(
                login.user.id,
                testUserId.toString(),
              );

              firstCookie =
                readCookie(response);
            },
          );

          await check(
            "Authentication required returns HTTP 401",

            async () => {

              await expectHttpError(

                await get(
                  "/__security-test/allowed",
                ),

                401,

                "INVALID_ACCESS_TOKEN",
              );
            },
          );

          await check(
            "Valid permission allows access",

            async () => {

              const response =
                await get(

                  "/__security-test/allowed",

                  login.accessToken,
                );

              assert.equal(
                response.status,
                204,
              );
            },
          );

          await check(
            "Missing permission returns HTTP 403",

            async () => {

              await expectHttpError(

                await get(

                  "/__security-test/denied",

                  login.accessToken,
                ),

                403,

                "FORBIDDEN",
              );
            },
          );

          // ========================================
          // REFRESH TOKEN ROTATION
          // ========================================

          await check(
            "Refresh creates replacement cookie",

            async () => {

              const response =
                await post(
                  "/refresh",

                  {},

                  {
                    Cookie: firstCookie,
                  },
                );

              assert.equal(
                response.status,
                200,
              );

              replacementCookie =
                readCookie(response);

              assert.notEqual(
                replacementCookie,
                firstCookie,
              );

              const refreshed =
                (await response.json()) as LoginResponseDto;

              assert.equal(
                refreshed.session.id,
                login.session.id,
              );

              assert.equal(
                refreshed.session.expiresAt,
                login.session.expiresAt,
              );
            },
          );

          await check(
            "Refresh token reuse revokes session",

            async () => {

              await expectHttpError(

                await post(
                  "/refresh",

                  {},

                  {
                    Cookie: firstCookie,
                  },
                ),

                401,

                "INVALID_REFRESH_TOKEN",
              );

              const session =
                await prisma.user_sessions
                  .findUnique({

                    where: {
                      id: BigInt(
                        login.session.id,
                      ),
                    },
                  });

              assert.ok(
                session?.revoked_at,
              );
            },
          );

          // ========================================
          // LOGOUT
          // ========================================

          await check(
            "Logout creates revocation event",

            async () => {

              const response =
                await post(
                  "/login",
                  input,
                );

              assert.equal(
                response.status,
                200,
              );

              const secondLogin =
                (await response.json()) as LoginResponseDto;

              logoutSessionId =
                secondLogin.session.id;

              secondAccessToken =
                secondLogin.accessToken;

              const cookie =
                readCookie(response);

              const logout =
                await post(
                  "/logout",

                  {},

                  {
                    Cookie: cookie,
                  },
                );

              assert.equal(
                logout.status,
                204,
              );
            },
          );

          // ========================================
          // ACCOUNT RATE LIMIT
          // ========================================

          await check(
            "Account rate limit returns HTTP 429",

            async () => {

              const maximum =
                ACCOUNT_RATE_LIMIT_CONFIG
                  .maxFailedAttempts;

              for (
                let index = 0;
                index < maximum;
                index++
              ) {

                await expectHttpError(

                  await post(
                    "/login",

                    {
                      ...input,

                      password:
                        wrongPassword,
                    },
                  ),

                  401,

                  "INVALID_CREDENTIALS",
                );
              }

              const blocked =
                await post(
                  "/login",
                  input,
                );

              assert.ok(

                Number(
                  blocked.headers.get(
                    "retry-after",
                  ),
                ) > 0,
              );

              await expectHttpError(

                blocked,

                429,

                "RATE_LIMIT_EXCEEDED",
              );

              // A repeated denial should be sampled.

              await expectHttpError(

                await post(
                  "/login",
                  input,
                ),

                429,

                "RATE_LIMIT_EXCEEDED",
              );
            },
          );

          // ========================================
          // IP RATE LIMIT
          // ========================================

          await check(
            "IP rate limit returns HTTP 429",

            async () => {

              const maximum =
                AUTH_IP_RATE_LIMIT_CONFIG.login;

              assert.ok(
                loginRequests < maximum,
              );

              // Requests are sent only to the
              // isolated local test server.

              while (
                loginRequests < maximum
              ) {

                await expectHttpError(

                  await post(
                    "/login",

                    {},

                    {
                      "X-CC-Auth": "",
                    },
                  ),

                  403,

                  "AUTH_REQUEST_FORBIDDEN",
                );
              }

              const blocked =
                await post(
                  "/login",
                  input,
                );

              assert.ok(

                Number(
                  blocked.headers.get(
                    "retry-after",
                  ),
                ) > 0,
              );

              await expectHttpError(

                blocked,

                429,

                "RATE_LIMIT_EXCEEDED",
              );

              await expectHttpError(

                await post(
                  "/login",
                  input,
                ),

                429,

                "RATE_LIMIT_EXCEEDED",
              );
            },
          );

          // ========================================
          // READ NEW AUDIT EVENTS
          // ========================================

          const logs =
            await prisma.audit_logs.findMany({

              where: {

                ...(auditBaseline

                  ? {
                      id: {
                        gt: auditBaseline.id,
                      },
                    }

                  : {}),

                OR: [

                  {
                    actor_id:
                      testUserId,
                  },

                  {
                    entity_type: "USER",

                    entity_id:
                      testUserId,
                  },

                  {
                    action: {
                      in: [
                        "AUTH_ACCOUNT_RATE_LIMITED",
                        "AUTH_IP_RATE_LIMITED",
                      ],
                    },
                  },
                ],
              },
            });

          // ========================================
          // VALIDATE AUDIT CONTENT
          // ========================================

          await check(
            "Login failure audit exists",

            () => {

              const event =
                logs.find(
                  (log) =>
                    log.action ===
                      "USER_LOGIN_FAILED" &&

                    log.entity_id ===
                      testUserId,
                );

              assert.ok(event);

              assert.equal(
                event.actor_id,
                null,
              );
            },
          );

          await check(
            "Login success audit exists",

            () => {

              assert.ok(

                logs.some(

                  (log) =>

                    log.action ===
                      "USER_LOGIN_SUCCESS" &&

                    log.actor_id ===
                      testUserId &&

                    log.entity_id ===
                      BigInt(login.session.id),
                ),
              );
            },
          );

          await check(
            "Authorization denied audit exists",

            () => {

              const event =
                logs.find(

                  (log) =>

                    log.action ===
                      "AUTHORIZATION_DENIED" &&

                    log.actor_id ===
                      testUserId,
                );

              assert.ok(event);

              assert.deepEqual(
                event.details,
                {
                  reason: "FORBIDDEN",

                  policyType: "PERMISSION",

                  policyMode: "ALL",

                  requiredCodes: [
                    PERMISSIONS.USER_MANAGE,
                  ],
                },
              );
            },
          );

          await check(
            "Refresh success audit exists",

            () => {

              assert.ok(

                logs.some(

                  (log) =>

                    log.action ===
                      "USER_SESSION_REFRESHED" &&

                    log.entity_id ===
                      BigInt(login.session.id),
                ),
              );
            },
          );

          await check(
            "Logout audit exists",

            () => {

              assert.ok(

                logs.some(

                  (log) =>

                    log.action ===
                      "USER_SESSION_REVOKED" &&

                    log.entity_id ===
                      BigInt(logoutSessionId),
                ),
              );
            },
          );

          await check(
            "Refresh reuse audit exists",

            async () => {

              const event =
                await prisma.audit_logs
                  .findFirst({

                    where: {

                      action:
                        "REFRESH_TOKEN_REUSE_DETECTED",

                      entity_type:
                        "USER_SESSION",

                      entity_id:
                        BigInt(login.session.id),
                    },
                  });

              assert.ok(event);
            },
          );

          await check(
            "Account rate limit audit sampling",

            () => {

              const events =
                logs.filter(
                  (log) =>
                    log.action ===
                      "AUTH_ACCOUNT_RATE_LIMITED",
                );

              assert.equal(
                events.length,
                1,
              );

              assert.equal(
                events[0]?.actor_id,
                null,
              );
            },
          );

          await check(
            "IP rate limit audit sampling",

            () => {

              const events =
                logs.filter(
                  (log) =>
                    log.action ===
                      "AUTH_IP_RATE_LIMITED",
                );

              assert.equal(
                events.length,
                1,
              );
            },
          );

          await check(
            "Audit logs do not expose credentials",

            () => {

              const serialized =
                JSON.stringify(
                  logs.map(
                    (log) => log.details,
                  ),
                );

              const sensitiveValues = [

                password,

                wrongPassword,

                passwordHash,

                verification.token,

                verification.tokenHash,

                login.accessToken,

                secondAccessToken,

                firstCookie,

                replacementCookie,

                firstCookie.slice(
                  firstCookie.indexOf("=") + 1,
                ),

                replacementCookie.slice(
                  replacementCookie.indexOf("=") + 1,
                ),
              ];

              for (
                const value of sensitiveValues
              ) {

                assert.ok(value);

                assert.equal(
                  serialized.includes(value),
                  false,
                );
              }
            },
          );
        },
      );

    } finally {

      try {

        // Revoke only sessions owned by this
        // test account. Never delete other data.

        if (userId !== null) {

          const testUserId =
            userId;

          const sessions =
            await prisma.user_sessions
              .findMany({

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

              session.id,
            );
          }

          console.info(
            "[INFO] Test sessions revoked.",
          );

          console.info(
            "[INFO] Test account retained.",
          );
        }

      } finally {

        await disconnectPrisma();
      }
    }
  },
);