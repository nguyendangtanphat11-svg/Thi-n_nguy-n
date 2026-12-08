import { canSubmitVerification, canReviewVerification, hasActiveMembership, isCurrentVerification } from './foundation.policy.js';
import type { PrincipalFacts, OrganizationFacts, MembershipFacts, VerificationFacts } from './foundation.types.js';

export function canSubmitOrganizationVerification(p: PrincipalFacts, org: OrganizationFacts,
  member: MembershipFacts | null,
  hasPriorVerification: boolean,
  areaActive: boolean,
  latestVerificationStatus:string|null=null
): boolean {

  // ORG-008.4B
  const eligibleState=
    (
      org.status==='PENDING'&&
      !hasPriorVerification
    )||
    (
      org.status==='REJECTED'&&
      hasPriorVerification&&
      latestVerificationStatus==='REJECTED'
    );

  return canSubmitVerification(p)&&
    eligibleState&&
    areaActive&&
    member?.memberRole==='OWNER'&&
    hasActiveMembership(p,org,member);

}
export function canReviewPendingOrganization(p: PrincipalFacts, org: OrganizationFacts,
  status: string, involved: readonly bigint[]): boolean {
  return org.status === 'PENDING' && status === 'PENDING' &&
    canReviewVerification(p, [org.createdBy, ...involved]);
}
export function effectiveVerificationStatus(v: VerificationFacts, now: Date): string {
  if (v.status !== 'APPROVED') return v.status;
  return isCurrentVerification(v, now) ? 'APPROVED' : 'EXPIRED';
}
// Never infer evidence authenticity from media status. Approval is locked until
// a separate private document inspection and review workflow is implemented.
export const ORGANIZATION_APPROVAL_ENABLED = false as const;
