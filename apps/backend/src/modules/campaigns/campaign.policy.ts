import { canDraftCampaign } from '../organizations/foundation.policy.js';
import type { PrincipalFacts, OrganizationFacts, MembershipFacts, VerificationFacts } from '../organizations/foundation.types.js';
import { CAMPAIGN_CATEGORY_NAMES } from './campaign.constants.js';
export function isCampaignCategoryEligible(category: {name:string; is_active:boolean} | null): boolean {
  return category !== null && category.is_active === true && CAMPAIGN_CATEGORY_NAMES.some(name => name === category.name);
}
export function validCampaignWindow(startsAt: Date, endsAt: Date, now: Date): boolean {
  const start=startsAt.getTime(), end=endsAt.getTime(), time=now.getTime();
  return [start,end,time].every(Number.isFinite) && end > start && start >= time;
}
// Draft eligibility only. Service must lock organization and re-read all facts transactionally.
export function canCreateCampaignDraft(p: PrincipalFacts,o: OrganizationFacts,m: MembershipFacts|null,v: VerificationFacts|null,
  now:Date, context:{organizationAreaActive:boolean; campaignAreaActive:boolean; categoryEligible:boolean}):boolean {
  return context.organizationAreaActive === true && context.campaignAreaActive === true && context.categoryEligible === true && canDraftCampaign(p,o,m,v,now);
}
