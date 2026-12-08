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
  RoleRecord,
  RoleAssignmentRecord,
} from "./roles.types.js";

// ==================================================
// ROLE RESPONSE DTO
// ==================================================

export interface RoleDto {
  id: string;

  code: RoleCode;

  name: string;

  description: string | null;

  isActive: boolean;

  permissions: PermissionCode[];

  permissionCount: number;

  createdAt: string;

  updatedAt: string;
}

// ==================================================
// ROLE LIST RESPONSE DTO
// ==================================================

export interface RoleListResponseDto {
  data: RoleDto[];

  page: {
    nextCursor: null;
  };
}

// ==================================================
// ASSIGN ROLE REQUEST DTO
// ==================================================

export interface AssignRoleRequestDto {
  roleCode: RoleCode;
}

// ==================================================
// ROLE ASSIGNMENT RESPONSE DTO
// ==================================================

export interface RoleAssignmentDto {
  id: string;

  userId: string;

  roleId: string;

  roleCode: RoleCode;

  assignedBy: string | null;

  createdAt: string;
}

export interface AssignRoleResponseDto {
  data: RoleAssignmentDto;

  created: boolean;
}

// ==================================================
// MAP ROLE RECORD
// ==================================================

export function toRoleDto(
  record: RoleRecord,
): RoleDto {
  if (!isValidRoleCode(record.code)) {
    throw new Error("Invalid database role code.");
  }

  const permissions = [
    ...new Set(
      record.role_permissions.map(
        (entry) => entry.permissions.code,
      ),
    ),
  ].sort();

  if (!permissions.every(isValidPermissionCode)) {
    throw new Error("Invalid database permission code.");
  }

  return {
    id: record.id.toString(),

    code: record.code,

    name: record.name,

    description: record.description,

    isActive: record.is_active,

    permissions,

    permissionCount: permissions.length,

    createdAt: record.created_at.toISOString(),

    updatedAt: record.updated_at.toISOString(),
  };
}

// ==================================================
// MAP ROLE ASSIGNMENT RECORD
// ==================================================

export function toRoleAssignmentDto(
  record: RoleAssignmentRecord,
): RoleAssignmentDto {
  if (!isValidRoleCode(record.roles.code)) {
    throw new Error("Invalid assigned role code.");
  }

  return {
    id: record.id.toString(),

    userId: record.user_id.toString(),

    roleId: record.role_id.toString(),

    roleCode: record.roles.code,

    assignedBy:
      record.assigned_by?.toString() ?? null,

    createdAt:
      record.created_at.toISOString(),
  };
}