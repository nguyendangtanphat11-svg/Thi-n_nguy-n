import {
  isValidRoleCode,
} from "../../constants/roles.js";

import {
  isValidPermissionCode,
} from "../../constants/permissions.js";

import type {
  RoleCode,
} from "../../constants/roles.js";

import type {
  PermissionCode,
} from "../../constants/permissions.js";

import type {
  PermissionRecord,
  RolePermissionRecord,
} from "./permissions.types.js";

// ==================================================
// PERMISSION DTO
// ==================================================

export interface PermissionDto {
  id: string;

  code: PermissionCode;

  name: string;

  module: string;

  description: string | null;

  roles: RoleCode[];

  roleCount: number;

  createdAt: string;
}

// ==================================================
// PERMISSION LIST RESPONSE
// ==================================================

export interface PermissionListResponseDto {
  data: PermissionDto[];

  page: {
    nextCursor: null;
  };
}

// ==================================================
// UPDATE PERMISSIONS REQUEST
// ==================================================

export interface UpdateRolePermissionsRequestDto {
  permissionCodes: PermissionCode[];
}

// ==================================================
// ROLE PERMISSION RESPONSE
// ==================================================

export interface RolePermissionsDto {
  roleId: string;

  roleCode: RoleCode;

  isActive: boolean;

  permissionCodes: PermissionCode[];

  permissionCount: number;
}

// ==================================================
// UPDATE ROLE PERMISSIONS RESPONSE
// ==================================================

export interface UpdateRolePermissionsResponseDto {
  data: RolePermissionsDto;

  changed: boolean;

  addedPermissions: PermissionCode[];

  removedPermissions: PermissionCode[];
}

// ==================================================
// MAP PERMISSION DTO
// ==================================================

export function toPermissionDto(
  record: PermissionRecord,
): PermissionDto {
  if (!isValidPermissionCode(record.code)) {
    throw new Error(
      "Invalid database permission code.",
    );
  }

  const roles: RoleCode[] = [];

  for (const entry of record.role_permissions) {
    const code =
      entry.roles.code;

    if (!isValidRoleCode(code)) {
      throw new Error(
        "Invalid database role code.",
      );
    }

    roles.push(code);
  }

  const uniqueRoles =
    [...new Set(roles)].sort();

  return {
    id: record.id.toString(),

    code: record.code,

    name: record.name,

    module: record.module,

    description: record.description,

    roles: uniqueRoles,

    roleCount: uniqueRoles.length,

    createdAt:
      record.created_at.toISOString(),
  };
}

// ==================================================
// MAP ROLE PERMISSIONS DTO
// ==================================================

export function toRolePermissionsDto(
  record: RolePermissionRecord,
): RolePermissionsDto {
  if (!isValidRoleCode(record.code)) {
    throw new Error(
      "Invalid database role code.",
    );
  }

  const permissions: PermissionCode[] = [];

  for (const entry of record.role_permissions) {
    const code =
      entry.permissions.code;

    if (!isValidPermissionCode(code)) {
      throw new Error(
        "Invalid database permission code.",
      );
    }

    permissions.push(code);
  }

  const uniquePermissions =
    [...new Set(permissions)].sort();

  return {
    roleId: record.id.toString(),

    roleCode: record.code,

    isActive: record.is_active,

    permissionCodes:
      uniquePermissions,

    permissionCount:
      uniquePermissions.length,
  };
}