
import assert from "node:assert/strict";

import { randomUUID } from "node:crypto";

import {
  getPrismaClient,
  disconnectPrisma,
} from "../config/prisma.js";

import {
  createOpaqueToken,
} from "../utils/crypto.js";

import {
  hashPassword,
} from "../modules/auth/password.service.js";

import {
  createRegistration,
  verifyEmailByTokenHash,
} from "../modules/auth/auth.repository.js";

import {
  findLoginAccount,
  createLoginSession,
  recordLoginFailure,
} from "../modules/auth/login.repository.js";

import type {
  CreateLoginSessionData,
} from "../modules/auth/login.repository.js";

// ==================================================
// TEST CONFIGURATION
// ==================================================

const TOTAL_TESTS = 15;

let passed = 0;

function pass(name: string): void {
  passed++;

  console.log(
    `[PASS ${passed}] ${name}`
  );
}

// ==================================================
// MAIN TEST
// ==================================================

async function main(): Promise<void> {
  console.log(
    "=========================================="
  );

  console.log("LOGIN REPOSITORY CHECK");

  console.log(
    "=========================================="
  );

  if (
    process.env.NODE_ENV === "production" ||
    !process.argv.includes("--allow-test-data")
  ) {
    throw new Error(
      "Use a development database and --allow-test-data."
    );
  }

  const prisma = getPrismaClient();

  const email =
    `login-repo-${randomUUID()}@example.com`;

  const passwordHash = await hashPassword(
    "RepositoryTestPassword123!"
  );

  const verification = createOpaqueToken();

  let userId: bigint | null = null;

  try {

    // =============================================
    // CREATE TEST ACCOUNT
    // =============================================

    const registration = await createRegistration({
      email,

      fullName: "Login Repository Test",

      passwordHash,

      tokenHash: verification.tokenHash,

      tokenExpiresAt: new Date(
        Date.now() + 30 * 60 * 1000
      ),
    });

    assert.ok(registration);

    userId = BigInt(registration.user.id);

    pass("Create isolated test account");

    // =============================================
    // TEST 2: FIND ACCOUNT
    // =============================================

    const pending = await findLoginAccount(email);

    assert.ok(pending);

    assert.equal(pending.id, userId);

    assert.equal(
      pending.password_hash,
      passwordHash
    );

    assert.equal(pending.status, "PENDING");

    pass("Find login account");

    // =============================================
    // TEST 3: UNKNOWN ACCOUNT
    // =============================================

    const unknown = await findLoginAccount(
      `${randomUUID()}@example.com`
    );

    assert.equal(unknown, null);

    pass("Unknown account returns null");

    // =============================================
    // SESSION INPUT
    // =============================================

    const token = createOpaqueToken();

    const sessionData: CreateLoginSessionData = {
      userId,
      email,

      expectedPasswordHash: passwordHash,

      refreshTokenHash: token.tokenHash,

      platform: "WEB",

      deviceName: "Repository Test",

      ipAddress: "127.0.0.1",
      userAgent: "Community Connect Test",

      ttlDays: 7,
    };

    // =============================================
    // TEST 4: REJECT PENDING ACCOUNT
    // =============================================

    const pendingSession =
      await createLoginSession(sessionData);

    assert.equal(pendingSession, null);

    assert.equal(
      await prisma.user_sessions.count({
        where: { user_id: userId },
      }),
      0
    );

    pass("Reject PENDING account");

    // =============================================
    // TEST 5: ACTIVATE ACCOUNT
    // =============================================

    const verified =
      await verifyEmailByTokenHash(
        verification.tokenHash
      );

    assert.ok(verified);

    const active = await findLoginAccount(email);

    assert.ok(active);

    assert.equal(active.status, "ACTIVE");

    assert.ok(active.email_verified_at);

    pass("Verified ACTIVE account");

    // =============================================
    // TEST 6: REJECT CHANGED PASSWORD
    // =============================================

    const changedPassword =
      await createLoginSession({
        ...sessionData,

        expectedPasswordHash: "invalid-hash",
      });

    assert.equal(changedPassword, null);

    pass("Reject changed password hash");

    // =============================================
    // TEST 7: REJECT CHANGED EMAIL
    // =============================================

    const changedEmail =
      await createLoginSession({
        ...sessionData,

        email: "other@example.com",
      });

    assert.equal(changedEmail, null);

    pass("Reject changed email");

    // =============================================
    // TEST 8: INVALID SESSION LIFETIME
    // =============================================

    await assert.rejects(
      () =>
        createLoginSession({
          ...sessionData,

          ttlDays: 31,
        }),
      /Invalid session lifetime/
    );

    pass("Reject invalid session lifetime");

    // =============================================
    // TEST 9: INVALID TOKEN HASH
    // =============================================

    await assert.rejects(
      () =>
        createLoginSession({
          ...sessionData,

          refreshTokenHash: "raw-token",
        }),
      /Invalid refresh token hash/
    );

    pass("Reject invalid refresh token hash");

    // =============================================
    // TEST 10: CREATE SESSION
    // =============================================

    const result =
      await createLoginSession(sessionData);

    assert.ok(result);

    const sessionId = BigInt(
      result.session.id
    );

    const session =
      await prisma.user_sessions.findUnique({
        where: {
          id: sessionId,
        },
      });

    assert.ok(session);

    assert.equal(
      session.user_id,
      userId
    );

    assert.equal(
      session.refresh_token_hash,
      token.tokenHash
    );

    assert.equal(session.revoked_at, null);

    assert.equal(session.platform, "WEB");

    assert.ok(session.last_used_at);

    assert.equal(
      session.expires_at.getTime() -
        session.last_used_at.getTime(),
      7 * 24 * 60 * 60 * 1000
    );

    pass("Create user session");

    // =============================================
    // TEST 11: REFRESH TOKEN HISTORY
    // =============================================

    const history =
      await prisma.session_refresh_tokens.findUnique({
        where: {
          token_hash: token.tokenHash,
        },
      });

    assert.ok(history);

    assert.equal(
      history.session_id,
      sessionId
    );

    assert.equal(history.used_at, null);

    assert.equal(history.revoked_at, null);

    assert.equal(history.replaced_by_id, null);

    assert.equal(
      history.expires_at.getTime(),
      session.expires_at.getTime()
    );

    pass("Create initial refresh token history");

    // =============================================
    // TEST 12: ROLES AND PERMISSIONS
    // =============================================

    assert.ok(
      result.user.roles.includes("USER")
    );

    const assignments =
      await prisma.user_roles.findMany({
        where: {
          user_id: userId,
          roles: {
            is_active: true,
          },
        },

        select: {
          roles: {
            select: {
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
          },
        },
      });

    const expectedPermissions = [
      ...new Set(
        assignments.flatMap(
          (assignment) =>
            assignment.roles.role_permissions.map(
              (item) => item.permissions.code
            )
        )
      ),
    ].sort();

    assert.deepEqual(
      result.permissions,
      expectedPermissions
    );

    pass("Load roles and permissions");

    // =============================================
    // TEST 13: UPDATE LAST LOGIN
    // =============================================

    const updated =
      await findLoginAccount(email);

    assert.ok(updated?.last_login_at);

    assert.equal(
      updated.last_login_at.getTime(),
      session.last_used_at.getTime()
    );

    pass("Update last_login_at");

    // =============================================
    // TEST 14: TRANSACTION ROLLBACK
    // =============================================

    // Prepare a rotated token history.
    // The original hash stays in token history,
    // but is no longer the current session hash.

    const replacement = createOpaqueToken();

    await prisma.$transaction(async (tx) => {
      const replacementRow =
        await tx.session_refresh_tokens.create({
          data: {
            session_id: sessionId,

            token_hash: replacement.tokenHash,

            expires_at: session.expires_at,
          },

          select: {
            id: true,
          },
        });

      await tx.session_refresh_tokens.update({
        where: {
          id: history.id,
        },

        data: {
          used_at: new Date(),

          replaced_by_id: replacementRow.id,
        },

        select: {
          id: true,
        },
      });

      await tx.user_sessions.update({
        where: {
          id: sessionId,
        },

        data: {
          refresh_token_hash:
            replacement.tokenHash,
        },

        select: {
          id: true,
        },
      });
    });

    const beforeCount =
      await prisma.user_sessions.count({
        where: {
          user_id: userId,
        },
      });

    // Session insertion can succeed, but inserting
    // the duplicated historical hash must fail.

    await assert.rejects(
      () => createLoginSession(sessionData),

      (error: unknown) =>
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
    );

    const afterCount =
      await prisma.user_sessions.count({
        where: {
          user_id: userId,
        },
      });

    assert.equal(afterCount, beforeCount);

    const orphan =
      await prisma.user_sessions.findUnique({
        where: {
          refresh_token_hash: token.tokenHash,
        },
      });

    assert.equal(orphan, null);

    const afterRollback =
      await findLoginAccount(email);

    assert.ok(afterRollback?.last_login_at);

    assert.equal(
      afterRollback.last_login_at.getTime(),
      updated.last_login_at.getTime()
    );

    pass("Session transaction rollback");

    // =============================================
    // TEST 15: FAILURE AUDIT WRITE
    // =============================================

    await recordLoginFailure(
      userId,
      "INVALID_CREDENTIALS"
    );

    pass("Write login failure audit");

  
  } finally {

    // Revoke only sessions belonging to
    // the isolated test account.

    if (userId !== null) {

      // Preserve the narrowed bigint type
      // inside asynchronous callbacks.

      const testUserId: bigint = userId;

      const testSessions =
        await prisma.user_sessions.findMany({
          where: {
            user_id: testUserId,
          },

          select: {
            id: true,
          },
        });

      const sessionIds =
        testSessions.map(
          (item) => item.id
        );

      if (sessionIds.length > 0) {

        const now = new Date();

        await prisma.$transaction(async (tx) => {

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
        });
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
      "[FAIL]",
      error instanceof Error
        ? error.name
        : "UnknownError"
    );

    if (error instanceof Error) {
      console.error(
        error.message
      );
    }

    process.exitCode = 1;
  })

  .finally(async () => {

    await disconnectPrisma();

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
