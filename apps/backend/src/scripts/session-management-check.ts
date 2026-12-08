
import assert from "node:assert/strict";

import {
  randomUUID,
  randomBytes,
} from "node:crypto";

import {
  setTimeout as sleep,
} from "node:timers/promises";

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
  loginUser,
  initializeLoginService,
} from "../modules/auth/login.service.js";

import {
  authenticateSession,
  refreshSession,
  logoutSession,
} from "../modules/auth/session.service.js";

import {
  rotateRefreshToken,
} from "../modules/auth/session.repository.js";

// ==================================================
// TEST CONFIGURATION
// ==================================================

const TOTAL_TESTS = 17;

let passed = 0;

function pass(name: string): void {
  passed++;

  console.log(
    `[PASS ${passed}] ${name}`
  );
}

// ==================================================
// ASSERT AUTHENTICATION ERRORS
// ==================================================

async function expectRefreshFailure(
  input: unknown
): Promise<void> {
  await assert.rejects(
    () => refreshSession(input),

    (error: unknown) =>
      error instanceof AuthError &&
      error.code === "INVALID_REFRESH_TOKEN" &&
      error.statusCode === 401
  );
}

async function expectAccessFailure(
  token: string
): Promise<void> {
  await assert.rejects(
    () => authenticateSession(token),

    (error: unknown) =>
      error instanceof AuthError &&
      error.code === "INVALID_ACCESS_TOKEN" &&
      error.statusCode === 401
  );
}

// ==================================================
// MAIN TEST
// ==================================================

