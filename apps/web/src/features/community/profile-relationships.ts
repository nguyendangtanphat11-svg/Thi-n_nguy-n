import { request, isId } from './workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
export type ConnectionKind = 'followers' | 'following';
export type Connection = {userId:string;displayName:string|null};
export type Counts = {followers:number;following:number};
export type Relationship = {following:boolean;blocked:boolean};
function object(v:unknown):v is Record<string,unknown>{return typeof v==='object'&&v!==null&&!Array.isArray(v);}
function count(v:unknown):v is number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;}
function userPath(id:string){if(!isId(id))throw createInvalidResponseError();return `/users/${id}`;}
export async function readCounts(scope:string,id?:string,signal?:AbortSignal):Promise<Counts>{
 const v=await request(`${id===undefined?'/me':userPath(id)}/relationship-counts`,scope,'GET',undefined,signal);
 if(!object(v)||!count(v.followers)||!count(v.following))throw createInvalidResponseError();
 return {followers:v.followers,following:v.following};
}
export async function readRelationship(scope:string,id:string,signal?:AbortSignal):Promise<Relationship>{
 const v=await request(`${userPath(id)}/relationship`,scope,'GET',undefined,signal);
 if(!object(v)||typeof v.following!=='boolean'||typeof v.blocked!=='boolean')throw createInvalidResponseError();
 return {following:v.following,blocked:v.blocked};
}
export async function changeRelationship(scope:string,id:string,kind:'follow'|'block',active:boolean){
 const v=await request(`${userPath(id)}/${kind}`,scope,active?'POST':'DELETE');
 if(v!==undefined)throw createInvalidResponseError();
}
function connection(v:unknown):v is Connection{return object(v)&&isId(v.userId)&&(v.displayName===null||typeof v.displayName==='string');}
export async function readConnections(scope:string,id:string,kind:ConnectionKind,cursor:string|null,signal?:AbortSignal){
 if(cursor!==null&&!isId(cursor))throw createInvalidResponseError();
 const q=new URLSearchParams({limit:'20'});if(cursor)q.set('cursor',cursor);
 const v=await request(`${userPath(id)}/${kind}?${q}`,scope,'GET',undefined,signal);
 if(!object(v)||!Array.isArray(v.items)||!v.items.every(connection)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();
 return {items:v.items,nextCursor:v.nextCursor};
}
