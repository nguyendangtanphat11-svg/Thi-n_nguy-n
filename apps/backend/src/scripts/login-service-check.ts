
import assert from "node:assert/strict";

import {
  randomUUID,
  randomBytes,
} from "node:crypto";

import { ZodError } from "zod";

import {
  getPrismaClient,
  disconnectPrisma,
} from "../config/prisma.js";

import {
  getAuthConfig,
} from "../config/auth.js";

import {
  AuthError,
} from "../errors/auth.error.js";

import {
  createOpaqueToken,
} from "../utils/crypto.js";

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
  findLoginAccount,
  createLoginSession,
  assertLoginRolePolicy,
  LoginSessionPolicyError,
} from "../modules/auth/login.repository.js";

import {
  loginUser,
  initializeLoginService,
  getLoginAccountFailure,
} from "../modules/auth/login.service.js";

// ==================================================
// TEST CONFIGURATION
// ==================================================

const TOTAL_TESTS = 22;

const DAY_MS = 24 * 60 * 60 * 1000;

let passed = 0;

function pass(name: string): void {
  passed++;

  console.log(
    `[PASS ${passed}] ${name}`
  );
}

// ==================================================
// ASSERT GENERIC LOGIN ERROR
// ==================================================

async function expectLoginFailure(
  input: unknown
): Promise<void> {

  await assert.rejects(
    () => loginUser(input),

    (error: unknown) =>
      error instanceof AuthError &&
      error.code === "INVALID_CREDENTIALS" &&
      error.statusCode === 401 &&
      error.message ===
        "Email hoặc mật khẩu không hợp lệ."
  );
}

// ==================================================
// MAIN TEST
// ==================================================

