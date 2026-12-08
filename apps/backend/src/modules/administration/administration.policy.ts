import { PERMISSIONS, isValidPermissionCode, type PermissionCode } from '../../constants/permissions.js';
import { ROLES, isValidRoleCode } from '../../constants/roles.js';

// Internal facts only, obtained AFTER requireCommunityActionSession in the same
// transaction. This pure policy does not authenticate or authorize HTTP input.
export interface AdminSessionFacts {
  readonly userId: string;
  readonly sessionId: string;
  readonly status: string;
  readonly emailVerified: boolean;
  readonly revoked: boolean;
  readonly expiresAt: string;
  readonly mfaVerifiedAt: string | undefined;
  readonly roles: readonly string[];
  readonly permissions: readonly string[];
}
export const ADMIN_ID_MAX = 18446744073709551615n;
export function isAdminId(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value) && BigInt(value) <= ADMIN_ID_MAX;
}
export function isAdminTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}
export function hasAdminSession(f: AdminSessionFacts, now: Date): boolean {
  const time = now.getTime();
  return Number.isFinite(time) && isAdminId(f.userId) && isAdminId(f.sessionId) &&
    f.status === 'ACTIVE' && f.emailVerified === true && f.revoked === false &&
    isAdminTimestamp(f.expiresAt) && Date.parse(f.expiresAt) > time &&
    isAdminTimestamp(f.mfaVerifiedAt) && Date.parse(f.mfaVerifiedAt) <= time &&
    Array.isArray(f.roles) && f.roles.every(isValidRoleCode) && new Set(f.roles).size === f.roles.length && f.roles.includes(ROLES.ADMIN) &&
    Array.isArray(f.permissions) && f.permissions.every(isValidPermissionCode) && new Set(f.permissions).size === f.permissions.length;
}
// New read-only own administrative audit. Never equate role.manage with global audit access.
export const OWN_AUDIT_RULES = Object.freeze({
  ACCOUNT: Object.freeze([PERMISSIONS.ROLE_MANAGE, PERMISSIONS.COMMUNITY_MODERATE]),
  ROLE: Object.freeze([PERMISSIONS.ROLE_MANAGE]),
  PERMISSION: Object.freeze([PERMISSIONS.PERMISSION_MANAGE]),
  MODERATION: Object.freeze([PERMISSIONS.COMMUNITY_MODERATE]),
} satisfies Record<string, readonly PermissionCode[]>);
export type OwnAuditGroup = keyof typeof OWN_AUDIT_RULES;
export function canReadOwnAdminAudit(f: AdminSessionFacts, group: OwnAuditGroup, now: Date): boolean {
  return hasAdminSession(f, now) && Object.hasOwn(OWN_AUDIT_RULES, group) && OWN_AUDIT_RULES[group].every(p => f.permissions.includes(p));
}
export function canReadGlobalAdminAudit(): false { return false; }
export function canChangeOperationalSettings(): false { return false; }
// Necessary conditions for a future assigned-case service. No endpoint is enabled.
export interface AssignedCaseFacts {
  readonly caseId: string;
  readonly subjectUserId: string;
  readonly assignedReviewerId: string | null;
  readonly areaId: string;
  readonly activeAreaIds: readonly string[];
  readonly status: string;
  readonly revision: string;
  readonly independentEvidenceVerified: boolean;
}
export function meetsAssignedReviewConditions(f: AdminSessionFacts, kind: 'APPEAL' | 'VERIFICATION', c: AssignedCaseFacts, expectedRevision: string, now: Date): boolean {
  if (!hasAdminSession(f, now) || (kind !== 'APPEAL' && kind !== 'VERIFICATION')) return false;
  const permission = kind === 'APPEAL' ? PERMISSIONS.APPEAL_REVIEW : PERMISSIONS.VERIFICATION_REVIEW;
  return f.permissions.includes(permission) && isAdminId(c.caseId) && isAdminId(c.subjectUserId) &&
    c.subjectUserId !== f.userId && c.assignedReviewerId === f.userId && isAdminId(c.areaId) &&
    Array.isArray(c.activeAreaIds) && c.activeAreaIds.every(isAdminId) && c.activeAreaIds.includes(c.areaId) &&
    c.status === 'PENDING' && c.independentEvidenceVerified === true &&
    typeof expectedRevision === 'string' && /^[0-9a-f]{64}$/.test(expectedRevision) && c.revision === expectedRevision;
}
