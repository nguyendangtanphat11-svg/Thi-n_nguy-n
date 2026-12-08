import type {
  RoleCode,
} from "../../constants/roles.js";

// ==================================================
// ROLE DATABASE RECORD
// ==================================================

export interface RoleRecord {
  id: bigint;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;

  role_permissions: {
    permissions: {
      code: string;
    };
  }[];
}

// ==================================================
// ROLE ASSIGNMENT INPUT
// ==================================================

export interface AssignUserRoleInput {
  userId: bigint;
  roleCode: RoleCode;
}

// ==================================================
// ROLE ASSIGNMENT RECORD
// ==================================================

export interface RoleAssignmentRecord {
  id: bigint;
  user_id: bigint;
  role_id: bigint;
  assigned_by: bigint | null;
  created_at: Date;

  roles: {
    code: string;
  };
}

// ==================================================
// ROLE OPERATION ERROR
// ==================================================

export type RolesErrorCode =
  | "USER_NOT_FOUND"
  | "USER_NOT_ACTIVE"
  | "ROLE_NOT_FOUND"
  | "ROLE_NOT_ACTIVE"
  | "INVALID_ROLE_ASSIGNMENT"
  | "ROLE_ASSIGNMENT_CONFLICT"
  | "UNSUPPORTED_MEDIA_TYPE";

export class RolesError extends Error {
  constructor(
    public readonly code: RolesErrorCode,
    public readonly statusCode: 400 | 403 | 404 | 409 | 415,
    message: string,
  ) {
    super(message);

    this.name = "RolesError";
  }
}
