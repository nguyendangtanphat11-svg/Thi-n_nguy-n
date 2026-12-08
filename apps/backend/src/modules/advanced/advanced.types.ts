// COMMUNITY CONNECT V1.2 — 11.2.1. Internal domain projections only.
// Not Prisma models, HTTP DTOs, runtime validation, or proof of permission.
import type * as C from './advanced.constants.js';

export type AdvancedId = bigint;
export type AdvancedApiId = string;
// Exact decimal text after explicit repository conversion (no Number coercion).
// Validation of range and scale is deferred to 11.2.3.
export type AdvancedDecimal = string;
export type ConversationType = typeof C.CONVERSATION_TYPES[number];
export type ConversationStatus = typeof C.CONVERSATION_STATUSES[number];
export type ConversationMemberRole = typeof C.CONVERSATION_MEMBER_ROLES[number];
export type MessageType = typeof C.MESSAGE_TYPES[number];
export type MessageReportStatus = typeof C.MESSAGE_REPORT_STATUSES[number];
export type IncidentSeverity = typeof C.INCIDENT_SEVERITIES[number];
export type IncidentStatus = typeof C.INCIDENT_STATUSES[number];
export type IncidentConfirmationVerdict = typeof C.INCIDENT_CONFIRMATION_VERDICTS[number];
export type NovaMessageSender = typeof C.NOVA_MESSAGE_SENDERS[number];
export type LocationStatus = typeof C.LOCATION_STATUSES[number];
export type LocationSuggestionStatus = typeof C.LOCATION_SUGGESTION_STATUSES[number];
export type LocationVerificationStatus = typeof C.LOCATION_VERIFICATION_STATUSES[number];
export type LocationReportStatus = typeof C.LOCATION_REPORT_STATUSES[number];
export type NovaSuggestionType = typeof C.NOVA_SUGGESTION_TYPES[number];
export type AdvancedFeatureFlag = typeof C.ADVANCED_FEATURE_FLAGS[number];
export type AdvancedPermissionCode = typeof C.ADVANCED_PERMISSION_CODES[keyof typeof C.ADVANCED_PERMISSION_CODES];

export type AdvancedPageQuery = Readonly<{limit: number; cursor: AdvancedApiId | null}>;
export type AdvancedPage<T> = Readonly<{items: readonly T[]; nextCursor: AdvancedApiId | null}>;

// Raw server projections use camelCase and preserve SQL nullability. Repository
// mapping must validate all unknown strings/JSON and not expose them wholesale.
export interface ConversationRecord {
  readonly id: AdvancedId; readonly createdBy: AdvancedId;
  readonly type: ConversationType; readonly title: string | null;
  readonly supportRequestId: AdvancedId | null; readonly resourceRequestId: AdvancedId | null;
  readonly handoverId: AdvancedId | null; readonly status: ConversationStatus;
  readonly createdAt: Date; readonly updatedAt: Date;
}
export interface ConversationMemberRecord {
  readonly conversationId: AdvancedId; readonly userId: AdvancedId;
  readonly memberRole: ConversationMemberRole; readonly joinedAt: Date;
  readonly leftAt: Date | null; readonly lastReadAt: Date | null; readonly mutedUntil: Date | null;
}
export interface MessageRecord {
  readonly id: AdvancedId; readonly conversationId: AdvancedId; readonly senderId: AdvancedId;
  readonly messageType: MessageType; readonly content: string | null;
  readonly replyToId: AdvancedId | null; readonly editedAt: Date | null;
  readonly deletedAt: Date | null; readonly createdAt: Date;
}
export interface MessageAttachmentRecord {
  readonly messageId: AdvancedId; readonly mediaId: AdvancedId; readonly createdAt: Date;
}
export interface MessageReportRecord {
  readonly id: AdvancedId; readonly messageId: AdvancedId; readonly conversationId: AdvancedId;
  readonly reporterId: AdvancedId; readonly reviewedBy: AdvancedId | null;
  readonly reason: string; readonly status: MessageReportStatus; readonly reviewNote: string | null;
  readonly reviewedAt: Date | null; readonly createdAt: Date;
}

