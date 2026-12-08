
import { randomUUID } from "node:crypto";

import {
  setTimeout as sleep,
} from "node:timers/promises";

import {
  getPrismaClient,
  disconnectPrisma,
} from "../config/prisma.js";

import {
  createOpaqueToken,
  hashOpaqueToken,
} from "../utils/crypto.js";

// ==================================================
// TEST CONFIGURATION
// ==================================================

const API_URL =
  "http://127.0.0.1:3000/api/v1/auth";

const MAILPIT_URL =
  "http://127.0.0.1:8025";

const TEST_PASSWORD =
  "Community@Test2026!";

let passed = 0;

interface ApiResponse {
  status: number;
  body: Record<string, unknown>;
}

interface MailpitSearchResponse {
  messages: {
    ID: string;
  }[];
}

interface MailpitMessage {
  To: {
    Address: string;
  }[];
  Text: string;
}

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

  console.info(
    `[PASS ${passed}] ${name}`
  );
}

function newEmail(prefix: string): string {
  return `${prefix}.${randomUUID()}@example.test`;
}

// ==================================================
// HTTP REQUEST
// ==================================================

async function post(
  endpoint: string,
  body: unknown
): Promise<ApiResponse> {

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(body),

      signal: AbortSignal.timeout(30000),
    }
  );

  return {
    status: response.status,

    body: await response.json() as
      Record<string, unknown>,
  };
}

// ==================================================
// MAILPIT API
// ==================================================

