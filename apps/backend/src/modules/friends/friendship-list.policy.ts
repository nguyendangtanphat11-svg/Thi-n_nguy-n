import type { FriendshipStatus } from './friendship.policy.js';
export const FRIEND_LIST_KINDS=['friends','incoming','outgoing','suggestions','mutual'] as const;
export type FriendListKind=typeof FRIEND_LIST_KINDS[number];
export const DAILY_SEND_LIMIT=20;
export function blockTerminalStatus(status:FriendshipStatus):'REMOVED'|'CANCELLED'|null{
 return status==='ACCEPTED'?'REMOVED':status==='PENDING'?'CANCELLED':null;
}
export function finishFriendPage<T extends {userId:string}>(rows:readonly T[],limit:number){
 const items=rows.slice(0,limit);return {items,nextCursor:rows.length>limit?(items.at(-1)?.userId??null):null};
}
