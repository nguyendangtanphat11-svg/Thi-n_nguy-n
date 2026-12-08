// 11.2.3 — Request shape validation only. All write routes remain unmounted.
import { z } from 'zod';
import { ADVANCED_FIELD_LIMITS as L, ADVANCED_PAGINATION as P, CONVERSATION_STATUSES, INCIDENT_SEVERITIES, INCIDENT_STATUSES, INCIDENT_CONFIRMATION_VERDICTS, LOCATION_SUGGESTION_STATUSES, NOVA_SUGGESTION_TYPES, MESSAGE_REPORT_STATUSES } from './advanced.constants.js';
import { isAdvancedApiId, isAdvancedLimit, isAdvancedTimestamp, isAdvancedText, isPublicCoordinate } from './advanced-validation.rules.js';

export const advancedIdSchema = z.string().refine(isAdvancedApiId, 'ID không hợp lệ');
export const advancedTimestampSchema = z.string().refine(isAdvancedTimestamp, 'Thời gian UTC không hợp lệ');
const text = (max: number, multiline = true) => z.string().refine(v => isAdvancedText(v, max, multiline), 'Nội dung không hợp lệ').transform(v => v.trim());
const limit = z.string().refine(isAdvancedLimit, 'Giới hạn phân trang không hợp lệ').transform(Number).optional().transform(v => v ?? P.DEFAULT_LIMIT);
const pageFields = { limit, cursor: advancedIdSchema.optional().transform(v => v ?? null) };
export const advancedPageSchema = z.strictObject(pageFields);
export const conversationParamsSchema = z.strictObject({ conversationId: advancedIdSchema });
export const messageParamsSchema = z.strictObject({ conversationId: advancedIdSchema, messageId: advancedIdSchema });
export const locationParamsSchema = z.strictObject({ locationId: advancedIdSchema });
export const incidentParamsSchema = z.strictObject({ incidentId: advancedIdSchema });
export const novaParamsSchema = z.strictObject({ conversationId: advancedIdSchema });
export const conversationListSchema = z.strictObject({ ...pageFields, status: z.enum(CONVERSATION_STATUSES).optional() });
// Only a single business reference, no client-controlled participants. Test-only creation must
// derive eligibility, membership and consent from trusted server facts in a later service.
export const controlledConversationSchema = z.discriminatedUnion('referenceType', [
  z.strictObject({ referenceType: z.literal('SUPPORT'), referenceId: advancedIdSchema }),
  z.strictObject({ referenceType: z.literal('RESOURCE'), referenceId: advancedIdSchema }),
  z.strictObject({ referenceType: z.literal('HANDOVER'), referenceId: advancedIdSchema }),
]);
export const conversationReadSchema = z.strictObject({ messageId: advancedIdSchema });
export const conversationMuteSchema = z.strictObject({ mutedUntil: advancedTimestampSchema.nullable() });
export const conversationCloseSchema = z.strictObject({ expectedUpdatedAt: advancedTimestampSchema });
export const emptyActionSchema = z.strictObject({});
// No MEDIA/SYSTEM injection, sender IDs, attachments or arbitrary metadata.
export const sendMessageSchema = z.strictObject({ content: text(L.MESSAGE_CONTENT), replyToId: advancedIdSchema.optional() });
export const editMessageSchema = z.strictObject({ content: text(L.MESSAGE_CONTENT), expectedEditedAt: advancedTimestampSchema.nullable() });
export const reportReasonSchema = z.strictObject({ reason: text(L.REPORT_REASON) });
export const messageReportListSchema = z.strictObject({ ...pageFields, status: z.enum(MESSAGE_REPORT_STATUSES).optional() });
export const messageReportDecisionSchema = z.strictObject({ decision: z.enum(['UPHELD','DISMISSED']), reviewNote: text(L.REPORT_REASON) });
export const locationListSchema = z.strictObject({ ...pageFields, categoryId: advancedIdSchema.optional(), areaId: advancedIdSchema.optional(), q: text(100,false).optional() });
export const publicLocationSuggestionSchema = z.strictObject({
  locationId: advancedIdSchema.optional(), categoryId: advancedIdSchema, areaId: advancedIdSchema,
  name: text(L.LOCATION_NAME,false), address: text(L.LOCATION_ADDRESS,false),
  latitude: z.string().refine(v => isPublicCoordinate(v,'latitude')), longitude: z.string().refine(v => isPublicCoordinate(v,'longitude')),
  publicInstitutionalLocation: z.literal(true),
});
export const locationSuggestionListSchema = z.strictObject({ ...pageFields, status: z.enum(LOCATION_SUGGESTION_STATUSES).optional() });
// Attestation is not verification. Publication requires an independent reviewer and trusted snapshot.
export const locationReviewSchema = z.strictObject({ decision: z.enum(['APPROVE','REJECT']), reviewNote: text(L.REPORT_REASON) });
export const incidentListSchema = z.strictObject({ ...pageFields, categoryId: advancedIdSchema.optional(), areaId: advancedIdSchema.optional(), severity: z.enum(INCIDENT_SEVERITIES).optional() });
export const ownIncidentListSchema = z.strictObject({ ...pageFields, status: z.enum(INCIDENT_STATUSES).optional() });
// Area-only intake: no GPS, exact address field, identity or media supplied by client.
export const incidentCreateSchema = z.strictObject({ categoryId: advancedIdSchema, areaId: advancedIdSchema, title: text(L.INCIDENT_TITLE,false), description: text(L.INCIDENT_DESCRIPTION), severity: z.enum(INCIDENT_SEVERITIES), observedAt: advancedTimestampSchema });
export const incidentConfirmationSchema = z.strictObject({ verdict: z.enum(INCIDENT_CONFIRMATION_VERDICTS), note: text(L.REPORT_REASON).optional() });
export const incidentDecisionSchema = z.strictObject({ decision: z.enum(['VERIFY','REJECT']), expectedUpdatedAt: advancedTimestampSchema, reviewNote: text(L.REPORT_REASON) });
export const incidentUpdateSchema = z.strictObject({ content: text(L.INCIDENT_DESCRIPTION), expectedUpdatedAt: advancedTimestampSchema });
export const incidentResolveSchema = z.strictObject({ expectedUpdatedAt: advancedTimestampSchema, reviewNote: text(L.REPORT_REASON) });
export const novaCreateSchema = z.strictObject({ title: text(L.NOVA_TITLE,false).optional() });
export const novaRenameSchema = z.strictObject({ title: text(L.NOVA_TITLE,false) });
export const novaMessageSchema = z.strictObject({ content: text(L.NOVA_USER_CONTENT) });
export const novaSuggestionListSchema = z.strictObject({ ...pageFields, type: z.enum(NOVA_SUGGESTION_TYPES).optional() });

export type ConversationListInput = z.output<typeof conversationListSchema>;
export type ControlledConversationInput = z.output<typeof controlledConversationSchema>;
export type SendMessageInput = z.output<typeof sendMessageSchema>;
export type PublicLocationSuggestionInput = z.output<typeof publicLocationSuggestionSchema>;
export type IncidentCreateInput = z.output<typeof incidentCreateSchema>;
export type NovaMessageInput = z.output<typeof novaMessageSchema>;
