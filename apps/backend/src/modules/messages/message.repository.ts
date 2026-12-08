// 11.4.1 — internal, read-only metadata for supervised synthetic fixtures.
// Never mount as HTTP. The existing authorized runner must supply current
// server-side session facts, fixture scope and independently reviewed evidence
// inside one Serializable transaction. No real conversation/content delivery.
import { ADVANCED_ID_LIMITS, ADVANCED_PAGINATION } from '../advanced/advanced.constants.js';
import { ADVANCED_TEST_DATABASE, isAdvancedActorActive, canReadConversation, canReadMessage, type ConversationAccessFacts } from '../advanced/advanced-access.policy.js';
import type { AdvancedPageQuery, MessageRecord } from '../advanced/advanced.types.js';
import { loadConversationSnapshot } from '../conversations/conversation.repository.js';
import { evidenceMatches, type AuthorizedConversationRead } from '../conversations/conversation-query.service.js';

export type MessageMetadata = Readonly<Pick<MessageRecord,'id'|'conversationId'|'senderId'|'messageType'|'createdAt'|'editedAt'|'deletedAt'>>;
// Internal scan marker only; never expose this result directly as an API DTO.
export type MessageCandidatePage = Readonly<{items:readonly MessageMetadata[];scanCursor:string|null}>;
function invalid():never {throw new TypeError('Invalid message repository input or projection');}
function unavailable():never {throw new Error('Message repository unavailable');}
function id(v:unknown):bigint {if(typeof v!=='bigint'||v<ADVANCED_ID_LIMITS.MIN||v>ADVANCED_ID_LIMITS.MAX)return invalid();return v;}
function date(v:unknown):Date {if(!(v instanceof Date)||!Number.isFinite(v.getTime()))return invalid();return new Date(v.getTime());}
function nullableDate(v:unknown):Date|null {return v===null?null:date(v);}
function parseCursor(v:string|null):bigint|null {if(v===null)return null;if(typeof v!=='string'||!/^[1-9][0-9]{0,19}$/.test(v)||v.trim()!==v)return invalid();return id(BigInt(v));}
function rows(v:unknown,max:number):Record<string,unknown>[] {if(!Array.isArray(v)||v.length>max||v.some(r=>typeof r!=='object'||r===null||Array.isArray(r)))return invalid();return v as Record<string,unknown>[];}
function gate(c:AuthorizedConversationRead):void {
  if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.MESSAGE_MANAGEMENT_ENABLED!=='true'||!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))unavailable();
}
export async function authorizeMessageRead(c:AuthorizedConversationRead,conversationId:bigint):Promise<ConversationAccessFacts|null>{
  gate(c);
  if(!c.resolveEvidence)return null;
  // loadConversationSnapshot independently checks actual SELECT DATABASE(),
  // allowlisted IDs, current membership and full account/block facts.
  const snapshot=await loadConversationSnapshot(c.tx,c.actor,c.scope,conversationId,c.now);
  if(!snapshot)return null;
  const evidence=await c.resolveEvidence(snapshot);
  gate(c);
  if(!evidenceMatches(c,snapshot,evidence))return null;
  // Limit this repository to the existing two-member SUPPORT test workflow.
  if(snapshot.conversation.supportRequestId===null||snapshot.members.length!==2||snapshot.members.some(m=>m.leftAt!==null))return null;
  const facts:ConversationAccessFacts={...snapshot,test:{nodeEnv:'test',databaseName:ADVANCED_TEST_DATABASE,syntheticFixture:true},referenceAuthorized:true,supervisedConsentVerified:true};
  return canReadConversation(c.actor,facts,c.now)?facts:null;
}
function project(c:AuthorizedConversationRead,f:ConversationAccessFacts,r:Record<string,unknown>):MessageMetadata {
  if(r.message_type!=='TEXT')return invalid();
  const m:MessageMetadata={id:id(r.id),conversationId:id(r.conversation_id),senderId:id(r.sender_id),messageType:'TEXT',createdAt:date(r.created_at),editedAt:nullableDate(r.edited_at),deletedAt:nullableDate(r.deleted_at)};
  if(m.editedAt!==null&&(m.editedAt<m.createdAt||m.editedAt>c.now||(m.deletedAt!==null&&m.editedAt>m.deletedAt)))return invalid();
  if(!canReadMessage(c.actor,f,{...m,content:null,replyToId:null},c.now))return invalid();
  return m;
}
export async function readMessageCandidatePage(c:AuthorizedConversationRead,conversationId:bigint,q:AdvancedPageQuery):Promise<MessageCandidatePage>{
  const requested=id(conversationId),before=parseCursor(q.cursor),limit=q.limit;
  if(!Number.isInteger(limit)||limit<1||limit>ADVANCED_PAGINATION.MAX_LIMIT)return invalid();
  const f=await authorizeMessageRead(c,requested);
  if(!f)return {items:[],scanCursor:null};
  const me=f.members.find(m=>m.userId===c.actor.userId)!;
  const other=f.members.find(m=>m.userId!==c.actor.userId)!;
  // Scope SQL by conversation, current fixture members and both join times.
  // No raw text, reply targets, attachments, profile or credentials selected.
  const result=rows(await c.tx.$queryRaw`
    SELECT m.id,m.conversation_id,m.sender_id,m.message_type,m.created_at,m.edited_at,m.deleted_at
    FROM messages m WHERE m.conversation_id=${requested} AND m.message_type='TEXT'
      AND m.created_at>=${me.joinedAt} AND m.created_at<=${c.now}
      AND ((m.sender_id=${me.userId} AND m.created_at>=${me.joinedAt})
        OR (m.sender_id=${other.userId} AND m.created_at>=${other.joinedAt}))
      AND (${before} IS NULL OR m.id<${before})
    ORDER BY m.id DESC LIMIT ${limit+1}`,limit+1).map(r=>project(c,f,r));
  gate(c);
  if(result.some((m,i)=>(before!==null&&m.id>=before)||(i>0&&m.id>=result[i-1]!.id)))return invalid();
  const items=result.slice(0,limit);
  return {items,scanCursor:result.length>limit?items[items.length-1]!.id.toString():null};
}
export async function loadMessageMetadata(c:AuthorizedConversationRead,conversationId:bigint,messageId:bigint):Promise<MessageMetadata|null>{
  const requested=id(conversationId),target=id(messageId);
  const f=await authorizeMessageRead(c,requested);if(!f)return null;
  const me=f.members.find(m=>m.userId===c.actor.userId)!;
  const other=f.members.find(m=>m.userId!==c.actor.userId)!;
  const result=rows(await c.tx.$queryRaw`
    SELECT m.id,m.conversation_id,m.sender_id,m.message_type,m.created_at,m.edited_at,m.deleted_at
    FROM messages m WHERE m.conversation_id=${requested} AND m.id=${target} AND m.message_type='TEXT'
      AND m.created_at>=${me.joinedAt} AND m.created_at<=${c.now}
      AND ((m.sender_id=${me.userId} AND m.created_at>=${me.joinedAt})
        OR (m.sender_id=${other.userId} AND m.created_at>=${other.joinedAt})) LIMIT 2`,2);
  gate(c);
  if(result.length===0)return null;if(result.length!==1)return invalid();
  const m=project(c,f,result[0]!);if(m.id!==target)return invalid();return m;
}
