// 11.4.4 — own read watermark and unread count for isolated synthetic SUPPORT fixtures.
// Server-only runners must revalidate the session and use independent evidence in
// the same Serializable transaction. No live route, notification or receipt broadcast.
import { ADVANCED_ID_LIMITS } from '../advanced/advanced.constants.js';
import { isAdvancedActorActive } from '../advanced/advanced-access.policy.js';
import { isAdvancedApiId } from '../advanced/advanced-validation.rules.js';
import type { AuthorizedConversationRead, ConversationReadRunner } from '../conversations/conversation-query.service.js';
import { createConversationLifecycleService, type ConversationLifecycleRunner } from '../conversations/conversation-lifecycle.service.js';
import { authorizeMessageRead } from './message.repository.js';

export type OwnMessageReadStatusDto = Readonly<{
  conversationId:string; lastReadAt:string|null; unreadCount:string; previewOnly:true;
}>;
function denied():never {throw new Error('Message read status unavailable');}
function invalid():never {throw new TypeError('Invalid message read status input or projection');}
function enabled():void {
  if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.MESSAGE_MANAGEMENT_ENABLED!=='true')denied();
}
function check(c:AuthorizedConversationRead):void {
  enabled();if(!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))denied();
}
function id(value:unknown):bigint {if(!isAdvancedApiId(value))return invalid();return BigInt(value);}
function parseCount(value:unknown):string {
  if(!Array.isArray(value)||value.length!==1||typeof value[0]!=='object'||value[0]===null||Array.isArray(value[0]))return invalid();
  const n:unknown=(value[0] as Record<string,unknown>).unread_count;
  if(typeof n!=='bigint'||n<0n||n>ADVANCED_ID_LIMITS.MAX)return invalid();
  return n.toString();
}
export function createMessageReadStatusService(readRunner:ConversationReadRunner,writeRunner:ConversationLifecycleRunner){
  // Reuse the existing parent-row lock, message validation, monotonic watermark,
  // and audit/rollback behavior. Recheck message gates inside the write callback.
  const lifecycle=createConversationLifecycleService({
    withAuthorizedWrite:work=>writeRunner.withAuthorizedWrite(async c=>{
      check(c);const result=await work(c);check(c);return result;
    }),
  });
  return {
    async get(conversationId:unknown):Promise<OwnMessageReadStatusDto|null>{
      enabled();const cid=id(conversationId);
      return readRunner.withAuthorizedRead(async c=>{
        check(c);const facts=await authorizeMessageRead(c,cid);check(c);
        if(!facts)return null;
        const me=facts.members.find(m=>m.userId===c.actor.userId);
        const peer=facts.members.find(m=>m.userId!==c.actor.userId);
        if(!me||!peer)return denied();
        const marker=me.lastReadAt;
        if(marker!==null&&(!(marker instanceof Date)||!Number.isFinite(marker.getTime())||marker<me.joinedAt||marker>c.now))return denied();
        // Only peer TEXT messages within both membership windows. No content,
        // attachment metadata, peer watermark or sender ID is returned.
        const raw=await c.tx.$queryRaw`
          SELECT COUNT(*) AS unread_count FROM messages m
          WHERE m.conversation_id=${cid} AND m.sender_id=${peer.userId}
            AND m.message_type='TEXT' AND m.deleted_at IS NULL
            AND m.created_at>=${me.joinedAt} AND m.created_at>=${peer.joinedAt}
            AND m.created_at<=${c.now}
            AND (${marker} IS NULL OR m.created_at>${marker})`;
        check(c);
        return {conversationId:cid.toString(),lastReadAt:marker?.toISOString()??null,unreadCount:parseCount(raw),previewOnly:true};
      });
    },
    async markRead(conversationId:unknown,input:unknown){
      enabled();id(conversationId);return lifecycle.markRead(conversationId,input);
    },
  };
}
