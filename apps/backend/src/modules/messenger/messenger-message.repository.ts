import type { Prisma } from '../../generated/prisma/client.js';
import type { MessengerTextRow } from './messenger-message.policy.js';

// Internal repository only. Caller MUST authorize the conversation in the
// same Serializable transaction using the MSG.06 detail gate.
export function createMessengerMessageRepository(tx: Prisma.TransactionClient) {
  return {
    list(uid: bigint, conversationId: bigint, cursor: bigint, limit: number) {
      return tx.$queryRaw<MessengerTextRow[]>`
        SELECT m.id,m.conversation_id,m.sender_id,m.message_type,
          f.id AS attachment_id,f.original_name AS attachment_name,f.mime_type AS attachment_mime,f.file_size AS attachment_size,
          CASE WHEN m.deleted_at IS NULL THEN m.content ELSE NULL END AS content,
          m.created_at,m.edited_at,m.deleted_at,
          CASE WHEN m.deleted_at IS NULL THEN LEFT(r.content,180) ELSE NULL END AS reply_preview,
          CASE WHEN m.deleted_at IS NULL THEN own_reaction.reaction ELSE NULL END AS my_reaction,
          CASE WHEN m.deleted_at IS NULL THEN peer_reaction.reaction ELSE NULL END AS peer_reaction
        FROM messages m
        JOIN messenger_conversations mc ON mc.conversation_id=m.conversation_id
        LEFT JOIN messages r ON r.id=m.reply_to_id AND r.conversation_id=m.conversation_id AND r.deleted_at IS NULL AND r.message_type='TEXT'
          AND NOT EXISTS(SELECT 1 FROM message_user_visibility rv WHERE rv.message_id=r.id AND rv.conversation_id=r.conversation_id AND rv.user_id=${uid})
        LEFT JOIN message_reactions own_reaction ON own_reaction.message_id=m.id AND own_reaction.conversation_id=m.conversation_id AND own_reaction.user_id=${uid}
        LEFT JOIN message_reactions peer_reaction ON peer_reaction.message_id=m.id AND peer_reaction.conversation_id=m.conversation_id AND peer_reaction.user_id<>${uid}
        LEFT JOIN media_files f ON m.message_type='MEDIA' AND m.deleted_at IS NULL AND f.id=(SELECT MIN(a.media_id) FROM message_attachments a JOIN media_files af ON af.id=a.media_id WHERE a.message_id=m.id AND af.storage_provider='MESSENGER_LOCAL' AND af.visibility='PRIVATE' AND af.status='APPROVED' AND af.deleted_at IS NULL AND af.uploaded_by=m.sender_id)
        WHERE m.conversation_id=${conversationId} AND (m.message_type='TEXT' OR m.message_type='MEDIA')
          AND (${cursor}=0 OR m.id<${cursor})
          AND NOT EXISTS (SELECT 1 FROM message_user_visibility v
            WHERE v.conversation_id=m.conversation_id AND v.message_id=m.id AND v.user_id=${uid})
        ORDER BY m.id DESC LIMIT ${limit}`;
    },
    async create(uid: bigint, conversationId: bigint, content: string, replyToId?: bigint): Promise<MessengerTextRow> {
      const row = await tx.messages.create({
        data:{conversation_id:conversationId,sender_id:uid,message_type:'TEXT',content,...(replyToId!==undefined?{reply_to_id:replyToId}:{})},
        select:{id:true,conversation_id:true,sender_id:true,content:true,created_at:true,edited_at:true,deleted_at:true},
      });
      // GREATEST preserves monotonic activity even if the app clock differs.
      // Affected rows can be zero when timestamps are equal; this is valid.
      await tx.$executeRaw`UPDATE conversations SET updated_at=GREATEST(updated_at,${row.created_at}) WHERE id=${conversationId}`;
      // Lazy import preserves existing behavior while optional notices are disabled.
      if(process.env.MESSENGER_IN_APP_NOTICES_ENABLED==='true') {
        const {notifyMessengerRecipient}=await import('./messenger-notice.service.js');
        await notifyMessengerRecipient(tx,uid,conversationId);
      }
      return row;
    },
  };
}
