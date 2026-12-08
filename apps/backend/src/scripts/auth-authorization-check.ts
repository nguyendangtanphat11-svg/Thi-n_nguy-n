import assert from "node:assert/strict";

import {
  ROLES,
  ROLE_CODES,
  EXPECTED_ROLE_COUNT,
  isValidRoleCode,
} from "../constants/roles.js";

import type {
  RoleCode,
} from "../constants/roles.js";

import {
  PERMISSIONS,
  PERMISSION_CODES,
  EXPECTED_PERMISSION_COUNT,
  isValidPermissionCode,
} from "../constants/permissions.js";

import type {
  PermissionCode,
} from "../constants/permissions.js";

import {
  validatePrincipalAccess,
} from "../middlewares/authentication.middleware.js";

import {
  hasRole,
  hasAnyRole,
  hasAllRoles,

  hasPermission,
  hasAnyPermission,
  hasAllPermissions,

  requireRole,
  requireAnyRole,
  requireAllRoles,

  requirePermission,
  requireAnyPermission,
  requireAllPermissions,
} from "../middlewares/authorization.middleware.js";

import {
  AuthError,
} from "../errors/auth.error.js";

import type {
  SessionPrincipal,
} from "../modules/auth/session.repository.js";

import {
  runSecuritySuite,
} from "./auth-security-test.helpers.js";

// ==================================================
// ISOLATED TEST PRINCIPAL
// ==================================================

function createPrincipal():
  SessionPrincipal {

  return {

    user: {

      id: "1",

      email: "security-test@example.com",

      roles: [
        ROLES.USER,
        ROLES.VOLUNTEER,
      ],

      status: "ACTIVE",

      emailVerified: true,
    },

    session: {

      id: "1",

      platform: "WEB",

      deviceName: null,

      expiresAt: new Date(
        Date.now() + 60_000,
      ).toISOString(),
    },

    permissions: [

      PERMISSIONS.PROFILE_READ,

      PERMISSIONS.PROFILE_UPDATE,

      PERMISSIONS.MESSAGE_USE,
    ],
  };
}

// ==================================================
// TEST RUNNER
// ==================================================

