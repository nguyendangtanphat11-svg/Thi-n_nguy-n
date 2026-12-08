import { canDraftCampaign } from '../organizations/foundation.policy.js';
import type { PrincipalFacts, OrganizationFacts, MembershipFacts, VerificationFacts } from '../organizations/foundation.types.js';

// Server-derived facts only. No campaign-level attribution exists in the schema.
export const ORGANIZATION_RESOURCE_WRITE_ENABLED = false;
export const CAMPAIGN_RESOURCE_ALLOCATION_ENABLED = false;
export const ORGANIZATION_RESOURCE_STATUSES = ['PENDING','AVAILABLE','CANCELLED','REJECTED'] as const;
export type OrganizationResourceStatus = typeof ORGANIZATION_RESOURCE_STATUSES[number];
export interface OrganizationResourceScope { organization_id: bigint | null; sponsor_id: bigint | null }
export function canListOrganizationResources(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,v:VerificationFacts|null,now:Date):boolean {
  return o.id > 0n && canDraftCampaign(p,o,m,v,now);
}
export function belongsToOrganizationResource(o:OrganizationFacts,r:OrganizationResourceScope):boolean {
  // Exclude personal, sponsor-only and ambiguous dual-attributed rows.
  return o.id > 0n && r.organization_id === o.id && r.sponsor_id === null;
}
export function canReadOrganizationResource(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,v:VerificationFacts|null,now:Date,r:OrganizationResourceScope):boolean {
  return canListOrganizationResources(p,o,m,v,now) && belongsToOrganizationResource(o,r);
}
