// COMMUNITY CONNECT V1.2 — 11.2.1. Vocabulary only, not authorization.
// These nine ENUM sets mirror the supplied MySQL column inventory.
export const CONVERSATION_TYPES = Object.freeze(['DIRECT','GROUP','COORDINATION'] as const);
export const CONVERSATION_STATUSES = Object.freeze(['ACTIVE','CLOSED'] as const);
export const CONVERSATION_MEMBER_ROLES = Object.freeze(['OWNER','MEMBER'] as const);
export const MESSAGE_TYPES = Object.freeze(['TEXT','MEDIA','SYSTEM'] as const);
export const MESSAGE_REPORT_STATUSES = Object.freeze(['PENDING','UPHELD','DISMISSED'] as const);
export const INCIDENT_SEVERITIES = Object.freeze(['LOW','MEDIUM','HIGH'] as const);
export const INCIDENT_STATUSES = Object.freeze(['PENDING','VERIFIED','REJECTED','RESOLVED','EXPIRED'] as const);
export const INCIDENT_CONFIRMATION_VERDICTS = Object.freeze(['CONFIRMED','DISPUTED','RESOLVED'] as const);
export const NOVA_MESSAGE_SENDERS = Object.freeze(['USER','ASSISTANT'] as const);

// Proposed vocabulary for VARCHAR columns. Unknown persisted values must not
// be treated as approved; actual transitions and publication are future tasks.
export const LOCATION_STATUSES = Object.freeze(['PENDING','VERIFIED','REJECTED','EXPIRED','HIDDEN'] as const);
export const LOCATION_SUGGESTION_STATUSES = Object.freeze(['PENDING','APPROVED','REJECTED'] as const);
export const LOCATION_VERIFICATION_STATUSES = Object.freeze(['PENDING','VERIFIED','REJECTED','REVOKED','EXPIRED'] as const);
export const LOCATION_REPORT_STATUSES = Object.freeze(['PENDING','UPHELD','DISMISSED'] as const);
export const NOVA_SUGGESTION_TYPES = Object.freeze(['SYSTEM_GUIDE','PUBLIC_INFORMATION'] as const);

export const ADVANCED_ID_LIMITS = Object.freeze({ MIN: 1n, MAX: 18446744073709551615n, MAX_DIGITS: 20 });
// Proposed API limits, independent of the SQL TEXT storage capacity.
export const ADVANCED_PAGINATION = Object.freeze({ DEFAULT_LIMIT: 20, MAX_LIMIT: 100 });
export const ADVANCED_FIELD_LIMITS = Object.freeze({
  CONVERSATION_TITLE: 200, MESSAGE_CONTENT: 4000, REPORT_REASON: 1000,
  LOCATION_NAME: 200, LOCATION_ADDRESS: 500, LOCATION_PHONE: 20,
  INCIDENT_TITLE: 200, INCIDENT_DESCRIPTION: 4000, INCIDENT_LANDMARK: 255,
  NOVA_TITLE: 200, NOVA_USER_CONTENT: 4000, NOVA_ASSISTANT_CONTENT: 8000,
  NOVA_MODEL_NAME: 100, NOVA_LABEL: 100, NOVA_SUGGESTION_TYPE: 50,
});
export const ADVANCED_DECIMAL_SPECS = Object.freeze({
  locationLatitude: Object.freeze({ precision: 9, scale: 6 }),
  locationLongitude: Object.freeze({ precision: 9, scale: 6 }),
  incidentLatitude: Object.freeze({ precision: 6, scale: 3 }),
  incidentLongitude: Object.freeze({ precision: 7, scale: 3 }),
  novaRiskScore: Object.freeze({ precision: 5, scale: 4 }),
});
// References to existing RBAC codes; no new permission and no role grant.
export const ADVANCED_PERMISSION_CODES = Object.freeze({
  messageUse: 'message.use', messageReport: 'message.report',
  messageReviewReport: 'message.review_report', userBlock: 'user.block',
  incidentSubmit: 'incident.submit', incidentConfirm: 'incident.confirm',
  incidentReview: 'coordination.review_incident', communityModerate: 'community.moderate',
});
// Reserved configuration names only; no environment parsing or runtime gate yet.
export const ADVANCED_FEATURE_FLAGS = Object.freeze([
  'CONVERSATION_MANAGEMENT_ENABLED','MESSAGE_MANAGEMENT_ENABLED',
  'MESSAGING_REALTIME_ENABLED','MESSAGE_REPORT_ENABLED','MESSAGE_ATTACHMENT_ENABLED',
  'LOCATION_MANAGEMENT_ENABLED','LOCATION_REVIEW_ENABLED',
  'INCIDENT_MANAGEMENT_ENABLED','INCIDENT_REVIEW_ENABLED',
  'NOVA_ENABLED','NOVA_SUGGESTION_ENABLED','NOVA_CLASSIFICATION_ENABLED',
] as const);
export const ADVANCED_DEFAULT_FEATURE_STATE = false as const;
