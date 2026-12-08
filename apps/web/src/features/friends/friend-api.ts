import { isId, request } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
export const FRIENDS_ENABLED = import.meta.env.VITE_FRIENDSHIP_ENABLED === 'true';
export type Relationship = 'NONE'|'OUTGOING'|'INCOMING'|'FRIENDS';
export type FriendAction = 'SEND'|'ACCEPT'|'REJECT'|'CANCEL'|'REMOVE';
export type FriendKind = 'friends'|'incoming'|'outgoing'|'suggestions'|'mutual';
export interface FriendState { userId:string; relationship:Relationship; version:string|null }
export interface FriendPerson extends FriendState { displayName:string|null; avatarMediaId:string|null; profileVisible:boolean }
export interface FriendPage { items:FriendPerson[]; nextCursor:string|null }
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
export function isFriendState(v:unknown):v is FriendState {
 return object(v)&&isId(v.userId)&&typeof v.relationship==='string'&&['NONE','OUTGOING','INCOMING','FRIENDS'].includes(v.relationship)&&(v.version===null?v.relationship==='NONE':isId(v.version));
}
export function isFriendPerson(v:unknown):v is FriendPerson {
 return isFriendState(v)&&object(v)&&(v.displayName===null||typeof v.displayName==='string')&&(v.avatarMediaId===null||isId(v.avatarMediaId))&&typeof v.profileVisible==='boolean'&&(v.profileVisible||v.displayName===null);
}
export function actionsFor(r:Relationship):FriendAction[]{switch(r){case 'NONE':return ['SEND'];case 'OUTGOING':return ['CANCEL'];case 'INCOMING':return ['ACCEPT','REJECT'];case 'FRIENDS':return ['REMOVE'];}}
const paths={friends:'/me/friends',incoming:'/me/friend-requests/incoming',outgoing:'/me/friend-requests/outgoing',suggestions:'/me/friend-suggestions'} as const;
function id(v:string){if(!isId(v))throw createInvalidResponseError();return v;}
export const friendApi={
 async state(scope:string,userId:string,signal?:AbortSignal):Promise<FriendState>{const v=await request(`/users/${id(userId)}/friendship`,scope,'GET',undefined,signal);if(!isFriendState(v)||v.userId!==userId)throw createInvalidResponseError();return v;},
 async act(scope:string,state:FriendState,action:FriendAction):Promise<FriendState>{if(!actionsFor(state.relationship).includes(action))throw createInvalidResponseError();const v=await request('/me/friendship-actions',scope,'POST',{userId:id(state.userId),action,expectedVersion:state.version});if(!isFriendState(v)||v.userId!==state.userId)throw createInvalidResponseError();return v;},
 async list(scope:string,kind:FriendKind,q:string,cursor:string|null,target?:string,signal?:AbortSignal):Promise<FriendPage>{const query=new URLSearchParams({limit:'20'});if(q.trim())query.set('q',q.trim());if(cursor)query.set('cursor',id(cursor));const path=kind==='mutual'?`/users/${id(target??'')}/mutual-friends`:paths[kind];const v=await request(`${path}?${query}`,scope,'GET',undefined,signal);if(!object(v)||!Array.isArray(v.items)||!v.items.every(isFriendPerson)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();return {items:v.items,nextCursor:v.nextCursor};}
};
