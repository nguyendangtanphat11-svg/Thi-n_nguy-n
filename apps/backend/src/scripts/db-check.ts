
import { Prisma } from '../generated/prisma/client.js';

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

// ==================================================
// CHECK DATABASE
// ==================================================

async function checkDatabase(): Promise<void> {
  const expectedTables = new Set<string>(Object.values(Prisma.ModelName));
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
      : 'Kiểm tra database thất bại. Kiểm tra kết nối, quyền SELECT.',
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
