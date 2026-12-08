import {
  getPrismaClient,
} from "../../config/prisma.js";

import {
  EXPECTED_ROLE_COUNT,
} from "../../constants/roles.js";

import type {
  RoleCode,
} from "../../constants/roles.js";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

import type {
  RoleRecord,
  RoleAssignmentRecord,
} from "./roles.types.js";

// ==================================================
// TRANSACTIONAL AUDIT INTEGRATION
// ==================================================

export {
  createRoleAssignmentAudit,
} from "../audit/rbac-audit.service.js";

// ==================================================
// ROLE SELECT
// ==================================================

const roleSelect = {
  id: true,

  code: true,

  name: true,

  description: true,

  is_active: true,

  created_at: true,

  updated_at: true,

  role_permissions: {
    select: {
      permissions: {
        select: {
          code: true,
        },
      },
    },
  },
} satisfies Prisma.rolesSelect;

// ==================================================
// ASSIGNMENT SELECT
// ==================================================

const assignmentSelect = {
  id: true,

  user_id: true,

  role_id: true,

  assigned_by: true,

  created_at: true,

  roles: {
    select: {
      code: true,
    },
  },
} satisfies Prisma.user_rolesSelect;

// ==================================================
// LIST ROLES
// ==================================================

export async function findAllRoles():
  Promise<RoleRecord[]> {
  return getPrismaClient().roles.findMany({
    select: roleSelect,

    orderBy: {
      code: "asc",
    },

    take:
      EXPECTED_ROLE_COUNT + 1,
  });
}

// ==================================================
// FIND ROLE BY CODE
// ==================================================

export async function findRoleByCode(
  tx: Prisma.TransactionClient,

  code: RoleCode,
) {
  return tx.roles.findUnique({
    where: {
      code,
    },

    select: {
      id: true,

      code: true,

      is_active: true,
    },
  });
}

// ==================================================
// FIND TARGET USER
// ==================================================

export async function findRoleTargetUser(
  tx: Prisma.TransactionClient,

  userId: bigint,
) {
  return tx.users.findUnique({
    where: {
      id: userId,
    },

    select: {
      id: true,

      status: true,

      email_verified_at: true,

      deleted_at: true,
      user_roles_user_roles_user_idTousers: {
        where: { roles: { code: "ADMIN" } },
        select: { id: true },
        take: 1,
      },
    },
  });
}

// ==================================================
// READ CURRENT ADMINISTRATIVE SESSION
// ==================================================

export async function findRoleActorSession(
  tx: Prisma.TransactionClient,

  actorId: bigint,

  sessionId: bigint,
) {
  return tx.user_sessions.findFirst({
    where: {
      id: sessionId,

      user_id: actorId,

      revoked_at: null,

      expires_at: {
        gt: new Date(),
      },

      users: {
        status: "ACTIVE",

        email_verified_at: {
          not: null,
        },

        deleted_at: null,
      },
    },

    select: {
      id: true,

      expires_at: true,
    },
  });
}

// ==================================================
// READ CURRENT ACTOR ACCESS
// ==================================================

export async function findCurrentRoleActorAccess(
  tx: Prisma.TransactionClient,

  actorId: bigint,
): Promise<{
  roles: string[];
  permissions: string[];
}> {
  const assignments =
    await tx.user_roles.findMany({
      where: {
        user_id: actorId,

        roles: {
          is_active: true,
        },
      },

      select: {
        roles: {
          select: {
            code: true,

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

  const roles = [
    ...new Set(
      assignments.map(
        (assignment) =>
          assignment.roles.code,
      ),
    ),
  ].sort();

  const permissions = [
    ...new Set(
      assignments.flatMap(
        (assignment) =>
          assignment.roles.role_permissions.map(
            (entry) =>
              entry.permissions.code,
          ),
      ),
    ),
  ].sort();

  return {
    roles,

    permissions,
  };
}

// ==================================================
// FIND EXISTING USER ROLE
// ==================================================

export async function findUserRoleAssignment(
  tx: Prisma.TransactionClient,

  userId: bigint,

  roleId: bigint,
): Promise<RoleAssignmentRecord | null> {
  return tx.user_roles.findFirst({
    where: {
      user_id: userId,

      role_id: roleId,
    },

    select:
      assignmentSelect,
  });
}

// ==================================================
// CREATE USER ROLE
// ==================================================

export async function createUserRoleAssignment(
  tx: Prisma.TransactionClient,

  input: {
    userId: bigint;

    roleId: bigint;

    actorId: bigint;
  },
): Promise<RoleAssignmentRecord> {
  return tx.user_roles.create({
    data: {
      user_id:
        input.userId,

      role_id:
        input.roleId,

      assigned_by:
        input.actorId,
    },

    select:
      assignmentSelect,
  });
}
