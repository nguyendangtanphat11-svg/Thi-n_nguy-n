import type {
  CommunityCreatePostRequestDto, CommunityUpdatePostRequestDto,
  CommunityPostDto, CommunityOwnPostDto, CommunityPostCategoryDto,
  CommunityPageResponseDto, CommunityModerationReviewRequestDto,
  CommunityModerationReviewResponseDto, CommunityModerationDecisionRequestDto,
  CommunityModerationDecisionResponseDto,
} from '@community-connect/api-contracts';
import { sessionManager } from '../auth/session-manager';
import { createHttpError, createNetworkError, createInvalidResponseError, ApiError } from '../../services/api-error';
import { BackgroundReadGate, isBackgroundRead } from './background-read-gate';

export type SessionScope = string | null;
export function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value) && BigInt(value) <= 18446744073709551615n;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function category(value: unknown): value is CommunityPostCategoryDto {
  return record(value) && isId(value.id) && typeof value.name === 'string' && (value.description === null || typeof value.description === 'string');
}
function basePost(value: unknown): value is Omit<CommunityPostDto, "sharedPost"> {
  return record(value) && isId(value.id) && category(value.category) && typeof value.title === 'string' && typeof value.content === 'string' && typeof value.createdAt === 'string' && typeof value.updatedAt === 'string' && Array.isArray(value.media) && value.media.every(m=>record(m)&&Number.isSafeInteger(m.sortOrder)&&record(m.media)&&isId(m.media.id)&&(m.media.mimeType==='image/jpeg'||m.media.mimeType==='image/png'||m.media.mimeType==='video/mp4')&&typeof m.media.fileSize==='string') && (value.author === null || (record(value.author) && (value.author.displayName === null || typeof value.author.displayName === 'string')));
}
function post(value: unknown): value is CommunityPostDto {
  if (!record(value) || !basePost(value)) return false;
  const shared: unknown = (value as Record<string, unknown>).sharedPost;
  if (shared === undefined) return true;
  if (!record(shared)) return false;
  if (shared.state === 'UNAVAILABLE') return Object.keys(shared).length === 1;
  if (shared.state !== 'AVAILABLE' || !record(shared.post) || 'sharedPost' in shared.post ||
      !basePost(shared.post) || shared.post.id === value.id) return false;
  const author = shared.post.author;
  return author === null || isId(author.userId);
}
function ownPost(value: unknown): value is CommunityOwnPostDto {
  return post(value) && typeof (value as CommunityOwnPostDto).status === 'string';
}
function page<T>(value: unknown, check: (value: unknown) => value is T): CommunityPageResponseDto<T> {
  if (!record(value) || !Array.isArray(value.items) || !value.items.every(check) || !(value.nextCursor === null || typeof value.nextCursor === 'string')) throw createInvalidResponseError();
  return { items: value.items, nextCursor: value.nextCursor };
}
function checked<T>(value: unknown, check: (value: unknown) => value is T): T {
  if (!check(value)) throw createInvalidResponseError();
  return value;
}
function requireScope(scope: SessionScope): void {
  const auth = sessionManager.getSnapshot().auth;
  if (scope !== null ? auth.status !== 'authenticated' || auth.sessionId !== scope : auth.status !== 'guest') {
    throw new ApiError({status: 401, code: 'SESSION_CHANGED', message: 'Phiên đăng nhập đã thay đổi. Vui lòng mở lại trang.'});
  }
}
const backgroundReadGate = new BackgroundReadGate();
const observedScope = sessionManager.getSnapshot().auth;
let observedIdentity = observedScope.status === 'authenticated' ? `${observedScope.userId}:${observedScope.sessionId}` : observedScope.status;
sessionManager.subscribe(() => {
  const auth = sessionManager.getSnapshot().auth;
  const identity = auth.status === 'authenticated' ? `${auth.userId}:${auth.sessionId}` : auth.status;
  if (identity !== observedIdentity) { observedIdentity = identity; backgroundReadGate.reset(); }
});

export async function request(path: string, scope: SessionScope, method: 'GET'|'POST'|'PUT'|'PATCH'|'DELETE' = 'GET', body?: object, signal?: AbortSignal): Promise<unknown> {
  requireScope(scope);
  // Never deduplicate mutations, body-bearing or independently abortable calls.
  if (scope !== null && method === 'GET' && body === undefined && signal === undefined && isBackgroundRead(path)) {
    try {
      const value = await backgroundReadGate.run(scope, path, () => requestOnce(path, scope));
      requireScope(scope);
      return value;
    } catch (error) { requireScope(scope); throw error; }
  }
  return requestOnce(path, scope, method, body, signal);
}

