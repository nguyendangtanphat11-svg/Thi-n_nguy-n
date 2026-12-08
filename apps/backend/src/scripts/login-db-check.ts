
import {
  getPrismaClient,
  disconnectPrisma,
} from '../config/prisma.js';

interface PermissionCheck {
  name: string;
  sql: string;
}

const checks: PermissionCheck[] = [
  {
    name: 'SELECT users',
    sql: `
      SELECT id, email, password_hash,
             status, email_verified_at, deleted_at
      FROM users
      LIMIT 1
    `,
  },
  {
    name: 'UPDATE users.last_login_at',
    sql: `
      UPDATE users
      SET last_login_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = 0
    `,
  },
  {
    name: 'SELECT user_sessions',
    sql: `
      SELECT *
      FROM user_sessions
      LIMIT 1
    `,
  },
  {
    name: 'INSERT user_sessions',
    sql: `
      INSERT INTO user_sessions (
        user_id,
        refresh_token_hash,
        platform,
        device_name,
        ip_address,
        user_agent,
        expires_at,
        last_used_at
      )
      VALUES (
        0,
        REPEAT('0', 64),
        'WEB',
        'Permission Check',
        NULL,
        NULL,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
    `,
  },
  {
    name: 'UPDATE user_sessions',
    sql: `
      UPDATE user_sessions
      SET last_used_at = CURRENT_TIMESTAMP,
          revoked_at = CURRENT_TIMESTAMP,
          refresh_token_hash = REPEAT('0', 64),
          expires_at = CURRENT_TIMESTAMP
      WHERE id = 0
    `,
  },
  {
    name: 'SELECT session_refresh_tokens',
    sql: `
      SELECT *
      FROM session_refresh_tokens
      LIMIT 1
    `,
  },
  {
    name: 'INSERT session_refresh_tokens',
    sql: `
      INSERT INTO session_refresh_tokens (
        session_id,
        token_hash,
        expires_at
      )
      VALUES (
        0,
        REPEAT('0', 64),
        CURRENT_TIMESTAMP
      )
    `,
  },
  {
    name: 'UPDATE session_refresh_tokens',
    sql: `
      UPDATE session_refresh_tokens
      SET used_at = CURRENT_TIMESTAMP,
          revoked_at = CURRENT_TIMESTAMP,
          replaced_by_id = NULL
      WHERE id = 0
    `,
  },
  {
    name: 'INSERT audit_logs',
    sql: `
      INSERT INTO audit_logs (
        actor_id,
        action,
        entity_type,
        entity_id,
        details
      )
      VALUES (
        NULL,
        'PERMISSION_CHECK',
        'AUTH',
        NULL,
        JSON_OBJECT('check', true)
      )
    `,
  },
  {
    name: 'SELECT user_roles',
    sql: 'SELECT * FROM user_roles LIMIT 1',
  },
  {
    name: 'SELECT roles',
    sql: 'SELECT * FROM roles LIMIT 1',
  },
  {
    name: 'SELECT permissions',
    sql: 'SELECT * FROM permissions LIMIT 1',
  },
  {
    name: 'SELECT role_permissions',
    sql: 'SELECT * FROM role_permissions LIMIT 1',
  },
];

async function main(): Promise<void> {
  console.log('==========================================');
  console.log('LOGIN DATABASE PERMISSIONS CHECK');
  console.log('==========================================');

  const prisma = getPrismaClient();

  const database = await prisma.$queryRaw<
    Array<{ database_name: string | null }>
  >`
    SELECT DATABASE() AS database_name
  `;

  if (
    database[0]?.database_name !== 'community_connect'
  ) {
    throw new Error('Unexpected database name.');
  }

  console.log('[INFO] Database: community_connect');

  let passed = 0;
  let failed = 0;

  for (const check of checks) {
    try {
      // Only fixed SQL statements defined above.
      // EXPLAIN does not execute the INSERT or UPDATE.
      await prisma.$queryRawUnsafe(
        `EXPLAIN FORMAT=JSON ${check.sql}`
      );

      passed++;

      console.log(
        `[PASS ${passed}] ${check.name}`
      );
    } catch (error: unknown) {
      failed++;

      console.error(
        `[FAIL ${failed}] ${check.name}`
      );

      console.error(
        error instanceof Error
          ? error.message
          : 'Unknown database error.'
      );
    }
  }

  console.log('==========================================');
  console.log(`TOTAL  : ${checks.length}`);
  console.log(`PASSED : ${passed}`);
  console.log(`FAILED : ${failed}`);
  console.log(
    `RESULT : ${failed === 0 ? 'PASS' : 'FAIL'}`
  );
  console.log('==========================================');

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error
        ? error.message
        : 'Unexpected error.'
    );

    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
