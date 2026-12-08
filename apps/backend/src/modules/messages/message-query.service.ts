// 11.4.2 — synthetic history preview only. Do not mount this as a live inbox.
// The runner must be server-owned and revalidate the session inside the same
// isolated Serializable transaction; never derive evidence from HTTP input.
import { ADVANCED_ID_LIMITS, ADVANCED_PAGINATION } from '../advanced/advanced.constants.js';
import { isAdvancedActorActive } from '../advanced/advanced-access.policy.js';
import type { AdvancedPageDto, MessageDto } from '../advanced/advanced.contracts.js';
import type { AdvancedPageQuery } from '../advanced/advanced.types.js';
import type { AuthorizedConversationRead, ConversationReadRunner } from '../conversations/conversation-query.service.js';
import { loadMessageMetadata, readMessageCandidatePage, type MessageMetadata } from './message.repository.js';

export const SYNTHETIC_MESSAGE_PREVIEW = 'Nội dung minh họa (kiểm thử)';
// A distinct contract prevents treating the preview as delivered message text.
export type MessagePreviewDto = Readonly<MessageDto & { previewOnly:true; type:'TEXT'; replyToId:null; content:typeof SYNTHETIC_MESSAGE_PREVIEW|null }>;
function invalid():never {throw new TypeError('Invalid message query');}
function unavailable():never {throw new Error('Message query unavailable');}
function parseId(value:unknown):bigint {
  if(typeof value!=='string'||!/^[1-9][0-9]{0,19}$/.test(value)||value.trim()!==value)return invalid();
  const id=BigInt(value);if(id<ADVANCED_ID_LIMITS.MIN||id>ADVANCED_ID_LIMITS.MAX)return invalid();return id;
}
function enabled():void {
  if(process.env.NODE_ENV!=='test'||process.env.CONVERSATION_MANAGEMENT_ENABLED!=='true'||process.env.MESSAGE_MANAGEMENT_ENABLED!=='true')unavailable();
}
function check(c:AuthorizedConversationRead):void {
  enabled();if(!isAdvancedActorActive(c.actor,c.now)||c.actor.roles.includes('ADMIN')||!c.actor.permissions.includes('message.use'))unavailable();
}
// Called only on metadata returned by the scoped, evidence-checked repository.
// Do not spread rows into DTOs or infer a reply target. No actual text is read.
function preview(m:MessageMetadata,viewer:bigint):MessagePreviewDto {
  const deleted=m.deletedAt!==null;
  return {id:m.id.toString(),conversationId:m.conversationId.toString(),own:m.senderId===viewer,type:'TEXT',content:deleted?null:SYNTHETIC_MESSAGE_PREVIEW,replyToId:null,editedAt:deleted?null:(m.editedAt?.toISOString()??null),deleted,createdAt:m.createdAt.toISOString(),previewOnly:true};
}
export function createMessageQueryService(runner:ConversationReadRunner){
  return {
    async list(conversationId:string,query:AdvancedPageQuery):Promise<AdvancedPageDto<MessagePreviewDto>>{
      const id=parseId(conversationId),limit=query.limit,cursor=query.cursor===null?null:parseId(query.cursor);
      if(!Number.isInteger(limit)||limit<1||limit>ADVANCED_PAGINATION.MAX_LIMIT)return invalid();
      enabled();
      return runner.withAuthorizedRead(async c=>{
        check(c);
        // Foreign, stale and concealed cursors yield the same empty result.
        if(cursor!==null){const marker=await loadMessageMetadata(c,id,cursor);check(c);if(!marker)return {items:[],nextCursor:null};}
        const page=await readMessageCandidatePage(c,id,{limit,cursor:cursor?.toString()??null});
        check(c);
        const items=page.items.map(m=>preview(m,c.actor.userId));
        // Only expose the last visible ID, never a raw internal scan marker.
        const last=items.at(-1);
        if(page.scanCursor!==null&&(!last||items.length!==limit||page.scanCursor!==last.id))return unavailable();
        return {items,nextCursor:page.scanCursor===null?null:last!.id};
      });
    },
    async detail(conversationId:string,messageId:string):Promise<MessagePreviewDto|null>{
      const id=parseId(conversationId),target=parseId(messageId);enabled();
      return runner.withAuthorizedRead(async c=>{check(c);const m=await loadMessageMetadata(c,id,target);check(c);return m?preview(m,c.actor.userId):null;});
    },
  };
}