async function requestOnce(path: string, scope: SessionScope, method: 'GET'|'POST'|'PUT'|'PATCH'|'DELETE' = 'GET', body?: object, signal?: AbortSignal): Promise<unknown> {
  requireScope(scope);
  const headers = new Headers({Accept:'application/json'});
  if (scope !== null) headers.set('Authorization', `Bearer ${await sessionManager.getAccessToken()}`);
  requireScope(scope);
  if (body !== undefined && !(body instanceof FormData)) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {method, headers, credentials:'omit', mode:'same-origin', cache:'no-store', redirect:'error', referrerPolicy:'strict-origin', ...(body !== undefined ? {body:body instanceof FormData?body:JSON.stringify(body)} : {}), ...(signal ? {signal} : {})});
  } catch (error) {
    if (signal?.aborted) throw error;
    throw createNetworkError();
  }
  requireScope(scope);
  if (!response.ok) throw await createHttpError(response);
  const relationshipChanged = (method === 'POST' || method === 'DELETE') && /^\/users\/[1-9][0-9]{0,19}\/block$/.test(path);
  if (response.status === 204) {
    if (relationshipChanged) window.dispatchEvent(new Event('community-relationship-updated'));
    return undefined;
  }
  if (response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw createInvalidResponseError();
  const result: unknown = await response.json().catch(() => { throw createInvalidResponseError(); });
  requireScope(scope);
  if (relationshipChanged) window.dispatchEvent(new Event('community-relationship-updated'));
  return result;
}
const query = (cursor?: string | null, categoryId?: string) => {
  const params = new URLSearchParams({limit:'20'});
  if (cursor) params.set('cursor', cursor);
  if (categoryId) params.set('categoryId', categoryId);
  return `?${params}`;
};
function review(value: unknown): value is CommunityModerationReviewResponseDto {
  if (!record(value) || !isId(value.id) || typeof value.status !== 'string' || typeof value.expiresAt !== 'string' || !Number.isFinite(Date.parse(value.expiresAt)) || typeof value.snapshotToken !== 'string' || !/^[0-9a-f]{64}$/.test(value.snapshotToken) || !Array.isArray(value.allowedDecisions) || !value.allowedDecisions.every(d => ['APPROVE','REJECT','HIDE'].includes(d)) || !record(value.content) || value.kind !== value.content.kind) return false;
  const c = value.content;
  if (c.kind === 'POST') return typeof c.title === 'string' && typeof c.content === 'string' && Array.isArray(c.mediaIds) && c.mediaIds.every(isId) && typeof c.mediaReady === 'boolean';
  if (c.kind === 'COMMENT') return typeof c.content === 'string' && typeof c.postTitle === 'string' && isId(c.postId) && Array.isArray(c.ancestors) && c.ancestors.every(a => record(a) && isId(a.id) && typeof a.content === 'string');
  return c.kind === 'MEDIA' && (c.mimeType === 'image/png' || c.mimeType === 'image/jpeg') && typeof c.imageBase64 === 'string' && c.imageBase64.length <= 12_000_000 && /^[A-Za-z0-9+/]+={0,2}$/.test(c.imageBase64);
}
export type QueuePost={id:string;title:string;createdAt:string};
function queuePost(v:unknown):v is QueuePost {return record(v)&&isId(v.id)&&typeof v.title==='string'&&typeof v.createdAt==='string';}
export const workspaceApi = {
  searchPosts: async(scope:SessionScope,q:string,cursor?:string|null,signal?:AbortSignal)=>{
    const params=new URLSearchParams({kind:'POST',q,limit:'20'});if(cursor)params.set('cursor',cursor);
    const result=await request('/search?'+params,scope,'GET',undefined,signal);
    if(!record(result)||!Array.isArray(result.items)||!result.items.every(x=>record(x)&&x.kind==='POST'&&post(x.post))||!(result.nextCursor===null||isId(result.nextCursor)))throw createInvalidResponseError();
    return {items:result.items.map(x=>x.post as CommunityPostDto),nextCursor:result.nextCursor};
  },
  searchUsers: async(scope:SessionScope,q:string,cursor?:string|null,signal?:AbortSignal)=>{
    const params=new URLSearchParams({kind:'USER',q,limit:'20'});if(cursor)params.set('cursor',cursor);
    const result=await request('/search?'+params,scope,'GET',undefined,signal);
    if(!record(result)||!Array.isArray(result.items)||!result.items.every(x=>record(x)&&x.kind==='USER'&&record(x.user)&&isId(x.user.userId)&&(x.user.displayName===null||typeof x.user.displayName==='string'))||!(result.nextCursor===null||isId(result.nextCursor)))throw createInvalidResponseError();
    return {items:result.items.map(x=>({userId:x.user.userId as string,displayName:x.user.displayName as string|null})),nextCursor:result.nextCursor};
  },
  queue: async (scope:string,cursor?:string|null,signal?:AbortSignal) => page(await request('/moderation/queue'+(cursor?'?cursor='+encodeURIComponent(cursor):''),scope,'GET',undefined,signal),queuePost),
  uploadPostImage: async(scope:string,file:File)=>{
    const body=new FormData();body.append('file',file,file.name);
    const result=await request('/media/upload/POST',scope,'POST',body);
    if(!record(result)||!isId(result.mediaId))throw createInvalidResponseError();
    return result.mediaId;
  },
  postImage: async(scope:SessionScope,postId:string,mediaId:string,signal?:AbortSignal)=>{
    if(!isId(postId)||!isId(mediaId))throw createInvalidResponseError();
    const result=await request(`/posts/${postId}/media/${mediaId}`,scope,'GET',undefined,signal);
    if(!record(result)||(result.mimeType!=='image/jpeg'&&result.mimeType!=='image/png')||typeof result.imageBase64!=='string'||result.imageBase64.length>12_000_000||!(/^[A-Za-z0-9+/]+={0,2}$/.test(result.imageBase64)))throw createInvalidResponseError();
    return `data:${result.mimeType};base64,${result.imageBase64}`;
  },
  categories: async (scope:SessionScope, signal?:AbortSignal) => page(await request('/post-categories?limit=100',scope,'GET',undefined,signal),category),
  detail: async (scope:SessionScope,id:string,signal?:AbortSignal) => checked(await request(`/posts/${id}`,scope,'GET',undefined,signal),post),
  followingFeed: async (scope:string, cursor?:string|null, categoryId?:string, signal?:AbortSignal) => page(await request(`/me/feed/following${query(cursor,categoryId)}`,scope,'GET',undefined,signal),post),
  feed: async (scope:SessionScope, cursor?:string|null, categoryId?:string, signal?:AbortSignal) => page(await request(`/posts${query(cursor,categoryId)}`,scope,'GET',undefined,signal),post),
  memberPosts: async (scope:string, userId:string, cursor?:string|null, signal?:AbortSignal) => {
    if (!isId(userId)) throw createInvalidResponseError();
    const result=page(await request(`/users/${userId}/posts${query(cursor)}`,scope,'GET',undefined,signal),post);
    if (result.items.some(p=>p.author?.userId!==userId) || !(result.nextCursor===null||isId(result.nextCursor))) throw createInvalidResponseError();
    return result;
  },
  ownGallery: async (scope:string, cursor?:string|null, signal?:AbortSignal) => {
    const result=page(await request(`/me/gallery/posts${query(cursor)}`,scope,'GET',undefined,signal),post);
    if (!(result.nextCursor===null||isId(result.nextCursor))) throw createInvalidResponseError();
    return result;
  },
  own: async (scope:string, cursor?:string|null, categoryId?:string, signal?:AbortSignal) => page(await request(`/me/posts${query(cursor,categoryId)}`,scope,'GET',undefined,signal),ownPost),
  saved: async (scope:string, cursor?:string|null, signal?:AbortSignal) => page(await request(`/me/saved-posts${query(cursor)}`,scope,'GET',undefined,signal),post),
  create: async (scope:string, body:CommunityCreatePostRequestDto) => checked(await request('/posts',scope,'POST',body),ownPost),
  update: async (scope:string,id:string,body:CommunityUpdatePostRequestDto) => checked(await request(`/me/posts/${id}`,scope,'PATCH',body),ownPost),
  remove: async (scope:string,id:string) => { if (await request(`/me/posts/${id}`,scope,'DELETE') !== undefined) throw createInvalidResponseError(); },
  review: async (scope:string,body:CommunityModerationReviewRequestDto) => {
    const r = checked(await request('/moderation/reviews',scope,'POST',body),review);
    if (r.id !== body.id || r.kind !== body.kind) throw createInvalidResponseError();
    return r;
  },
  decide: async (scope:string,body:CommunityModerationDecisionRequestDto) => {
    const r = await request('/moderation/decisions',scope,'POST',body);
    if (!record(r) || r.id !== body.id || r.kind !== body.kind || typeof r.previousStatus !== 'string' || !['APPROVED','REJECTED','HIDDEN'].includes(String(r.status))) throw createInvalidResponseError();
    return r as unknown as CommunityModerationDecisionResponseDto;
  },
};

export async function loadPostVideo(scope:SessionScope,postId:string,mediaId:string,admin=false,signal?:AbortSignal):Promise<Blob>{
 if(!isId(postId)||!isId(mediaId)||admin&&scope===null)throw createInvalidResponseError();requireScope(scope);
 const headers=new Headers({Accept:'video/mp4'});if(scope!==null)headers.set('Authorization',`Bearer ${await sessionManager.getAccessToken()}`);requireScope(scope);
 let response:Response;try{response=await fetch(`/api/v1${admin?'/moderation':''}/posts/${postId}/media/${mediaId}/video`,{method:'GET',headers,credentials:'omit',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'strict-origin',...(signal?{signal}:{})});}catch(e){if(signal?.aborted)throw e;throw createNetworkError();}
 requireScope(scope);if(!response.ok)throw await createHttpError(response);const size=Number(response.headers.get('content-length'));if(response.headers.get('content-type')?.split(';')[0]!=='video/mp4'||!Number.isSafeInteger(size)||size<1||size>100*1024*1024){await response.body?.cancel();throw createInvalidResponseError();}
 const blob=await response.blob();requireScope(scope);if(blob.size!==size)throw createInvalidResponseError();return blob;
}
