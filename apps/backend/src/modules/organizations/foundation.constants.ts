// COMMUNITY CONNECT V1.2 — Task 10.2 (proposed application vocabulary).
// ORG-UI.03.3 - Organization archive status
export const ORGANIZATION_STATUSES = ['PENDING','APPROVED','REJECTED','SUSPENDED','ARCHIVED'] as const;
export const ORGANIZATION_MEMBER_ROLES = ['OWNER','MANAGER','MEMBER'] as const;
export const ORGANIZATION_MEMBER_STATUSES = ['PENDING','ACTIVE','REJECTED','LEFT','REMOVED'] as const;
export const VERIFICATION_STATUSES = ['PENDING','APPROVED','REJECTED','REVOKED','EXPIRED'] as const;
export const CAMPAIGN_STATUSES = ['PENDING','APPROVED','ACTIVE','COMPLETED','CANCELLED','REJECTED','SUSPENDED'] as const;
export const CAMPAIGN_MEMBER_STATUSES = ['PENDING','APPROVED','REJECTED','CANCELLED','REMOVED'] as const;
export const SPONSOR_STATUSES = ['PENDING','APPROVED','REJECTED','SUSPENDED'] as const;
export const ORGANIZATION_PERMISSIONS = {
  submit: 'verification.submit',
  review: 'verification.review',
} as const;
export const MAX_UNSIGNED_ID = 18446744073709551615n;
export const MAX_NAME = 200;
export const MAX_DESCRIPTION = 4000;
