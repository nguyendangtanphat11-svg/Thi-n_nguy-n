import type {
  PermissionCode,
} from "../../constants/permissions.js";

// ==================================================
// PERMISSION DATABASE RECORD
// ==================================================

export interface PermissionRecord {
  id: bigint;
  code: string;
  name: string;
  module: string;
  description: string | null;
  created_at: Date;

  role_permissions: {
    roles: {
      code: string;
    };
  }[];
}

// ==================================================
// ROLE PERMISSION RECORD
// ==================================================

export interface RolePermissionRecord {
  id: bigint;
  code: string;
  is_active: boolean;

  role_permissions: {
    permission_id: bigint;

    permissions: {
      code: string;
    };
  }[];
}

// ==================================================
// UPDATE ROLE PERMISSIONS INPUT
// ==================================================

export interface UpdateRolePermissionsInput {
  roleId: bigint;

  permissionCodes: PermissionCode[];
}

// ==================================================
// PERMISSION ERROR CODE
// ==================================================

export type PermissionsErrorCode =
  | "ROLE_NOT_FOUND"
  | "ROLE_NOT_ACTIVE"
  | "PERMISSION_NOT_FOUND"
  | "INVALID_PERMISSION_ASSIGNMENT"
  | "PROTECTED_ROLE"
  | "PERMISSION_UPDATE_CONFLICT"
  | "UNSUPPORTED_MEDIA_TYPE";

// ==================================================
// PERMISSION BUSINESS ERROR
// ==================================================

export class PermissionsError extends Error {
  constructor(
    public readonly code: PermissionsErrorCode,

    public readonly statusCode:
      400 | 403 | 404 | 409 | 415,

    message: string,
  ) {
    super(message);

    this.name = "PermissionsError";
  }
}