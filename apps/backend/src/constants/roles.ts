// ==================================================
// COMMUNITY CONNECT V1.2 — ROLE CONSTANTS
// ==================================================

export const ROLES = Object.freeze({
  ADMIN: "ADMIN",

  COORDINATOR: "COORDINATOR",

  SPONSOR: "SPONSOR",

  USER: "USER",

  VOLUNTEER: "VOLUNTEER",
} as const);

// ==================================================
// ROLE CODE TYPE
// ==================================================

export type RoleCode =
  typeof ROLES[keyof typeof ROLES];

// ==================================================
// ALL SUPPORTED ROLE CODES
// ==================================================

export const ROLE_CODES: readonly RoleCode[] =
  Object.freeze(
    Object.values(ROLES),
  );

// ==================================================
// ROLE CODE LOOKUP
// ==================================================

const roleCodeSet: ReadonlySet<string> =
  new Set<string>(ROLE_CODES);

// ==================================================
// VALIDATE ROLE CODE
// ==================================================

export function isValidRoleCode(
  value: unknown,
): value is RoleCode {

  return (
    typeof value === "string" &&
    roleCodeSet.has(value)
  );
}

// ==================================================
// ROLE COUNT
// ==================================================

export const EXPECTED_ROLE_COUNT =
  ROLE_CODES.length;