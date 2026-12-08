import type {
  RequestHandler,
} from "express";

import {
  AuthError,
} from "../errors/auth.error.js";

import {
  isValidRoleCode,
} from "../constants/roles.js";

import type {
  RoleCode,
} from "../constants/roles.js";

import {
  isValidPermissionCode,
} from "../constants/permissions.js";

import type {
  PermissionCode,
} from "../constants/permissions.js";

import {
  recordAuthorizationDenied,
} from "../services/security-audit.service.js";

import type {
  AuthorizationAuditPolicy,
} from "../services/security-audit.service.js";

import {
  getAuthenticatedPrincipal,
  validatePrincipalAccess,
} from "./authentication.middleware.js";

import type {
  SessionPrincipal,
} from "../modules/auth/session.repository.js";

// ==================================================
// AUTHORIZATION TYPES
// ==================================================

type AuthorizationMode =
  | "ALL"
  | "ANY";

type AuthorizationPredicate = (
  principal: SessionPrincipal,
) => boolean;

// ==================================================
// AUTHORIZATION ERROR
// ==================================================

function accessDenied(): AuthError {

  return new AuthError(
    "FORBIDDEN",

    403,

    "Bạn không có quyền thực hiện thao tác này.",
  );
}

// ==================================================
// VALIDATE ROLE POLICY
// ==================================================

function validateRolePolicy(
  roles: readonly RoleCode[],
): readonly RoleCode[] {

  if (roles.length === 0) {

    throw new Error(
      "Role policy requires at least one role.",
    );
  }

  for (const role of roles) {

    if (!isValidRoleCode(role)) {

      throw new Error(
        "Invalid role policy configuration.",
      );
    }
  }

  return Object.freeze(
    [...new Set(roles)],
  );
}

// ==================================================
// VALIDATE PERMISSION POLICY
// ==================================================

function validatePermissionPolicy(
  permissions: readonly PermissionCode[],
): readonly PermissionCode[] {

  if (permissions.length === 0) {

    throw new Error(
      "Permission policy requires at least one permission.",
    );
  }

  for (const permission of permissions) {

    if (
      !isValidPermissionCode(permission)
    ) {

      throw new Error(
        "Invalid permission policy configuration.",
      );
    }
  }

  return Object.freeze(
    [...new Set(permissions)],
  );
}

// ==================================================
// CHECK SINGLE ROLE
// ==================================================

export function hasRole(
  principal: SessionPrincipal,

  role: RoleCode,
): boolean {

  return (
    isValidRoleCode(role) &&
    principal.user.roles.includes(role)
  );
}

// ==================================================
// CHECK SINGLE PERMISSION
// ==================================================

export function hasPermission(
  principal: SessionPrincipal,

  permission: PermissionCode,
): boolean {

  return (
    isValidPermissionCode(permission) &&
    principal.permissions.includes(permission)
  );
}

// ==================================================
// CHECK ANY ROLE
// ==================================================

export function hasAnyRole(
  principal: SessionPrincipal,

  roles: readonly RoleCode[],
): boolean {

  if (
    roles.length === 0 ||
    !roles.every(isValidRoleCode)
  ) {
    return false;
  }

  return roles.some(
    (role) => hasRole(
      principal,
      role,
    ),
  );
}

// ==================================================
// CHECK ALL ROLES
// ==================================================

export function hasAllRoles(
  principal: SessionPrincipal,

  roles: readonly RoleCode[],
): boolean {

  if (
    roles.length === 0 ||
    !roles.every(isValidRoleCode)
  ) {
    return false;
  }

  return roles.every(
    (role) => hasRole(
      principal,
      role,
    ),
  );
}

// ==================================================
// CHECK ANY PERMISSION
// ==================================================

export function hasAnyPermission(
  principal: SessionPrincipal,

  permissions: readonly PermissionCode[],
): boolean {

  if (
    permissions.length === 0 ||
    !permissions.every(isValidPermissionCode)
  ) {
    return false;
  }

  return permissions.some(
    (permission) => hasPermission(
      principal,
      permission,
    ),
  );
}

// ==================================================
// CHECK ALL PERMISSIONS
// ==================================================

