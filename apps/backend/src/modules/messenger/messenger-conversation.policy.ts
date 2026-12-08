// MSG.06: only registered, active direct conversations between current friends.
export interface DirectConversationRow {
  conversationId: bigint;
  peerUserId: bigint;
  displayName: string | null;
  profileVisible: bigint | number | boolean;
  createdAt: Date;
  updatedAt: Date;
}
export function directConversationDto(row: DirectConversationRow) {
  const visible = row.profileVisible === true || row.profileVisible === 1 || row.profileVisible === 1n;
  return {
    conversationId: row.conversationId.toString(), type: 'DIRECT' as const,
    peer: { userId: row.peerUserId.toString(), displayName: visible ? row.displayName : null, profileVisible: visible },
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
  };
}
export function finishConversationPage(rows: DirectConversationRow[], limit: number) {
  const items = rows.slice(0, limit).map(directConversationDto);
  return { items, nextCursor: rows.length > limit ? items.at(-1)?.conversationId ?? null : null };
}

export type InboxView = 'ACTIVE'|'UNREAD'|'ARCHIVED'|'PINNED';
export interface InboxRow extends DirectConversationRow {
  unreadCount?: bigint|number;
  lastMessageId: bigint|null; lastContent: string|null; lastMine: bigint|number|boolean|null;
  lastCreatedAt: Date|null; lastDeletedAt: Date|null;
}
export function inboxCursor(row: Pick<DirectConversationRow,'updatedAt'|'conversationId'>) {
  return `${row.updatedAt.toISOString()}~${row.conversationId}`;
}
export function decodeInboxCursor(value: string) {
  const match=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)~([1-9][0-9]{0,19})$/.exec(value);
  if(!match?.[1]||!match[2])return null;
  const at=new Date(match[1]),id=BigInt(match[2]);
  return Number.isFinite(at.getTime())&&at.toISOString()===match[1]&&id<=18446744073709551615n?{at,id}:null;
}
export function finishInboxPage(rows: InboxRow[],limit:number){
  const page=rows.slice(0,limit),last=page.at(-1);
  return {items:page.map(row=>({...directConversationDto(row),...(row.unreadCount!==undefined?{unreadCount:Number(row.unreadCount)}:{}),lastMessage:row.lastMessageId!==null&&row.lastCreatedAt!==null?{
    id:row.lastMessageId.toString(),content:row.lastDeletedAt?null:row.lastContent,
    isMine:row.lastMine===true||row.lastMine===1||row.lastMine===1n,
    createdAt:row.lastCreatedAt.toISOString(),deleted:row.lastDeletedAt!==null
  }:null})),nextCursor:rows.length>limit&&last?inboxCursor(last):null};
}
