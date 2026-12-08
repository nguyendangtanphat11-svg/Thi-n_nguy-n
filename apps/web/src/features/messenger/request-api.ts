import {isId,request} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
export const REQUESTS_ENABLED=import.meta.env.VITE_MESSENGER_REQUESTS_ENABLED==='true';
export type RequestPolicy='FRIENDS_ONLY'|'ALLOW_REQUESTS';export type RequestDirection='incoming'|'outgoing';export type RequestAction='ACCEPT'|'REJECT'|'CANCEL';
export interface RequestSettings {policy:RequestPolicy;version:string}
export interface ChatRequest {conversationId:string;peerUserId:string;displayName:string|null;requestedAt:string;version:string}
export interface ChatRequestPage {items:ChatRequest[];nextCursor:string|null}
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function settings(v:unknown):RequestSettings{if(!obj(v)||(v.policy!=='FRIENDS_ONLY'&&v.policy!=='ALLOW_REQUESTS')||!(v.version==='0'||isId(v.version)))throw createInvalidResponseError();return {policy:v.policy,version:v.version};}
function isRow(v:unknown):v is ChatRequest{return obj(v)&&isId(v.conversationId)&&isId(v.peerUserId)&&(v.displayName===null||typeof v.displayName==='string')&&typeof v.requestedAt==='string'&&Number.isFinite(Date.parse(v.requestedAt))&&isId(v.version);}
export const requestApi={
 async settings(scope:string,signal:AbortSignal){return settings(await request('/messenger/request-settings',scope,'GET',undefined,signal));},
 async save(scope:string,policy:RequestPolicy,expectedVersion:string,signal:AbortSignal){const r=settings(await request('/messenger/request-settings',scope,'POST',{policy,expectedVersion},signal));if(r.policy!==policy)throw createInvalidResponseError();return r;},
 async send(scope:string,userId:string,signal:AbortSignal){if(!isId(userId))throw createInvalidResponseError();const v=await request('/messenger/requests',scope,'POST',{userId},signal);if(!obj(v)||!isId(v.conversationId)||(v.state!=='INCOMING'&&v.state!=='OUTGOING'&&v.state!=='ACCEPTED'))throw createInvalidResponseError();return {conversationId:v.conversationId,state:v.state};},
 async list(scope:string,direction:RequestDirection,cursor:string|null,signal:AbortSignal):Promise<ChatRequestPage>{const q=new URLSearchParams({direction});if(cursor){if(!isId(cursor))throw createInvalidResponseError();q.set('cursor',cursor);}const v=await request('/messenger/requests?'+q,scope,'GET',undefined,signal);if(!obj(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(isRow)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();return {items:v.items,nextCursor:v.nextCursor};},
 async respond(scope:string,row:ChatRequest,action:RequestAction,signal:AbortSignal){if(!isId(row.conversationId)||!isId(row.version))throw createInvalidResponseError();const r=await request('/messenger/requests/'+row.conversationId+'/respond',scope,'POST',{action,expectedVersion:row.version},signal);if(!obj(r)||r.conversationId!==row.conversationId||r.status!==(action==='ACCEPT'?'ACCEPTED':action==='REJECT'?'REJECTED':'CANCELLED'))throw createInvalidResponseError();return row.conversationId;},
};