await runSecuritySuite(
  "AUTHORIZATION SECURITY CHECK",

  async (check) => {

    await check(
      "Exactly five unique role codes",

      () => {

        assert.equal(
          EXPECTED_ROLE_COUNT,
          5,
        );

        assert.equal(
          new Set(ROLE_CODES).size,
          5,
        );
      },
    );

    await check(
      "Exactly 23 unique permission codes",

      () => {

        assert.equal(
          EXPECTED_PERMISSION_COUNT,
          23,
        );

        assert.equal(
          new Set(PERMISSION_CODES).size,
          23,
        );
      },
    );

    await check(
      "Role code validation",

      () => {

        assert.ok(
          ROLE_CODES.every(isValidRoleCode),
        );

        assert.equal(
          isValidRoleCode("UNKNOWN"),
          false,
        );

        assert.equal(
          isValidRoleCode("user"),
          false,
        );
      },
    );

    await check(
      "Permission code validation",

      () => {

        assert.ok(
          PERMISSION_CODES.every(
            isValidPermissionCode,
          ),
        );

        assert.equal(
          isValidPermissionCode("profile.delete"),
          false,
        );

        assert.equal(
          isValidPermissionCode("*"),
          false,
        );
      },
    );

    await check(
      "Valid authenticated principal",

      () => {

        validatePrincipalAccess(
          createPrincipal(),
        );
      },
    );

    await check(
      "Reject principal without roles",

      () => {

        const principal =
          createPrincipal();

        principal.user.roles = [];

        assert.throws(
          () => validatePrincipalAccess(
            principal,
          ),

          AuthError,
        );
      },
    );

    await check(
      "Reject unknown database role",

      () => {

        const principal =
          createPrincipal();

        principal.user.roles.push(
          "UNKNOWN_ROLE",
        );

        assert.throws(
          () => validatePrincipalAccess(
            principal,
          ),

          AuthError,
        );
      },
    );

    await check(
      "Reject unknown database permission",

      () => {

        const principal =
          createPrincipal();

        principal.permissions.push(
          "unknown.permission",
        );

        assert.throws(
          () => validatePrincipalAccess(
            principal,
          ),

          AuthError,
        );
      },
    );

    await check(
      "ADMIN remains blocked until MFA",

      () => {

        const principal =
          createPrincipal();

        principal.user.roles.push(
          ROLES.ADMIN,
        );

        assert.throws(
          () => validatePrincipalAccess(
            principal,
          ),

          AuthError,
        );
      },
    );

    await check(
      "Single role matching",

      () => {

        const principal =
          createPrincipal();

        assert.equal(
          hasRole(
            principal,
            ROLES.USER,
          ),
          true,
        );

        assert.equal(
          hasRole(
            principal,
            ROLES.ADMIN,
          ),
          false,
        );
      },
    );

    await check(
      "ANY role policy",

      () => {

        assert.equal(
          hasAnyRole(
            createPrincipal(),
            [
              ROLES.ADMIN,
              ROLES.USER,
            ],
          ),
          true,
        );
      },
    );

    await check(
      "ALL role policy",

      () => {

        const principal =
          createPrincipal();

        assert.equal(
          hasAllRoles(
            principal,
            [
              ROLES.USER,
              ROLES.VOLUNTEER,
            ],
          ),
          true,
        );

        assert.equal(
          hasAllRoles(
            principal,
            [
              ROLES.USER,
              ROLES.ADMIN,
            ],
          ),
          false,
        );
      },
    );

    await check(
      "Single permission matching",

      () => {

        const principal =
          createPrincipal();

        assert.equal(
          hasPermission(
            principal,
            PERMISSIONS.PROFILE_READ,
          ),
          true,
        );

        assert.equal(
          hasPermission(
            principal,
            PERMISSIONS.USER_MANAGE,
          ),
          false,
        );
      },
    );

    await check(
      "ANY permission policy",

      () => {

        assert.equal(
          hasAnyPermission(
            createPrincipal(),
            [
              PERMISSIONS.USER_MANAGE,
              PERMISSIONS.PROFILE_READ,
            ],
          ),
          true,
        );
      },
    );

    await check(
      "ALL permission policy",

      () => {

        const principal =
          createPrincipal();

        assert.equal(
          hasAllPermissions(
            principal,
            [
              PERMISSIONS.PROFILE_READ,
              PERMISSIONS.PROFILE_UPDATE,
            ],
          ),
          true,
        );

        assert.equal(
          hasAllPermissions(
            principal,
            [
              PERMISSIONS.PROFILE_READ,
              PERMISSIONS.USER_MANAGE,
            ],
          ),
          false,
        );
      },
    );

    await check(
      "Empty policies never grant access",

      () => {

        const principal =
          createPrincipal();

        assert.equal(
          hasAnyRole(principal, []),
          false,
        );

        assert.equal(
          hasAllRoles(principal, []),
          false,
        );

        assert.equal(
          hasAnyPermission(principal, []),
          false,
        );

        assert.equal(
          hasAllPermissions(principal, []),
          false,
        );
      },
    );

    await check(
      "Reject empty middleware configuration",

      () => {

        assert.throws(
          () => requireAnyRole(),
        );

        assert.throws(
          () => requireAllRoles(),
        );

        assert.throws(
          () => requireAnyPermission(),
        );

        assert.throws(
          () => requireAllPermissions(),
        );
      },
    );

    await check(
      "Reject invalid middleware role",

      () => {

        assert.throws(
          () => requireRole(
            "INVALID_ROLE" as RoleCode,
          ),
        );
      },
    );

    await check(
      "Reject invalid middleware permission",

      () => {

        assert.throws(
          () => requirePermission(
            "*" as PermissionCode,
          ),
        );
      },
    );

    await check(
      "Create valid authorization middleware",

      () => {

        assert.equal(
          typeof requireRole(
            ROLES.USER,
          ),
          "function",
        );

        assert.equal(
          typeof requirePermission(
            PERMISSIONS.PROFILE_READ,
          ),
          "function",
        );
      },
    );

    await check(
      "Empty permission collection grants no permission",

      () => {

        const principal =
          createPrincipal();

        principal.permissions = [];

        validatePrincipalAccess(
          principal,
        );

        assert.equal(
          hasPermission(
            principal,
            PERMISSIONS.PROFILE_READ,
          ),
          false,
        );
      },
    );
  },
);