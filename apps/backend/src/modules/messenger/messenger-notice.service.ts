import type { Prisma } from '../../generated/prisma/client.js';
import { insertNotification } from '../notifications/notification.repository.js';
// Called only inside an authorized direct-message transaction. No message text,
// sender identity or public file link leaves the conversation.
export async function notifyMessengerRecipient(tx:Prisma.TransactionClient,uid:bigint,cid:bigint){
 if(process.env.MESSENGER_IN_APP_NOTICES_ENABLED!=='true')return;
 const recipients=await tx.$queryRaw<{user_id:bigint}[]>`SELECT cm.user_id FROM conversation_members cm WHERE cm.conversation_id=${cid} AND cm.user_id<>${uid} AND cm.left_at IS NULL AND (cm.muted_until IS NULL OR cm.muted_until<=CURRENT_TIMESTAMP) AND NOT EXISTS(SELECT 1 FROM notifications n WHERE n.user_id=cm.user_id AND n.type='MESSENGER_NEW_MESSAGE' AND n.read_at IS NULL AND CAST(JSON_UNQUOTE(JSON_EXTRACT(n.payload,'$.conversationId')) AS BINARY)=CAST(${cid.toString()} AS BINARY))`;
 for(const recipient of recipients)await insertNotification(tx,{userId:recipient.user_id,type:'MESSENGER_NEW_MESSAGE',title:'Tin nhắn mới',body:'Bạn có tin nhắn mới trong Messenger.',payload:{conversationId:cid.toString()}});
}
