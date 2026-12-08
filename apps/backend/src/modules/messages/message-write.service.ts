// 11.4.3: internal synthetic SUPPORT fixture writes only. No routes, no delivery.
// Requires a server-owned isolated Serializable runner with fresh session and
// independent fixture evidence. Never construct these facts from request data.
import { ADVANCED_ID_LIMITS } from '../advanced/advanced.constants.js';
import { ADVANCED_TEST_DATABASE, isAdvancedActorActive, canWriteConversation, canReadMessage, canEditOwnMessage, type ConversationAccessFacts } from '../advanced/advanced-access.policy.js';
import { isAdvancedApiId, isAdvancedTimestamp } from '../advanced/advanced-validation.rules.js';
import type { MessageRecord } from '../advanced/advanced.types.js';
import { loadConversationSnapshot } from '../conversations/conversation.repository.js';
import { evidenceMatches } from '../conversations/conversation-query.service.js';
import type { AuthorizedConversationLifecycle, ConversationLifecycleRunner } from '../conversations/conversation-lifecycle.service.js';
export const TEST_MESSAGE_TEXTS=Object.freeze(['Tài liệu mẫu đã được cập nhật.','Đã kiểm tra tài liệu mẫu.','Đã hoàn thành bước kiểm thử.'] as const);
export type TestMessageReceipt=Readonly<{id:string;conversationId:string;editedAt:string|null;deleted:boolean;previewOnly:true}>;
function deny():never{throw new Error('Message write unavailable');}
function invalid():never{throw new TypeError('Invalid synthetic message input');}
function enabled(){if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.MESSAGE_MANAGEMENT_ENABLED!=='true'||process.env.MESSAGE_WRITE_TEST_ENABLED!=='true')deny();}
function context(c:AuthorizedConversationLifecycle){enabled();if(!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))deny();}
function id(x:unknown):bigint{if(!isAdvancedApiId(x))return invalid();return BigInt(x);}
function dbId(x:unknown):bigint{if(typeof x!=='bigint'||x<ADVANCED_ID_LIMITS.MIN||x>ADVANCED_ID_LIMITS.MAX)return deny();return x;}
function date(x:unknown):Date{if(!(x instanceof Date)||!Number.isFinite(x.getTime()))return deny();return new Date(x.getTime());}
function optionalDate(x:unknown):Date|null{return x===null?null:date(x);}
function expected(x:unknown):Date|null{if(x===null)return null;if(!isAdvancedTimestamp(x))return invalid();return new Date(x);}
function body(x:unknown,required:string[],optional:string[]=[]):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x)||!required.every(k=>Object.hasOwn(x,k))||Object.keys(x).some(k=>!required.includes(k)&&!optional.includes(k)))return invalid();return x as Record<string,unknown>;}
function text(x:unknown){if(typeof x!=='string'||!TEST_MESSAGE_TEXTS.some(t=>t===x))return invalid();return x;}
function one(x:unknown):Record<string,unknown>{if(!Array.isArray(x)||x.length!==1||!x[0]||typeof x[0]!=='object'||Array.isArray(x[0]))return deny();return x[0] as Record<string,unknown>;}
function affected(x:number){if(x!==1)deny();}
function receipt(m:MessageRecord):TestMessageReceipt{return {id:m.id.toString(),conversationId:m.conversationId.toString(),editedAt:m.editedAt?.toISOString()??null,deleted:m.deletedAt!==null,previewOnly:true};}
async function authorize(c:AuthorizedConversationLifecycle,cid:bigint):Promise<ConversationAccessFacts>{
  context(c);if(!c.scope.conversationIds.includes(cid)||!c.scope.userIds.includes(c.actor.userId))return deny();
  if(one(await c.tx.$queryRaw`SELECT DATABASE() AS database_name`).database_name!==ADVANCED_TEST_DATABASE)return deny();
  const locked=one(await c.tx.$queryRaw`SELECT c.id FROM conversations c JOIN conversation_members m ON m.conversation_id=c.id WHERE c.id=${cid} AND c.type='COORDINATION' AND m.user_id=${c.actor.userId} AND m.left_at IS NULL FOR UPDATE`);
  if(locked.id!==cid)return deny();
  const s=await loadConversationSnapshot(c.tx,c.actor,c.scope,cid,c.now);context(c);
  if(!s||s.conversation.supportRequestId===null||s.members.length!==2||s.members.some(m=>m.leftAt!==null))return deny();
  const e=await c.resolveEvidence?.(s);context(c);if(!e||e.referenceKind!=='SUPPORT'||!evidenceMatches(c,s,e))return deny();
  const facts={...s,test:{nodeEnv:'test',databaseName:ADVANCED_TEST_DATABASE,syntheticFixture:true},referenceAuthorized:true,supervisedConsentVerified:true};
  if(!canWriteConversation(c.actor,facts,c.now))return deny();return facts;
}
async function target(c:AuthorizedConversationLifecycle,f:ConversationAccessFacts,mid:bigint):Promise<MessageRecord>{
  const cid=f.conversation.id;
  const r=one(await c.tx.$queryRaw`SELECT id,conversation_id,sender_id,message_type,created_at,edited_at,deleted_at FROM messages WHERE id=${mid} AND conversation_id=${cid} LIMIT 2`);
  if(r.id!==mid||r.conversation_id!==cid||r.message_type!=='TEXT')return deny();
  const m:MessageRecord={id:mid,conversationId:cid,senderId:dbId(r.sender_id),messageType:'TEXT',createdAt:date(r.created_at),editedAt:optionalDate(r.edited_at),deletedAt:optionalDate(r.deleted_at),content:null,replyToId:null};
  context(c);if(!canReadMessage(c.actor,f,m,c.now)||m.deletedAt!==null||(m.editedAt!==null&&(m.editedAt<m.createdAt||m.editedAt>c.now)))return deny();return m;
}
async function mutable(c:AuthorizedConversationLifecycle,f:ConversationAccessFacts,mid:bigint,version:Date|null){
  const m=await target(c,f,mid);
  if(!canEditOwnMessage(c.actor,f,m,c.now)||(m.editedAt?.getTime()??null)!==(version?.getTime()??null)||c.now<=(m.editedAt??m.createdAt))return deny();
  // Preserve reported evidence until report handling is reviewed. No content read.
  const reports=await c.tx.$queryRaw`SELECT id FROM message_reports WHERE message_id=${mid} AND conversation_id=${f.conversation.id} LIMIT 1`;
  context(c);if(!Array.isArray(reports)||reports.length!==0)return deny();return m;
}
async function audit(c:AuthorizedConversationLifecycle,mid:bigint,action:'MESSAGE_TEST_SEND'|'MESSAGE_TEST_REPLY'|'MESSAGE_TEST_EDIT'|'MESSAGE_TEST_DELETE'){
  context(c);affected(await c.tx.$executeRaw`INSERT INTO audit_logs (actor_id,action,entity_type,entity_id) VALUES (${c.actor.userId},${action},'MESSAGE',${mid})`);context(c);
}
export function createMessageWriteService(runner:ConversationLifecycleRunner){return {
  async send(conversationId:unknown,input:unknown):Promise<TestMessageReceipt>{
    enabled();const cid=id(conversationId),b=body(input,['content'],['replyToId']),content=text(b.content),reply=Object.hasOwn(b,'replyToId')?id(b.replyToId):null;
    return runner.withAuthorizedWrite(async c=>{
      const f=await authorize(c,cid);if(reply!==null)await target(c,f,reply);
      context(c);const now=date(c.now),sender=c.actor.userId;
      affected(await c.tx.$executeRaw`INSERT INTO messages (conversation_id,sender_id,message_type,content,reply_to_id,created_at) VALUES (${cid},${sender},'TEXT',${content},${reply},${now})`);
      const mid=dbId(one(await c.tx.$queryRaw`SELECT LAST_INSERT_ID() AS id`).id);
      await audit(c,mid,reply===null?'MESSAGE_TEST_SEND':'MESSAGE_TEST_REPLY');
      return receipt({id:mid,conversationId:cid,senderId:sender,messageType:'TEXT',content,replyToId:reply,createdAt:now,editedAt:null,deletedAt:null});
    });
  },
  async edit(conversationId:unknown,messageId:unknown,input:unknown):Promise<TestMessageReceipt>{
    enabled();const cid=id(conversationId),mid=id(messageId),b=body(input,['content','expectedEditedAt']),content=text(b.content),version=expected(b.expectedEditedAt);
    return runner.withAuthorizedWrite(async c=>{
      const f=await authorize(c,cid),m=await mutable(c,f,mid,version),now=date(c.now);context(c);
      affected(await c.tx.$executeRaw`UPDATE messages SET content=${content},edited_at=${now} WHERE id=${mid} AND conversation_id=${cid} AND sender_id=${c.actor.userId} AND message_type='TEXT' AND deleted_at IS NULL AND edited_at <=> ${version}`);
      await audit(c,mid,'MESSAGE_TEST_EDIT');return receipt({...m,editedAt:now});
    });
  },
  async remove(conversationId:unknown,messageId:unknown,input:unknown):Promise<TestMessageReceipt>{
    enabled();const cid=id(conversationId),mid=id(messageId),b=body(input,['expectedEditedAt']),version=expected(b.expectedEditedAt);
    return runner.withAuthorizedWrite(async c=>{
      const f=await authorize(c,cid),m=await mutable(c,f,mid,version),now=date(c.now);context(c);
      affected(await c.tx.$executeRaw`UPDATE messages SET deleted_at=${now} WHERE id=${mid} AND conversation_id=${cid} AND sender_id=${c.actor.userId} AND message_type='TEXT' AND deleted_at IS NULL AND edited_at <=> ${version}`);
      await audit(c,mid,'MESSAGE_TEST_DELETE');return receipt({...m,deletedAt:now});
    });
  }
};}