export function hasAllPermissions(
  principal: SessionPrincipal,

  permissions: readonly PermissionCode[],
): boolean {

  if (
    permissions.length === 0 ||
    !permissions.every(isValidPermissionCode)
  ) {
    return false;
  }

  return permissions.every(
    (permission) => hasPermission(
      principal,
      permission,
    ),
  );
}

// ==================================================
// BASE AUTHORIZATION MIDDLEWARE
// ==================================================

function createAuthorizationMiddleware(
  predicate: AuthorizationPredicate,

  auditPolicy: AuthorizationAuditPolicy,
): RequestHandler {

  return async (
    req,
    res,
    next,
  ): Promise<void> => {

    try {

      // ============================================
      // 1. PREVENT RESPONSE CACHING
      // ============================================

      res.setHeader(
        "Cache-Control",
        "no-store",
      );

      // ============================================
      // 2. REQUIRE AUTHENTICATED PRINCIPAL
      // ============================================

      const principal =
        getAuthenticatedPrincipal(req);
      validatePrincipalAccess(principal);

      // ============================================
      // 3. EVALUATE AUTHORIZATION POLICY
      // ============================================

      const allowed =
        predicate(principal);

      // ============================================
      // 4. AUDIT AND DENY UNAUTHORIZED ACCESS
      // ============================================

      if (!allowed) {

        await recordAuthorizationDenied(
          principal,
          auditPolicy,
        );

        // Audit failures must never grant access.

        throw accessDenied();
      }

    } catch (error: unknown) {

      next(error);

      return;
    }

    // ==============================================
    // 5. CONTINUE AUTHORIZED REQUEST
    // ==============================================

    next();
  };
}

// ==================================================
// CREATE ROLE MIDDLEWARE
// ==================================================

function createRoleMiddleware(
  mode: AuthorizationMode,

  roles: readonly RoleCode[],
): RequestHandler {

  const policy =
    validateRolePolicy(roles);

  return createAuthorizationMiddleware(

    (principal) => {

      return mode === "ALL"

        ? hasAllRoles(
            principal,
            policy,
          )

        : hasAnyRole(
            principal,
            policy,
          );
    },

    {
      type: "ROLE",

      mode,

      codes: policy,
    },
  );
}

// ==================================================
// CREATE PERMISSION MIDDLEWARE
// ==================================================

function createPermissionMiddleware(
  mode: AuthorizationMode,

  permissions: readonly PermissionCode[],
): RequestHandler {

  const policy =
    validatePermissionPolicy(
      permissions,
    );

  return createAuthorizationMiddleware(

    (principal) => {

      return mode === "ALL"

        ? hasAllPermissions(
            principal,
            policy,
          )

        : hasAnyPermission(
            principal,
            policy,
          );
    },

    {
      type: "PERMISSION",

      mode,

      codes: policy,
    },
  );
}

// ==================================================
// REQUIRE SINGLE ROLE
// ==================================================

export function requireRole(
  role: RoleCode,
): RequestHandler {

  return createRoleMiddleware(
    "ALL",
    [role],
  );
}

// ==================================================
// REQUIRE ANY ROLE
// ==================================================

export function requireAnyRole(
  ...roles: RoleCode[]
): RequestHandler {

  return createRoleMiddleware(
    "ANY",
    roles,
  );
}

// ==================================================
// REQUIRE ALL ROLES
// ==================================================

export function requireAllRoles(
  ...roles: RoleCode[]
): RequestHandler {

  return createRoleMiddleware(
    "ALL",
    roles,
  );
}

// ==================================================
// REQUIRE SINGLE PERMISSION
// ==================================================

export function requirePermission(
  permission: PermissionCode,
): RequestHandler {

  return createPermissionMiddleware(
    "ALL",
    [permission],
  );
}

// ==================================================
// REQUIRE ANY PERMISSION
// ==================================================

export function requireAnyPermission(
  ...permissions: PermissionCode[]
): RequestHandler {

  return createPermissionMiddleware(
    "ANY",
    permissions,
  );
}

// ==================================================
// REQUIRE ALL PERMISSIONS
// ==================================================

export function requireAllPermissions(
  ...permissions: PermissionCode[]
): RequestHandler {

  return createPermissionMiddleware(
    "ALL",
    permissions,
  );
}
