import { ROLES, isValidRoleCode } from "../../constants/roles.js";
import { PERMISSIONS, isValidPermissionCode } from "../../constants/permissions.js";

export type AccessPolicyFailure =
  | "NO_ACTIVE_ROLE"
  | "INVALID_ROLE_CODE"
  | "MFA_REQUIRED"
  | "INVALID_PERMISSION_CODE";

function roleFailure(roles: unknown): AccessPolicyFailure | null {
  if (!Array.isArray(roles)) return "INVALID_ROLE_CODE";
  if (roles.length === 0) return "NO_ACTIVE_ROLE";
  if (!roles.every(isValidRoleCode)) return "INVALID_ROLE_CODE";
  return null;
}

/** Registry validation ONLY. Does not authenticate an ADMIN session. */
export function getAccessRegistryFailure(roles: unknown, permissions: unknown): AccessPolicyFailure | null {
  const failure = roleFailure(roles);
  if (failure !== null) return failure;
  if (!Array.isArray(roles)) return "INVALID_ROLE_CODE";
  if (!Array.isArray(permissions)) return "INVALID_PERMISSION_CODE";
  for (const permission of permissions) {
    if (!isValidPermissionCode(permission) ||
        (permission === PERMISSIONS.COMMUNITY_MODERATE && !roles.includes(ROLES.ADMIN))) {
      return "INVALID_PERMISSION_CODE";
    }
  }
  return null;
}

/** Password-only access policy. ADMIN must use the separate verified session path. */
export function getAccessPolicyFailure(roles: unknown, permissions: unknown): AccessPolicyFailure | null {
  const failure = roleFailure(roles);
  if (failure !== null) return failure;
  if (!Array.isArray(roles)) return "INVALID_ROLE_CODE";
  if (roles.includes(ROLES.ADMIN)) return "MFA_REQUIRED";
  return getAccessRegistryFailure(roles, permissions);
}
