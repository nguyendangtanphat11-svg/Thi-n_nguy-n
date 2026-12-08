export const MESSAGE_TEXT_MAX = 4000;
export const MESSAGE_PAGE_DEFAULT = 30;
export const MESSAGE_PAGE_MAX = 50;

// Count code points, not UTF-16 units. Preserve interior spaces and line breaks.
export function normalizeMessageText(input: string): string | null {
  if (input.length > MESSAGE_TEXT_MAX * 2) return null;
  const text = input.trim();
  let count = 0;
  for (const char of text) {
    const cp = char.codePointAt(0)!;
    if (cp === 0 || (cp >= 0xd800 && cp <= 0xdfff) || ++count > MESSAGE_TEXT_MAX) return null;
  }
  return count ? text : null;
}

export interface MessengerTextRow {
  id: bigint;
  conversation_id: bigint;
  sender_id: bigint;
  content: string | null;
  created_at: Date;
  edited_at: Date | null;
  deleted_at: Date | null;
  message_type?: 'TEXT'|'MEDIA';
  attachment_id?:bigint|null; attachment_name?:string|null; attachment_mime?:string|null; attachment_size?:bigint|null;
  reply_preview?: string | null;
  my_reaction?: string | null;
  peer_reaction?: string | null;
}
export function messengerMessageDto(row: MessengerTextRow, uid: bigint) {
  return {
    id: row.id.toString(), conversationId: row.conversation_id.toString(),
    senderId: row.sender_id.toString(), isMine: row.sender_id === uid,
    type: row.message_type??'TEXT', ...(row.message_type==='MEDIA'?{attachment:!row.deleted_at&&row.attachment_id&&row.attachment_name&&row.attachment_mime&&row.attachment_size?{mediaId:row.attachment_id.toString(),name:row.attachment_name,mimeType:row.attachment_mime,size:row.attachment_size.toString()}:null}:{}), content: row.deleted_at || row.message_type==='MEDIA' ? null : row.content,
    ...(row.reply_preview!==undefined?{replyPreview:row.deleted_at?null:row.reply_preview}:{}),
    ...(row.my_reaction!==undefined?{myReaction:row.deleted_at?null:row.my_reaction}:{}),
    ...(row.peer_reaction!==undefined?{peerReaction:row.deleted_at?null:row.peer_reaction}:{}),
    createdAt: row.created_at.toISOString(), editedAt: row.edited_at?.toISOString() ?? null,
    deletedAt: row.deleted_at?.toISOString() ?? null,
  };
}
export function finishMessagePage(rows: MessengerTextRow[], uid: bigint, limit: number) {
  const page = rows.slice(0, limit);
  return { items: page.map(row => messengerMessageDto(row,uid)),
    nextCursor: rows.length > limit ? page[page.length-1]?.id.toString() ?? null : null };
}
