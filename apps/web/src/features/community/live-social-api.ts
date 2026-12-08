import type { CommunityCommentDto } from '@community-connect/api-contracts';
import { request, isId, type SessionScope } from './workspace-api';
import { createInvalidResponseError } from '../../services/api-error';

export type LiveComment = CommunityCommentDto & {canEdit?:boolean;canManage?:boolean;canReport?:boolean};
export type InteractionState = {likeCount:number;shareCount:number;rootCommentCount:number;totalCommentCount:number;liked:boolean;saved:boolean;shared:boolean};
function record(v:unknown):v is Record<string,unknown>{return typeof v==='object'&&v!==null&&!Array.isArray(v);}
function validCount(v:unknown):v is number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;}
function pathId(v:string){if(!isId(v))throw createInvalidResponseError();return v;}
function comment(v:unknown):v is LiveComment{return record(v)&&isId(v.id)&&isId(v.postId)&&(v.parentId===null||isId(v.parentId))&&typeof v.content==='string'&&typeof v.createdAt==='string'&&(v.author===null||(record(v.author)&&(v.author.displayName===null||typeof v.author.displayName==='string')));}
export const liveSocialApi={
  async state(scope:string,postId:string,signal?:AbortSignal):Promise<InteractionState>{const v=await request(`/posts/${pathId(postId)}/interactions`,scope,'GET',undefined,signal);if(!record(v)||!validCount(v.likeCount)||!validCount(v.shareCount)||!validCount(v.rootCommentCount)||typeof v.liked!=='boolean'||typeof v.saved!=='boolean'||typeof v.shared!=='boolean')throw createInvalidResponseError();return {likeCount:v.likeCount,shareCount:v.shareCount,rootCommentCount:v.rootCommentCount,totalCommentCount:validCount(v.totalCommentCount)?v.totalCommentCount:v.rootCommentCount,liked:v.liked,saved:v.saved,shared:v.shared};},
  async toggle(scope:string,postId:string,kind:'likes'|'saves',active:boolean){const v=await request(`/posts/${pathId(postId)}/${kind}`,scope,active?'POST':'DELETE');if(v!==undefined)throw createInvalidResponseError();},
  async share(scope:string,postId:string){const v=await request(`/posts/${pathId(postId)}/shares`,scope,'POST',{});if(v!==undefined)throw createInvalidResponseError();},
  async report(scope:string,postId:string,reason:string){const v=await request('/reports',scope,'POST',{target:{kind:'POST',postId:pathId(postId)},reason});if(v!==undefined)throw createInvalidResponseError();},
  async reportComment(scope:string,commentId:string,reason:string){await request("/reports",scope,"POST",{target:{kind:"COMMENT",commentId:pathId(commentId)},reason});},
  async editComment(scope:string,postId:string,id:string,content:string){await request(`/posts/${pathId(postId)}/comments/${pathId(id)}`,scope,"PATCH",{content});},
  async deleteComment(scope:string,postId:string,id:string){await request(`/posts/${pathId(postId)}/comments/${pathId(id)}`,scope,"DELETE");},
  async manageComment(scope:string,postId:string,id:string,action:"HIDE"|"DELETE",reason:string){await request(`/posts/${pathId(postId)}/comments/${pathId(id)}/manage`,scope,"POST",{action,reason});},
  async comments(scope:SessionScope,postId:string,parentId:string|null=null,cursor:string|null=null,signal?:AbortSignal){const base=`/posts/${pathId(postId)}/comments`;const q=new URLSearchParams({limit:'20'});if(cursor)q.set('cursor',pathId(cursor));const v=await request(`${base}${parentId?`/${pathId(parentId)}/replies`:''}?${q}`,scope,'GET',undefined,signal);if(!record(v)||!Array.isArray(v.items)||!v.items.every(comment)||!v.items.every(c=>c.postId===postId&&c.parentId===parentId)||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();return {items:v.items,nextCursor:v.nextCursor};},
  async addComment(scope:string,postId:string,content:string,parentId:string|null=null){const base=`/posts/${pathId(postId)}/comments`;const v=await request(`${base}${parentId?`/${pathId(parentId)}/replies`:''}`,scope,'POST',{content});if(!comment(v)||v.postId!==postId||v.parentId!==parentId)throw createInvalidResponseError();return v;}
};
