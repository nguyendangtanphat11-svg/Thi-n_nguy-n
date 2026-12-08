import { hasActiveMembership, isCurrentVerification } from './foundation.policy.js';
import { MAX_UNSIGNED_ID, ORGANIZATION_STATUSES, CAMPAIGN_STATUSES } from './foundation.constants.js';
import type { PrincipalFacts, OrganizationFacts, MembershipFacts, VerificationFacts } from './foundation.types.js';

// Server-derived database facts only. This foundation exposes no HTTP or mutation.
export const ORGANIZATION_COORDINATION_WRITE_ENABLED = false as const;
export const ORGANIZATION_COORDINATION_PUBLIC_ENABLED = false as const;
export const MAX_COORDINATION_ROWS = 2000;
export function validCoordinationId(id: bigint): boolean { return id > 0n && id <= MAX_UNSIGNED_ID; }
export function canReadCoordination(p: PrincipalFacts, o: OrganizationFacts, m: MembershipFacts | null): boolean {
  return validCoordinationId(o.id) && ORGANIZATION_STATUSES.some(s => s === o.status) &&
    hasActiveMembership(p,o,m) && (m?.memberRole === 'OWNER' || m?.memberRole === 'MANAGER');
}
export function canReadOperationalCoordination(p: PrincipalFacts,o: OrganizationFacts,m: MembershipFacts|null,v: VerificationFacts|null,now: Date): boolean {
  return canReadCoordination(p,o,m) && o.status === 'APPROVED' && isCurrentVerification(v,now);
}
export interface CoordinationCampaignFacts { id: bigint; organization_id: bigint; status: string }
export interface CoordinationTaskFacts { id: bigint; organization_id: bigint|null; campaign_id: bigint|null; support_request_id: bigint|null }
export function belongsToCoordinationCampaign(orgId: bigint, c: CoordinationCampaignFacts): boolean {
  return validCoordinationId(orgId) && validCoordinationId(c.id) && c.organization_id === orgId && CAMPAIGN_STATUSES.some(s=>s===c.status);
}
export type CoordinationTaskScope = 'ORGANIZATION'|'CAMPAIGN';
// A non-null campaign_id must resolve to a campaign of this organization. Reject mixed support attribution.
export function coordinationTaskScope(orgId: bigint,t: CoordinationTaskFacts,c: CoordinationCampaignFacts|null): CoordinationTaskScope|null {
  if(!validCoordinationId(orgId)||!validCoordinationId(t.id)||t.support_request_id!==null)return null;
  if(t.campaign_id===null)return c===null && t.organization_id===orgId ? 'ORGANIZATION':null;
  if(!c||!belongsToCoordinationCampaign(orgId,c)||t.campaign_id!==c.id)return null;
  return t.organization_id===null||t.organization_id===orgId ? 'CAMPAIGN':null;
}
