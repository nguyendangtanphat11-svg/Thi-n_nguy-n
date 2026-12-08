import assert from "node:assert/strict";

import {
  app,
} from "../app.js";

import {
  disconnectPrisma,
} from "../config/prisma.js";

import type {
  Prisma,
} from "../generated/prisma/client.js";

import {
  ROLES,
  ROLE_CODES,
} from "../constants/roles.js";

import type {
  RoleCode,
} from "../constants/roles.js";

import {
  PERMISSIONS,
  PERMISSION_CODES,
} from "../constants/permissions.js";

import type {
  PermissionCode,
} from "../constants/permissions.js";

import {
  AuthError,
} from "../errors/auth.error.js";

import type {
  SessionPrincipal,
} from "../modules/auth/session.repository.js";

import {
  roleEntityIdSchema,
  validateListRolesQuery,
  validateAssignRoleInput,
} from "../modules/roles/roles.validator.js";

import {
  validateListPermissionsQuery,
  validateUpdateRolePermissionsInput,
} from "../modules/permissions/permissions.validator.js";

import {
  toRoleDto,
  toRoleAssignmentDto,
} from "../modules/roles/roles.dto.js";

import {
  toPermissionDto,
  toRolePermissionsDto,
} from "../modules/permissions/permissions.dto.js";

import {
  listRoles,
  assignUserRole,
} from "../modules/roles/roles.service.js";

import {
  listPermissions,
  updateRolePermissions,
  assertRolePermissionPolicy,
  calculatePermissionChanges,
} from "../modules/permissions/permissions.service.js";

import {
  findAllRoles,
} from "../modules/roles/roles.repository.js";

import {
  findAllPermissions,
  addRolePermissions,
  removeRolePermissions,
} from "../modules/permissions/permissions.repository.js";

import {
  RBAC_AUDIT_ACTIONS,
  createRoleAssignmentAudit,
  createPermissionUpdateAudit,
} from "../modules/audit/rbac-audit.service.js";

import type {
  RoleRecord,
} from "../modules/roles/roles.types.js";

import type {
  PermissionRecord,
  RolePermissionRecord,
} from "../modules/permissions/permissions.types.js";

import {
  runSecuritySuite,
  withLocalServer,
  expectHttpError,
} from "./auth-security-test.helpers.js";

// ==================================================
// TEST CONSTANTS
// ==================================================

const TEST_DATE =
  new Date("2026-01-01T00:00:00.000Z");

const MAX_UNSIGNED_BIGINT =
  18446744073709551615n;

// ==================================================
// EXPECTED INITIAL PERMISSION MATRIX
// ==================================================