async function getEmailToken(
  email: string,
  expectedHash: string
): Promise<string> {

  for (let attempt = 0; attempt < 10; attempt++) {

    const query = encodeURIComponent(
      `to:${email}`
    );

    const searchResponse = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${query}`,
      {
        signal: AbortSignal.timeout(10000),
      }
    );

    assert(
      searchResponse.ok,
      "Mailpit search failed."
    );

    const searchResult =
      await searchResponse.json() as
        MailpitSearchResponse;

    for (const item of searchResult.messages ?? []) {

      const response = await fetch(
        `${MAILPIT_URL}/api/v1/message/${item.ID}`,
        {
          signal: AbortSignal.timeout(10000),
        }
      );

      assert(
        response.ok,
        "Mailpit message read failed."
      );

      const message =
        await response.json() as MailpitMessage;

      if (
        !message.To?.some(
          recipient => recipient.Address === email
        )
      ) {
        continue;
      }

      const match = message.Text?.match(
        /Mã xác minh:\s*([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/u
      );

      if (
        match?.[1] &&
        hashOpaqueToken(match[1]) === expectedHash
      ) {
        return match[1];
      }
    }

    await sleep(500);
  }

  throw new Error(
    "Matching verification email not found."
  );
}

// ==================================================
// MAIN INTEGRATION TEST
// ==================================================

async function main(): Promise<void> {

  // Development only

  assert(
    process.env.NODE_ENV === "development",
    "Development environment required."
  );

  const prisma = getPrismaClient();

  console.info(
    "=========================================="
  );

  console.info(
    "EMAIL VERIFICATION INTEGRATION TEST"
  );

  console.info(
    "=========================================="
  );

  // ==================================================
  // TEST 01: REGISTER ACCOUNT A
  // ==================================================

  const emailA = newEmail("verify");

  const registerA = await post(
    "/register",
    {
      email: emailA,
      password: TEST_PASSWORD,
      fullName: "Verification Test User",
    }
  );

  assert(
    registerA.status === 201,
    `Registration A expected 201, received ${registerA.status}`
  );

  assert(
    registerA.body.emailDelivery === "ACCEPTED",
    "Registration A email delivery failed."
  );

  const userA = await prisma.users.findUniqueOrThrow({
    where: {
      email: emailA,
    },
  });

  assert(
    userA.status === "PENDING",
    "Account A must be PENDING."
  );

  assert(
    userA.email_verified_at === null,
    "Account A must not be verified."
  );

  pass("Registration A and PENDING status");

  // ==================================================
  // TEST 02: READ EMAIL AND MATCH TOKEN HASH
  // ==================================================

  const recordA =
    await prisma.auth_tokens.findFirstOrThrow({
      where: {
        user_id: userA.id,
        token_type: "VERIFY_EMAIL",
        used_at: null,
        revoked_at: null,
      },
    });

  const tokenA = await getEmailToken(
    emailA,
    recordA.token_hash
  );

  assert(
    hashOpaqueToken(tokenA) === recordA.token_hash,
    "Verification token hash mismatch."
  );

  pass("Mailpit verification token hash");

  // ==================================================
  // TEST 03: REGISTER ACCOUNT B
  // ==================================================

  const emailB = newEmail("resend");

  const registerB = await post(
    "/register",
    {
      email: emailB,
      password: TEST_PASSWORD,
      fullName: "Resend Test User",
    }
  );

  assert(
    registerB.status === 201,
    `Registration B expected 201, received ${registerB.status}`
  );

  assert(
    registerB.body.emailDelivery === "ACCEPTED",
    "Registration B email delivery failed."
  );

  const userB = await prisma.users.findUniqueOrThrow({
    where: {
      email: emailB,
    },
  });

  assert(
    userB.status === "PENDING" &&
    userB.email_verified_at === null,
    "Account B must be unverified."
  );

  const originalRecordB =
    await prisma.auth_tokens.findFirstOrThrow({
      where: {
        user_id: userB.id,
        token_type: "VERIFY_EMAIL",
      },
    });

  const originalTokenB = await getEmailToken(
    emailB,
    originalRecordB.token_hash
  );

  pass("Registration B and original token");

  // ==================================================
  // TEST 04: INVALID TOKEN FORMAT
  // ==================================================

  const invalidFormat = await post(
    "/verify-email",
    {
      token: "invalid-token",
    }
  );

  assert(
    invalidFormat.status === 400,
    "Invalid token format must return 400."
  );

  pass("Invalid token format rejected");

  // ==================================================
  // TEST 05: UNKNOWN TOKEN
  // ==================================================

  const unknownToken = createOpaqueToken();

  const unknownResponse = await post(
    "/verify-email",
    {
      token: unknownToken.token,
    }
  );

  assert(
    unknownResponse.status === 400,
    "Unknown token must return 400."
  );

  pass("Unknown token rejected");

  // ==================================================
  // TEST 06: EXPIRED TOKEN
  // ==================================================

  const expiredToken = createOpaqueToken();

  const oldCreatedAt = new Date(
    Date.now() - 2 * 60 * 60 * 1000
  );

  const expiredAt = new Date(
    oldCreatedAt.getTime() + 30 * 60 * 1000
  );

  // Insert test fixture for account B only

  await prisma.auth_tokens.create({
    data: {
      user_id: userB.id,
      token_hash: expiredToken.tokenHash,
      token_type: "VERIFY_EMAIL",
      created_at: oldCreatedAt,
      expires_at: expiredAt,
      used_at: null,
      revoked_at: null,
    },
  });

  const expiredResponse = await post(
    "/verify-email",
    {
      token: expiredToken.token,
    }
  );

  assert(
    expiredResponse.status === 400,
    "Expired token must return 400."
  );

  pass("Expired token rejected");

  // ==================================================
  // TEST 07: REVOKED TOKEN
  // ==================================================

  const revokedToken = createOpaqueToken();

  const fixtureTime = new Date();

  await prisma.auth_tokens.create({
    data: {
      user_id: userB.id,
      token_hash: revokedToken.tokenHash,
      token_type: "VERIFY_EMAIL",
      expires_at: new Date(
        fixtureTime.getTime() + 30 * 60 * 1000
      ),
      created_at: oldCreatedAt,
      used_at: null,
      revoked_at: fixtureTime,
    },
  });

  const revokedResponse = await post(
    "/verify-email",
    {
      token: revokedToken.token,
    }
  );

  assert(
    revokedResponse.status === 400,
    "Revoked token must return 400."
  );

  pass("Revoked token rejected");

  // ==================================================
  // TEST 08: CONCURRENT EMAIL VERIFICATION
  // ==================================================

  const concurrentResults = await Promise.all([
    post("/verify-email", {
      token: tokenA,
    }),

    post("/verify-email", {
      token: tokenA,
    }),
  ]);

  const concurrentStatuses =
    concurrentResults
      .map(result => result.status)
      .sort((a, b) => a - b);

  assert(
    concurrentStatuses[0] === 200 &&
    concurrentStatuses[1] === 400,
    `Unexpected concurrent statuses: ${concurrentStatuses.join(",")}`
  );

  pass("Concurrent verification: 200 and 400");

  // ==================================================
  // TEST 09: VERIFY DATABASE ACTIVATION
  // ==================================================

  const activatedA =
    await prisma.users.findUniqueOrThrow({
      where: {
        id: userA.id,
      },
    });

  assert(
    activatedA.status === "ACTIVE",
    "Account A was not activated."
  );

  assert(
    activatedA.email_verified_at !== null,
    "Email verification timestamp missing."
  );

  const usedRecordA =
    await prisma.auth_tokens.findUniqueOrThrow({
      where: {
        id: recordA.id,
      },
    });

  assert(
    usedRecordA.used_at !== null,
    "Verification token was not consumed."
  );

  const auditCountA = await prisma.audit_logs.count({
    where: {
      entity_type: "USER",
      entity_id: userA.id,
      action: "USER_EMAIL_VERIFIED",
    },
  });

  assert(
    auditCountA === 1,
    "Expected exactly one verification audit log."
  );

  pass("ACTIVE status, used token and audit log");

  // ==================================================
  // TEST 10: TOKEN REPLAY
  // ==================================================

  const replay = await post(
    "/verify-email",
    {
      token: tokenA,
    }
  );

  assert(
    replay.status === 400,
    "Used token must not be reusable."
  );

  pass("Verification token replay rejected");

  // ==================================================
  // TEST 11: RESEND UNKNOWN ACCOUNT
  // ==================================================

  const unknownAccount = await post(
    "/resend-verification",
    {
      email: newEmail("unknown"),
    }
  );

  assert(
    unknownAccount.status === 202,
    "Unknown account resend must return 202."
  );

  pass("Unknown account generic response");

  // ==================================================
  // TEST 12: RESEND ACTIVE ACCOUNT
  // ==================================================

  const activeAccount = await post(
    "/resend-verification",
    {
      email: emailA,
    }
  );

  assert(
    activeAccount.status === 202,
    "ACTIVE account resend must return 202."
  );

  assert(
    JSON.stringify(activeAccount.body) ===
    JSON.stringify(unknownAccount.body),
    "Resend responses must be identical."
  );

  const activeTokenCount =
    await prisma.auth_tokens.count({
      where: {
        user_id: userA.id,
        token_type: "VERIFY_EMAIL",
      },
    });

  assert(
    activeTokenCount === 1,
    "ACTIVE account received a new token."
  );

  pass("ACTIVE account cannot receive new token");

  // ==================================================
  // TEST 13: WAIT FOR RESEND COOLDOWN
  // ==================================================

  const remainingCooldown = Math.max(
    0,
    originalRecordB.created_at.getTime() +
      62000 -
      Date.now()
  );

  if (remainingCooldown > 0) {

    console.info(
      "[INFO] Waiting for resend cooldown..."
    );

    await sleep(remainingCooldown);
  }

  // ==================================================
  // TEST 13: CONCURRENT RESEND
  // ==================================================

  const resendResults = await Promise.all([
    post("/resend-verification", {
      email: emailB,
    }),

    post("/resend-verification", {
      email: emailB,
    }),
  ]);

  assert(
    resendResults.every(
      result => result.status === 202
    ),
    "Concurrent resend must return 202."
  );

  assert(
    resendResults.every(
      result =>
        JSON.stringify(result.body) ===
        JSON.stringify(unknownAccount.body)
    ),
    "Resend response must remain generic."
  );

  const resendAuditCount =
    await prisma.audit_logs.count({
      where: {
        entity_id: userB.id,
        entity_type: "USER",
        action:
          "USER_EMAIL_VERIFICATION_REISSUED",
      },
    });

  assert(
    resendAuditCount === 1,
    "Concurrent resend created an unexpected number of tokens."
  );

  pass("Concurrent resend creates one replacement");

  // ==================================================
  // TEST 14: CHECK OLD TOKEN REVOCATION
  // ==================================================

  const oldRecordB =
    await prisma.auth_tokens.findUniqueOrThrow({
      where: {
        id: originalRecordB.id,
      },
    });

  assert(
    oldRecordB.revoked_at !== null,
    "Original token was not revoked."
  );

  const oldTokenResponse = await post(
    "/verify-email",
    {
      token: originalTokenB,
    }
  );

  assert(
    oldTokenResponse.status === 400,
    "Original token must be rejected after resend."
  );

  pass("Old verification token revoked");

  // ==================================================
  // TEST 15: CHECK NEW TOKEN AND EMAIL
  // ==================================================

  const replacementTokens =
    await prisma.auth_tokens.findMany({
      where: {
        user_id: userB.id,
        token_type: "VERIFY_EMAIL",
        used_at: null,
        revoked_at: null,
        expires_at: {
          gt: new Date(),
        },
      },
    });

  assert(
    replacementTokens.length === 1,
    "Expected exactly one valid replacement token."
  );

  const replacement = replacementTokens[0]!;

  const newTokenB = await getEmailToken(
    emailB,
    replacement.token_hash
  );

  assert(
    newTokenB !== originalTokenB,
    "Replacement token must be different."
  );

  pass("Replacement email and token hash");

  // ==================================================
  // TEST 16: RESEND COOLDOWN ENFORCEMENT
  // ==================================================

  const cooldownResponse = await post(
    "/resend-verification",
    {
      email: emailB,
    }
  );

  assert(
    cooldownResponse.status === 202,
    "Cooldown response must return 202."
  );

  assert(
    JSON.stringify(cooldownResponse.body) ===
    JSON.stringify(unknownAccount.body),
    "Cooldown response must remain generic."
  );

  const afterCooldownCount =
    await prisma.audit_logs.count({
      where: {
        entity_id: userB.id,
        action:
          "USER_EMAIL_VERIFICATION_REISSUED",
      },
    });

  assert(
    afterCooldownCount === 1,
    "Cooldown failed to prevent another resend."
  );

  pass("Resend cooldown enforced");

  // ==================================================
  // TEST 17: VERIFY REPLACEMENT TOKEN
  // ==================================================

  const replacementResponse = await post(
    "/verify-email",
    {
      token: newTokenB,
    }
  );

  assert(
    replacementResponse.status === 200,
    `Replacement verification expected 200, received ${replacementResponse.status}`
  );

  const activatedB =
    await prisma.users.findUniqueOrThrow({
      where: {
        id: userB.id,
      },
    });

  assert(
    activatedB.status === "ACTIVE" &&
    activatedB.email_verified_at !== null,
    "Account B was not activated."
  );

  const consumedReplacement =
    await prisma.auth_tokens.findUniqueOrThrow({
      where: {
        id: replacement.id,
      },
    });

  assert(
    consumedReplacement.used_at !== null,
    "Replacement token was not consumed."
  );

  pass("Replacement token activates account");

  // ==================================================
  // TEST 18: NO LOGIN SESSION
  // ==================================================

  const sessionCount =
    await prisma.user_sessions.count({
      where: {
        user_id: {
          in: [
            userA.id,
            userB.id,
          ],
        },
      },
    });

  assert(
    sessionCount === 0,
    "Verification must not create login sessions."
  );

  pass("No login sessions created");

  // ==================================================
  // TEST 19: NO RAW TOKEN IN API RESPONSE
  // ==================================================

  const responseText = JSON.stringify([
    registerA.body,
    registerB.body,
    ...concurrentResults.map(
      result => result.body
    ),
    ...resendResults.map(
      result => result.body
    ),
    replacementResponse.body,
  ]);

  assert(
    !responseText.includes(tokenA) &&
    !responseText.includes(originalTokenB) &&
    !responseText.includes(newTokenB) &&
    !responseText.includes(TEST_PASSWORD),
    "Sensitive data found in API response."
  );

  pass("No tested raw token or password exposed");

  // ==================================================
  // TEST SUMMARY
  // ==================================================

  console.info(
    "=========================================="
  );

  console.info(
    `TOTAL: ${passed} / 19 PASS`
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
      ? error.message
      : "Unknown test error."
  );

  console.info(
    `COMPLETED: ${passed} / 19 PASS`
  );

  process.exitCode = 1;

} finally {

  await disconnectPrisma();
}
