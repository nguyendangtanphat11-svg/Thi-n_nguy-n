import type * as C from './foundation.constants.js';
export type OrganizationStatus = typeof C.ORGANIZATION_STATUSES[number];
export type OrganizationMemberRole = typeof C.ORGANIZATION_MEMBER_ROLES[number];
export type OrganizationMemberStatus = typeof C.ORGANIZATION_MEMBER_STATUSES[number];
export type VerificationStatus = typeof C.VERIFICATION_STATUSES[number];
export type CampaignStatus = typeof C.CAMPAIGN_STATUSES[number];
export type CampaignMemberStatus = typeof C.CAMPAIGN_MEMBER_STATUSES[number];
export type SponsorStatus = typeof C.SPONSOR_STATUSES[number];
// Server-derived facts only. Never deserialize these interfaces from a request.
export interface PrincipalFacts {
  readonly userId: bigint;
  readonly active: boolean;
  readonly emailVerified: boolean;
  readonly roles: readonly string[];
  readonly permissions: readonly string[];
  readonly mfaVerified: boolean;
}
export interface MembershipFacts {
  readonly organizationId: bigint;
  readonly userId: bigint;
  readonly memberRole: string;
  readonly status: string;
}
export interface VerificationFacts {
  readonly status: string;
  readonly reviewedAt: Date | null;
  readonly expiresAt: Date | null;
}
export interface OrganizationFacts {
  readonly id: bigint;
  readonly createdBy: bigint;
  readonly status: string;
}
