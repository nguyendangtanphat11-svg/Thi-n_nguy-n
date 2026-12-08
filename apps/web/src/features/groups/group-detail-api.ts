import { isGroupMemberIdentity } from './group-member-identity';
import { request, isId, workspaceApi } from '../community/workspace-api';
import { sessionManager } from '../auth/session-manager';
import { ApiError, createInvalidResponseError, createHttpError, createNetworkError } from '../../services/api-error';
import { groupApi } from './group-api';
import type { GroupMember, GroupPage, GroupRole } from './group.types';
import type { GroupPost, GroupPostControls, GroupPostInput, GroupPostMedia, GroupComment, GroupInteractions, GroupRule } from './group-detail.types';
const record = (v:unknown):v is Record<string,unknown> => typeof v==='object' && v!==null && !Array.isArray(v);
const text = (v:unknown):v is string => typeof v==='string';
const date = (v:unknown):v is string => text(v)&&Number.isFinite(Date.parse(v));
const bool = (v:unknown):v is boolean => typeof v==='boolean';
const count = (v:unknown):v is number => typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const bad = ():never => {throw createInvalidResponseError();};
const id = (v:string):string => isId(v)?v:bad();
const group = (gid:string) => `/groups/${id(gid)}`;
const post = (gid:string,pid:string) => `${group(gid)}/posts/${id(pid)}`;
function checked<T>(v:unknown, test:(v:unknown)=>v is T):T {if(!test(v))return bad();return v;}
function query(cursor:string|null){const p=new URLSearchParams({limit:'20'});if(cursor!==null)p.set('cursor',id(cursor));return '?'+p;}
function page<T extends {id:string}>(v:unknown,test:(v:unknown)=>v is T,cursor:string|null):GroupPage<T>{
 if(!record(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(test)||!(v.nextCursor===null||isId(v.nextCursor)))return bad();
 let last=cursor;for(const row of v.items){if(last!==null&&BigInt(row.id)>=BigInt(last))return bad();last=row.id;}
 if(v.nextCursor!==null&&(!v.items.length||v.nextCursor!==last))return bad();return {items:v.items,nextCursor:v.nextCursor};
}
function media(v:unknown):v is GroupPostMedia{return record(v)&&isId(v.id)&&['image/jpeg','image/png','video/mp4'].includes(String(v.mimeType))&&count(v.sortOrder);}
function controls(v:unknown):v is GroupPostControls{return record(v)&&[v.pinned,v.featured,v.commentsLocked,v.canPin,v.canFeature,v.canLock].every(bool);}
function postRow(v:unknown):v is GroupPost{return record(v)&&isId(v.id)&&isId(v.groupId)&&isId(v.authorId)&&isGroupMemberIdentity(v.authorIdentity,v.authorId)&&isId(v.categoryId)&&text(v.title)&&text(v.content)&&(v.areaId===null||isId(v.areaId))&&['PENDING','APPROVED','REJECTED','HIDDEN'].includes(String(v.status))&&Array.isArray(v.media)&&v.media.length<=10&&v.media.every(media)&&new Set(v.media.map(m=>m.id)).size===v.media.length&&v.media.filter(m=>m.mimeType==='video/mp4').length<=1&&(v.status==='APPROVED'||v.media.length===0)&&(v.controls===undefined||controls(v.controls))&&bool(v.canEdit)&&bool(v.canDelete)&&bool(v.canInteract)&&date(v.createdAt)&&date(v.updatedAt);}
function comment(v:unknown):v is GroupComment{return record(v)&&isId(v.id)&&isId(v.postId)&&(v.parentId===null||isId(v.parentId))&&isId(v.authorId)&&isGroupMemberIdentity(v.authorIdentity,v.authorId)&&text(v.content)&&date(v.createdAt)&&bool(v.canEdit)&&bool(v.canDelete);}
function member(v:unknown):v is GroupMember{return record(v)&&isId(v.id)&&isId(v.userId)&&['OWNER','ADMIN','MODERATOR','MEMBER'].includes(String(v.role))&&v.status==='ACTIVE'&&date(v.requestedAt)&&date(v.joinedAt) && isGroupMemberIdentity(v.identity,v.userId);}
function rule(v:unknown):v is GroupRule{return record(v)&&isId(v.id)&&text(v.title)&&text(v.content)&&count(v.sortOrder);}
function interactions(v:unknown):v is GroupInteractions{return record(v)&&count(v.rootCommentCount)&&count(v.likeCount)&&bool(v.likedByMe)&&bool(v.savedByMe)&&bool(v.canInteract);}
function scopeCheck(scope:string){const a=sessionManager.getSnapshot().auth;if(a.status!=='authenticated'||a.sessionId!==scope||a.roles.includes('ADMIN'))throw new ApiError({status:403,code:'SESSION_CHANGED',message:'Phiên cộng đồng không còn hợp lệ.'});}
async function call(scope:string,path:string,method:'GET'|'POST'|'PATCH'|'DELETE'='GET',body?:object,signal?:AbortSignal){scopeCheck(scope);const v=await request(path,scope,method,body,signal);scopeCheck(scope);return v;}
async function noContent(scope:string,path:string,method:'POST'|'DELETE'){if(await call(scope,path,method)!==undefined)bad();}
async function binary(scope:string,path:string,method:'GET'|'PUT',signal?:AbortSignal):Promise<Blob|undefined>{
 scopeCheck(scope);const headers=new Headers({Accept:method==='GET'?'video/mp4':'application/json',Authorization:`Bearer ${await sessionManager.getAccessToken()}`});scopeCheck(scope);
 let response:Response;try{response=await fetch('/api/v1'+path,{method,headers,credentials:'omit',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'strict-origin',...(signal?{signal}:{})});}catch(e){if(signal?.aborted)throw e;throw createNetworkError();}
 scopeCheck(scope);if(!response.ok)throw await createHttpError(response);
 if(method==='PUT'){if(response.status!==204)return bad();return undefined;}
 const size=Number(response.headers.get('content-length'));if(response.headers.get('content-type')?.split(';')[0]!=='video/mp4'||!Number.isSafeInteger(size)||size<1||size>100*1024*1024){await response.body?.cancel();return bad();}
 const blob=await response.blob();scopeCheck(scope);if(blob.size!==size)return bad();return blob;
}
function matchingPost(v:unknown,gid:string,pid?:string){const r=checked(v,postRow);if(r.groupId!==gid||(pid!==undefined&&r.id!==pid))return bad();return r;}
function matchingComment(v:unknown,pid:string,cid?:string){const r=checked(v,comment);if(r.postId!==pid||(cid!==undefined&&r.id!==cid))return bad();return r;}
export type GroupMemberFilters = {q?:string;role?:GroupRole};
export const groupDetailApi={
 detail:groupApi.detail,
 categories:workspaceApi.categories,
 async posts(scope:string,gid:string,cursor:string|null=null,mine=false,signal?:AbortSignal){const r=page(await call(scope,group(gid)+(mine?'/me/posts':'/posts')+query(cursor),'GET',undefined,signal),postRow,cursor);const a=sessionManager.getSnapshot().auth;if(r.items.some(p=>p.groupId!==gid||(!mine&&p.status!=='APPROVED')||(mine&&(a.status!=='authenticated'||p.authorId!==a.userId))))return bad();return r;},
 async curated(scope:string,gid:string,signal?:AbortSignal){const v=await call(scope,group(gid)+'/featured-posts','GET',undefined,signal);if(!record(v)||v.groupId!==gid||!Array.isArray(v.items)||v.items.length>15||!v.items.every(postRow)||v.items.some(p=>p.groupId!==gid||p.status!=='APPROVED'||!p.controls)||new Set(v.items.map(p=>p.id)).size!==v.items.length||!Array.isArray(v.pinnedIds)||v.pinnedIds.length>5||!v.pinnedIds.every(isId)||!Array.isArray(v.featuredIds)||v.featuredIds.length>10||!v.featuredIds.every(isId))return bad();const items=v.items as GroupPost[],pinnedIds=v.pinnedIds as string[],featuredIds=v.featuredIds as string[];if(new Set(pinnedIds).size!==pinnedIds.length||new Set(featuredIds).size!==featuredIds.length||pinnedIds.some(x=>!items.some(p=>p.id===x&&p.controls?.pinned))||featuredIds.some(x=>!items.some(p=>p.id===x&&p.controls?.featured))||items.some(p=>!pinnedIds.includes(p.id)&&!featuredIds.includes(p.id)))return bad();return {items,pinnedIds,featuredIds};},
 async setControl(scope:string,gid:string,pid:string,key:'pinned'|'featured'|'commentsLocked',value:boolean,expected:boolean){const v=await call(scope,post(gid,pid)+'/controls','PATCH',{key,value,expected});if(!record(v)||v.groupId!==gid||v.postId!==pid||!controls(v.controls)||v.controls[key]!==value)return bad();},
 async postDetail(scope:string,gid:string,pid:string,signal?:AbortSignal){return matchingPost(await call(scope,post(gid,pid),'GET',undefined,signal),gid,pid);},
 async createPost(scope:string,gid:string,input:GroupPostInput){return matchingPost(await call(scope,group(gid)+'/posts','POST',input),gid);},
 async updatePost(scope:string,gid:string,pid:string,input:Partial<GroupPostInput>){return matchingPost(await call(scope,post(gid,pid),'PATCH',input),gid,pid);},
 async deletePost(scope:string,gid:string,pid:string){await noContent(scope,post(gid,pid),'DELETE');},
 async uploadMedia(scope:string,file:File){scopeCheck(scope);const mid=await workspaceApi.uploadPostImage(scope,file);scopeCheck(scope);return mid;},
 async image(scope:string,gid:string,pid:string,mid:string,signal?:AbortSignal){const v=await call(scope,post(gid,pid)+'/media/'+id(mid),'GET',undefined,signal);if(!record(v)||(v.mimeType!=='image/jpeg'&&v.mimeType!=='image/png')||!text(v.imageBase64)||v.imageBase64.length>12_000_000||!(/^[A-Za-z0-9+/]+={0,2}$/).test(v.imageBase64))return bad();return `data:${v.mimeType};base64,${v.imageBase64}`;},
 async video(scope:string,gid:string,pid:string,mid:string,signal?:AbortSignal){const v=await binary(scope,post(gid,pid)+'/media/'+id(mid)+'/video','GET',signal);if(!v)return bad();return v;},
 async comments(scope:string,gid:string,pid:string,parentId:string|null=null,cursor:string|null=null,signal?:AbortSignal){const r=page(await call(scope,post(gid,pid)+'/comments'+(parentId===null?'':`/${id(parentId)}/replies`)+query(cursor),'GET',undefined,signal),comment,cursor);if(r.items.some(c=>c.postId!==pid||c.parentId!==parentId))return bad();return r;},
 async addComment(scope:string,gid:string,pid:string,content:string,parentId:string|null=null){const r=matchingComment(await call(scope,post(gid,pid)+'/comments','POST',{content,parentId:parentId===null?null:id(parentId)}),pid);if(r.parentId!==parentId)return bad();return r;},
 async editComment(scope:string,gid:string,pid:string,cid:string,content:string){return matchingComment(await call(scope,post(gid,pid)+'/comments/'+id(cid),'PATCH',{content}),pid,cid);},
 async deleteComment(scope:string,gid:string,pid:string,cid:string){await noContent(scope,post(gid,pid)+'/comments/'+id(cid),'DELETE');},
 async interactions(scope:string,gid:string,pid:string,signal?:AbortSignal){return checked(await call(scope,post(gid,pid)+'/interactions','GET',undefined,signal),interactions);},
 async toggle(scope:string,gid:string,pid:string,kind:'like'|'save',active:boolean){const path=post(gid,pid)+'/'+kind;if(active)await binary(scope,path,'PUT');else await noContent(scope,path,'DELETE');},
 async members(scope:string,gid:string,cursor:string|null=null,signal?:AbortSignal,filters:GroupMemberFilters={}){
   const p=new URLSearchParams(query(cursor).slice(1));
   const q=filters.q?.trim();
   if(q){if(q.length>200||q.includes(String.fromCharCode(0))||/[\uD800-\uDFFF]/u.test(q))return bad();p.set('q',q);}
   if(filters.role!==undefined){if(!['OWNER','ADMIN','MODERATOR','MEMBER'].includes(filters.role))return bad();p.set('role',filters.role);}
   const result=page(await call(scope,group(gid)+'/members?'+p,'GET',undefined,signal),member,cursor);
   if(result.items.some(m=>(filters.role!==undefined&&m.role!==filters.role)||(q!==undefined&&q!==''&&(/^[0-9]+$/.test(q)?m.userId!==q:m.identity==null))))return bad();
   return result;
 },
 async rules(scope:string,gid:string,signal?:AbortSignal):Promise<GroupRule[]>{const v=await call(scope,group(gid)+'/rules','GET',undefined,signal);if(!Array.isArray(v)||v.length>100||!v.every(rule)||new Set(v.map(r=>r.id)).size!==v.length)return bad();return v;},
};