async function main(): Promise<void> {

  console.log(
    "=========================================="
  );

  console.log("LOGIN SERVICE CHECK");

  console.log(
    "=========================================="
  );

  // Development safety guard

  if (
    process.env.NODE_ENV === "production" ||
    !process.argv.includes("--allow-test-data")
  ) {
    throw new Error(
      "Use development database and --allow-test-data."
    );
  }

  const prisma = getPrismaClient();

  const config = getAuthConfig();

  await initializeLoginService();

  const email =
    `login-service-${randomUUID()}@example.com`;

  const password =
    randomBytes(24).toString("hex");

  const validInput = {
    email,
    password,
    platform: "WEB",
    deviceName: "Login Service Test",
    rememberMe: false,
  };

  const context = {
    ipAddress: "127.0.0.1",
    userAgent: "Community Connect Test",
  };

  let userId: bigint | null = null;

  try {

    // =============================================
    // TEST 1: UNKNOWN EMAIL
    // =============================================

    await expectLoginFailure(validInput);

    pass("Reject unknown email");

    // Create isolated test account

    const passwordHash =
      await hashPassword(password);

    const verification =
      createOpaqueToken();

    const registration =
      await createRegistration({
        email,
        passwordHash,

        fullName: "Login Service Test",

        tokenHash:
          verification.tokenHash,

        tokenExpiresAt: new Date(
          Date.now() +
            30 * 60 * 1000
        ),
      });

    assert.ok(registration);

    const testUserId = BigInt(
      registration.user.id
    );

    userId = testUserId;

    // =============================================
    // TEST 2: WRONG PASSWORD ON PENDING
    // =============================================

    await expectLoginFailure({
      ...validInput,
      password: "IncorrectPassword123!",
    });

    pass("Reject incorrect password on PENDING account");

    // =============================================
    // TEST 3: CORRECT PASSWORD BUT PENDING
    // =============================================

    await expectLoginFailure(validInput);

    pass("Reject unverified PENDING account");

    // =============================================
    // TEST 4: NO SESSION CREATED
    // =============================================

    assert.equal(
      await prisma.user_sessions.count({
        where: {
          user_id: testUserId,
        },
      }),
      0
    );

    const pending =
      await findLoginAccount(email);

    assert.ok(pending);

    assert.equal(
      pending.last_login_at,
      null
    );

    pass("No session or last_login_at on rejected login");

    // =============================================
    // TEST 5: VERIFY ACCOUNT
    // =============================================

    const verified =
      await verifyEmailByTokenHash(
        verification.tokenHash
      );

    assert.ok(verified);

    const active =
      await findLoginAccount(email);

    assert.ok(active);

    assert.equal(
      active.status,
      "ACTIVE"
    );

    assert.ok(
      active.email_verified_at
    );

    pass("Activate test account");

    // =============================================
    // TEST 6: INVALID INPUT
    // =============================================

    await assert.rejects(
      () =>
        loginUser({
          ...validInput,
          role: "ADMIN",
        }),
      ZodError
    );

    pass("Reject invalid login payload");

    // =============================================
    // TEST 7: ACTIVE ACCOUNT WRONG PASSWORD
    // =============================================

    await expectLoginFailure({
      ...validInput,
      password: "WrongPassword123!",
    });

    pass("Reject incorrect password on ACTIVE account");

    // =============================================
    // TEST 8: VERIFY NO SESSION
    // =============================================

    assert.equal(
      await prisma.user_sessions.count({
        where: {
          user_id: testUserId,
        },
      }),
      0
    );

    pass("Incorrect password does not create session");

    // =============================================
    // TEST 9: SUCCESSFUL WEB LOGIN
    // =============================================

    const result = await loginUser(
      validInput,
      context
    );

    assert.equal(
      result.response.user.id,
      testUserId.toString()
    );

    assert.equal(
      result.response.user.status,
      "ACTIVE"
    );

    assert.equal(
      result.response.user.emailVerified,
      true
    );

    assert.ok(
      result.response.user.roles.includes(
        "USER"
      )
    );

    assert.equal(
      result.response.session.platform,
      "WEB"
    );

    assert.equal(
      result.response.tokenType,
      "Bearer"
    );

    pass("Successful WEB login");

    // =============================================
    // TEST 10: VERIFY JWT
    // =============================================

    const claims = verifyAccessToken(
      result.response.accessToken,
      config
    );

    assert.equal(
      claims.sub,
      testUserId.toString()
    );

    assert.equal(
      claims.sid,
      result.response.session.id
    );

    assert.equal(
      claims.iss,
      config.issuer
    );

    assert.equal(
      claims.aud,
      config.audience
    );

    assert.equal(
      claims.exp - claims.iat,
      config.accessTtlSeconds
    );

    assert.equal(
      result.response.expiresIn,
      config.accessTtlSeconds
    );

    pass("Valid JWT access token and claims");

    // =============================================
    // TEST 11: REFRESH TOKEN STORAGE
    // =============================================

    const firstSessionId = BigInt(
      result.response.session.id
    );

    const firstSession =
      await prisma.user_sessions.findUnique({
        where: {
          id: firstSessionId,
        },
      });

    assert.ok(firstSession);

    assert.equal(
      result.refreshToken.length,
      43
    );

    const expectedTokenHash =
      hashRefreshToken(
        result.refreshToken
      );

    assert.equal(
      firstSession.refresh_token_hash,
      expectedTokenHash
    );

    assert.notEqual(
      firstSession.refresh_token_hash,
      result.refreshToken
    );

    assert.equal(
      firstSession.ip_address,
      "127.0.0.1"
    );

    assert.equal(
      firstSession.user_agent,
      context.userAgent
    );

    const history =
      await prisma.session_refresh_tokens.findUnique({
        where: {
          token_hash: expectedTokenHash,
        },
      });

    assert.ok(history);

    assert.equal(
      history.session_id,
      firstSessionId
    );

    assert.equal(
      history.used_at,
      null
    );

    assert.equal(
      history.revoked_at,
      null
    );

    pass("Store refresh token hash and session metadata");

    // =============================================
    // TEST 12: SAFE RESPONSE
    // =============================================

    const serializedResponse =
      JSON.stringify(result.response);

    assert.equal(
      Object.hasOwn(
        result.response,
        "refreshToken"
      ),
      false
    );

    assert.ok(
      !serializedResponse.includes(
        result.refreshToken
      )
    );

    assert.ok(
      !serializedResponse.includes(
        password
      )
    );

    assert.ok(
      !serializedResponse.includes(
        passwordHash
      )
    );

    assert.ok(
      !serializedResponse.includes(
        expectedTokenHash
      )
    );

    pass("No raw password or refresh token in response");

    // =============================================
    // TEST 13: LAST LOGIN AND DEFAULT SESSION TTL
    // =============================================

    const updated =
      await findLoginAccount(email);

    assert.ok(
      updated?.last_login_at
    );

    assert.ok(
      firstSession.last_used_at
    );

    assert.equal(
      updated.last_login_at.getTime(),
      firstSession.last_used_at.getTime()
    );

    assert.equal(
      firstSession.expires_at.getTime() -
        firstSession.last_used_at.getTime(),

      config.refreshTtlDays * DAY_MS
    );

    assert.equal(
      result.refreshExpiresAt.getTime(),
      firstSession.expires_at.getTime()
    );

    pass("Update last_login_at and default session lifetime");

    // =============================================
    // TEST 14: REMEMBER ME LOGIN
    // =============================================

    const remembered =
      await loginUser(
        {
          ...validInput,

          platform: "ANDROID",

          deviceName:
            "Android Test Device",

          rememberMe: true,
        },
        context
      );

    const secondSessionId = BigInt(
      remembered.response.session.id
    );

    const secondSession =
      await prisma.user_sessions.findUnique({
        where: {
          id: secondSessionId,
        },
      });

    assert.ok(secondSession);

    assert.ok(
      secondSession.last_used_at
    );

    assert.equal(
      secondSession.platform,
      "ANDROID"
    );

    assert.equal(
      secondSession.expires_at.getTime() -
        secondSession.last_used_at.getTime(),

      config.rememberTtlDays * DAY_MS
    );

    pass("Remember Me session lifetime");

    // =============================================
    // TEST 15: INDEPENDENT DEVICE SESSIONS
    // =============================================

    assert.notEqual(
      firstSessionId,
      secondSessionId
    );

    assert.notEqual(
      result.refreshToken,
      remembered.refreshToken
    );

    assert.equal(
      await prisma.user_sessions.count({
        where: {
          user_id: testUserId,
          revoked_at: null,
        },
      }),
      2
    );

    pass("Independent device sessions");

    // =============================================
    // TEST 16: LOCKED ACCOUNT
    // =============================================

    await prisma.users.update({
      where: {
        id: testUserId,
      },

      data: {
        status: "LOCKED",
        updated_at: new Date(),
      },

      select: {
        id: true,
      },
    });

    await expectLoginFailure(validInput);

    assert.equal(
      await prisma.user_sessions.count({
        where: {
          user_id: testUserId,
        },
      }),
      2
    );

    pass("Reject LOCKED account");

    // =============================================
    // TEST 17: SUSPENDED ACCOUNT
    // =============================================

    await prisma.users.update({
      where: {
        id: testUserId,
      },

      data: {
        status: "SUSPENDED",
        updated_at: new Date(),
      },

      select: {
        id: true,
      },
    });

    await expectLoginFailure(validInput);

    assert.equal(
      await prisma.user_sessions.count({
        where: {
          user_id: testUserId,
        },
      }),
      2
    );

    pass("Reject SUSPENDED account");

    // Restore test account for remaining tests

    await prisma.users.update({
      where: {
        id: testUserId,
      },

      data: {
        status: "ACTIVE",
        updated_at: new Date(),
      },

      select: {
        id: true,
      },
    });

    // =============================================
    // TEST 18: SOFT DELETED ACCOUNT POLICY
    // =============================================

    assert.equal(
      getLoginAccountFailure({
        status: "ACTIVE",
        email_verified_at: new Date(),
        deleted_at: new Date(),
      }),
      "ACCOUNT_DELETED"
    );

    pass("Reject soft-deleted account policy");

    // =============================================
    // TEST 19: UNVERIFIED EMAIL POLICY
    // =============================================

    assert.equal(
      getLoginAccountFailure({
        status: "ACTIVE",
        email_verified_at: null,
        deleted_at: null,
      }),
      "EMAIL_NOT_VERIFIED"
    );

    pass("Reject ACTIVE account without verified email policy");

    // =============================================
    // TEST 20: NO ACTIVE ROLE
    // =============================================

    assert.throws(
      () => assertLoginRolePolicy([]),

      (error: unknown) =>
        error instanceof LoginSessionPolicyError &&
        error.reason === "NO_ACTIVE_ROLE"
    );

    pass("Reject account without active role policy");

    // =============================================
    // TEST 21: ADMIN MFA POLICY
    // =============================================

    for (const roles of [
      ["ADMIN"],
      ["USER", "ADMIN"],
    ]) {

      assert.throws(
        () => assertLoginRolePolicy(roles),

        (error: unknown) =>
          error instanceof LoginSessionPolicyError &&
          error.reason === "MFA_REQUIRED"
      );
    }

    assert.doesNotThrow(
      () => assertLoginRolePolicy(["USER"])
    );

    pass("Reject ADMIN without MFA policy");

    // =============================================
    // TEST 22: JWT FINALIZATION ROLLBACK
    // =============================================

    const beforeRollback =
      await findLoginAccount(email);

    assert.ok(
      beforeRollback?.last_login_at
    );

    const sessionCountBefore =
      await prisma.user_sessions.count({
        where: {
          user_id: testUserId,
        },
      });

    const rollbackToken =
      createOpaqueToken();

    await assert.rejects(
      () =>
        createLoginSession(
          {
            userId: testUserId,

            email,

            expectedPasswordHash:
              passwordHash,

            refreshTokenHash:
              rollbackToken.tokenHash,

            platform: "WEB",
            deviceName: "Rollback Test",

            ipAddress: "127.0.0.1",
            userAgent: "Rollback Test",

            ttlDays: config.refreshTtlDays,
          },

          () => {
            throw new Error(
              "TEST_JWT_SIGNING_FAILURE"
            );
          }
        ),

      /TEST_JWT_SIGNING_FAILURE/
    );

    assert.equal(
      await prisma.user_sessions.count({
        where: {
          user_id: testUserId,
        },
      }),

      sessionCountBefore
    );

    const rolledBackSession =
      await prisma.user_sessions.findUnique({
        where: {
          refresh_token_hash:
            rollbackToken.tokenHash,
        },
      });

    assert.equal(
      rolledBackSession,
      null
    );

    const rolledBackHistory =
      await prisma.session_refresh_tokens.findUnique({
        where: {
          token_hash:
            rollbackToken.tokenHash,
        },
      });

    assert.equal(
      rolledBackHistory,
      null
    );

    const afterRollback =
      await findLoginAccount(email);

    assert.ok(
      afterRollback?.last_login_at
    );

    assert.equal(
      afterRollback.last_login_at.getTime(),

      beforeRollback.last_login_at.getTime()
    );

    pass("Rollback session on JWT finalization failure");

  } finally {

    // =============================================
    // CLEANUP TEST SESSIONS
    // =============================================

    if (userId !== null) {

      const testUserId: bigint = userId;

      const sessions =
        await prisma.user_sessions.findMany({
          where: {
            user_id: testUserId,
          },

          select: {
            id: true,
          },
        });

      const sessionIds =
        sessions.map(
          (item) => item.id
        );

      if (sessionIds.length > 0) {

        const now = new Date();

        await prisma.$transaction(
          async (tx) => {

            await tx.user_sessions.updateMany({
              where: {
                user_id: testUserId,
                revoked_at: null,
              },

              data: {
                revoked_at: now,
              },
            });

            await tx.session_refresh_tokens.updateMany({
              where: {
                session_id: {
                  in: sessionIds,
                },

                revoked_at: null,
              },

              data: {
                revoked_at: now,
              },
            });
          }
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

    // Do not print raw Prisma errors,
    // assertion values, passwords or tokens.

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

    console.log(
      `TOTAL  : ${TOTAL_TESTS}`
    );

    console.log(
      `PASSED : ${passed}`
    );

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
