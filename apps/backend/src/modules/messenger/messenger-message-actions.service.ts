import {z} from 'zod';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {communityIdSchema} from '../community/community.validator.js';
import {
  runMessengerDirectWriteTransaction,
  requireLockedMessengerDirectConversation
} from './messenger-conversation.service.js';
import {createMessengerConversationRepository} from './messenger-conversation.repository.js';
import {messengerMessageDto,normalizeMessageText,type MessengerTextRow} from './messenger-message.policy.js';
import {publishMessengerSignal} from './messenger-realtime.events.js';
const paramsSchema=z.strictObject({conversationId:communityIdSchema,messageId:communityIdSchema});
const expected=z.string().refine(v=>{const d=new Date(v);return Number.isFinite(d.getTime())&&d.toISOString()===v;}).nullable();
const bodySchema=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('EDIT'),expectedEditedAt:expected,content:z.string()}),
 z.strictObject({action:z.literal('RECALL'),expectedEditedAt:expected}),
]);
export async function changeMessengerMessage(actor:CommunityActor,params:unknown,body:unknown){
 const p=paramsSchema.safeParse(params),b=bodySchema.safeParse(body);if(!p.success||!b.success)throw new CommunityError('INVALID_REQUEST_BODY');
 const conversationId=BigInt(p.data.conversationId),messageId=BigInt(p.data.messageId),input=b.data;
 const text=input.action==='EDIT'?normalizeMessageText(input.content):null;
 if(input.action==='EDIT'&&text===null)throw new CommunityError('INVALID_REQUEST_BODY');
 const committed=await runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
  const c=await requireLockedMessengerDirectConversation(tx,uid,conversationId);
  const rows=await tx.$queryRaw<MessengerTextRow[]>`SELECT id,conversation_id,sender_id,message_type,content,created_at,edited_at,deleted_at FROM messages WHERE id=${messageId} AND conversation_id=${conversationId} AND sender_id=${uid} AND message_type IN ('TEXT','MEDIA') AND NOT EXISTS(SELECT 1 FROM message_user_visibility v WHERE v.message_id=messages.id AND v.conversation_id=messages.conversation_id AND v.user_id=${uid}) FOR UPDATE`;
  const row=rows[0];if(!row||row.deleted_at||(row.message_type==='MEDIA'&&input.action==='EDIT'))throw new CommunityError('NOT_FOUND');
  if((row.edited_at?.toISOString()??null)!==input.expectedEditedAt)throw new CommunityError('CONFLICT');
  if(input.action==='EDIT'&&text===row.content)return {message:messengerMessageDto(row,uid),recipients:[] as string[]};
  // Whole-second precision is safe even on DATETIME(0). Refuse a conflicting edit
  // within the same second rather than inventing a future timestamp.
  const now=new Date(Math.floor(Date.now()/1000)*1000);
  if(input.action==='EDIT'&&row.edited_at&&now<=row.edited_at)throw new CommunityError('CONFLICT');
  const count=input.action==='EDIT'?await tx.$executeRaw`UPDATE messages SET content=${text},edited_at=${now} WHERE id=${messageId} AND conversation_id=${conversationId} AND sender_id=${uid} AND deleted_at IS NULL`
  :await tx.$executeRaw`UPDATE messages SET deleted_at=${now} WHERE id=${messageId} AND conversation_id=${conversationId} AND sender_id=${uid} AND deleted_at IS NULL`;
  if(count!==1)throw new CommunityError('CONFLICT');

  if(process.env.NODE_ENV==='production'){
   const current=await createMessengerConversationRepository(tx).detail(uid,conversationId);

   if(!current||current.peerUserId!==c.peerUserId){
    throw new CommunityError('NOT_FOUND');
   }
  }
  await tx.audit_logs.create({data:{actor_id:uid,entity_type:'MESSAGE',entity_id:messageId,action:input.action==='EDIT'?'MESSENGER_TEXT_EDIT':'MESSENGER_TEXT_RECALL',details:{conversationId:conversationId.toString()}},select:{id:true}});
  return {message:messengerMessageDto({...row,...(input.action==='EDIT'?{content:text,edited_at:now}:{deleted_at:now})},uid),recipients:[uid.toString(),c.peerUserId.toString()]};
 });
 publishMessengerSignal(committed.recipients,{kind:'changed',conversationId:committed.message.conversationId});return committed.message;
}
