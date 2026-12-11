import {hasActiveMembership} from '../organizations/foundation.policy.js';
import type {PrincipalFacts, OrganizationFacts, MembershipFacts} from '../organizations/foundation.types.js';
export function canReadManagedCampaigns(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null):boolean {
 return !p.roles.includes('ADMIN') && hasActiveMembership(p,o,m) &&
   (m?.memberRole==='OWNER'||m?.memberRole==='MANAGER');
}
export function canEditUnsubmittedCampaign(status:string, hasVerification:boolean):boolean {
 return status==='PENDING' && !hasVerification;
}
export function sameCampaignArea(organizationArea:bigint|null,campaignArea:bigint):boolean {
 return organizationArea!==null && organizationArea===campaignArea;
}
