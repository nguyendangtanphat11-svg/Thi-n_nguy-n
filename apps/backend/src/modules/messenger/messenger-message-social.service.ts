import {z} from 'zod';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {communityIdSchema} from '../community/community.validator.js';
import {
  runMessengerDirectWriteTransaction,
  requireLockedMessengerDirectConversation
} from './messenger-conversation.service.js';
import {createMessengerConversationRepository} from './messenger-conversation.repository.js';
import {createMessengerMessageRepository} from './messenger-message.repository.js';
import {messengerMessageDto,normalizeMessageText,type MessengerTextRow} from './messenger-message.policy.js';
import {publishMessengerSignal} from './messenger-realtime.events.js';
const paramsSchema=z.strictObject({conversationId:communityIdSchema,messageId:communityIdSchema});
const bodySchema=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('REPLY'),content:z.string()}),
 z.strictObject({action:z.literal('REACT'),reaction:z.enum(['LIKE','LOVE','HAHA','WOW','SAD','ANGRY']).nullable()}),
 z.strictObject({action:z.literal('HIDE')}),
 z.strictObject({action:z.literal('FORWARD'),targetConversationId:communityIdSchema}),
]);
export async function changeMessengerSocial(actor:CommunityActor,params:unknown,body:unknown){
 const p=paramsSchema.safeParse(params),b=bodySchema.safeParse(body);
 if(!p.success||!b.success)throw new CommunityError('INVALID_REQUEST_BODY');
 const cid=BigInt(p.data.conversationId),mid=BigInt(p.data.messageId),input=b.data;
 const content=input.action==='REPLY'?normalizeMessageText(input.content):null;
 if(input.action==='REPLY'&&content===null)throw new CommunityError('INVALID_REQUEST_BODY');
 const committed=await runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
  const repo=createMessengerConversationRepository(tx),source=await requireLockedMessengerDirectConversation(tx,uid,cid);
  let forwardTarget:typeof source|null=null;

  if(input.action==='FORWARD'){

   forwardTarget=await requireLockedMessengerDirectConversation(
    tx,uid,BigInt(input.targetConversationId)
   );

   const currentSource=await repo.detail(uid,cid);

   if(!currentSource||
      currentSource.peerUserId!==source.peerUserId){
    throw new CommunityError('NOT_FOUND');
   }
  }
  // The visibility predicate applies to every operation, including forwarding.
  const rows=await tx.$queryRaw<MessengerTextRow[]>`SELECT m.id,m.conversation_id,m.sender_id,m.message_type,m.content,m.created_at,m.edited_at,m.deleted_at FROM messages m WHERE m.id=${mid} AND m.conversation_id=${cid} AND m.message_type IN ('TEXT','MEDIA') AND NOT EXISTS(SELECT 1 FROM message_user_visibility v WHERE v.message_id=m.id AND v.conversation_id=m.conversation_id AND v.user_id=${uid}) FOR UPDATE`;
  const row=rows[0];if(!row||(row.deleted_at&&input.action!=='HIDE')||(row.message_type==='MEDIA'&&(input.action==='REPLY'||input.action==='FORWARD')))throw new CommunityError('NOT_FOUND');
  let signalCid=cid, recipients=[uid.toString(),source.peerUserId.toString()];
  let message:ReturnType<typeof messengerMessageDto>|null=null;
  if(input.action==='HIDE'){
   await tx.$executeRaw`INSERT INTO message_user_visibility (message_id,conversation_id,user_id) VALUES (${mid},${cid},${uid})`;
   recipients=[uid.toString()];
  }else if(input.action==='REACT'){
   if(input.reaction===null)await tx.$executeRaw`DELETE FROM message_reactions WHERE message_id=${mid} AND conversation_id=${cid} AND user_id=${uid}`;
   else await tx.$executeRaw`INSERT INTO message_reactions (message_id,conversation_id,user_id,reaction) VALUES (${mid},${cid},${uid},${input.reaction}) ON DUPLICATE KEY UPDATE reaction=${input.reaction},updated_at=CURRENT_TIMESTAMP(3)`;
  }else{
   if(input.action==='FORWARD'){
    signalCid=BigInt(input.targetConversationId);
    const target=await repo.detail(uid,signalCid);

    if(!target||!forwardTarget||
       target.peerUserId!==forwardTarget.peerUserId){
     throw new CommunityError('NOT_FOUND');
    }
    recipients=[uid.toString(),target.peerUserId.toString()];
   }
   const text=input.action==='REPLY'?content:normalizeMessageText(row.content??'');
   if(text===null)throw new CommunityError('NOT_FOUND');
   const created=await createMessengerMessageRepository(tx).create(uid,signalCid,text,input.action==='REPLY'?mid:undefined);
   message=messengerMessageDto(input.action==='REPLY'?{...created,reply_preview:[...(row.content??'')].slice(0,180).join('')}:created,uid);
  }
  if(process.env.NODE_ENV==='production'){

   const currentSource=await repo.detail(uid,cid);

   if(!currentSource||
      currentSource.peerUserId!==source.peerUserId){
    throw new CommunityError('NOT_FOUND');
   }

   if(input.action==='FORWARD'){

    const currentTarget=await repo.detail(uid,signalCid);

    if(!currentTarget||!forwardTarget||
       currentTarget.peerUserId!==forwardTarget.peerUserId){
     throw new CommunityError('NOT_FOUND');
    }
   }
  }

  // Never store content, reaction value, or identities of other participants in audit metadata.
  await tx.audit_logs.create({data:{actor_id:uid,entity_type:'MESSAGE',entity_id:message?BigInt(message.id):mid,action:'MESSENGER_MESSAGE_'+input.action,details:{conversationId:signalCid.toString()}},select:{id:true}});
  return {result:{action:input.action,messageId:mid.toString(),message},recipients,signalCid};
 });
 publishMessengerSignal(committed.recipients,{kind:'changed',conversationId:committed.signalCid.toString()});
 return committed.result;
}
