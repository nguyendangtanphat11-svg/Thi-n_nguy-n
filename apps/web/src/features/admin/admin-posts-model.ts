export const postStatuses=['APPROVED','PENDING','HIDDEN','REJECTED'] as const;
export type PostStatus=typeof postStatuses[number];
export type PostAction='EDIT'|'HIDE'|'DELETE'|'REQUEUE';
export type ManagedPost={id:string;title:string;content:string;author:string|null;status:PostStatus;createdAt:string;updatedAt:string;mediaIds:string[];category:{id:string;name:string}};
export type PostPage={items:ManagedPost[];nextCursor:string|null};
export function validId(v:unknown):v is string{return typeof v==='string'&&/^[1-9][0-9]{0,19}$/.test(v)&&BigInt(v)<=18446744073709551615n;}
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v);}
export function validPost(v:unknown):v is ManagedPost {
 return record(v)&&validId(v.id)&&typeof v.title==='string'&&typeof v.content==='string'&&(v.author===null||typeof v.author==='string')&&postStatuses.some(s=>s===v.status)&&typeof v.createdAt==='string'&&Number.isFinite(Date.parse(v.createdAt))&&typeof v.updatedAt==='string'&&Number.isFinite(Date.parse(v.updatedAt))&&Array.isArray(v.mediaIds)&&v.mediaIds.length<=10&&v.mediaIds.every(validId)&&record(v.category)&&validId(v.category.id)&&typeof v.category.name==='string';
}
export function parsePostPage(v:unknown,cursor:string|null,status:PostStatus|'',category:string):PostPage|null{
 if(!record(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(validPost)||!(v.nextCursor===null||validId(v.nextCursor)))return null;
 const items=v.items as ManagedPost[];
 let previous = cursor;
 for (const post of items) {
   if ((status && post.status !== status) || (category && post.category.id !== category)) return null;
   if (previous !== null && BigInt(post.id) >= BigInt(previous)) return null;
   previous = post.id;
 }
 if(v.nextCursor!==null&&(items.length!==20||v.nextCursor!==items.at(-1)?.id))return null;
 return {items,nextCursor:v.nextCursor};
}
export function postQuery(q:string,status:PostStatus|'',category:string,cursor:string|null):string{
 const params=new URLSearchParams({limit:'20'});if(q.trim())params.set('q',q.trim());if(status)params.set('status',status);if(category)params.set('categoryId',category);if(cursor)params.set('cursor',cursor);return params.toString();
}
export function validActionReply(v:unknown,p:ManagedPost,action:PostAction):boolean{
 return record(v)&&v.id===p.id&&v.status===(action==='DELETE'?'DELETED':action==='REQUEUE'?'PENDING':action==='HIDE'?'HIDDEN':p.status);
}
