import type { PrincipalFacts, OrganizationFacts, MembershipFacts, VerificationFacts, CampaignMemberStatus } from '../organizations/foundation.types.js';
import { isCurrentVerification } from '../organizations/foundation.policy.js';
import { canReadManagedCampaigns } from './campaign-draft.policy.js';
import { CAMPAIGN_APPROVAL_ENABLED } from './campaign-verification.policy.js';

// Fail closed until the organization/campaign approval and participation safeguards are accepted.
export const CAMPAIGN_ENROLLMENT_ENABLED = false as const;

// PROD-03.2C.3B
// Official enrollment must not enable legacy campaign
// approval or development-only simulation.
export function campaignEnrollmentEnabled():boolean {

 if(process.env.NODE_ENV==='production'){

  return (
   process.env.PROD_ORGANIZATION_TRANSACTION_ENABLED==='true' &&
   process.env.PROD_ORGANIZATION_API_ENABLED==='true' &&
   process.env.CAMPAIGN_MANAGEMENT_ENABLED==='true' &&
   process.env.PROD_CAMPAIGN_API_ENABLED==='true' &&
   process.env.PROD_CAMPAIGN_PUBLISH_ENABLED==='true' &&
   process.env.CAMPAIGN_REGISTRATION_ENABLED==='true' &&
   process.env.PROD_CAMPAIGN_REGISTRATION_MANAGEMENT_ENABLED==='true' &&
   process.env.PROD_CAMPAIGN_ENROLLMENT_ENABLED==='true'
  );

 }

 return CAMPAIGN_ENROLLMENT_ENABLED &&
        CAMPAIGN_APPROVAL_ENABLED;
}
export interface RegistrationCampaignFacts {
 readonly id: bigint;
 readonly organizationId: bigint;
 readonly status: string;
 readonly startsAt: Date;
 readonly endsAt: Date;
}
export interface RegistrationContext {
 readonly organization: OrganizationFacts;
 readonly campaign: RegistrationCampaignFacts;
 readonly organizationVerification: VerificationFacts | null;
 readonly campaignVerification: VerificationFacts | null;
 readonly areaAndCategoryEligible: boolean;
 readonly now: Date;
}
export interface RegistrationRowFacts {
 readonly campaignId: bigint;
 readonly userId: bigint;
 readonly status: string;
}
function eligible(p: PrincipalFacts): boolean {
 return p.active === true && p.emailVerified === true && p.userId > 0n;
}
function linked(c: RegistrationContext): boolean {
 return c.organization.id > 0n && c.campaign.id > 0n && c.campaign.organizationId === c.organization.id;
}
// Pure eligibility calculation, NOT authorization to enroll. Facts must come from the database.
export function campaignEnrollmentEligible(c: RegistrationContext): boolean {
 const start=c.campaign.startsAt.getTime(), end=c.campaign.endsAt.getTime(), now=c.now.getTime();
 return linked(c) && c.organization.status === 'APPROVED' && c.campaign.status === 'ACTIVE' &&
  [start,end,now].every(Number.isFinite) && start < end && start <= now && now < end &&
  c.areaAndCategoryEligible === true && isCurrentVerification(c.organizationVerification,c.now) &&
  isCurrentVerification(c.campaignVerification,c.now);
}
export function canRequestCampaignRegistration(p: PrincipalFacts,c: RegistrationContext, existing: RegistrationRowFacts | null): boolean {
 return campaignEnrollmentEnabled() && eligible(p) && !p.roles.includes('ADMIN') && p.userId!==c.organization.createdBy &&
  campaignEnrollmentEligible(c) && existing === null;
}
export function canReadOwnCampaignRegistration(p: PrincipalFacts,row: RegistrationRowFacts): boolean {
 return eligible(p) && row.userId === p.userId;
}
export function canReadCampaignRegistrations(p: PrincipalFacts,c: RegistrationContext,m: MembershipFacts|null): boolean {
 return linked(c) && canReadManagedCampaigns(p,c.organization,m);
}
// Cancellation stays available even if a campaign is suspended, expired or no longer verified.
export function selfCancellationTarget(p: PrincipalFacts,row: RegistrationRowFacts): CampaignMemberStatus|null {
 return canReadOwnCampaignRegistration(p,row) && ['PENDING','APPROVED'].includes(row.status) ? 'CANCELLED' : null;
}
export const CAMPAIGN_REGISTRATION_DECISIONS=['APPROVE','REJECT','REMOVE'] as const;
export type CampaignRegistrationDecision=typeof CAMPAIGN_REGISTRATION_DECISIONS[number];
export function registrationDecisionTarget(p:PrincipalFacts,c:RegistrationContext,m:MembershipFacts|null,row:RegistrationRowFacts,action:CampaignRegistrationDecision):CampaignMemberStatus|null {
 if(!canReadCampaignRegistrations(p,c,m) || row.campaignId!==c.campaign.id || row.userId<=0n || row.userId===p.userId) return null;
 // Rejection/removal are cleanup paths even if verification is no longer current.
 if(action==='REJECT' && row.status==='PENDING') return 'REJECTED';
 if(action==='REMOVE' && row.status==='APPROVED') return 'REMOVED';
 if(action==='APPROVE' && row.status==='PENDING' && campaignEnrollmentEnabled() && campaignEnrollmentEligible(c)) return 'APPROVED';
 return null;
}
