import { isId, request } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';

export const MESSENGER_ENABLED = import.meta.env.VITE_MESSENGER_ENABLED === 'true';
export interface DirectConversation {
  conversationId: string;
  type: 'DIRECT';
  peer: {userId: string; displayName: string|null; profileVisible: boolean};
  createdAt: string;
  updatedAt: string;
}
export type InboxView='ACTIVE'|'UNREAD'|'ARCHIVED'|'PINNED';
export interface InboxConversation extends DirectConversation {unreadCount?:number;lastMessage:{id:string;content:string|null;isMine:boolean;createdAt:string;deleted:boolean}|null}
export interface InboxPage {items:InboxConversation[];nextCursor:string|null}
export interface ConversationPage {items: DirectConversation[]; nextCursor:string|null}
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
function date(v:unknown):v is string{return typeof v==='string'&&Number.isFinite(Date.parse(v));}
export function isConversation(v:unknown):v is DirectConversation {
  return record(v)&&isId(v.conversationId)&&v.type==='DIRECT'&&record(v.peer)&&isId(v.peer.userId)&&
    typeof v.peer.profileVisible==='boolean'&&(v.peer.displayName===null||typeof v.peer.displayName==='string')&&
    (v.peer.profileVisible||v.peer.displayName===null)&&date(v.createdAt)&&date(v.updatedAt);
}
export function parseConversationPage(v:unknown,cursor:string|null):ConversationPage {
  if(!record(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(isConversation)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();
  const items=v.items;
  if(items.some((item,i)=>{const prior=i===0?cursor:items[i-1]?.conversationId;return prior!=null&&BigInt(item.conversationId)>=BigInt(prior);})||
     (v.nextCursor!==null&&(items.length!==20||v.nextCursor!==items.at(-1)?.conversationId)))throw createInvalidResponseError();
  return {items,nextCursor:v.nextCursor};
}
export function conversationName(c:DirectConversation){return c.peer.profileVisible?c.peer.displayName?.trim()||'Thành viên cộng đồng':'Thành viên riêng tư';}
export function isInboxConversation(v:unknown):v is InboxConversation {
  if(!isConversation(v)||!record(v))return false;
  if(v.unreadCount!==undefined&&(typeof v.unreadCount!=='number'||!Number.isInteger(v.unreadCount)||v.unreadCount<0||v.unreadCount>100))return false;
  const m=v.lastMessage;
  return m===null||(record(m)&&isId(m.id)&&(m.content===null||typeof m.content==='string')&&typeof m.isMine==='boolean'&&date(m.createdAt)&&typeof m.deleted==='boolean'&&(!m.deleted||m.content===null));
}
export function inboxCursor(c:DirectConversation){return `${c.updatedAt}~${c.conversationId}`;}
function cursorParts(v:string){const [at,id,...rest]=v.split('~');return !rest.length&&date(at)&&new Date(at).toISOString()===at&&isId(id)?{at,id}:null;}
export function parseInboxPage(v:unknown,cursor:string|null):InboxPage {
  if(!record(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(isInboxConversation)||!(v.nextCursor===null||typeof v.nextCursor==='string'&&cursorParts(v.nextCursor)))throw createInvalidResponseError();
  const items=v.items;
  const seen=new Set<string>();let before=cursor===null?null:cursorParts(cursor);
  if(cursor!==null&&!before)throw createInvalidResponseError();
  for(const item of items){if(seen.has(item.conversationId)||!cursorParts(inboxCursor(item))||(before&&(item.updatedAt>before.at||(item.updatedAt===before.at&&BigInt(item.conversationId)>=BigInt(before.id)))))throw createInvalidResponseError();seen.add(item.conversationId);before={at:item.updatedAt,id:item.conversationId};}
  const last=items.at(-1);
  if(v.nextCursor!==null&&(items.length!==20||!last||v.nextCursor!==inboxCursor(last)))throw createInvalidResponseError();
  return {items,nextCursor:v.nextCursor};
}
export function inboxPreview(c:InboxConversation){const m=c.lastMessage;return !m?'Chưa có tin nhắn':(m.isMine?'Bạn: ':'')+(m.deleted?'Tin nhắn đã thu hồi':m.content??'Tin nhắn');}
export const messengerApi={
  async inbox(scope:string,q:string,cursor:string|null,signal:AbortSignal,view:InboxView='ACTIVE'):Promise<InboxPage>{
    const query=new URLSearchParams({limit:'20'});if(view!=='ACTIVE')query.set('view',view);if(q.trim())query.set('q',q.trim());if(cursor!==null){if(!cursorParts(cursor))throw createInvalidResponseError();query.set('cursor',cursor);}
    return parseInboxPage(await request('/messenger/inbox?'+query,scope,'GET',undefined,signal),cursor);
  },
  async start(scope:string,userId:string,signal?:AbortSignal):Promise<DirectConversation>{
    if(!isId(userId))throw createInvalidResponseError();const v=await request('/messenger/conversations/direct',scope,'POST',{userId},signal);
    if(!record(v)||typeof v.created!=='boolean'||!isConversation(v.conversation)||v.conversation.peer.userId!==userId)throw createInvalidResponseError();return v.conversation;
  },
  async list(scope:string,cursor:string|null,signal:AbortSignal):Promise<ConversationPage>{
    const query=new URLSearchParams({limit:'20'});
    if(cursor!==null){if(!isId(cursor))throw createInvalidResponseError();query.set('cursor',cursor);}
    return parseConversationPage(await request('/messenger/conversations?'+query,scope,'GET',undefined,signal),cursor);
  },
  async detail(scope:string,id:string,signal:AbortSignal):Promise<DirectConversation>{
    if(!isId(id))throw createInvalidResponseError();
    const v=await request('/messenger/conversations/'+id,scope,'GET',undefined,signal);
    if(!isConversation(v)||v.conversationId!==id)throw createInvalidResponseError();
    return v;
  },
};
