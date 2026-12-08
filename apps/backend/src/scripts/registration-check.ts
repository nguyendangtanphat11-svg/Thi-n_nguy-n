
import assert from 'node:assert/strict';

import { randomUUID } from 'node:crypto';

import {
  getPrismaClient,
  disconnectPrisma,
} from '../config/prisma.js';

import {
  createRegistration,
} from '../modules/auth/auth.repository.js';

import {
  hashPassword,
  verifyPassword,
} from '../modules/auth/password.service.js';

// ==================================================
// TEST CONFIGURATION
// ==================================================

const prisma = getPrismaClient();

const baseUrl = 'http://localhost:3000';

const existingEmail =
  'register.2cbe88f55dd94d5ca70d1b9886ba50eb@example.test';

const testPassword = 'Community@Test2026!';

// ==================================================
// TEST 01 - PASSWORD HASH VERIFICATION
// ==================================================

async function testPasswordHash(): Promise<void> {

  const user = await prisma.users.findUniqueOrThrow({
    where: {
      email: existingEmail,
    },
    select: {
      password_hash: true,
    },
  });

  assert.equal(
    user.password_hash.startsWith('$argon2id$'),
    true,
  );

  const validPassword = await verifyPassword(
    testPassword,
    user.password_hash,
  );

  const invalidPassword = await verifyPassword(
    'IncorrectPassword123!',
    user.password_hash,
  );

  assert.equal(validPassword, true);

  assert.equal(invalidPassword, false);

  console.info(
    '[PASS] Password Hash Verification',
  );
}

// ==================================================
// TEST 02 - CONCURRENT REGISTRATION
// ==================================================

async function testConcurrentRegistration(): Promise<void> {

  const email =
    `concurrent.${randomUUID()}@example.test`;

  const body = JSON.stringify({
    email,
    password: testPassword,
    fullName: 'Concurrent Registration Test',
  });

  async function register(): Promise<number> {

    const response = await fetch(
      `${baseUrl}/api/v1/auth/register`,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body,

        signal: AbortSignal.timeout(30000),
      },
    );

    await response.arrayBuffer();

    return response.status;
  }

  const statuses = await Promise.all([
    register(),
    register(),
  ]);

  statuses.sort((a, b) => a - b);

  console.info(
    'Concurrent HTTP statuses:',
    statuses,
  );

  assert.deepEqual(
    statuses,
    [201, 409],
  );

  const users = await prisma.users.findMany({
    where: {
      email,
    },

    select: {
      id: true,
      status: true,
    },
  });

  assert.equal(users.length, 1);

  const user = users[0]!;

  assert.equal(user.status, 'PENDING');

  const [profiles, roles, tokens, logs] =
    await Promise.all([

      prisma.user_profiles.count({
        where: {
          user_id: user.id,
        },
      }),

      prisma.user_roles.count({
        where: {
          user_id: user.id,
        },
      }),

      prisma.auth_tokens.count({
        where: {
          user_id: user.id,
          token_type: 'VERIFY_EMAIL',
        },
      }),

      prisma.audit_logs.count({
        where: {
          entity_id: user.id,
          entity_type: 'USER',
          action: 'USER_REGISTERED',
        },
      }),

    ]);

  assert.deepEqual(
    [profiles, roles, tokens, logs],
    [1, 1, 1, 1],
  );

  console.info(
    '[PASS] Concurrent Registration',
  );
}

// ==================================================
// TEST 03 - TRANSACTION ROLLBACK
// ==================================================

async function testTransactionRollback(): Promise<void> {

  const existingUser =
    await prisma.users.findUniqueOrThrow({
      where: {
        email: existingEmail,
      },

      select: {
        id: true,
      },
    });

  const existingToken =
    await prisma.auth_tokens.findFirstOrThrow({
      where: {
        user_id: existingUser.id,
        token_type: 'VERIFY_EMAIL',
      },

      select: {
        token_hash: true,
      },
    });

  const rollbackEmail =
    `rollback.${randomUUID()}@example.test`;

  const passwordHash =
    await hashPassword(testPassword);

  await assert.rejects(

    () => createRegistration({

      email: rollbackEmail,

      fullName: 'Rollback Test User',

      passwordHash,

      // Intentionally duplicate an existing token hash.

      tokenHash: existingToken.token_hash,

      tokenExpiresAt: new Date(
        Date.now() + 30 * 60 * 1000,
      ),
    }),

    (error: unknown) => {

      return (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      );
    },
  );

  const userCount = await prisma.users.count({
    where: {
      email: rollbackEmail,
    },
  });

  assert.equal(userCount, 0);

  const tokenCount = await prisma.auth_tokens.count({
    where: {
      token_hash: existingToken.token_hash,
    },
  });

  assert.equal(tokenCount, 1);

  console.info(
    '[PASS] Transaction Rollback',
  );
}

// ==================================================
// EXECUTE TEST SUITE
// ==================================================

async function main(): Promise<void> {

  console.info(
    '========================================',
  );

  console.info(
    'COMMUNITY CONNECT - REGISTRATION CHECK',
  );

  console.info(
    '========================================',
  );

  const tests = [
    {
      name: 'Password Hash Verification',
      run: testPasswordHash,
    },

    {
      name: 'Concurrent Registration',
      run: testConcurrentRegistration,
    },

    {
      name: 'Transaction Rollback',
      run: testTransactionRollback,
    },
  ];

  let passed = 0;

  for (const test of tests) {

    try {

      await test.run();

      passed++;

    } catch (error) {

      console.error(
        `[FAIL] ${test.name}`,
      );

      console.error({
        name: error instanceof Error
          ? error.name
          : 'UnknownError',

        code:
          typeof error === 'object' &&
          error !== null &&
          'code' in error
            ? error.code
            : undefined,
      });
    }
  }

  console.info(
    '========================================',
  );

  console.info(
    `TOTAL: ${passed}/${tests.length} PASS`,
  );

  console.info(
    '========================================',
  );

  if (passed !== tests.length) {
    process.exitCode = 1;
  }
}

try {

  await main();

} finally {

  await disconnectPrisma();
}
