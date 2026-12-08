import {
  getPrismaClient,
} from "../../config/prisma.js";

import {
  EXPECTED_PERMISSION_COUNT,
} from "../../constants/permissions.js";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

import type {
  PermissionRecord,

  RolePermissionRecord,
} from "./permissions.types.js";

// ==================================================
// TRANSACTIONAL AUDIT INTEGRATION
// ==================================================

export {
  createPermissionUpdateAudit,
} from "../audit/rbac-audit.service.js";

// ==================================================
// PERMISSION SELECT
// ==================================================

const permissionSelect = {
  id: true,

  code: true,

  name: true,

  module: true,

  description: true,

  created_at: true,

  role_permissions: {
    select: {
      roles: {
        select: {
          code: true,
        },
      },
    },
  },
} satisfies Prisma.permissionsSelect;

// ==================================================
// ROLE PERMISSIONS SELECT
// ==================================================

const rolePermissionSelect = {
  id: true,

  code: true,

  is_active: true,

  role_permissions: {
    select: {
      permission_id: true,

      permissions: {
        select: {
          code: true,
        },
      },
    },
  },
} satisfies Prisma.rolesSelect;

// ==================================================
// FIND ALL PERMISSIONS
// ==================================================

export async function findAllPermissions(
  tx?: Prisma.TransactionClient,
): Promise<PermissionRecord[]> {
  const database =
    tx ?? getPrismaClient();

  return database.permissions.findMany({
    select:
      permissionSelect,

    orderBy: {
      code: "asc",
    },

    take:
      EXPECTED_PERMISSION_COUNT + 1,
  });
}

// ==================================================
// FIND ROLE WITH CURRENT PERMISSIONS
// ==================================================

export async function findRolePermissions(
  tx: Prisma.TransactionClient,

  roleId: bigint,
): Promise<RolePermissionRecord | null> {
  return tx.roles.findUnique({
    where: {
      id: roleId,
    },

    select:
      rolePermissionSelect,
  });
}

// ==================================================
// REMOVE SELECTED ROLE PERMISSIONS
// ==================================================

export async function removeRolePermissions(
  tx: Prisma.TransactionClient,

  roleId: bigint,

  permissionIds: bigint[],
): Promise<number> {
  if (
    permissionIds.length === 0
  ) {
    return 0;
  }

  const result =
    await tx.role_permissions.deleteMany({
      where: {
        role_id: roleId,

        permission_id: {
          in: permissionIds,
        },
      },
    });

  return result.count;
}

// ==================================================
// ADD SELECTED ROLE PERMISSIONS
// ==================================================

export async function addRolePermissions(
  tx: Prisma.TransactionClient,

  roleId: bigint,

  permissionIds: bigint[],
): Promise<number> {
  if (
    permissionIds.length === 0
  ) {
    return 0;
  }

  const result =
    await tx.role_permissions.createMany({
      data:
        permissionIds.map(
          (permissionId) => ({
            role_id:
              roleId,

            permission_id:
              permissionId,
          }),
        ),
    });

  return result.count;
}