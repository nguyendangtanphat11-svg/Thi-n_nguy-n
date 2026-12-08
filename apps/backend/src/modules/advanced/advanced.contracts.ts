// 11.2.2 — JSON wire shapes. Backend-local; no modification to shared package exports.
import type { ConversationType, ConversationStatus, ConversationMemberRole, MessageType, MessageReportStatus, LocationSuggestionStatus, LocationReportStatus, IncidentSeverity, IncidentStatus, IncidentConfirmationVerdict, NovaMessageSender } from './advanced.types.js';
export type ApiId = string;
export type ApiDate = string;
export type ApiDecimal = string;
export interface AdvancedPageDto<T> { readonly items: readonly T[]; readonly nextCursor: ApiId | null }
export interface ConversationDto { id: ApiId; type: ConversationType; title: string | null; status: ConversationStatus; createdAt: ApiDate; updatedAt: ApiDate }
export interface OwnConversationMembershipDto { conversationId: ApiId; role: ConversationMemberRole; joinedAt: ApiDate; leftAt: ApiDate | null; lastReadAt: ApiDate | null; mutedUntil: ApiDate | null }
export interface MessageDto { id: ApiId; conversationId: ApiId; own: boolean; type: MessageType; content: string | null; replyToId: ApiId | null; editedAt: ApiDate | null; deleted: boolean; createdAt: ApiDate }
export interface OwnMessageReportDto { id: ApiId; conversationId: ApiId; messageId: ApiId; status: MessageReportStatus; createdAt: ApiDate; reviewedAt: ApiDate | null }
export interface LocationCategoryDto { id: ApiId; name: string }
export interface PublicLocationDto { id: ApiId; categoryId: ApiId; areaId: ApiId; name: string; address: string; latitude: ApiDecimal; longitude: ApiDecimal; status: 'VERIFIED'; verifiedUntil: ApiDate }
export interface OwnLocationSuggestionDto { id: ApiId; locationId: ApiId | null; categoryId: ApiId; status: LocationSuggestionStatus; createdAt: ApiDate }
export interface OwnLocationReportDto { id: ApiId; locationId: ApiId; status: LocationReportStatus; createdAt: ApiDate }
export interface IncidentCategoryDto { id: ApiId; code: string; name: string }
export interface OwnIncidentDto { id: ApiId; categoryId: ApiId; areaId: ApiId; title: string; description: string; severity: IncidentSeverity; status: IncidentStatus; observedAt: ApiDate; expiresAt: ApiDate | null; updatedAt: ApiDate }
// Public incident directory intentionally contains no raw reporter text or coordinates.
export interface PublicIncidentDto { id: ApiId; categoryId: ApiId; areaId: ApiId; status: 'VERIFIED'; severity: IncidentSeverity; expiresAt: ApiDate }
export interface OwnIncidentConfirmationDto { id: ApiId; incidentId: ApiId; verdict: IncidentConfirmationVerdict; createdAt: ApiDate; updatedAt: ApiDate }
export interface NovaConversationDto { id: ApiId; title: string | null; createdAt: ApiDate }
export interface NovaMessageDto { id: ApiId; conversationId: ApiId; sender: NovaMessageSender; content: string; createdAt: ApiDate }
// No contracts for arbitrary JSON, attachment delivery or moderation evidence yet.
