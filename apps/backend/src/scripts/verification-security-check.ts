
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
  createResendVerification,
} from "../modules/auth/auth.repository.js";

// ==================================================
// CONFIGURATION
// ==================================================

const API_URL =
  "http://127.0.0.1:3000/api/v1/auth";

const TEST_PASSWORD = "Community@Test2026!";

let passed = 0;

// ==================================================
// TEST UTILITIES
// ==================================================

function assert(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function pass(name: string): void {
  passed++;
  console.info(`[PASS ${passed}] ${name}`);
}

function newEmail(prefix: string): string {
  return `${prefix}.${randomUUID()}@example.test`;
}

// ==================================================
// HTTP REQUEST
// ==================================================

async function postRaw(
  endpoint: string,
  body: string,
  contentType = "application/json"
): Promise<number> {

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": contentType,
      },
      body,
      signal: AbortSignal.timeout(30000),
    }
  );

  await response.text();

  return response.status;
}

async function post(
  endpoint: string,
  body: unknown
): Promise<number> {

  return postRaw(
    endpoint,
    JSON.stringify(body)
  );
}

// ==================================================
// CREATE DEVELOPMENT TEST FIXTURE
// ==================================================

async function createFixture(
  prefix: string,
  tokenCount = 1
) {

  const prisma = getPrismaClient();

  const email = newEmail(prefix);

  const passwordHash = await hashPassword(
    TEST_PASSWORD
  );

  const now = Date.now();

  return prisma.$transaction(async (tx) => {

    const role = await tx.roles.findUniqueOrThrow({
      where: {
        code: "USER",
      },
    });

    assert(
      role.is_active,
      "Default USER role is inactive."
    );

    const user = await tx.users.create({
      data: {
        email,
        password_hash: passwordHash,
        status: "PENDING",
        email_verified_at: null,
      },
    });

    await tx.user_profiles.create({
      data: {
        user_id: user.id,
        full_name: "Security Test User",
        profile_visibility: "PRIVATE",
      },
    });

    await tx.user_roles.create({
      data: {
        user_id: user.id,
        role_id: role.id,
        assigned_by: null,
      },
    });

    const tokens: {
      id: bigint;
      token: string;
      tokenHash: string;
    }[] = [];

    for (let i = 0; i < tokenCount; i++) {

      const generated = createOpaqueToken();

      // Create old test tokens without waiting
      // for the real cooldown period.

      const createdAt = new Date(
        now - (tokenCount - i) * 120000
      );

      const record = await tx.auth_tokens.create({
        data: {
          user_id: user.id,
          token_hash: generated.tokenHash,
          token_type: "VERIFY_EMAIL",
          created_at: createdAt,
          expires_at: new Date(
            createdAt.getTime() + 30 * 60000
          ),
          used_at: null,

          revoked_at:
            i < tokenCount - 1
              ? new Date(
                  createdAt.getTime() + 60000
                )
              : null,
        },
      });

      tokens.push({
        id: record.id,
        token: generated.token,
        tokenHash: generated.tokenHash,
      });
    }

    return {
      userId: user.id,
      email,
      tokens,
    };
  });
}

// ==================================================
// MAIN SECURITY TEST
// ==================================================