const basicPermissions: PermissionCode[] = [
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

const coordinatorPermissions: PermissionCode[] = [
  ...basicPermissions,

  PERMISSIONS.COORDINATION_MANAGE_HANDOVER,
  PERMISSIONS.COORDINATION_REVIEW_INCIDENT,
  PERMISSIONS.COORDINATION_REVIEW_PLEDGE,
  PERMISSIONS.COORDINATION_REVIEW_SUPPORT,
];

const adminOnlyPermissions: PermissionCode[] = [
  PERMISSIONS.APPEAL_REVIEW,
  PERMISSIONS.COORDINATION_ASSIGN,
  PERMISSIONS.MESSAGE_REVIEW_REPORT,
  PERMISSIONS.PERMISSION_MANAGE,
  PERMISSIONS.ROLE_MANAGE,
  PERMISSIONS.USER_MANAGE,
  PERMISSIONS.VERIFICATION_REVIEW,
];

const expectedMatrix:
  Record<RoleCode, PermissionCode[]> = {
    USER: [...basicPermissions],

    VOLUNTEER: [...basicPermissions],

    SPONSOR: [...basicPermissions],

    COORDINATOR: [
      ...coordinatorPermissions,
    ],

    ADMIN: [
      ...coordinatorPermissions,
      ...adminOnlyPermissions,
    ],
  };

// ==================================================
// ISOLATED TEST PRINCIPAL
// ==================================================

function createPrincipal(
  roles: string[] = [ROLES.USER],

  permissions: string[] = [
    PERMISSIONS.PROFILE_READ,
  ],
): SessionPrincipal {
  return {
    user: {
      id: "1",

      email: "rbac-test@example.com",

      roles,

      status: "ACTIVE",

      emailVerified: true,
    },

    session: {
      id: "2",

      platform: "WEB",

      deviceName: null,

      expiresAt: new Date(
        Date.now() + 60_000,
      ).toISOString(),
    },

    permissions,
  };
}

// ==================================================
// ROLE FIXTURE
// ==================================================

function createRoleRecord(): RoleRecord {
  return {
    id: MAX_UNSIGNED_BIGINT,

    code: ROLES.USER,

    name: "Test role",

    description: null,

    is_active: true,

    created_at: TEST_DATE,

    updated_at: TEST_DATE,

    role_permissions: [
      {
        permissions: {
          code: PERMISSIONS.PROFILE_READ,
        },
      },
      {
        permissions: {
          code: PERMISSIONS.MESSAGE_USE,
        },
      },
      {
        permissions: {
          code: PERMISSIONS.PROFILE_READ,
        },
      },
    ],
  };
}

// ==================================================
// PERMISSION FIXTURE
// ==================================================

function createPermissionRecord():
  PermissionRecord {
  return {
    id: MAX_UNSIGNED_BIGINT,

    code: PERMISSIONS.PROFILE_READ,

    name: "Test permission",

    module: "USER",

    description: null,

    created_at: TEST_DATE,

    role_permissions: [
      {
        roles: {
          code: ROLES.USER,
        },
      },
      {
        roles: {
          code: ROLES.ADMIN,
        },
      },
      {
        roles: {
          code: ROLES.USER,
        },
      },
    ],
  };
}

// ==================================================
// ROLE PERMISSIONS FIXTURE
// ==================================================

function createRolePermissionRecord():
  RolePermissionRecord {
  return {
    id: 10n,

    code: ROLES.USER,

    is_active: true,

    role_permissions: [
      {
        permission_id: 1n,

        permissions: {
          code: PERMISSIONS.PROFILE_READ,
        },
      },

      {
        permission_id: 2n,

        permissions: {
          code: PERMISSIONS.MESSAGE_USE,
        },
      },
    ],
  };
}

// ==================================================
// ISOLATED AUDIT TRANSACTION MOCK
// ==================================================

function createAuditTransactionMock(
  failure?: Error,
): {
  tx: Prisma.TransactionClient;

  calls: unknown[];
} {
  const calls: unknown[] = [];

  const tx = {
    audit_logs: {
      async create(args: unknown) {
        calls.push(args);

        if (failure) {
          throw failure;
        }

        return {
          id: 1n,
        };
      },
    },
  } as unknown as Prisma.TransactionClient;

  return {
    tx,
    calls,
  };
}

// ==================================================
// RBAC SECURITY TEST SUITE
// ==================================================

try {
  await runSecuritySuite(
    "RBAC SECURITY TEST — TASK 7.7",

    async (check) => {

      // ============================================
      // GROUP 01 — ROLE VALIDATION
      // ============================================

      await check(
        "Role validator accepts valid assignment",

        () => {
          const result =
            validateAssignRoleInput(
              {
                userId: "123",
              },

              {
                roleCode: ROLES.VOLUNTEER,
              },
            );

          assert.deepEqual(result, {
            userId: 123n,

            roleCode: ROLES.VOLUNTEER,
          });
        },
      );

      await check(
        "BIGINT validator accepts maximum unsigned ID",

        () => {
          assert.equal(
            roleEntityIdSchema.parse(
              MAX_UNSIGNED_BIGINT.toString(),
            ),

            MAX_UNSIGNED_BIGINT,
          );
        },
      );

      await check(
        "BIGINT validator rejects invalid IDs",

        () => {
          const invalidIds = [
            "0",
            "-1",
            "01",
            "1.5",
            "1e3",
            "abc",
            "",
            " 1",
            "18446744073709551616",
            "999999999999999999999",
            123,
            null,
          ];

          for (const id of invalidIds) {
            assert.throws(
              () =>
                roleEntityIdSchema.parse(id),
            );
          }
        },
      );

      await check(
        "Role validator rejects unknown role codes",

        () => {
          for (const roleCode of [
            "SUPER_ADMIN",
            "admin",
            "UNKNOWN",
            "",
            null,
          ]) {
            assert.throws(
              () =>
                validateAssignRoleInput(
                  {
                    userId: "1",
                  },

                  {
                    roleCode,
                  },
                ),
            );
          }
        },
      );

      await check(
        "Role validator rejects mass assignment fields",

        () => {
          assert.throws(
            () =>
              validateAssignRoleInput(
                {
                  userId: "1",
                },

                {
                  roleCode: ROLES.USER,

                  assignedBy: "999",

                  actorId: "999",

                  isAdmin: true,
                },
              ),
          );
        },
      );

      await check(
        "Role query rejects unsupported parameters",

        () => {
          validateListRolesQuery({});

          assert.throws(
            () =>
              validateListRolesQuery({
                limit: "999",
              }),
          );
        },
      );

      // ============================================
      // GROUP 02 — PERMISSION VALIDATION
      // ============================================

      await check(
        "Permission validator accepts valid input",

        () => {
          const result =
            validateUpdateRolePermissionsInput(
              {
                roleId: "5",
              },

              {
                permissionCodes: [
                  PERMISSIONS.PROFILE_READ,
                  PERMISSIONS.MESSAGE_USE,
                ],
              },
            );

          assert.deepEqual(result, {
            roleId: 5n,

            permissionCodes: [
              PERMISSIONS.PROFILE_READ,
              PERMISSIONS.MESSAGE_USE,
            ],
          });
        },
      );

      await check(
        "Permission validator rejects empty permission list",

        () => {
          assert.throws(
            () =>
              validateUpdateRolePermissionsInput(
                {
                  roleId: "5",
                },

                {
                  permissionCodes: [],
                },
              ),
          );
        },
      );

      await check(
        "Permission validator rejects duplicate codes",

        () => {
          assert.throws(
            () =>
              validateUpdateRolePermissionsInput(
                {
                  roleId: "5",
                },

                {
                  permissionCodes: [
                    PERMISSIONS.PROFILE_READ,

                    PERMISSIONS.PROFILE_READ,
                  ],
                },
              ),
          );
        },
      );

      await check(
        "Permission validator rejects unknown codes",

        () => {
          for (const code of [
            "*",
            "admin.all",
            "unknown.permission",
          ]) {
            assert.throws(
              () =>
                validateUpdateRolePermissionsInput(
                  {
                    roleId: "5",
                  },

                  {
                    permissionCodes: [code],
                  },
                ),
            );
          }
        },
      );

      await check(
        "Permission validator rejects oversized list",

        () => {
          assert.throws(
            () =>
              validateUpdateRolePermissionsInput(
                {
                  roleId: "5",
                },

                {
                  permissionCodes: [
                    ...PERMISSION_CODES,

                    PERMISSIONS.PROFILE_READ,
                  ],
                },
              ),
          );
        },
      );

      await check(
        "Permission validator rejects unexpected fields",

        () => {
          assert.throws(
            () =>
              validateUpdateRolePermissionsInput(
                {
                  roleId: "5",
                },

                {
                  permissionCodes: [
                    PERMISSIONS.PROFILE_READ,
                  ],

                  actorId: "999",

                  roleCode: ROLES.ADMIN,
                },
              ),
          );
        },
      );

      await check(
        "Permission query rejects unsupported parameters",

        () => {
          validateListPermissionsQuery({});

          assert.throws(
            () =>
              validateListPermissionsQuery({
                includeSecrets: "true",
              }),
          );
        },
      );

      // ============================================
      // GROUP 03 — DTO SECURITY
      // ============================================

      await check(
        "Role DTO serializes BIGINT without precision loss",

        () => {
          const dto =
            toRoleDto(
              createRoleRecord(),
            );

          assert.equal(
            dto.id,

            MAX_UNSIGNED_BIGINT.toString(),
          );

          assert.doesNotThrow(
            () => JSON.stringify(dto),
          );
        },
      );

      await check(
        "Role DTO deduplicates and sorts permissions",

        () => {
          const dto =
            toRoleDto(
              createRoleRecord(),
            );

          assert.deepEqual(
            dto.permissions,

            [
              PERMISSIONS.MESSAGE_USE,

              PERMISSIONS.PROFILE_READ,
            ],
          );

          assert.equal(
            dto.permissionCount,

            2,
          );
        },
      );

      await check(
        "Role DTO rejects unknown database role",

        () => {
          const record =
            createRoleRecord();

          record.code =
            "UNKNOWN_ROLE";

          assert.throws(
            () => toRoleDto(record),
          );
        },
      );

      await check(
        "Role DTO rejects unknown database permission",

        () => {
          const record =
            createRoleRecord();

          record.role_permissions.push({
            permissions: {
              code: "unknown.permission",
            },
          });

          assert.throws(
            () => toRoleDto(record),
          );
        },
      );

      await check(
        "Role assignment DTO serializes identifiers",

        () => {
          const dto =
            toRoleAssignmentDto({
              id: 1n,

              user_id: 2n,

              role_id: 3n,

              assigned_by: 4n,

              created_at: TEST_DATE,

              roles: {
                code: ROLES.VOLUNTEER,
              },
            });

          assert.deepEqual(dto, {
            id: "1",

            userId: "2",

            roleId: "3",

            roleCode: ROLES.VOLUNTEER,

            assignedBy: "4",

            createdAt:
              TEST_DATE.toISOString(),
          });
        },
      );

      await check(
        "Permission DTO serializes and deduplicates roles",

        () => {
          const dto =
            toPermissionDto(
              createPermissionRecord(),
            );

          assert.equal(
            dto.id,

            MAX_UNSIGNED_BIGINT.toString(),
          );

          assert.deepEqual(
            dto.roles,

            [
              ROLES.ADMIN,

              ROLES.USER,
            ],
          );

          assert.equal(
            dto.roleCount,

            2,
          );

          assert.doesNotThrow(
            () => JSON.stringify(dto),
          );
        },
      );

      await check(
        "Permission DTO rejects unknown role code",

        () => {
          const record =
            createPermissionRecord();

          record.role_permissions.push({
            roles: {
              code: "UNKNOWN_ROLE",
            },
          });

          assert.throws(
            () =>
              toPermissionDto(record),
          );
        },
      );

      await check(
        "Role permission DTO returns exact permission set",

        () => {
          const dto =
            toRolePermissionsDto(
              createRolePermissionRecord(),
            );

          assert.equal(
            dto.roleId,

            "10",
          );

          assert.equal(
            dto.roleCode,

            ROLES.USER,
          );

          assert.equal(
            dto.permissionCount,

            2,
          );

          assert.deepEqual(
            dto.permissionCodes,

            [
              PERMISSIONS.MESSAGE_USE,

              PERMISSIONS.PROFILE_READ,
            ],
          );
        },
      );

      // ============================================
      // GROUP 04 — PRIVILEGE ESCALATION PROTECTION
      // ============================================

      await check(
        "ADMIN permission matrix is protected",

        () => {
          assert.throws(
            () =>
              assertRolePermissionPolicy(
                ROLES.ADMIN,

                [
                  PERMISSIONS.PROFILE_READ,
                ],
              ),

            {
              code: "PROTECTED_ROLE",

              statusCode: 403,
            },
          );
        },
      );

      await check(
        "Non-admin roles reject all admin-only permissions",

        () => {
          const roles = [
            ROLES.USER,

            ROLES.VOLUNTEER,

            ROLES.SPONSOR,

            ROLES.COORDINATOR,
          ];

          for (const role of roles) {
            for (
              const permission of
              adminOnlyPermissions
            ) {
              assert.throws(
                () =>
                  assertRolePermissionPolicy(
                    role,

                    [permission],
                  ),

                {
                  statusCode: 403,
                },
              );
            }
          }
        },
      );

      await check(
        "Community roles reject coordination permissions",

        () => {
          const roles = [
            ROLES.USER,

            ROLES.VOLUNTEER,

            ROLES.SPONSOR,
          ];

          const permissions = [
            PERMISSIONS.COORDINATION_MANAGE_HANDOVER,

            PERMISSIONS.COORDINATION_REVIEW_INCIDENT,

            PERMISSIONS.COORDINATION_REVIEW_PLEDGE,

            PERMISSIONS.COORDINATION_REVIEW_SUPPORT,
          ];

          for (const role of roles) {
            for (const permission of permissions) {
              assert.throws(
                () =>
                  assertRolePermissionPolicy(
                    role,

                    [permission],
                  ),

                {
                  statusCode: 403,
                },
              );
            }
          }
        },
      );

      await check(
        "Community roles accept initial basic permission sets",

        () => {
          for (const role of [
            ROLES.USER,

            ROLES.VOLUNTEER,

            ROLES.SPONSOR,
          ]) {
            assert.doesNotThrow(
              () =>
                assertRolePermissionPolicy(
                  role,

                  basicPermissions,
                ),
            );
          }
        },
      );

      await check(
        "COORDINATOR accepts initial coordination permission set",

        () => {
          assert.doesNotThrow(
            () =>
              assertRolePermissionPolicy(
                ROLES.COORDINATOR,

                coordinatorPermissions,
              ),
          );
        },
      );

      await check(
        "Service permission policy rejects empty and duplicate sets",

        () => {
          assert.throws(
            () =>
              assertRolePermissionPolicy(
                ROLES.USER,

                [],
              ),
          );

          assert.throws(
            () =>
              assertRolePermissionPolicy(
                ROLES.USER,

                [
                  PERMISSIONS.PROFILE_READ,

                  PERMISSIONS.PROFILE_READ,
                ],
              ),
          );
        },
      );

      // ============================================
      // GROUP 05 — PERMISSION DIFFERENCE
      // ============================================

      await check(
        "Permission difference detects additions",

        () => {
          const result =
            calculatePermissionChanges(
              [
                PERMISSIONS.PROFILE_READ,
              ],

              [
                PERMISSIONS.PROFILE_READ,

                PERMISSIONS.MESSAGE_USE,
              ],
            );

          assert.deepEqual(result, {
            addedPermissions: [
              PERMISSIONS.MESSAGE_USE,
            ],

            removedPermissions: [],

            changed: true,
          });
        },
      );

      await check(
        "Permission difference detects removals",

        () => {
          const result =
            calculatePermissionChanges(
              [
                PERMISSIONS.PROFILE_READ,

                PERMISSIONS.MESSAGE_USE,
              ],

              [
                PERMISSIONS.PROFILE_READ,
              ],
            );

          assert.deepEqual(result, {
            addedPermissions: [],

            removedPermissions: [
              PERMISSIONS.MESSAGE_USE,
            ],

            changed: true,
          });
        },
      );

      await check(
        "Permission difference detects additions and removals",

        () => {
          const result =
            calculatePermissionChanges(
              [
                PERMISSIONS.PROFILE_READ,
              ],

              [
                PERMISSIONS.MESSAGE_USE,
              ],
            );

          assert.deepEqual(result, {
            addedPermissions: [
              PERMISSIONS.MESSAGE_USE,
            ],

            removedPermissions: [
              PERMISSIONS.PROFILE_READ,
            ],

            changed: true,
          });
        },
      );

      await check(
        "Permission difference ignores ordering changes",

        () => {
          const result =
            calculatePermissionChanges(
              [
                PERMISSIONS.PROFILE_READ,

                PERMISSIONS.MESSAGE_USE,
              ],

              [
                PERMISSIONS.MESSAGE_USE,

                PERMISSIONS.PROFILE_READ,
              ],
            );

          assert.deepEqual(result, {
            addedPermissions: [],

            removedPermissions: [],

            changed: false,
          });
        },
      );

      await check(
        "Empty repository changes perform no database writes",

        async () => {
          // Deliberately contains no database methods.
          const tx =
            {} as Prisma.TransactionClient;

          assert.equal(
            await addRolePermissions(
              tx,

              1n,

              [],
            ),

            0,
          );

          assert.equal(
            await removeRolePermissions(
              tx,

              1n,

              [],
            ),

            0,
          );
        },
      );

      // ============================================
      // GROUP 06 — SERVICE AUTHORIZATION
      // ============================================

      await check(
        "Non-admin cannot read RBAC administration data",

        async () => {
          const principal =
            createPrincipal();

          await assert.rejects(
            () => listRoles(principal),

            {
              code: "FORBIDDEN",

              statusCode: 403,
            },
          );

          await assert.rejects(
            () => listPermissions(principal),

            {
              code: "FORBIDDEN",

              statusCode: 403,
            },
          );
        },
      );

      await check(
        "Non-admin cannot perform RBAC mutations",

        async () => {
          const principal =
            createPrincipal();

          await assert.rejects(
            () =>
              assignUserRole(
                principal,

                {
                  userId: 999n,

                  roleCode: ROLES.VOLUNTEER,
                },
              ),

            {
              code: "FORBIDDEN",

              statusCode: 403,
            },
          );

          await assert.rejects(
            () =>
              updateRolePermissions(
                principal,

                {
                  roleId: 999n,

                  permissionCodes: [
                    PERMISSIONS.PROFILE_READ,
                  ],
                },
              ),

            {
              code: "FORBIDDEN",

              statusCode: 403,
            },
          );
        },
      );

      await check(
        "Administrative permission without ADMIN role is denied",

        async () => {
          const principal =
            createPrincipal(
              [ROLES.USER],

              [
                PERMISSIONS.ROLE_MANAGE,

                PERMISSIONS.PERMISSION_MANAGE,
              ],
            );

          await assert.rejects(
            () => listRoles(principal),

            {
              statusCode: 403,
            },
          );

          await assert.rejects(
            () => listPermissions(principal),

            {
              statusCode: 403,
            },
          );
        },
      );

      await check(
        "ADMIN remains blocked by current MFA policy",

        async () => {
          const principal =
            createPrincipal(
              [ROLES.ADMIN],

              [...PERMISSION_CODES],
            );

          await assert.rejects(
            () => listRoles(principal),

            (error: unknown) =>
              error instanceof AuthError &&
              error.statusCode === 401,
          );

          await assert.rejects(
            () => listPermissions(principal),

            (error: unknown) =>
              error instanceof AuthError &&
              error.statusCode === 401,
          );

          await assert.rejects(
            () =>
              assignUserRole(
                principal,

                {
                  userId: 999n,

                  roleCode: ROLES.USER,
                },
              ),

            {
              statusCode: 401,
            },
          );

          await assert.rejects(
            () =>
              updateRolePermissions(
                principal,

                {
                  roleId: 999n,

                  permissionCodes: [
                    PERMISSIONS.PROFILE_READ,
                  ],
                },
              ),

            {
              statusCode: 401,
            },
          );
        },
      );

      // ============================================
      // GROUP 07 — TRANSACTIONAL AUDIT
      // ============================================

      await check(
        "Role assignment audit contains expected metadata",

        async () => {
          const {
            tx,
            calls,
          } = createAuditTransactionMock();

          await createRoleAssignmentAudit(
            tx,

            {
              actorId: 1n,

              userId: 2n,

              roleId: 3n,

              roleCode: ROLES.VOLUNTEER,

              assignmentId: 4n,
            },
          );

          assert.deepEqual(calls, [
            {
              data: {
                actor_id: 1n,

                action:
                  RBAC_AUDIT_ACTIONS.USER_ROLE_ASSIGNED,

                entity_type: "USER",

                entity_id: 2n,

                details: {
                  roleId: "3",

                  roleCode: ROLES.VOLUNTEER,

                  assignmentId: "4",
                },
              },

              select: {
                id: true,
              },
            },
          ]);
        },
      );

      await check(
        "Permission audit contains before and after values",

        async () => {
          const {
            tx,
            calls,
          } = createAuditTransactionMock();

          await createPermissionUpdateAudit(
            tx,

            {
              actorId: 1n,

              roleId: 2n,

              roleCode: ROLES.USER,

              previousPermissions: [
                PERMISSIONS.PROFILE_READ,
              ],

              currentPermissions: [
                PERMISSIONS.MESSAGE_USE,
              ],

              addedPermissions: [
                PERMISSIONS.MESSAGE_USE,
              ],

              removedPermissions: [
                PERMISSIONS.PROFILE_READ,
              ],
            },
          );

          assert.deepEqual(calls, [
            {
              data: {
                actor_id: 1n,

                action:
                  RBAC_AUDIT_ACTIONS.ROLE_PERMISSIONS_UPDATED,

                entity_type: "ROLE",

                entity_id: 2n,

                details: {
                  roleCode: ROLES.USER,

                  previousPermissions: [
                    PERMISSIONS.PROFILE_READ,
                  ],

                  currentPermissions: [
                    PERMISSIONS.MESSAGE_USE,
                  ],

                  addedPermissions: [
                    PERMISSIONS.MESSAGE_USE,
                  ],

                  removedPermissions: [
                    PERMISSIONS.PROFILE_READ,
                  ],
                },
              },

              select: {
                id: true,
              },
            },
          ]);
        },
      );

      await check(
        "Role assignment audit propagates write failure",

        async () => {
          const failure =
            new Error("Simulated audit failure");

          const {
            tx,
          } = createAuditTransactionMock(
            failure,
          );

          await assert.rejects(
            () =>
              createRoleAssignmentAudit(
                tx,

                {
                  actorId: 1n,

                  userId: 2n,

                  roleId: 3n,

                  roleCode: ROLES.USER,

                  assignmentId: 4n,
                },
              ),

            (error: unknown) =>
              error === failure,
          );
        },
      );

      await check(
        "Permission update audit propagates write failure",

        async () => {
          const failure =
            new Error("Simulated audit failure");

          const {
            tx,
          } = createAuditTransactionMock(
            failure,
          );

          await assert.rejects(
            () =>
              createPermissionUpdateAudit(
                tx,

                {
                  actorId: 1n,

                  roleId: 2n,

                  roleCode: ROLES.USER,

                  previousPermissions: [],

                  currentPermissions: [
                    PERMISSIONS.PROFILE_READ,
                  ],

                  addedPermissions: [
                    PERMISSIONS.PROFILE_READ,
                  ],

                  removedPermissions: [],
                },
              ),

            (error: unknown) =>
              error === failure,
          );
        },
      );

      // ============================================
      // GROUP 08 — DATABASE REGISTRY
      // READ-ONLY DATABASE CHECKS
      // ============================================

      await check(
        "Database contains exactly five supported roles",

        async () => {
          const roles =
            await findAllRoles();

          assert.equal(
            roles.length,

            5,
          );

          assert.deepEqual(
            roles
              .map((role) => role.code)
              .sort(),

            [...ROLE_CODES].sort(),
          );
        },
      );

      await check(
        "Database contains exactly 23 supported permissions",

        async () => {
          const permissions =
            await findAllPermissions();

          assert.equal(
            permissions.length,

            23,
          );

          assert.deepEqual(
            permissions
              .map((permission) => permission.code)
              .sort(),

            [...PERMISSION_CODES].sort(),
          );
        },
      );

      await check(
        "Database permission matrix matches initial SQL design",

        async () => {
          const records =
            await findAllRoles();

          const roles =
            records.map(toRoleDto);

          assert.equal(
            roles.length,

            5,
          );

          for (const role of roles) {
            assert.deepEqual(
              role.permissions,

              [
                ...expectedMatrix[role.code],
              ].sort(),
            );
          }
        },
      );

      await check(
        "Database contains 75 initial role-permission links",

        async () => {
          const roles =
            await findAllRoles();

          const total =
            roles.reduce(
              (sum, role) =>
                sum +
                role.role_permissions.length,

              0,
            );

          assert.equal(total, 75);
        },
      );

      await check(
        "Database permission DTO mapping is JSON serializable",

        async () => {
          const records =
            await findAllPermissions();

          const permissions =
            records.map(
              toPermissionDto,
            );

          assert.equal(
            permissions.length,

            23,
          );

          assert.doesNotThrow(
            () => JSON.stringify(permissions),
          );
        },
      );

      // ============================================
      // GROUP 09 — HTTP INTEGRATION
      // NO AUTHENTICATION BYPASS
      // ============================================

      await withLocalServer(
        app,

        async (baseUrl) => {
          await check(
            "GET admin roles rejects unauthenticated request",

            async () => {
              const response =
                await fetch(
                  `${baseUrl}/api/v1/admin/roles`,
                );

              assert.equal(
                response.headers.get(
                  "cache-control",
                ),

                "no-store",
              );

              await expectHttpError(
                response,

                401,

                "INVALID_ACCESS_TOKEN",
              );
            },
          );

          await check(
            "POST user role rejects unauthenticated request",

            async () => {
              const response =
                await fetch(
                  `${baseUrl}/api/v1/admin/users/1/roles`,

                  {
                    method: "POST",

                    headers: {
                      "Content-Type":
                        "application/json",
                    },

                    body: JSON.stringify({
                      roleCode: ROLES.USER,
                    }),
                  },
                );

              assert.equal(
                response.headers.get(
                  "cache-control",
                ),

                "no-store",
              );

              await expectHttpError(
                response,

                401,

                "INVALID_ACCESS_TOKEN",
              );
            },
          );

          await check(
            "GET admin permissions rejects unauthenticated request",

            async () => {
              const response =
                await fetch(
                  `${baseUrl}/api/v1/admin/permissions`,
                );

              assert.equal(
                response.headers.get(
                  "cache-control",
                ),

                "no-store",
              );

              await expectHttpError(
                response,

                401,

                "INVALID_ACCESS_TOKEN",
              );
            },
          );

          await check(
            "PATCH role permissions rejects unauthenticated request",

            async () => {
              const response =
                await fetch(
                  `${baseUrl}/api/v1/admin/roles/1/permissions`,

                  {
                    method: "PATCH",

                    headers: {
                      "Content-Type":
                        "application/json",
                    },

                    body: JSON.stringify({
                      permissionCodes: [
                        PERMISSIONS.PROFILE_READ,
                      ],
                    }),
                  },
                );

              assert.equal(
                response.headers.get(
                  "cache-control",
                ),

                "no-store",
              );

              await expectHttpError(
                response,

                401,

                "INVALID_ACCESS_TOKEN",
              );
            },
          );
        },
      );
    },
  );
} finally {
  await disconnectPrisma();
}