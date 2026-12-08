import type {
  Prisma,
} from "../../generated/prisma/client.js";

import type {
  RoleCode,
} from "../../constants/roles.js";

import type {
  PermissionCode,
} from "../../constants/permissions.js";

// ==================================================
// RBAC AUDIT ACTIONS
// ==================================================

export const RBAC_AUDIT_ACTIONS =
  Object.freeze({
    USER_ROLE_ASSIGNED:
      "USER_ROLE_ASSIGNED",

    ROLE_PERMISSIONS_UPDATED:
      "ROLE_PERMISSIONS_UPDATED",
  } as const);

// ==================================================
// ROLE ASSIGNMENT AUDIT INPUT
// ==================================================

export interface RoleAssignmentAuditInput {
  actorId: bigint;

  userId: bigint;

  roleId: bigint;

  roleCode: RoleCode;

  assignmentId: bigint;
}

// ==================================================
// PERMISSION UPDATE AUDIT INPUT
// ==================================================

export interface PermissionUpdateAuditInput {
  actorId: bigint;

  roleId: bigint;

  roleCode: RoleCode;

  previousPermissions: PermissionCode[];

  currentPermissions: PermissionCode[];

  addedPermissions: PermissionCode[];

  removedPermissions: PermissionCode[];
}

// ==================================================
// ROLE ASSIGNMENT AUDIT
// ==================================================

export async function createRoleAssignmentAudit(
  tx: Prisma.TransactionClient,

  input: RoleAssignmentAuditInput,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      actor_id:
        input.actorId,

      action:
        RBAC_AUDIT_ACTIONS.USER_ROLE_ASSIGNED,

      entity_type:
        "USER",

      entity_id:
        input.userId,

      details: {
        roleId:
          input.roleId.toString(),

        roleCode:
          input.roleCode,

        assignmentId:
          input.assignmentId.toString(),
      },
    },

    select: {
      id: true,
    },
  });
}

// ==================================================
// PERMISSION UPDATE AUDIT
// ==================================================

export async function createPermissionUpdateAudit(
  tx: Prisma.TransactionClient,

  input: PermissionUpdateAuditInput,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      actor_id:
        input.actorId,

      action:
        RBAC_AUDIT_ACTIONS.ROLE_PERMISSIONS_UPDATED,

      entity_type:
        "ROLE",

      entity_id:
        input.roleId,

      details: {
        roleCode:
          input.roleCode,

        previousPermissions:
          [...input.previousPermissions],

        currentPermissions:
          [...input.currentPermissions],

        addedPermissions:
          [...input.addedPermissions],

        removedPermissions:
          [...input.removedPermissions],
      },
    },

    select: {
      id: true,
    },
  });
}