export interface LocationCategoryRecord {
  readonly id: AdvancedId; readonly name: string; readonly description: string | null;
  readonly isActive: boolean; readonly createdAt: Date;
}
export interface LocationRecord {
  readonly id: AdvancedId; readonly categoryId: AdvancedId; readonly areaId: AdvancedId | null;
  readonly organizationId: AdvancedId | null; readonly createdBy: AdvancedId;
  readonly name: string; readonly address: string; readonly latitude: AdvancedDecimal;
  readonly longitude: AdvancedDecimal; readonly contactPhone: string | null;
  readonly openingHours: string | null; readonly description: string | null;
  readonly mediaId: AdvancedId | null; readonly status: string;
  readonly createdAt: Date; readonly updatedAt: Date;
}
export interface LocationSuggestionRecord {
  readonly id: AdvancedId; readonly submittedBy: AdvancedId; readonly locationId: AdvancedId | null;
  readonly categoryId: AdvancedId; readonly proposedData: unknown; readonly status: string;
  readonly reviewedBy: AdvancedId | null; readonly createdAt: Date;
}
export interface LocationVerificationRecord {
  readonly id: AdvancedId; readonly locationId: AdvancedId; readonly reviewedBy: AdvancedId | null;
  readonly status: string; readonly reviewNote: string | null; readonly reviewedAt: Date | null;
  readonly expiresAt: Date | null; readonly createdAt: Date;
}
export interface LocationReportRecord {
  readonly id: AdvancedId; readonly locationId: AdvancedId; readonly reporterId: AdvancedId;
  readonly reason: string; readonly status: string; readonly createdAt: Date;
}

export interface IncidentCategoryRecord {
  readonly id: AdvancedId; readonly code: string; readonly name: string;
  readonly isActive: boolean; readonly createdAt: Date;
}
export interface IncidentRecord {
  readonly id: AdvancedId; readonly reporterId: AdvancedId; readonly categoryId: AdvancedId;
  readonly areaId: AdvancedId; readonly reviewedBy: AdvancedId | null;
  readonly title: string; readonly description: string; readonly severity: IncidentSeverity;
  readonly latitude: AdvancedDecimal | null; readonly longitude: AdvancedDecimal | null;
  readonly publicRadiusM: number; readonly publicLandmark: string | null;
  readonly isAnonymous: boolean; readonly observedAt: Date; readonly status: IncidentStatus;
  readonly reviewNote: string | null; readonly reviewedAt: Date | null;
  readonly resolvedAt: Date | null; readonly expiresAt: Date | null;
  readonly createdAt: Date; readonly updatedAt: Date;
}
export interface IncidentConfirmationRecord {
  readonly id: AdvancedId; readonly incidentId: AdvancedId; readonly userId: AdvancedId;
  readonly verdict: IncidentConfirmationVerdict; readonly note: string | null;
  readonly createdAt: Date; readonly updatedAt: Date;
}
export interface IncidentMediaRecord {
  readonly incidentId: AdvancedId; readonly mediaId: AdvancedId;
  readonly sortOrder: number; readonly createdAt: Date;
}
export interface IncidentUpdateRecord {
  readonly id: AdvancedId; readonly incidentId: AdvancedId; readonly authorId: AdvancedId;
  readonly content: string; readonly statusAfter: IncidentStatus | null;
  readonly mediaId: AdvancedId | null; readonly createdAt: Date;
}

export interface NovaConversationRecord {
  readonly id: AdvancedId; readonly userId: AdvancedId; readonly title: string | null;
  readonly deletedAt: Date | null; readonly createdAt: Date;
}
export interface NovaMessageRecord {
  readonly id: AdvancedId; readonly conversationId: AdvancedId; readonly sender: NovaMessageSender;
  readonly content: string; readonly createdAt: Date;
}
export interface NovaSuggestionRecord {
  readonly id: AdvancedId; readonly userId: AdvancedId; readonly suggestionType: string;
  readonly result: unknown; readonly expiresAt: Date | null; readonly createdAt: Date;
}
export interface NovaClassificationRecord {
  readonly id: AdvancedId; readonly postId: AdvancedId | null; readonly commentId: AdvancedId | null;
  readonly supportRequestId: AdvancedId | null; readonly resourceId: AdvancedId | null;
  readonly campaignId: AdvancedId | null; readonly modelName: string; readonly label: string;
  readonly riskScore: AdvancedDecimal | null; readonly result: unknown; readonly createdAt: Date;
}
