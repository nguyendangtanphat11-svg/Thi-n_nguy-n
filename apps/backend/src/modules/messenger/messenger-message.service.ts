import { publishMessengerSignal } from './messenger-realtime.events.js';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import {
  runMessengerReadTransaction,
  runMessengerDirectWriteTransaction,
  lockMessengerDirectPair
} from './messenger-conversation.service.js';
import { createMessengerConversationRepository } from './messenger-conversation.repository.js';
import { createMessengerMessageRepository } from './messenger-message.repository.js';
import { finishMessagePage, messengerMessageDto } from './messenger-message.policy.js';
import { parseMessengerMessageParams, parseMessengerHistoryQuery, parseMessengerTextBody } from './messenger-message.validator.js';

export async function listMessengerMessages(actor: CommunityActor, params: unknown, query: unknown) {
  const conversationId = parseMessengerMessageParams(params);
  const {limit,cursor} = parseMessengerHistoryQuery(query);
  return runMessengerReadTransaction(actor,async(tx,uid)=>{
    if (!await createMessengerConversationRepository(tx).detail(uid,conversationId)) throw new CommunityError('NOT_FOUND');
    const rows = await createMessengerMessageRepository(tx).list(uid,conversationId,cursor,limit+1);
    return finishMessagePage(rows,uid,limit);
  });
}
export async function sendMessengerText(actor: CommunityActor, params: unknown, body: unknown) {
  const conversationId = parseMessengerMessageParams(params);
  const content = parseMessengerTextBody(body);
  const committed = await runMessengerDirectWriteTransaction(actor,async(tx,uid)=>{
    const repo=createMessengerConversationRepository(tx);
    const conversation=await repo.detail(uid,conversationId);

    if(!conversation){
      throw new CommunityError('NOT_FOUND');
    }

    if(process.env.NODE_ENV==='production'){
      await lockMessengerDirectPair(
        tx,uid,conversation.peerUserId
      );

      const current=await repo.detail(uid,conversationId);

      if(!current||current.peerUserId!==conversation.peerUserId){
        throw new CommunityError('NOT_FOUND');
      }
    }
    const row = await createMessengerMessageRepository(tx)
      .create(uid, conversationId, content);

    // PROD-02.10B.1
    if (process.env.NODE_ENV === "production") {

      if (
        process.env.PROD_MESSENGER_WRITE_ENABLED !== "true"
      ) {
        throw new CommunityError(
          "COMMUNITY_SERVICE_UNAVAILABLE"
        );
      }

      const current =
        await createMessengerConversationRepository(tx)
          .detail(uid, conversationId);

      if (
        !current ||
        current.peerUserId !== conversation.peerUserId
      ) {
        throw new CommunityError("NOT_FOUND");
      }
    }
    // No content, recipient identity, or preview in audit metadata.
    await tx.audit_logs.create({data:{actor_id:uid,entity_type:'MESSAGE',entity_id:row.id,
      action:'MESSENGER_TEXT_SEND',details:{type:'TEXT',conversationId:conversationId.toString()}},select:{id:true}});
    return { message: messengerMessageDto(row,uid), recipients: [uid.toString(),conversation.peerUserId.toString()] };
  });
  publishMessengerSignal(committed.recipients,{kind:'changed',conversationId:committed.message.conversationId});
  return committed.message;
}
