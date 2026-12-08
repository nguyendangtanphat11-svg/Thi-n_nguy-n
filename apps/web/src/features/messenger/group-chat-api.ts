import {isId,request} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import {parseMessage,normalizeText,type ChatMessage} from './message-api';
export const GROUP_CHAT_ENABLED=import.meta.env.VITE_MESSENGER_GROUP_ENABLED==='true';
export interface ChatGroup{id:string;title:string;updatedAt:string;role:'OWNER'|'MEMBER';restricted:boolean;memberCount:number}
export interface ChatGroupMember{userId:string;role:'OWNER'|'MEMBER';displayName:string|null;isMe:boolean}
export interface ChatGroupDetail extends ChatGroup{members:ChatGroupMember[]}
export type GroupMessage=ChatMessage&{displayName:string|null};
export type GroupAction={action:'ADD'|'REMOVE'|'TRANSFER';userId:string}|{action:'RENAME';title:string}|{action:'LEAVE'|'CLOSE'};
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
function group(v:unknown):v is ChatGroup{return obj(v)&&isId(v.id)&&typeof v.title==='string'&&!!v.title&&typeof v.updatedAt==='string'&&Number.isFinite(Date.parse(v.updatedAt))&&(v.role==='OWNER'||v.role==='MEMBER')&&typeof v.restricted==='boolean'&&typeof v.memberCount==='number'&&Number.isInteger(v.memberCount)&&v.memberCount>=1&&v.memberCount<=10;}
function person(v:unknown):v is ChatGroupMember{return obj(v)&&isId(v.userId)&&(v.role==='OWNER'||v.role==='MEMBER')&&(v.displayName===null||typeof v.displayName==='string')&&typeof v.isMe==='boolean';}
function msg(v:unknown,id:string):GroupMessage{const m=parseMessage(v,id);if(!obj(v)||(v.displayName!==null&&typeof v.displayName!=='string')||m.type!=='TEXT')throw createInvalidResponseError();return {...m,displayName:v.displayName};}
function endpoint(id:string){if(!isId(id))throw createInvalidResponseError();return '/messenger/groups/'+id;}
const query=(cursor:string|null)=>cursor?'?cursor='+encodeURIComponent(cursor):'';
export const groupChatApi={
 async list(scope:string,cursor:string|null,signal:AbortSignal){const v=await request('/messenger/groups'+query(cursor),scope,'GET',undefined,signal);if(!obj(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(group)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();return {items:v.items as ChatGroup[],nextCursor:v.nextCursor};},
 async create(scope:string,title:string,userIds:string[],signal:AbortSignal){if(userIds.length<2||userIds.length>9||!userIds.every(isId)||new Set(userIds).size!==userIds.length)throw createInvalidResponseError();const v=await request('/messenger/groups',scope,'POST',{title,userIds},signal);if(!group(v)||v.role!=='OWNER')throw createInvalidResponseError();return v;},
 async detail(scope:string,id:string,signal:AbortSignal):Promise<ChatGroupDetail>{const v=await request(endpoint(id),scope,'GET',undefined,signal);if(!group(v)||!obj(v)||v.id!==id||!Array.isArray(v.members)||v.members.length>10||!v.members.every(person)||(v.restricted?v.members.length!==0:v.members.length!==v.memberCount))throw createInvalidResponseError();return {...v,members:v.members};},
 async history(scope:string,id:string,cursor:string|null,signal:AbortSignal){const v=await request(endpoint(id)+'/messages'+query(cursor),scope,'GET',undefined,signal);if(!obj(v)||!Array.isArray(v.items)||v.items.length>30||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();return {items:v.items.map(m=>msg(m,id)),nextCursor:v.nextCursor};},
 async send(scope:string,id:string,content:string,signal:AbortSignal){const text=normalizeText(content);if(!text)throw createInvalidResponseError();const m=msg(await request(endpoint(id)+'/messages',scope,'POST',{content:text},signal),id);if(!m.isMine||m.content!==text)throw createInvalidResponseError();return m;},
 async manage(scope:string,id:string,body:GroupAction,signal:AbortSignal){const v=await request(endpoint(id)+'/manage',scope,'POST',body,signal);if(!obj(v)||v.id!==id||v.action!==body.action)throw createInvalidResponseError();},
};