async function main(): Promise<void> {
  console.log(
    "=========================================="
  );

  console.log("SESSION MANAGEMENT CHECK");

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

  const prisma = getPrismaClient();

  const config = getAuthConfig();

  await initializeLoginService();

  const email =
    `session-test-${randomUUID()}@example.com`;

  const password =
    randomBytes(24).toString("hex");

  const passwordHash =
    await hashPassword(password);

  const verification =
    createOpaqueToken();

  let userId: bigint | null = null;

  try {

    // =============================================
    // CREATE ISOLATED TEST ACCOUNT
    // =============================================

    const registration =
      await createRegistration({
        email,
        passwordHash,

        fullName: "Session Management Test",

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

    const loginInput = {
      email,
      password,
      platform: "WEB",
      deviceName: "Session Test",
      rememberMe: false,
    };

    // =============================================
    // TEST 1: INITIAL LOGIN
    // =============================================

    const first = await loginUser(
      loginInput
    );

    const firstSessionId = BigInt(
      first.response.session.id
    );

    assert.ok(first.response.accessToken);
    assert.ok(first.refreshToken);

    pass("Create initial authenticated session");

    // =============================================
    // TEST 2: ACTIVE SESSION VALIDATION
    // =============================================

    const principal =
      await authenticateSession(
        first.response.accessToken
      );

    assert.equal(
      principal.user.id,
      testUserId.toString()
    );

    assert.equal(
      principal.session.id,
      firstSessionId.toString()
    );

    assert.ok(
      principal.user.roles.includes("USER")
    );

    pass("Validate access token and live session");

    // =============================================
    // TEST 3: MALFORMED REFRESH TOKEN
    // =============================================

    for (const input of [
      null,
      undefined,
      123,
      "",
      "invalid-token",
      "a".repeat(44),
    ]) {
      await expectRefreshFailure(input);
    }

    pass("Reject malformed refresh tokens");

    // =============================================
    // TEST 4: UNKNOWN REFRESH TOKEN
    // =============================================

    await expectRefreshFailure(
      createOpaqueToken().token
    );

    pass("Reject unknown refresh token");

    // =============================================
    // TEST 5: INVALID ACCESS TOKEN
    // =============================================

    await expectAccessFailure(
      "invalid.jwt.token"
    );

    pass("Reject invalid access token");

    // =============================================
    // TEST 6: INDEPENDENT DEVICE
    // =============================================

    const second = await loginUser({
      ...loginInput,
      platform: "ANDROID",
      deviceName: "Android Test",
    });

    const secondSessionId = BigInt(
      second.response.session.id
    );

    assert.notEqual(
      firstSessionId,
      secondSessionId
    );

    pass("Create independent device session");

    // =============================================
    // TEST 7: ROTATION TRANSACTION ROLLBACK
    // =============================================

    const firstHash =
      hashRefreshToken(
        first.refreshToken
      );

    const rollbackToken =
      createOpaqueToken();

    await assert.rejects(
      () => rotateRefreshToken(
        firstHash,
        rollbackToken.tokenHash,

        () => {
          throw new Error(
            "TEST_REFRESH_SIGNING_FAILURE"
          );
        }
      ),

      /TEST_REFRESH_SIGNING_FAILURE/
    );

    const originalHistory =
      await prisma.session_refresh_tokens.findUnique({
        where: {
          token_hash: firstHash,
        },
      });

    assert.ok(originalHistory);

    assert.equal(
      originalHistory.used_at,
      null
    );

    assert.equal(
      originalHistory.replaced_by_id,
      null
    );

    assert.equal(
      await prisma.session_refresh_tokens.findUnique({
        where: {
          token_hash:
            rollbackToken.tokenHash,
        },
      }),
      null
    );

    const originalSession =
      await prisma.user_sessions.findUnique({
        where: {
          id: firstSessionId,
        },
      });

    assert.ok(originalSession);

    assert.equal(
      originalSession.refresh_token_hash,
      firstHash
    );

    pass("Rollback refresh rotation on finalization failure");

    // =============================================
    // TEST 8: SUCCESSFUL ROTATION
    // =============================================

    const refreshed =
      await refreshSession(
        first.refreshToken
      );

    assert.notEqual(
      refreshed.refreshToken,
      first.refreshToken
    );

    assert.equal(
      refreshed.response.session.id,
      first.response.session.id
    );

    // Session expiration must remain fixed.

    assert.equal(
      refreshed.refreshExpiresAt.getTime(),
      first.refreshExpiresAt.getTime()
    );

    const refreshedClaims =
      verifyAccessToken(
        refreshed.response.accessToken,
        config
      );

    assert.equal(
      refreshedClaims.sid,
      firstSessionId.toString()
    );

    assert.equal(
      refreshedClaims.sub,
      testUserId.toString()
    );

    pass("Rotate refresh token and issue valid JWT");

    // =============================================
    // TEST 9: TOKEN HISTORY CONSISTENCY
    // =============================================

    const replacementHash =
      hashRefreshToken(
        refreshed.refreshToken
      );

    const oldHistory =
      await prisma.session_refresh_tokens.findUnique({
        where: {
          token_hash: firstHash,
        },
      });

    const newHistory =
      await prisma.session_refresh_tokens.findUnique({
        where: {
          token_hash: replacementHash,
        },
      });

    const rotatedSession =
      await prisma.user_sessions.findUnique({
        where: {
          id: firstSessionId,
        },
      });

    assert.ok(oldHistory);
    assert.ok(newHistory);
    assert.ok(rotatedSession);

    assert.ok(oldHistory.used_at);

    assert.equal(
      oldHistory.replaced_by_id,
      newHistory.id
    );

    assert.equal(
      newHistory.session_id,
      firstSessionId
    );

    assert.equal(
      newHistory.used_at,
      null
    );

    assert.equal(
      rotatedSession.refresh_token_hash,
      replacementHash
    );

    pass("Maintain refresh token history consistency");

    // =============================================
    // TEST 10: REFRESH TOKEN REUSE DETECTION
    // =============================================

    await expectRefreshFailure(
      first.refreshToken
    );

    const revoked =
      await prisma.user_sessions.findUnique({
        where: {
          id: firstSessionId,
        },
      });

    assert.ok(revoked?.revoked_at);

    const unrevokedTokens =
      await prisma.session_refresh_tokens.count({
        where: {
          session_id: firstSessionId,
          revoked_at: null,
        },
      });

    assert.equal(unrevokedTokens, 0);

    pass("Detect token reuse and revoke token family");

    // =============================================
    // TEST 11: REVOKED SESSION DENIED
    // =============================================

    await expectAccessFailure(
      refreshed.response.accessToken
    );

    await expectRefreshFailure(
      refreshed.refreshToken
    );

    pass("Reject access and refresh after revocation");

    // =============================================
    // TEST 12: OTHER DEVICE UNAFFECTED
    // =============================================

    const secondPrincipal =
      await authenticateSession(
        second.response.accessToken
      );

    assert.equal(
      secondPrincipal.session.id,
      secondSessionId.toString()
    );

    pass("Token reuse does not revoke other devices");

    // =============================================
    // TEST 13: LOGOUT AND IDEMPOTENCY
    // =============================================

    await logoutSession(
      second.response.accessToken
    );

    await logoutSession(
      second.response.accessToken
    );

    const loggedOut =
      await prisma.user_sessions.findUnique({
        where: {
          id: secondSessionId,
        },
      });

    assert.ok(loggedOut?.revoked_at);

    assert.equal(
      await prisma.session_refresh_tokens.count({
        where: {
          session_id: secondSessionId,
          revoked_at: null,
        },
      }),
      0
    );

    await expectAccessFailure(
      second.response.accessToken
    );

    await expectRefreshFailure(
      second.refreshToken
    );

    pass("Logout revokes session and is idempotent");

    // =============================================
    // TEST 14: SESSION EXPIRATION
    // =============================================

    const expiring =
      await loginUser(loginInput);

    const expiringId = BigInt(
      expiring.response.session.id
    );

    // Move only this isolated test session
    // to expiration after its creation time.

    await sleep(1100);

    await prisma.user_sessions.update({
      where: {
        id: expiringId,
      },
      data: {
        expires_at: new Date(
          Math.floor(Date.now() / 1000) * 1000
        ),
      },
      select: {
        id: true,
      },
    });

    await expectAccessFailure(
      expiring.response.accessToken
    );

    await expectRefreshFailure(
      expiring.refreshToken
    );

    pass("Reject expired session");

    // =============================================
    // TEST 15: ACCOUNT LOCKED AFTER LOGIN
    // =============================================

    const lockedAccountLogin =
      await loginUser(loginInput);

    const lockedSessionId = BigInt(
      lockedAccountLogin.response.session.id
    );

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

    await expectAccessFailure(
      lockedAccountLogin.response.accessToken
    );

    await expectRefreshFailure(
      lockedAccountLogin.refreshToken
    );

    const lockedSession =
      await prisma.user_sessions.findUnique({
        where: {
          id: lockedSessionId,
        },
      });

    assert.ok(
      lockedSession?.revoked_at
    );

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

    pass("Reject locked account and revoke session on refresh");

    // =============================================
    // TEST 16: CONCURRENT REFRESH
    // =============================================

    const concurrent =
      await loginUser(loginInput);

    const concurrentId = BigInt(
      concurrent.response.session.id
    );

    const outcomes =
      await Promise.allSettled([
        refreshSession(
          concurrent.refreshToken
        ),

        refreshSession(
          concurrent.refreshToken
        ),
      ]);

    const fulfilled =
      outcomes.filter(
        (item) =>
          item.status === "fulfilled"
      );

    const rejected =
      outcomes.filter(
        (item) =>
          item.status === "rejected"
      );

    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);

    for (const item of rejected) {
      assert.ok(
        item.reason instanceof AuthError
      );

      assert.equal(
        item.reason.code,
        "INVALID_REFRESH_TOKEN"
      );
    }

    // Strict reuse policy:
    // one rotation succeeds; replay revokes
    // the entire session.

    const concurrentSession =
      await prisma.user_sessions.findUnique({
        where: {
          id: concurrentId,
        },
      });

    assert.ok(
      concurrentSession?.revoked_at
    );

    for (const item of fulfilled) {
      await expectAccessFailure(
        item.value.response.accessToken
      );

      await expectRefreshFailure(
        item.value.refreshToken
      );
    }

    pass("Concurrent refresh consistency and reuse protection");

    // =============================================
    // TEST 17: SAFE REFRESH RESPONSE
    // =============================================

    const serialized =
      JSON.stringify(
        refreshed.response
      );

    assert.equal(
      Object.hasOwn(
        refreshed.response,
        "refreshToken"
      ),
      false
    );

    assert.ok(
      !serialized.includes(
        refreshed.refreshToken
      )
    );

    assert.ok(
      !serialized.includes(
        first.refreshToken
      )
    );

    assert.ok(
      !serialized.includes(
        replacementHash
      )
    );

    assert.ok(
      !serialized.includes(
        password
      )
    );

    pass("Refresh response contains no raw token or password");

  } finally {

    // =============================================
    // CLEANUP ISOLATED TEST SESSIONS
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
