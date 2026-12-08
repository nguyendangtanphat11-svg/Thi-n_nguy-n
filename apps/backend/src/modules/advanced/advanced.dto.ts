// 11.2.2 — explicit projections only. Call AFTER fresh authorization and moderation.
// Identity arguments and publication facts must come from server services, never HTTP input.
// No mapper constitutes a grant of access. No API routes are enabled by this file.
import * as C from './advanced.constants.js';
import type * as T from './advanced.types.js';
import type * as D from './advanced.contracts.js';
function invalid(): never { throw new TypeError('Invalid advanced projection'); }
export function apiId(v: bigint): string {
  if (typeof v !== 'bigint' || v < C.ADVANCED_ID_LIMITS.MIN || v > C.ADVANCED_ID_LIMITS.MAX) return invalid();
  return v.toString();
}
function nullableId(v: bigint | null) { return v === null ? null : apiId(v); }
export function apiDate(v: Date): string {
  if (!(v instanceof Date) || !Number.isFinite(v.getTime())) return invalid();
  return v.toISOString();
}
function nullableDate(v: Date | null) { return v === null ? null : apiDate(v); }
function vocab<V extends string>(v: unknown, allowed: readonly V[]): V {
  if (typeof v !== 'string' || !allowed.includes(v as V)) return invalid();
  return v as V;
}
function str(v: unknown, limit: number): string {
  if (typeof v !== 'string' || Array.from(v).length > limit || !v.trim() || /[\u0000]/.test(v)) return invalid();
  return v;
}
function nullableText(v: unknown, limit: number) { return v === null ? null : str(v,limit); }
function same(a: bigint,b: bigint) { if (apiId(a) !== apiId(b)) invalid(); }
// Exact decimal string: no conversion to floating point, no scientific notation.
export function apiDecimal(v: string, precision: number, scale: number): string {
  if (!Number.isSafeInteger(precision) || !Number.isSafeInteger(scale) || scale<0 || precision<=scale || precision>65 || typeof v !== 'string') return invalid();
  const m=/^-?(0|[1-9][0-9]*)(?:\.([0-9]+))?$/.exec(v);
  if (!m || m[0]!==v || m[1]!.length>precision-scale || (m[2]?.length??0)>scale) return invalid();
  return v;
}
function coordinate(v: string, bound: number) {
  const s=apiDecimal(v,9,6); const [whole,frac='']=s.replace(/^-/,'').split('.');
  if (BigInt(whole!)>BigInt(bound) || (BigInt(whole!)===BigInt(bound) && /[1-9]/.test(frac))) return invalid();
  return s;
}
function future(v: Date|null, now: Date): string {
  apiDate(now); if(v===null || Date.parse(apiDate(v))<=now.getTime()) return invalid(); return apiDate(v);
}
export function toAdvancedPageDto<TIn extends {id:bigint},TOut extends {id:string}>(page:T.AdvancedPage<TIn>, mapper:(row:TIn)=>TOut):D.AdvancedPageDto<TOut> {
  if (!Array.isArray(page.items) || page.items.length>C.ADVANCED_PAGINATION.MAX_LIMIT) return invalid();
  const ids=page.items.map(row=>apiId(row.id)); if(new Set(ids).size!==ids.length) return invalid();
  const cursor=page.nextCursor;
  if(cursor!==null && (typeof cursor!=='string'||!/^[1-9][0-9]{0,19}$/.test(cursor)||apiId(BigInt(cursor))!==cursor||!ids.includes(cursor))) return invalid();
  const items=page.items.map((row,i)=>{const dto=mapper(row);if(dto.id!==ids[i])return invalid();return dto;});
  return {items,nextCursor:cursor};
}
function membership(m:T.ConversationMemberRecord, conversationId:bigint, viewer:bigint, active=true) {
  same(m.conversationId,conversationId); same(m.userId,viewer); vocab(m.memberRole,C.CONVERSATION_MEMBER_ROLES); apiDate(m.joinedAt);
  if(active && m.leftAt!==null) invalid();
}
export function toConversationDto(r:T.ConversationRecord,m:T.ConversationMemberRecord,viewer:bigint):D.ConversationDto {
  membership(m,r.id,viewer);
  return {id:apiId(r.id),type:vocab(r.type,C.CONVERSATION_TYPES),title:nullableText(r.title,200),status:vocab(r.status,C.CONVERSATION_STATUSES),createdAt:apiDate(r.createdAt),updatedAt:apiDate(r.updatedAt)};
}
export function toOwnConversationMembershipDto(m:T.ConversationMemberRecord,viewer:bigint):D.OwnConversationMembershipDto {
  membership(m,m.conversationId,viewer,false);
  return {conversationId:apiId(m.conversationId),role:m.memberRole,joinedAt:apiDate(m.joinedAt),leftAt:nullableDate(m.leftAt),lastReadAt:nullableDate(m.lastReadAt),mutedUntil:nullableDate(m.mutedUntil)};
}
export function toMessageDto(r:T.MessageRecord,m:T.ConversationMemberRecord,viewer:bigint):D.MessageDto {
  membership(m,r.conversationId,viewer); const createdAt=apiDate(r.createdAt);
  if(r.createdAt.getTime()<m.joinedAt.getTime()) return invalid();
  const type=vocab(r.messageType,C.MESSAGE_TYPES); const deleted=r.deletedAt!==null;
  if(deleted) apiDate(r.deletedAt!);
  return {id:apiId(r.id),conversationId:apiId(r.conversationId),own:apiId(r.senderId)===apiId(viewer),type,content:deleted||type!=='TEXT'?null:str(r.content,C.ADVANCED_FIELD_LIMITS.MESSAGE_CONTENT),replyToId:deleted?null:nullableId(r.replyToId),editedAt:deleted?null:nullableDate(r.editedAt),deleted,createdAt};
}
export function toOwnMessageReportDto(r:T.MessageReportRecord,viewer:bigint):D.OwnMessageReportDto {
  same(r.reporterId,viewer);return {id:apiId(r.id),conversationId:apiId(r.conversationId),messageId:apiId(r.messageId),status:vocab(r.status,C.MESSAGE_REPORT_STATUSES),createdAt:apiDate(r.createdAt),reviewedAt:nullableDate(r.reviewedAt)};
}
export function toLocationCategoryDto(r:T.LocationCategoryRecord):D.LocationCategoryDto {if(r.isActive!==true)return invalid();return {id:apiId(r.id),name:str(r.name,150)};}
// Only a separately reviewed public institutional projection, not arbitrary LocationRecord text.
export type ReviewedPublicLocation = Readonly<{locationId:bigint; updatedAt:Date; name:string; address:string; latitude:string; longitude:string; approvedPublicInstitution:true}>;
export function toPublicLocationDto(r:T.LocationRecord,v:T.LocationVerificationRecord,reviewed:ReviewedPublicLocation,now:Date):D.PublicLocationDto {
  same(r.id,v.locationId);same(r.id,reviewed.locationId);
  if(r.status!=='VERIFIED'||v.status!=='VERIFIED'||r.areaId===null||v.reviewedBy===null||v.reviewedAt===null||reviewed.approvedPublicInstitution!==true||apiDate(r.updatedAt)!==apiDate(reviewed.updatedAt)||v.reviewedAt.getTime()<r.updatedAt.getTime()||v.reviewedAt.getTime()>now.getTime())return invalid();
  apiId(v.reviewedBy);apiDate(v.reviewedAt);
  if(reviewed.name!==r.name||reviewed.address!==r.address||reviewed.latitude!==r.latitude||reviewed.longitude!==r.longitude)return invalid();
  return {id:apiId(r.id),categoryId:apiId(r.categoryId),areaId:apiId(r.areaId),name:str(reviewed.name,200),address:str(reviewed.address,500),latitude:coordinate(reviewed.latitude,90),longitude:coordinate(reviewed.longitude,180),status:'VERIFIED',verifiedUntil:future(v.expiresAt,now)};
}
export function toOwnLocationSuggestionDto(r:T.LocationSuggestionRecord,viewer:bigint):D.OwnLocationSuggestionDto {same(r.submittedBy,viewer);return {id:apiId(r.id),locationId:nullableId(r.locationId),categoryId:apiId(r.categoryId),status:vocab(r.status,C.LOCATION_SUGGESTION_STATUSES),createdAt:apiDate(r.createdAt)};}
export function toOwnLocationReportDto(r:T.LocationReportRecord,viewer:bigint):D.OwnLocationReportDto {same(r.reporterId,viewer);return {id:apiId(r.id),locationId:apiId(r.locationId),status:vocab(r.status,C.LOCATION_REPORT_STATUSES),createdAt:apiDate(r.createdAt)};}
export function toIncidentCategoryDto(r:T.IncidentCategoryRecord):D.IncidentCategoryDto {if(r.isActive!==true)return invalid();return {id:apiId(r.id),code:str(r.code,50),name:str(r.name,150)};}
export function toOwnIncidentDto(r:T.IncidentRecord,viewer:bigint):D.OwnIncidentDto {same(r.reporterId,viewer);return {id:apiId(r.id),categoryId:apiId(r.categoryId),areaId:apiId(r.areaId),title:str(r.title,200),description:str(r.description,4000),severity:vocab(r.severity,C.INCIDENT_SEVERITIES),status:vocab(r.status,C.INCIDENT_STATUSES),observedAt:apiDate(r.observedAt),expiresAt:nullableDate(r.expiresAt),updatedAt:apiDate(r.updatedAt)};}
export function toPublicIncidentDto(r:T.IncidentRecord,now:Date):D.PublicIncidentDto {
  if(r.status!=='VERIFIED'||r.reviewedBy===null||r.reviewedAt===null||r.resolvedAt!==null||Date.parse(apiDate(r.reviewedAt))>now.getTime())return invalid();apiId(r.reviewedBy);
  return {id:apiId(r.id),categoryId:apiId(r.categoryId),areaId:apiId(r.areaId),status:'VERIFIED',severity:vocab(r.severity,C.INCIDENT_SEVERITIES),expiresAt:future(r.expiresAt,now)};
}
export function toOwnIncidentConfirmationDto(r:T.IncidentConfirmationRecord,viewer:bigint):D.OwnIncidentConfirmationDto {same(r.userId,viewer);return {id:apiId(r.id),incidentId:apiId(r.incidentId),verdict:vocab(r.verdict,C.INCIDENT_CONFIRMATION_VERDICTS),createdAt:apiDate(r.createdAt),updatedAt:apiDate(r.updatedAt)};}
export function toNovaConversationDto(r:T.NovaConversationRecord,viewer:bigint):D.NovaConversationDto {same(r.userId,viewer);if(r.deletedAt!==null)return invalid();return {id:apiId(r.id),title:nullableText(r.title,200),createdAt:apiDate(r.createdAt)};}
export function toNovaMessageDto(r:T.NovaMessageRecord,parent:T.NovaConversationRecord,viewer:bigint):D.NovaMessageDto {toNovaConversationDto(parent,viewer);same(r.conversationId,parent.id);const sender=vocab(r.sender,C.NOVA_MESSAGE_SENDERS);return {id:apiId(r.id),conversationId:apiId(r.conversationId),sender,content:str(r.content,sender==='USER'?4000:8000),createdAt:apiDate(r.createdAt)};}