async function main(): Promise<void> {

  assert(
    process.env.NODE_ENV === "development",
    "Development environment required."
  );

  const prisma = getPrismaClient();

  console.info(
    "=========================================="
  );

  console.info(
    "EMAIL VERIFICATION SECURITY TEST"
  );

  console.info(
    "=========================================="
  );

  // ==================================================
  // TEST 01: RESEND TRANSACTION ROLLBACK
  // ==================================================

  const rollbackAccount =
    await createFixture("rollback");

  const originalToken =
    rollbackAccount.tokens[0]!;

  let duplicateError = false;

  try {

    // Intentionally reuse an existing hash.
    // This must trigger a unique constraint error.

    await createResendVerification({
      email: rollbackAccount.email,
      tokenHash: originalToken.tokenHash,
      ttlMinutes: 30,
    });

  } catch (error) {

    duplicateError =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002";

    if (!duplicateError) {
      throw error;
    }
  }

  assert(
    duplicateError,
    "Expected duplicate token hash error."
  );

  const originalRecord =
    await prisma.auth_tokens.findUniqueOrThrow({
      where: {
        id: originalToken.id,
      },
    });

  assert(
    originalRecord.revoked_at === null,
    "Rollback failed: original token was revoked."
  );

  assert(
    originalRecord.used_at === null,
    "Rollback failed: original token was consumed."
  );

  const rollbackTokenCount =
    await prisma.auth_tokens.count({
      where: {
        user_id: rollbackAccount.userId,
        token_type: "VERIFY_EMAIL",
      },
    });

  assert(
    rollbackTokenCount === 1,
    "Rollback failed: unexpected token count."
  );

  const rollbackAuditCount =
    await prisma.audit_logs.count({
      where: {
        entity_type: "USER",
        entity_id: rollbackAccount.userId,
        action:
          "USER_EMAIL_VERIFICATION_REISSUED",
      },
    });

  assert(
    rollbackAuditCount === 0,
    "Rollback failed: unexpected audit log."
  );

  const rollbackUser =
    await prisma.users.findUniqueOrThrow({
      where: {
        id: rollbackAccount.userId,
      },
    });

  assert(
    rollbackUser.status === "PENDING" &&
    rollbackUser.email_verified_at === null,
    "Rollback changed account status."
  );

  pass("Resend transaction rollback");

  // ==================================================
  // TEST 02: HOURLY TOKEN LIMIT
  // ==================================================

  const hourlyAccount =
    await createFixture("hourly", 3);

  const generated = createOpaqueToken();

  const hourlyResult =
    await createResendVerification({
      email: hourlyAccount.email,
      tokenHash: generated.tokenHash,
      ttlMinutes: 30,
    });

  assert(
    hourlyResult === null,
    "Hourly token limit was not enforced."
  );

  const hourlyTokenCount =
    await prisma.auth_tokens.count({
      where: {
        user_id: hourlyAccount.userId,
        token_type: "VERIFY_EMAIL",
      },
    });

  assert(
    hourlyTokenCount === 3,
    "Hourly limit allowed an extra token."
  );

  const latestHourlyToken =
    await prisma.auth_tokens.findUniqueOrThrow({
      where: {
        id: hourlyAccount.tokens[2]!.id,
      },
    });

  assert(
    latestHourlyToken.revoked_at === null &&
    latestHourlyToken.used_at === null,
    "Hourly limit invalidated the existing token."
  );

  pass("Maximum three tokens per hour enforced");

  // ==================================================
  // TEST 03: VERIFY AND RESEND CONCURRENTLY
  // ==================================================

  const raceAccount =
    await createFixture("verify-resend-race");

  const raceToken =
    raceAccount.tokens[0]!;

  const [verifyStatus, resendStatus] =
    await Promise.all([
      post("/verify-email", {
        token: raceToken.token,
      }),

      post("/resend-verification", {
        email: raceAccount.email,
      }),
    ]);

  assert(
    resendStatus === 202,
    `Unexpected resend status: ${resendStatus}`
  );

  assert(
    verifyStatus === 200 ||
    verifyStatus === 400,
    `Unexpected verify status: ${verifyStatus}`
  );

  const raceUser =
    await prisma.users.findUniqueOrThrow({
      where: {
        id: raceAccount.userId,
      },
    });

  const raceOriginal =
    await prisma.auth_tokens.findUniqueOrThrow({
      where: {
        id: raceToken.id,
      },
    });

  const validTokenCount =
    await prisma.auth_tokens.count({
      where: {
        user_id: raceAccount.userId,
        token_type: "VERIFY_EMAIL",
        used_at: null,
        revoked_at: null,
        expires_at: {
          gt: new Date(),
        },
      },
    });

  const verifyAuditCount =
    await prisma.audit_logs.count({
      where: {
        entity_type: "USER",
        entity_id: raceAccount.userId,
        action: "USER_EMAIL_VERIFIED",
      },
    });

  const resendAuditCount =
    await prisma.audit_logs.count({
      where: {
        entity_type: "USER",
        entity_id: raceAccount.userId,
        action:
          "USER_EMAIL_VERIFICATION_REISSUED",
      },
    });

  if (verifyStatus === 200) {

    // Verification won the race.

    assert(
      raceUser.status === "ACTIVE" &&
      raceUser.email_verified_at !== null,
      "Verified account must be ACTIVE."
    );

    assert(
      raceOriginal.used_at !== null &&
      raceOriginal.revoked_at === null,
      "Original token state is invalid."
    );

    assert(
      validTokenCount === 0,
      "ACTIVE account has a valid token."
    );

    assert(
      verifyAuditCount === 1 &&
      resendAuditCount === 0,
      "Unexpected audit state."
    );

    console.info(
      "[INFO] Verify won the transaction race."
    );

  } else {

    // Resend won the race.

    assert(
      raceUser.status === "PENDING" &&
      raceUser.email_verified_at === null,
      "Resend must not activate the account."
    );

    assert(
      raceOriginal.revoked_at !== null &&
      raceOriginal.used_at === null,
      "Old token was not safely revoked."
    );

    assert(
      validTokenCount === 1,
      "Expected exactly one replacement token."
    );

    assert(
      verifyAuditCount === 0 &&
      resendAuditCount === 1,
      "Unexpected audit state."
    );

    console.info(
      "[INFO] Resend won the transaction race."
    );
  }

  pass("Concurrent verify and resend consistency");

  // ==================================================
  // TEST 04: VERIFY EMAIL RATE LIMIT
  // ==================================================

  // One verify request was already sent in TEST 03.
  // Therefore 19 more requests are allowed.

  for (let i = 1; i <= 20; i++) {

    const status = await post(
      "/verify-email",
      {}
    );

    const expected =
      i <= 19 ? 400 : 429;

    assert(
      status === expected,
      `Verify rate limit request ${i}: ` +
      `expected ${expected}, received ${status}`
    );
  }

  pass("Verify email rate limiting");

  // ==================================================
  // TEST 05: RESEND RATE LIMIT
  // ==================================================

  // One resend request was already sent in TEST 03.
  // Therefore four more requests are allowed.

  for (let i = 1; i <= 5; i++) {

    const status = await post(
      "/resend-verification",
      {}
    );

    const expected =
      i <= 4 ? 400 : 429;

    assert(
      status === expected,
      `Resend rate limit request ${i}: ` +
      `expected ${expected}, received ${status}`
    );
  }

  pass("Resend verification rate limiting");

  // ==================================================
  // TEST 06-15: REGISTRATION REGRESSION
  // ==================================================

  function registrationBody(
    extra: Record<string, unknown> = {}
  ): string {

    return JSON.stringify({
      email: newEmail("regression"),
      password: TEST_PASSWORD,
      fullName: "Regression Test User",
      ...extra,
    });
  }

  const regressionCases = [

    {
      name: "Duplicate email",
      body: registrationBody({
        email: rollbackAccount.email,
      }),
      expected: 409,
    },

    {
      name: "Invalid email",
      body: registrationBody({
        email: "invalid-email",
      }),
      expected: 400,
    },

    {
      name: "Short password",
      body: registrationBody({
        password: "123456",
      }),
      expected: 400,
    },

    {
      name: "Long password",
      body: registrationBody({
        password: "A".repeat(129),
      }),
      expected: 400,
    },

    {
      name: "Missing full name",
      body: JSON.stringify({
        email: newEmail("regression"),
        password: TEST_PASSWORD,
      }),
      expected: 400,
    },

    {
      name: "Role ADMIN injection",
      body: registrationBody({
        role: "ADMIN",
      }),
      expected: 400,
    },

    {
      name: "Status ACTIVE injection",
      body: registrationBody({
        status: "ACTIVE",
      }),
      expected: 400,
    },

    {
      name: "Invalid JSON",
      body: '{"email":',
      expected: 400,
    },

    {
      name: "Invalid content type",
      body: "test",
      contentType: "text/plain",
      expected: 415,
    },

    {
      name: "Large payload",
      body: registrationBody({
        fullName: "A".repeat(20000),
      }),
      expected: 413,
    },
  ];

  for (const test of regressionCases) {

    const status = await postRaw(
      "/register",
      test.body,
      test.contentType
    );

    assert(
      status === test.expected,
      `${test.name}: expected ${test.expected}, ` +
      `received ${status}`
    );

    pass(`Registration regression: ${test.name}`);
  }

  // ==================================================
  // TEST SUMMARY
  // ==================================================

  console.info(
    "=========================================="
  );

  console.info(
    `TOTAL: ${passed} / 15 PASS`
  );

  console.info(
    "=========================================="
  );
}

// ==================================================
// EXECUTE TEST
// ==================================================

try {

  await main();

} catch (error) {

  console.error(
    "[FAIL]",
    error instanceof Error
      ? error.name
      : "UnknownError"
  );

  if (
    error instanceof Error &&
    error.name === "Error"
  ) {
    console.error(error.message);
  }

  console.info(
    `COMPLETED: ${passed} / 15 PASS`
  );

  process.exitCode = 1;

} finally {

  await disconnectPrisma();
}
