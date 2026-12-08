
import { existsSync, readFileSync } from 'node:fs';

import {
  DatabaseConfigurationError,
  disconnectPrisma,
  expectedDatabaseName,
  getPrismaClient,
} from '../config/prisma.js';

// ==================================================
// DATABASE CONFIGURATION
// ==================================================

const expectedRoles = [
  'USER',
  'VOLUNTEER',
  'SPONSOR',
  'ADMIN',
  'COORDINATOR',
];

const sqlDirectory = new URL(
  '../../../../database/',
  import.meta.url,
);

const migrationNames = [
  '002_stitch_schema_extension.sql',
  '003_auth_refresh_token_history.sql',
];

// ==================================================
// RESOLVE MIGRATION FILE
// ==================================================

function resolveMigrationFile(
  migrationName: string,
): URL {
  const migrationFile = new URL(
    `migrations/${migrationName}`,
    sqlDirectory,
  );

  const schemaFile = new URL(
    `schemas/${migrationName}`,
    sqlDirectory,
  );

  if (existsSync(migrationFile)) {
    return migrationFile;
  }

  if (existsSync(schemaFile)) {
    return schemaFile;
  }

  throw new Error(
    `Không tìm thấy file SQL: ${migrationName}`,
  );
}

// ==================================================
// READ EXPECTED DATABASE TABLES
// ==================================================

function readExpectedTables(): Set<string> {
  const seedSchema = new URL(
    'schemas/community_connect_full.sql',
    sqlDirectory,
  );

  const sqlFiles = [
    seedSchema,
    ...migrationNames.map(resolveMigrationFile),
    new URL('../docs/acceptance/phase-08/mfa/b04.1-migration.sql', sqlDirectory),
  ];

  const tables = sqlFiles.flatMap((file) => {
    const source = readFileSync(file, 'utf8');

    const matches = [
      ...source.matchAll(
        /^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?\x60?([\w]+)\x60?\s*\(/gim,
      ),
    ];

    if (!matches.length) {
      throw new Error(
        'Missing DDL table definitions',
      );
    }

    return matches.map((match) => match[1]!);
  });

  return new Set(tables);
}

// ==================================================
// CHECK DATABASE
// ==================================================

async function checkDatabase(): Promise<void> {
  const expectedTables = readExpectedTables();
  const prisma = getPrismaClient();

  // Kiểm tra MySQL và database hiện tại

  const [instance] = await prisma.$queryRaw<
    {
      databaseName: string | null;
      mysqlVersion: string;
    }[]
  >`
    SELECT
      DATABASE() AS databaseName,
      VERSION() AS mysqlVersion
  `;

  if (
    instance?.databaseName !== expectedDatabaseName
  ) {
    throw new DatabaseConfigurationError(
      'Database được kết nối không phải community_connect.',
    );
  }

  // Lấy danh sách bảng thực tế

  const records = await prisma.$queryRaw<
    { tableName: string }[]
  >`
    SELECT TABLE_NAME AS tableName
    FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME
  `;

  const tables = records.map(
    ({ tableName }) => tableName,
  );

  const liveTables = new Set(tables);

  // Kiểm tra bảng bị thiếu

  const missingTables = [...expectedTables]
    .filter((table) => !liveTables.has(table))
    .sort();

  // Kiểm tra bảng không nằm trong thiết kế

  const extraTables = tables.filter(
    (table) => !expectedTables.has(table),
  );

  // Kiểm tra Roles và Permissions

  const [roleRead, permissionRead] =
    await Promise.allSettled([
      prisma.roles.findMany({
        where: {
          code: {
            in: expectedRoles,
          },
        },
        select: {
          code: true,
        },
      }),

      prisma.permissions.count(),
    ]);

  const roles =
    roleRead.status === 'fulfilled'
      ? roleRead.value
          .map(({ code }) => code)
          .sort()
      : null;

  const missingRoles = roles
    ? expectedRoles.filter(
        (role) => !roles.includes(role),
      )
    : null;

  // Tổng hợp kết quả

  const ok =
    missingTables.length === 0 &&
    extraTables.length === 0 &&
    missingRoles?.length === 0 &&
    permissionRead.status === 'fulfilled';

  console.info(
    JSON.stringify(
      {
        status: ok ? 'ok' : 'error',
        prismaClient: 'connected',
        database: instance.databaseName,
        mysqlVersion: instance.mysqlVersion,

        expectedTableCount: expectedTables.size,
        tableCount: tables.length,

        tables,
        missingTables,
        extraTables,

        rolesReadable:
          roleRead.status === 'fulfilled',

        roles,
        missingRoles,

        permissionsReadable:
          permissionRead.status === 'fulfilled',

        permissionCount:
          permissionRead.status === 'fulfilled'
            ? permissionRead.value
            : null,
      },
      null,
      2,
    ),
  );

  if (!ok) {
    process.exitCode = 1;
  }
}

// ==================================================
// EXECUTE DATABASE CHECK
// ==================================================

try {
  await checkDatabase();
} catch (error) {
  console.error(
    error instanceof DatabaseConfigurationError
      ? error.message
      : 'Kiểm tra database thất bại. Kiểm tra kết nối, quyền SELECT và các tệp SQL tham chiếu.',
  );

  process.exitCode = 1;
} finally {
  try {
    await disconnectPrisma();
  } catch {
    console.error(
      'Không thể đóng kết nối database.',
    );

    process.exitCode = 1;
  }
}
