// ==================================================
// COMMUNITY CONNECT V1.2 — PERMISSION CONSTANTS
// ==================================================

export const PERMISSIONS = Object.freeze({

  // ================================================
  // APPEAL
  // ================================================

  APPEAL_REVIEW:
    "appeal.review",

  APPEAL_SUBMIT:
    "appeal.submit",

  // ================================================
  // COMMUNITY
  // ================================================

  COMMUNITY_MODERATE:
    "community.moderate",

  // ================================================
  // COORDINATION
  // ================================================

  COORDINATION_ASSIGN:
    "coordination.assign",

  COORDINATION_MANAGE_HANDOVER:
    "coordination.manage_handover",

  COORDINATION_REVIEW_INCIDENT:
    "coordination.review_incident",

  COORDINATION_REVIEW_PLEDGE:
    "coordination.review_pledge",

  COORDINATION_REVIEW_SUPPORT:
    "coordination.review_support",

  // ================================================
  // HANDOVER
  // ================================================

  HANDOVER_PARTICIPATE:
    "handover.participate",

  // ================================================
  // INCIDENT
  // ================================================

  INCIDENT_CONFIRM:
    "incident.confirm",

  INCIDENT_SUBMIT:
    "incident.submit",

  // ================================================
  // MESSAGE
  // ================================================

  MESSAGE_REPORT:
    "message.report",

  MESSAGE_REVIEW_REPORT:
    "message.review_report",

  MESSAGE_USE:
    "message.use",

  // ================================================
  // PERMISSION MANAGEMENT
  // ================================================

  PERMISSION_MANAGE:
    "permission.manage",

  // ================================================
  // PROFILE
  // ================================================

  PROFILE_READ:
    "profile.read",

  PROFILE_UPDATE:
    "profile.update",

  // ================================================
  // ROLE MANAGEMENT
  // ================================================

  ROLE_MANAGE:
    "role.manage",

  // ================================================
  // SESSION
  // ================================================

  SESSION_MANAGE:
    "session.manage",

  // ================================================
  // SUPPORT
  // ================================================

  SUPPORT_PLEDGE:
    "support.pledge",

  // ================================================
  // USER
  // ================================================

  USER_BLOCK:
    "user.block",

  USER_MANAGE:
    "user.manage",

  // ================================================
  // VERIFICATION
  // ================================================

  VERIFICATION_REVIEW:
    "verification.review",

  VERIFICATION_SUBMIT:
    "verification.submit",

} as const);

// ==================================================
// PERMISSION CODE TYPE
// ==================================================

export type PermissionCode =
  typeof PERMISSIONS[keyof typeof PERMISSIONS];

// ==================================================
// ALL SUPPORTED PERMISSION CODES
// ==================================================

export const PERMISSION_CODES:
  readonly PermissionCode[] =
    Object.freeze(
      Object.values(PERMISSIONS),
    );

// ==================================================
// PERMISSION LOOKUP
// ==================================================

const permissionCodeSet:
  ReadonlySet<string> =
    new Set<string>(PERMISSION_CODES);

// ==================================================
// VALIDATE PERMISSION CODE
// ==================================================

export function isValidPermissionCode(
  value: unknown,
): value is PermissionCode {

  return (
    typeof value === "string" &&
    permissionCodeSet.has(value)
  );
}

// ==================================================
// PERMISSION COUNT
// ==================================================

export const EXPECTED_PERMISSION_COUNT =
  PERMISSION_CODES.length;
