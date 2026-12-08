import { canSubmitVerification, canEditOrganization } from './foundation.policy.js';
import type { PrincipalFacts, OrganizationFacts, MembershipFacts } from './foundation.types.js';

export function canCreateDraft(p: PrincipalFacts): boolean {
  return canSubmitVerification(p);
}

// Only a private, unsubmitted draft can be edited in 10.3.1.
// Review/resubmission and member management are later tasks.
export function canEditDraft(p: PrincipalFacts, org: OrganizationFacts,
  member: MembershipFacts | null,
  hasVerification: boolean,
  latestVerificationStatus:string|null=null
): boolean {

  // ORG-008.4B
  const editable=
    (org.status==='PENDING'&&!hasVerification)||
    (
      org.status==='REJECTED'&&
      hasVerification&&
      latestVerificationStatus==='REJECTED'
    );

  return editable&&
    canSubmitVerification(p)&&
    member?.memberRole==='OWNER'&&
    canEditOrganization(p,org,member);

}
