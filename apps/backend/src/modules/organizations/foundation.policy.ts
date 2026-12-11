import { ORGANIZATION_PERMISSIONS } from './foundation.constants.js';
import type { PrincipalFacts, MembershipFacts, VerificationFacts, OrganizationFacts } from './foundation.types.js';

function eligible(p: PrincipalFacts): boolean {
  return p.active === true && p.emailVerified === true && p.userId > 0n;
}
export function canSubmitVerification(p: PrincipalFacts): boolean {
  return eligible(p) && !p.roles.includes('ADMIN') && p.permissions.includes(ORGANIZATION_PERMISSIONS.submit);
}
// Call only with a freshly authenticated server principal and all involved identities.
export function canReviewVerification(p: PrincipalFacts, involvedUserIds: readonly bigint[]): boolean {
  return eligible(p) && p.roles.includes('ADMIN') &&
    p.permissions.includes(ORGANIZATION_PERMISSIONS.review) && p.mfaVerified === true &&
    involvedUserIds.length > 0 && !involvedUserIds.includes(p.userId);
}
export function isCurrentVerification(v: VerificationFacts | null, now: Date): boolean {
  const t = now.getTime();
  if (!Number.isFinite(t) || !v || v.status !== 'APPROVED' || !v.reviewedAt) return false;
  const reviewed = v.reviewedAt.getTime();
  return Number.isFinite(reviewed) && reviewed <= t &&
    (v.expiresAt === null || (Number.isFinite(v.expiresAt.getTime()) && v.expiresAt.getTime() > t));
}
export function hasActiveMembership(p: PrincipalFacts, org: OrganizationFacts, m: MembershipFacts | null): boolean {
  return eligible(p) && m !== null && m.userId === p.userId && m.organizationId === org.id &&
    m.status === 'ACTIVE' && ['OWNER','MANAGER','MEMBER'].includes(m.memberRole);
}
// Foundation eligibility only; mutation service must also lock/re-read and check transition.
export function canEditOrganization(p: PrincipalFacts, org: OrganizationFacts, m: MembershipFacts | null): boolean {
  return ['PENDING','APPROVED','REJECTED'].includes(org.status) &&
    hasActiveMembership(p,org,m) && (m?.memberRole === 'OWNER' || m?.memberRole === 'MANAGER');
}
export function canManageRoles(p: PrincipalFacts, org: OrganizationFacts, m: MembershipFacts | null): boolean {
  return org.status === 'APPROVED' && hasActiveMembership(p,org,m) && m?.memberRole === 'OWNER';
}
export function canDraftCampaign(p: PrincipalFacts, org: OrganizationFacts, m: MembershipFacts | null, v: VerificationFacts | null, now: Date): boolean {
  return !p.roles.includes('ADMIN') && org.status === 'APPROVED' && canEditOrganization(p,org,m) && isCurrentVerification(v,now);
}
