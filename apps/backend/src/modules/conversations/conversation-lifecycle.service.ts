// 11.3.4 — internal synthetic SUPPORT fixtures only. No routes or live adapter.
// Runner MUST revalidate the real session in one Serializable transaction,
// use independently reviewed server-only fixture scope/evidence, and roll back
// all writes (including audit) on any error. No request may construct context.
import { ADVANCED_TEST_DATABASE, isAdvancedActorActive, canReadConversation, canCloseConversation, canReadMessage } from '../advanced/advanced-access.policy.js';
import { isAdvancedApiId, isAdvancedTimestamp } from '../advanced/advanced-validation.rules.js';
import { toOwnConversationMembershipDto } from '../advanced/advanced.dto.js';
import type { OwnConversationMembershipDto } from '../advanced/advanced.contracts.js';
import type { MessageRecord } from '../advanced/advanced.types.js';
import { loadConversationSnapshot } from './conversation.repository.js';
import { evidenceMatches, type AuthorizedConversationRead } from './conversation-query.service.js';
import type { ConversationCreateTransaction } from './conversation-create.service.js';
export type AuthorizedConversationLifecycle = AuthorizedConversationRead & Readonly<{tx:ConversationCreateTransaction}>;
export interface ConversationLifecycleRunner {
  withAuthorizedWrite<T>(work:(c:AuthorizedConversationLifecycle)=>Promise<T>):Promise<T>;
}
const MUTE_MAX_MS=30*24*60*60*1000;
function denied():never{throw new Error('Conversation lifecycle unavailable');}
function invalid():never{throw new TypeError('Invalid conversation lifecycle request');}
function enabled(){if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.CONVERSATION_LIFECYCLE_TEST_ENABLED!=='true')denied();}
function context(c:AuthorizedConversationLifecycle){enabled();if(!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))denied();}
function id(x:unknown):bigint{if(!isAdvancedApiId(x))return invalid();return BigInt(x);}
function timestamp(x:unknown):Date{if(!isAdvancedTimestamp(x))return invalid();return new Date(x);}
function field(x:unknown,key:string):unknown{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==1||!Object.hasOwn(x,key))return invalid();return (x as Record<string,unknown>)[key];}
function one(x:unknown):Record<string,unknown>{if(!Array.isArray(x)||x.length!==1||!x[0]||typeof x[0]!=='object'||Array.isArray(x[0]))return denied();return x[0] as Record<string,unknown>;}
function affected(x:number){if(x!==1)denied();}
function date(x:unknown):x is Date{return x instanceof Date&&Number.isFinite(x.getTime());}
async function audit(c:AuthorizedConversationLifecycle,cid:bigint,action:'CONVERSATION_TEST_READ'|'CONVERSATION_TEST_MUTE'|'CONVERSATION_TEST_LEAVE'|'CONVERSATION_TEST_CLOSE'){
  context(c);affected(await c.tx.$executeRaw`INSERT INTO audit_logs (actor_id,action,entity_type,entity_id) VALUES (${c.actor.userId},${action},'CONVERSATION',${cid})`);context(c);
}
async function snapshot(c:AuthorizedConversationLifecycle,cid:bigint){
  context(c);
  if(!c.scope.conversationIds.includes(cid)||!c.scope.userIds.includes(c.actor.userId))return denied();
  if(one(await c.tx.$queryRaw`SELECT DATABASE() AS database_name`).database_name!==ADVANCED_TEST_DATABASE)return denied();
  // All cooperating lifecycle/message writers must serialize on this parent.
  const locked=one(await c.tx.$queryRaw`SELECT c.id FROM conversations c JOIN conversation_members m ON m.conversation_id=c.id WHERE c.id=${cid} AND c.type='COORDINATION' AND m.user_id=${c.actor.userId} AND m.left_at IS NULL FOR UPDATE`);
  if(locked.id!==cid)return denied();
  const s=await loadConversationSnapshot(c.tx,c.actor,c.scope,cid,c.now);context(c);
  if(!s||s.conversation.supportRequestId===null||s.conversation.resourceRequestId!==null||s.conversation.handoverId!==null||s.conversation.updatedAt>c.now||s.members.length!==2)return denied();
  const m=s.members.find(x=>x.userId===c.actor.userId&&x.leftAt===null);
  const a=s.accounts.find(x=>x.id===c.actor.userId);
  if(!m||m.joinedAt>c.now||m.joinedAt<s.conversation.createdAt||!a||a.status!=='ACTIVE'||a.deletedAt!==null||a.emailVerified!==true)return denied();
  if(m.lastReadAt!==null&&(!date(m.lastReadAt)||m.lastReadAt<m.joinedAt||m.lastReadAt>c.now))return denied();
  return {s,m};
}
async function authorized(c:AuthorizedConversationLifecycle,cid:bigint){
  const {s,m}=await snapshot(c,cid);
  const e=await c.resolveEvidence?.(s);context(c);
  if(!e||!evidenceMatches(c,s,e)||e.referenceKind!=='SUPPORT')return denied();
  const facts={...s,test:{nodeEnv:'test',databaseName:ADVANCED_TEST_DATABASE,syntheticFixture:true},referenceAuthorized:true,supervisedConsentVerified:true};
  if(!canReadConversation(c.actor,facts,c.now))return denied();
  return {s,m,facts};
}
export function createConversationLifecycleService(runner:ConversationLifecycleRunner){
  return {
    async markRead(conversationId:unknown,input:unknown):Promise<OwnConversationMembershipDto>{
      enabled();const cid=id(conversationId),mid=id(field(input,'messageId'));
      return runner.withAuthorizedWrite(async c=>{
        const {m,facts}=await authorized(c,cid);
        // Metadata only: never load message text. Read watermark is millisecond-based.
        const r=one(await c.tx.$queryRaw`SELECT id,conversation_id,sender_id,message_type,created_at,deleted_at FROM messages WHERE id=${mid} AND conversation_id=${cid} LIMIT 2`);
        if(r.id!==mid||r.conversation_id!==cid||typeof r.sender_id!=='bigint'||r.message_type!=='TEXT'||!date(r.created_at)||r.deleted_at!==null)return denied();
        const message:MessageRecord={id:mid,conversationId:cid,senderId:r.sender_id,messageType:'TEXT',createdAt:r.created_at,deletedAt:null,content:null,replyToId:null,editedAt:null};
        if(!canReadMessage(c.actor,facts,message,c.now))return denied();
        const next=message.createdAt;
        if(m.lastReadAt!==null&&m.lastReadAt>=next)return toOwnConversationMembershipDto(m,c.actor.userId);
        context(c);affected(await c.tx.$executeRaw`UPDATE conversation_members SET last_read_at=${next} WHERE conversation_id=${cid} AND user_id=${c.actor.userId} AND left_at IS NULL AND (last_read_at IS NULL OR last_read_at < ${next})`);
        await audit(c,cid,'CONVERSATION_TEST_READ');
        return toOwnConversationMembershipDto({...m,lastReadAt:next},c.actor.userId);
      });
    },
    async mute(conversationId:unknown,input:unknown):Promise<OwnConversationMembershipDto>{
      enabled();const cid=id(conversationId),raw=field(input,'mutedUntil'),until=raw===null?null:timestamp(raw);
      return runner.withAuthorizedWrite(async c=>{
        const {m,s}=await authorized(c,cid);
        if(s.conversation.status!=='ACTIVE'||(until!==null&&(until<=c.now||until.getTime()-c.now.getTime()>MUTE_MAX_MS)))return denied();
        if((m.mutedUntil?.getTime()??null)===(until?.getTime()??null))return toOwnConversationMembershipDto(m,c.actor.userId);
        context(c);affected(await c.tx.$executeRaw`UPDATE conversation_members SET muted_until=${until} WHERE conversation_id=${cid} AND user_id=${c.actor.userId} AND left_at IS NULL`);
        await audit(c,cid,'CONVERSATION_TEST_MUTE');return toOwnConversationMembershipDto({...m,mutedUntil:until},c.actor.userId);
      });
    },
    async leave(conversationId:unknown):Promise<void>{
      enabled();const cid=id(conversationId);
      return runner.withAuthorizedWrite(async c=>{
        // Exit does not depend on peer status, blocking or current consent.
        // Still needs authenticated fixture membership and exact isolated DB.
        const {s}=await snapshot(c,cid);const now=c.now;
        if(now<=s.conversation.updatedAt)return denied();
        context(c);affected(await c.tx.$executeRaw`UPDATE conversation_members SET left_at=${now}, muted_until=NULL WHERE conversation_id=${cid} AND user_id=${c.actor.userId} AND left_at IS NULL`);
        // Initial two-member fixture must not continue after either leaves.
        affected(await c.tx.$executeRaw`UPDATE conversations SET status='CLOSED',updated_at=${now} WHERE id=${cid} AND updated_at=${s.conversation.updatedAt}`);
        await audit(c,cid,'CONVERSATION_TEST_LEAVE');
      });
    },
    async close(conversationId:unknown,input:unknown):Promise<void>{
      enabled();const cid=id(conversationId),expected=timestamp(field(input,'expectedUpdatedAt'));
      return runner.withAuthorizedWrite(async c=>{
        const {s,facts}=await authorized(c,cid);const now=c.now;
        if(!canCloseConversation(c.actor,facts,now)||s.conversation.updatedAt.getTime()!==expected.getTime()||now<=expected)return denied();
        context(c);affected(await c.tx.$executeRaw`UPDATE conversations SET status='CLOSED',updated_at=${now} WHERE id=${cid} AND status='ACTIVE' AND updated_at=${expected}`);
        await audit(c,cid,'CONVERSATION_TEST_CLOSE');
      });
    }
  };
}
