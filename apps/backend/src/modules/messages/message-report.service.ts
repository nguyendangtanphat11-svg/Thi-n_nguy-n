// 11.4.5 — synthetic fixtures only. No HTTP, inbox access, content delivery or automatic sanctions.
// Both runners are server-owned Serializable transactions with fresh session validation.
// Assignment provider must be independent, reviewed and scoped to synthetic fixtures.
import { ADVANCED_ID_LIMITS, ADVANCED_PAGINATION } from '../advanced/advanced.constants.js';
import { ADVANCED_TEST_DATABASE, isAdvancedActorActive, canReportMessage, canReviewMessageReport, type AdvancedActorFacts } from '../advanced/advanced-access.policy.js';
import { isAdvancedApiId, isAdvancedTimestamp } from '../advanced/advanced-validation.rules.js';
import { toOwnMessageReportDto } from '../advanced/advanced.dto.js';
import type { MessageRecord, MessageReportRecord } from '../advanced/advanced.types.js';
import type { OwnMessageReportDto } from '../advanced/advanced.contracts.js';
import type { ConversationLifecycleRunner, AuthorizedConversationLifecycle } from '../conversations/conversation-lifecycle.service.js';
import type { ConversationCreateTransaction } from '../conversations/conversation-create.service.js';
import { authorizeMessageRead, loadMessageMetadata } from './message.repository.js';
export const TEST_REPORT_REASON='Báo cáo kiểm thử nội dung mẫu.';
const TEST_REVIEW_NOTE='Kết quả xét duyệt hồ sơ kiểm thử.';
type Decision='UPHELD'|'DISMISSED';
export type TestReviewAssignment=Readonly<{reportId:bigint; conversationId:bigint; messageId:bigint; reporterId:bigint; senderId:bigint; reviewerId:bigint; reportCreatedAt:Date; messageEditedAt:Date|null; expiresAt:Date; active:true; syntheticFixture:true; conflictFree:true}>;
export type AuthorizedReportReview=Readonly<{tx:ConversationCreateTransaction;actor:AdvancedActorFacts;now:Date;assignments:readonly TestReviewAssignment[]}>;
export interface ReportReviewRunner {withAuthorizedReview<T>(work:(c:AuthorizedReportReview)=>Promise<T>):Promise<T>}
export type ReviewReportDto=Readonly<{id:string;status:'PENDING'|Decision;createdAt:string;reviewedAt:string|null;previewOnly:true}>;
function deny():never{throw new Error('Message report unavailable');}
function invalid():never{throw new TypeError('Invalid synthetic report input');}
function enabled(){if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.MESSAGE_MANAGEMENT_ENABLED!=='true'||process.env.MESSAGE_REPORT_ENABLED!=='true')deny();}
function member(c:AuthorizedConversationLifecycle){enabled();if(!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use')||!c.actor.permissions.includes('message.report'))deny();}
function reviewer(c:AuthorizedReportReview){enabled();if(!isAdvancedActorActive(c.actor,c.now)||!c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.review_report'))deny();}
function id(x:unknown):bigint{if(!isAdvancedApiId(x))return invalid();return BigInt(x);}
function dbId(x:unknown):bigint{if(typeof x!=='bigint'||x<ADVANCED_ID_LIMITS.MIN||x>ADVANCED_ID_LIMITS.MAX)return deny();return x;}
function date(x:unknown):Date{if(!(x instanceof Date)||!Number.isFinite(x.getTime()))return deny();return new Date(x.getTime());}
function nullable(x:unknown):Date|null{return x===null?null:date(x);}
function version(x:unknown):Date|null{if(x===null)return null;if(!isAdvancedTimestamp(x))return invalid();return new Date(x);}
function same(a:Date|null,b:Date|null){return (a?.getTime()??null)===(b?.getTime()??null);}
function fields(x:unknown,keys:string[]):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||!keys.every(k=>Object.hasOwn(x,k)))return invalid();return x as Record<string,unknown>;}
function rows(x:unknown,max:number):Record<string,unknown>[]{if(!Array.isArray(x)||x.length>max||x.some(r=>!r||typeof r!=='object'||Array.isArray(r)))return deny();return x;}
function one(x:unknown):Record<string,unknown>{const r=rows(x,1);if(r.length!==1)return deny();return r[0]!;}
function affected(n:number){if(n!==1)deny();}
async function db(tx:ConversationCreateTransaction){if(one(await tx.$queryRaw`SELECT DATABASE() AS database_name`).database_name!==ADVANCED_TEST_DATABASE)deny();}
async function audit(tx:ConversationCreateTransaction,actor:bigint,rid:bigint,action:string){affected(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,action,entity_type,entity_id) VALUES (${actor},${action},'MESSAGE_REPORT',${rid})`);}
export function createMessageReportService(runner:ConversationLifecycleRunner){return {
 async submit(conversationId:unknown,messageId:unknown,input:unknown):Promise<OwnMessageReportDto>{
  enabled();const cid=id(conversationId),mid=id(messageId),b=fields(input,['reason','expectedEditedAt']);if(b.reason!==TEST_REPORT_REASON)return invalid();const expected=version(b.expectedEditedAt);
  return runner.withAuthorizedWrite(async c=>{
   member(c);if(!c.scope.conversationIds.includes(cid)||!c.scope.userIds.includes(c.actor.userId))return deny();await db(c.tx);
   // Serialize against message edits/deletes and lifecycle changes.
   if(one(await c.tx.$queryRaw`SELECT c.id FROM conversations c JOIN conversation_members m ON m.conversation_id=c.id WHERE c.id=${cid} AND c.type='COORDINATION' AND m.user_id=${c.actor.userId} AND m.left_at IS NULL FOR UPDATE`).id!==cid)return deny();
   const facts=await authorizeMessageRead(c,cid),m=await loadMessageMetadata(c,cid,mid);member(c);
   if(!facts||!m||!same(m.editedAt,expected)||!canReportMessage(c.actor,facts,{...m,content:null,replyToId:null},c.now))return deny();
   const duplicates=rows(await c.tx.$queryRaw`SELECT id FROM message_reports WHERE message_id=${mid} AND reporter_id=${c.actor.userId} LIMIT 1`,1);member(c);if(duplicates.length)return deny();
   affected(await c.tx.$executeRaw`INSERT INTO message_reports (message_id,conversation_id,reporter_id,reason,status,created_at) VALUES (${mid},${cid},${c.actor.userId},${TEST_REPORT_REASON},'PENDING',${c.now})`);
   const rid=dbId(one(await c.tx.$queryRaw`SELECT LAST_INSERT_ID() AS id`).id);member(c);await audit(c.tx,c.actor.userId,rid,'MESSAGE_TEST_REPORT');member(c);
   return toOwnMessageReportDto({id:rid,messageId:mid,conversationId:cid,reporterId:c.actor.userId,reason:TEST_REPORT_REASON,status:'PENDING',reviewedBy:null,reviewedAt:null,reviewNote:null,createdAt:c.now},c.actor.userId);
  });
 }
};}
function assigned(c:AuthorizedReportReview):TestReviewAssignment[]{
 reviewer(c);if(!Array.isArray(c.assignments)||c.assignments.length>100||new Set(c.assignments.map(a=>a.reportId)).size!==c.assignments.length)return deny();
 return c.assignments.filter(a=>{[a.reportId,a.conversationId,a.messageId,a.reporterId,a.senderId,a.reviewerId].forEach(dbId);return a.active===true&&a.syntheticFixture===true&&a.conflictFree===true&&a.reviewerId===c.actor.userId&&a.reporterId!==a.senderId&&a.reporterId!==a.reviewerId&&a.senderId!==a.reviewerId&&date(a.expiresAt)>c.now&&date(a.reportCreatedAt)<=c.now;});
}
async function load(c:AuthorizedReportReview,a:TestReviewAssignment):Promise<MessageReportRecord|null>{
 // No raw reason, message content, profile, attachment, or review note read.
 const result=rows(await c.tx.$queryRaw`SELECT r.id,r.message_id,r.conversation_id,r.reporter_id,r.status,r.reviewed_by,r.reviewed_at,r.created_at,m.sender_id,m.message_type,m.created_at AS message_created_at,m.edited_at,m.deleted_at FROM message_reports r JOIN messages m ON m.id=r.message_id AND m.conversation_id=r.conversation_id JOIN conversations v ON v.id=r.conversation_id WHERE r.id=${a.reportId} AND r.conversation_id=${a.conversationId} AND r.message_id=${a.messageId} AND r.reporter_id=${a.reporterId} AND m.sender_id=${a.senderId} AND r.reason=${TEST_REPORT_REASON} AND r.status='PENDING' AND v.type='COORDINATION' AND v.support_request_id IS NOT NULL AND v.resource_request_id IS NULL AND v.handover_id IS NULL LIMIT 1`,1);reviewer(c);
 if(!result.length)return null;const x=result[0]!;
 if(x.id!==a.reportId||x.message_id!==a.messageId||x.conversation_id!==a.conversationId||x.reporter_id!==a.reporterId||x.sender_id!==a.senderId||x.status!=='PENDING'||x.reviewed_by!==null||x.reviewed_at!==null||x.message_type!=='TEXT'||x.deleted_at!==null)return deny();
 const m:MessageRecord={id:a.messageId,conversationId:a.conversationId,senderId:a.senderId,messageType:'TEXT',createdAt:date(x.message_created_at),editedAt:nullable(x.edited_at),deletedAt:null,content:null,replyToId:null};
 const r:MessageReportRecord={id:a.reportId,messageId:a.messageId,conversationId:a.conversationId,reporterId:a.reporterId,reason:TEST_REPORT_REASON,status:'PENDING',reviewedBy:null,reviewedAt:null,reviewNote:null,createdAt:date(x.created_at)};
 if(!same(r.createdAt,date(a.reportCreatedAt))||!same(m.editedAt,nullable(a.messageEditedAt))||(m.editedAt!==null&&(m.editedAt<m.createdAt||m.editedAt>r.createdAt)))return deny();
 if(!canReviewMessageReport(c.actor,{test:{nodeEnv:'test',databaseName:ADVANCED_TEST_DATABASE,syntheticFixture:true},report:r,message:m,assignment:a,conflictFree:a.conflictFree},c.now))return deny();return r;
}
function dto(r:MessageReportRecord):ReviewReportDto{return {id:r.id.toString(),status:r.status,createdAt:r.createdAt.toISOString(),reviewedAt:r.reviewedAt?.toISOString()??null,previewOnly:true};}
export function createMessageReportReviewService(runner:ReportReviewRunner){return {
 async queue(input:unknown={limit:20,cursor:null}):Promise<Readonly<{items:readonly ReviewReportDto[];nextCursor:string|null}>>{
  enabled();const b=fields(input,['limit','cursor']);if(typeof b.limit!=='number'||!Number.isInteger(b.limit)||b.limit<1||b.limit>ADVANCED_PAGINATION.MAX_LIMIT)return invalid();const limit=b.limit,before=b.cursor===null?null:id(b.cursor);
  return runner.withAuthorizedReview(async c=>{reviewer(c);await db(c.tx);const all=assigned(c).sort((a,b)=>a.reportId>b.reportId?-1:a.reportId<b.reportId?1:0);const visible:ReviewReportDto[]=[];
   // Cursor must itself be an assigned, still-visible pending case.
   if(before!==null){const a=all.find(a=>a.reportId===before);if(!a||!await load(c,a))return deny();}
   for(const a of all){if(before!==null&&a.reportId>=before)continue;const r=await load(c,a);if(r)visible.push(dto(r));if(visible.length>limit)break;}reviewer(c);
   const items=visible.slice(0,limit);return {items,nextCursor:visible.length>limit?items[items.length-1]!.id:null};
  });
 },
 async decide(reportId:unknown,input:unknown):Promise<ReviewReportDto>{
  enabled();const rid=id(reportId),b=fields(input,['decision','expectedCreatedAt']);if(b.decision!=='UPHELD'&&b.decision!=='DISMISSED')return invalid();const decision:Decision=b.decision;if(!isAdvancedTimestamp(b.expectedCreatedAt))return invalid();const expected=new Date(b.expectedCreatedAt);
  return runner.withAuthorizedReview(async c=>{reviewer(c);await db(c.tx);const a=assigned(c).find(a=>a.reportId===rid);if(!a||!same(date(a.reportCreatedAt),expected))return deny();
   // Same parent lock as submit/edit/delete. Assignment scope checked first.
   if(one(await c.tx.$queryRaw`SELECT id FROM conversations WHERE id=${a.conversationId} AND type='COORDINATION' FOR UPDATE`).id!==a.conversationId)return deny();
   const r=await load(c,a);reviewer(c);if(!r)return deny();
   affected(await c.tx.$executeRaw`UPDATE message_reports SET status=${decision},reviewed_by=${c.actor.userId},reviewed_at=${c.now},review_note=${TEST_REVIEW_NOTE} WHERE id=${rid} AND conversation_id=${a.conversationId} AND message_id=${a.messageId} AND reporter_id=${a.reporterId} AND status='PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL AND created_at=${expected}`);
   reviewer(c);await audit(c.tx,c.actor.userId,rid,'MESSAGE_TEST_REPORT_'+decision);reviewer(c);return dto({...r,status:decision,reviewedBy:c.actor.userId,reviewedAt:c.now});
  });
 }
};}
