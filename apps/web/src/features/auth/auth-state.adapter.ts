import type {
  MeResponseDto,
  WebLoginResponseDto,
} from "@community-connect/api-contracts";

import {
  systemRoles,
  type SystemRole,
  type AuthState,
} from "../../routes/auth-state";

import {
  createInvalidResponseError,
  isApiError,
} from "../../services/api-error";

// ==================================================
// AUTHENTICATED STATE
// ==================================================

export type AuthenticatedState = Extract<
  AuthState,
  { status: "authenticated" }
>;

// ==================================================
// SYSTEM ROLE VALIDATION
// ==================================================

export function isSystemRole(
  value: string,
): value is SystemRole {
  return (
    systemRoles as readonly string[]
  ).includes(value);
}

// ==================================================
// VALIDATE PRINCIPAL
// ==================================================

export function validatePrincipal(
  principal: MeResponseDto,
  expected: WebLoginResponseDto,
): void {
  if (
    principal.user.id !== expected.user.id ||
    principal.session.id !== expected.session.id ||
    principal.session.platform !== "WEB" ||
    principal.user.status !== "ACTIVE" ||
    principal.user.emailVerified !== true ||
    principal.session.expiresAt !== expected.session.expiresAt ||
    !Number.isFinite(Date.parse(principal.session.expiresAt)) ||
    Date.parse(principal.session.expiresAt) <= Date.now() ||
    principal.user.roles.length !== expected.user.roles.length ||
    principal.user.roles.some(role => !expected.user.roles.includes(role))
  ) {
    throw createInvalidResponseError();
  }
}

// ==================================================
// CONVERT SERVER PRINCIPAL TO ROUTER AUTH STATE
// ==================================================

export function toAuthenticatedState(
  principal: MeResponseDto,
): AuthenticatedState {
  const roles: SystemRole[] = [];

  for (const role of principal.user.roles) {
    if (!isSystemRole(role)) {
      throw createInvalidResponseError();
    }

    roles.push(role);
  }

  if (
    roles.length === 0 ||
    new Set(roles).size !== roles.length
  ) {
    throw createInvalidResponseError();
  }

  // /auth/me is returned only after the server reloads the session and verifies
  // ADMIN MFA. Browser roles alone are never sufficient server authority.
  const admin = roles.includes("ADMIN");
  const expiresAt = Date.parse(principal.session.expiresAt);
  if (principal.session.platform !== "WEB" ||
      principal.user.status !== "ACTIVE" || principal.user.emailVerified !== true ||
      !Number.isFinite(expiresAt) || expiresAt <= Date.now() ||
      (admin && expiresAt - Date.now() > 8 * 60 * 60 * 1000)) {
    throw createInvalidResponseError();
  }

  // ================================================
  // VALIDATE PERMISSION LIST
  // ================================================

  const permissions = [...principal.permissions];

  if (
    permissions.some(
      permission =>
        permission.length === 0 ||
        permission.trim() !== permission,
    ) ||
    new Set(permissions).size !== permissions.length ||
    (!admin && permissions.includes("community.moderate"))
  ) {
    throw createInvalidResponseError();
  }

  // ================================================
  // AUTHENTICATED STATE
  // ================================================

  return {
    status: "authenticated",

    userId: principal.user.id,

    sessionId: principal.session.id,

    roles,

    permissions,
  };
}

// ==================================================
// CONVERT ERROR TO ROUTER AUTH STATE
// ==================================================

export function toAuthFailureState(
  error: unknown,
): AuthState {
  if (isApiError(error)) {
    if (
      error.code === "MFA_REQUIRED" ||
      error.code === "CLIENT_ADMIN_MFA_REQUIRED"
    ) {
      return {
        status: "mfa-required",
      };
    }

    if (
      error.status === 401 ||
      error.code === "INVALID_ACCESS_TOKEN" ||
      error.code === "INVALID_REFRESH_TOKEN"
    ) {
      return {
        status: "invalid",
      };
    }
  }

  if (
    typeof navigator !== "undefined" &&
    navigator.onLine === false
  ) {
    return {
      status: "offline",
    };
  }

  return {
    status: "error",
  };
}
