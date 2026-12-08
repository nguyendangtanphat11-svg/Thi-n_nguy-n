// 11.2.4 — pure prerequisite policy. All facts MUST come from server-side
// authentication, current database projections and reviewed safety policy.
// Never deserialize these fact objects from HTTP/socket input. A true result
// is NOT a standalone authorization grant. No endpoints or flags are mounted.
import { ADVANCED_ID_LIMITS as I, ADVANCED_PERMISSION_CODES as P, CONVERSATION_STATUSES } from './advanced.constants.js';
import { toPublicLocationDto, toPublicIncidentDto, type ReviewedPublicLocation } from './advanced.dto.js';
import type * as T from './advanced.types.js';

export const ADVANCED_TEST_DATABASE = 'community_connect_phase11_test' as const;
const roles = ['ADMIN','COORDINATOR','USER','VOLUNTEER','SPONSOR'] as const;
export type AdvancedRole = typeof roles[number];
export type AdvancedActorFacts = Readonly<{
  userId: bigint; sessionId: bigint; accountStatus: string; deletedAt: Date|null;
  emailVerified: boolean; sessionExpiresAt: Date; sessionRevokedAt: Date|null;
  sessionPolicyPassed: boolean; roles: readonly AdvancedRole[]; permissions: readonly string[];
  adminMfaVerified: boolean;
}>;
export type AdvancedAccountFacts = Readonly<{id:bigint; status:string; deletedAt:Date|null; emailVerified:boolean}>;
export type AdvancedTestFacts = Readonly<{nodeEnv:string; databaseName:string; syntheticFixture:boolean}>;
export type AdvancedAreaFacts = Readonly<{id:bigint; isActive:boolean}>;
export type AdvancedCategoryFacts = Readonly<{id:bigint; isActive:boolean}>;
export type AdvancedAreaAssignment = Readonly<{userId:bigint; areaId:bigint; active:boolean}>;
export type AdvancedBlockFacts = Readonly<{viewerId:bigint; targetId:bigint; blockedInEitherDirection:boolean}>;
function id(v:unknown):v is bigint {return typeof v==='bigint'&&v>=I.MIN&&v<=I.MAX;}
function time(v:unknown):v is Date {return v instanceof Date&&Number.isFinite(v.getTime());}
function past(v:unknown,now:Date):v is Date {return time(v)&&time(now)&&v.getTime()<=now.getTime();}
function current(v:unknown,now:Date):v is Date {return time(v)&&time(now)&&v.getTime()>now.getTime();}
function distinct<T>(a:readonly T[]):boolean {return new Set(a).size===a.length;}
export function isAdvancedActorActive(a:AdvancedActorFacts,now:Date):boolean {
  return id(a.userId)&&id(a.sessionId)&&a.accountStatus==='ACTIVE'&&a.deletedAt===null&&a.emailVerified===true&&a.sessionRevokedAt===null&&a.sessionPolicyPassed===true&&current(a.sessionExpiresAt,now)&&Array.isArray(a.roles)&&a.roles.length>0&&distinct(a.roles)&&a.roles.every(r=>roles.includes(r))&&Array.isArray(a.permissions)&&distinct(a.permissions)&&a.permissions.every(p=>typeof p==='string'&&p.length>0)&&(!a.roles.includes('ADMIN')||a.adminMfaVerified===true)&&(!a.permissions.includes(P.communityModerate)||a.roles.includes('ADMIN'));
}
function memberActor(a:AdvancedActorFacts,now:Date,permission?:string):boolean {return isAdvancedActorActive(a,now)&&!a.roles.includes('ADMIN')&&(permission===undefined||a.permissions.includes(permission));}
function admin(a:AdvancedActorFacts,now:Date,permission:string):boolean {return isAdvancedActorActive(a,now)&&a.roles.includes('ADMIN')&&a.permissions.includes(permission);}
export function isAdvancedIsolatedTest(f:AdvancedTestFacts):boolean {return f.nodeEnv==='test'&&f.databaseName===ADVANCED_TEST_DATABASE&&f.syntheticFixture===true;}
function account(a:AdvancedAccountFacts):boolean {return id(a.id)&&a.status==='ACTIVE'&&a.deletedAt===null&&a.emailVerified===true;}
function activeArea(a:AdvancedAreaFacts,expected:bigint):boolean {return id(expected)&&a.id===expected&&a.isActive===true;}
function activeCategory(c:AdvancedCategoryFacts,expected:bigint):boolean {return id(expected)&&c.id===expected&&c.isActive===true;}
function scoped(a:AdvancedActorFacts,area:AdvancedAreaFacts,assignments:readonly AdvancedAreaAssignment[]):boolean {
  if(!activeArea(area,area.id))return false;
  const matches=assignments.filter(x=>x.userId===a.userId&&x.areaId===area.id);
  return matches.length===1&&matches[0]?.active===true;
}
export function hasClearRelationship(viewer:bigint,target:bigint,facts:readonly AdvancedBlockFacts[]):boolean {
  if(!id(viewer)||!id(target)||viewer===target)return false;
  const pair=facts.filter(x=>(x.viewerId===viewer&&x.targetId===target)||(x.viewerId===target&&x.targetId===viewer));
  return pair.length===1&&pair[0]?.viewerId===viewer&&pair[0]?.targetId===target&&pair[0]?.blockedInEitherDirection===false;
}
export type ConversationAccessFacts = Readonly<{
  test:AdvancedTestFacts; conversation:T.ConversationRecord;
  members:readonly T.ConversationMemberRecord[]; accounts:readonly AdvancedAccountFacts[];
  blocks:readonly AdvancedBlockFacts[]; completeMemberSnapshot:boolean;
  // A trusted workflow service must prove the exact reference and supervised,
  // consented online participation. This task does not implement that service.
  referenceAuthorized:boolean; supervisedConsentVerified:boolean;
}>;
function conversationMember(a:AdvancedActorFacts,f:ConversationAccessFacts,now:Date):T.ConversationMemberRecord|null {
  const c=f.conversation;
  if(!memberActor(a,now,P.messageUse)||!isAdvancedIsolatedTest(f.test)||f.completeMemberSnapshot!==true||f.referenceAuthorized!==true||f.supervisedConsentVerified!==true||!id(c.id)||!id(c.createdBy)||c.type!=='COORDINATION'||!CONVERSATION_STATUSES.includes(c.status)||!past(c.createdAt,now)||!past(c.updatedAt,now)||c.updatedAt<c.createdAt)return null;
  const refs=[c.supportRequestId,c.resourceRequestId,c.handoverId].filter(x=>x!==null);
  if(refs.length!==1||!id(refs[0]))return null;
  if(!distinct(f.members.map(m=>m.userId))||f.members.some(m=>m.conversationId!==c.id||!id(m.userId)||!past(m.joinedAt,now)||m.joinedAt<c.createdAt||!['OWNER','MEMBER'].includes(m.memberRole)||(m.leftAt!==null&&(!past(m.leftAt,now)||m.leftAt<m.joinedAt))))return null;
  const active=f.members.filter(m=>m.leftAt===null);
  const me=active.find(m=>m.userId===a.userId);
  if(!me||active.length<2||active.filter(m=>m.memberRole==='OWNER').length!==1||!distinct(f.accounts.map(x=>x.id)))return null;
  if(!active.every(m=>{const u=f.accounts.find(x=>x.id===m.userId);return u!==undefined&&account(u)&&(m.userId===a.userId||hasClearRelationship(a.userId,m.userId,f.blocks));}))return null;
  return me;
}
export function canReadConversation(a:AdvancedActorFacts,f:ConversationAccessFacts,now:Date):boolean {return conversationMember(a,f,now)!==null;}
export function canWriteConversation(a:AdvancedActorFacts,f:ConversationAccessFacts,now:Date):boolean {return f.conversation.status==='ACTIVE'&&canReadConversation(a,f,now);}
export function canCloseConversation(a:AdvancedActorFacts,f:ConversationAccessFacts,now:Date):boolean {return f.conversation.status==='ACTIVE'&&conversationMember(a,f,now)?.memberRole==='OWNER';}
export function canReadMessage(a:AdvancedActorFacts,f:ConversationAccessFacts,m:T.MessageRecord,now:Date):boolean {
  const me=conversationMember(a,f,now);
  const sender=f.members.find(x=>x.userId===m.senderId);
  return me!==null&&id(m.id)&&id(m.senderId)&&m.conversationId===f.conversation.id&&m.messageType==='TEXT'&&past(m.createdAt,now)&&m.createdAt>=me.joinedAt&&sender!==undefined&&sender.leftAt===null&&m.createdAt>=sender.joinedAt&&(m.deletedAt===null||(past(m.deletedAt,now)&&m.deletedAt>=m.createdAt));
}
export function canEditOwnMessage(a:AdvancedActorFacts,f:ConversationAccessFacts,m:T.MessageRecord,now:Date):boolean {return f.conversation.status==='ACTIVE'&&m.senderId===a.userId&&m.deletedAt===null&&canReadMessage(a,f,m,now);}
export function canReportMessage(a:AdvancedActorFacts,f:ConversationAccessFacts,m:T.MessageRecord,now:Date):boolean {return a.permissions.includes(P.messageReport)&&m.senderId!==a.userId&&m.deletedAt===null&&canReadMessage(a,f,m,now);}
// Review requires a separately assigned case (not merely a global admin role).
// No generic inbox access, no evidence delivery and no review route here.
export type MessageReportReviewFacts = Readonly<{test:AdvancedTestFacts; report:T.MessageReportRecord; message:T.MessageRecord; assignment:Readonly<{reportId:bigint; reviewerId:bigint; active:boolean}>; conflictFree:boolean}>;
export function canReviewMessageReport(a:AdvancedActorFacts,f:MessageReportReviewFacts,now:Date):boolean {
  const {report:r,message:m,assignment:s}=f;
  return admin(a,now,P.messageReviewReport)&&isAdvancedIsolatedTest(f.test)&&f.conflictFree===true&&id(r.id)&&id(r.reporterId)&&id(m.id)&&id(m.conversationId)&&id(m.senderId)&&r.messageId===m.id&&r.conversationId===m.conversationId&&r.status==='PENDING'&&r.reviewedBy===null&&r.reviewedAt===null&&r.reporterId!==m.senderId&&a.userId!==r.reporterId&&a.userId!==m.senderId&&s.reportId===r.id&&s.reviewerId===a.userId&&s.active===true&&past(m.createdAt,now)&&past(r.createdAt,now)&&r.createdAt>=m.createdAt;
}
export type PublicLocationFacts = Readonly<{location:T.LocationRecord; verification:T.LocationVerificationRecord; reviewed:ReviewedPublicLocation; category:AdvancedCategoryFacts; area:AdvancedAreaFacts; latestVerificationConfirmed:boolean; publicationSafetyApproved:boolean}>;
export function canPublishLocation(f:PublicLocationFacts,now:Date):boolean {
  if(f.latestVerificationConfirmed!==true||f.publicationSafetyApproved!==true||f.location.areaId===null||!activeArea(f.area,f.location.areaId)||!activeCategory(f.category,f.location.categoryId)||f.location.createdBy===f.verification.reviewedBy)return false;
  try{toPublicLocationDto(f.location,f.verification,f.reviewed,now);return true;}catch{return false;}
}
export function canReadOwnLocationSuggestion(a:AdvancedActorFacts,r:T.LocationSuggestionRecord,now:Date):boolean {return memberActor(a,now)&&id(r.id)&&r.submittedBy===a.userId;}
export function canReviewLocationSuggestion(a:AdvancedActorFacts,r:T.LocationSuggestionRecord,area:AdvancedAreaFacts,category:AdvancedCategoryFacts,assignments:readonly AdvancedAreaAssignment[],trustedAreaId:bigint,now:Date):boolean {
  // Provisional permission combination; must be ratified before activation.
  return admin(a,now,P.communityModerate)&&a.permissions.includes('verification.review')&&id(r.id)&&id(r.submittedBy)&&r.submittedBy!==a.userId&&r.status==='PENDING'&&r.reviewedBy===null&&activeCategory(category,r.categoryId)&&activeArea(area,trustedAreaId)&&scoped(a,area,assignments);
}
export function canSubmitIncident(a:AdvancedActorFacts,area:AdvancedAreaFacts,category:AdvancedCategoryFacts,areaId:bigint,categoryId:bigint,now:Date):boolean {return memberActor(a,now,P.incidentSubmit)&&activeArea(area,areaId)&&activeCategory(category,categoryId);}
export function canReadOwnIncident(a:AdvancedActorFacts,r:T.IncidentRecord,now:Date):boolean {return memberActor(a,now)&&id(r.id)&&r.reporterId===a.userId;}
export type PublicIncidentFacts=Readonly<{incident:T.IncidentRecord; category:AdvancedCategoryFacts; area:AdvancedAreaFacts; approvedUpdatedAt:Date; publicationSafetyApproved:boolean}>;
export function canPublishIncident(f:PublicIncidentFacts,now:Date):boolean {
  const r=f.incident;
  // First release: only reviewed low-risk area-level metadata, no raw text/GPS.
  if(f.publicationSafetyApproved!==true||r.severity!=='LOW'||!activeArea(f.area,r.areaId)||!activeCategory(f.category,r.categoryId)||r.reporterId===r.reviewedBy||!past(r.updatedAt,now)||!time(f.approvedUpdatedAt)||r.updatedAt.getTime()!==f.approvedUpdatedAt.getTime()||!past(r.reviewedAt,now)||r.reviewedAt<r.updatedAt)return false;
  try{toPublicIncidentDto(r,now);return true;}catch{return false;}
}
export function canReviewIncident(a:AdvancedActorFacts,r:T.IncidentRecord,area:AdvancedAreaFacts,assignments:readonly AdvancedAreaAssignment[],now:Date):boolean {
  return isAdvancedActorActive(a,now)&&a.permissions.includes(P.incidentReview)&&(a.roles.includes('ADMIN')||a.roles.includes('COORDINATOR'))&&id(r.id)&&id(r.reporterId)&&r.reporterId!==a.userId&&r.status==='PENDING'&&r.reviewedBy===null&&r.reviewedAt===null&&current(r.expiresAt,now)&&activeArea(area,r.areaId)&&scoped(a,area,assignments);
}
export function canReadOwnNovaConversation(a:AdvancedActorFacts,r:T.NovaConversationRecord,now:Date):boolean {return memberActor(a,now)&&id(r.id)&&r.userId===a.userId&&r.deletedAt===null;}
export function canReadOwnNovaMessage(a:AdvancedActorFacts,r:T.NovaMessageRecord,parent:T.NovaConversationRecord,now:Date):boolean {return canReadOwnNovaConversation(a,parent,now)&&id(r.id)&&r.conversationId===parent.id&&['USER','ASSISTANT'].includes(r.sender)&&past(r.createdAt,now)&&past(parent.createdAt,now)&&r.createdAt>=parent.createdAt;}
// Initial provider context: curated static guidance and public category names
// only. No raw user-generated text, private records, exact locations or tools.
export type NovaContextSource = 'SYSTEM_GUIDE'|'PUBLIC_CATEGORY'|'PUBLIC_POST'|'PUBLIC_LOCATION'|'PRIVATE_MESSAGE'|'PRIVATE_EVIDENCE'|'AUTH_SECRET'|'USER_LOCATION';
export function canUseNovaContext(source:unknown,curatedAndApproved:boolean):boolean {return curatedAndApproved===true&&(source==='SYSTEM_GUIDE'||source==='PUBLIC_CATEGORY');}
// Features requiring a separate reviewed release remain unconditional denials.
export const ADVANCED_LOCKED_ACTIONS=Object.freeze(['DIRECT_CREATE','GROUP_CREATE','MESSAGE_ATTACHMENT','INCIDENT_MEDIA','NOVA_PROVIDER_CALL','NOVA_CLASSIFICATION_WRITE','NOVA_TOOL_EXECUTION'] as const);
export function canUseLockedAdvancedAction(_action:unknown):false{return false;}
