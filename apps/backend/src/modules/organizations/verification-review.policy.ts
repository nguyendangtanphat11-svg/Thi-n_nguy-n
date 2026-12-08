import { canReviewVerification } from './foundation.policy.js';
import type { PrincipalFacts, OrganizationFacts } from './foundation.types.js';
import { canReviewPendingOrganization, ORGANIZATION_APPROVAL_ENABLED } from './verification.policy.js';

export function canReadReviewQueue(p: PrincipalFacts): boolean {
  return p.active && p.emailVerified && p.userId > 0n && p.roles.includes('ADMIN') &&
    p.permissions.includes('verification.review') && p.mfaVerified === true;
}
export function canReadPendingReview(p: PrincipalFacts, org: OrganizationFacts,
  status: string, memberInvolved: boolean): boolean {
  return canReadReviewQueue(p) && !memberInvolved &&
    canReviewPendingOrganization(p, org, status, []);
}
export function isReviewSnapshotCurrent(expectedId: bigint, expectedVersion: string,
  currentId: bigint, currentVersion: Date): boolean {
  return expectedId === currentId && Number.isFinite(currentVersion.getTime()) &&
    expectedVersion === currentVersion.toISOString();
}
export interface EvidenceLinkFacts {
  id: bigint;
  organization_verification_id: bigint | null;
  campaign_verification_id: bigint | null;
  verification_id: bigint | null;
  document_type: string;
  created_at: Date;
}
const knownTypes = ['ORGANIZATION_REGISTRATION','PUBLIC_CHARTER','PUBLIC_ACTIVITY_REPORT'] as const;
export function evidenceLinkDto(row: EvidenceLinkFacts, verificationId: bigint) {
  // Never expose a media ID, original filename, uploader, path, contact or bytes.
  // Metadata is not proof; even an APPROVED media row cannot authorize approval.
  if(row.organization_verification_id !== verificationId || row.campaign_verification_id !== null ||
    row.verification_id !== null) return null;
  return {id:String(row.id),documentType:knownTypes.find(t=>t===row.document_type)??null,
    createdAt:row.created_at.toISOString(), inspectionStatus:'NOT_INSPECTED' as const};
}
export function approvalAvailability(p:PrincipalFacts, org:OrganizationFacts, involved:readonly bigint[]) {
  const eligible = canReviewVerification(p,[org.createdBy,...involved]) && org.status==='PENDING';
  // Must remain false until a separate, scope-bound private evidence inspection
  // workflow and human authenticity decision are integrated and tested.
  return {eligible, enabled: ORGANIZATION_APPROVAL_ENABLED,
    reason:'PRIVATE_EVIDENCE_INSPECTION_UNAVAILABLE' as const};
}
