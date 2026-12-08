import {isId,request} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
export type Reaction = 'LIKE'|'LOVE'|'HAHA'|'WOW'|'SAD'|'ANGRY';
export const reactions: Record<Reaction,string>={LIKE:"👍",LOVE:"❤️",HAHA:"😂",WOW:"😮",SAD:"😢",ANGRY:"😠"};
export type SocialAction={action:"REPLY";content:string}|{action:"REACT";reaction:Reaction|null}|{action:"HIDE"}|{action:"FORWARD";targetConversationId:string};
export interface ChatMessage {id:string;conversationId:string;senderId:string;isMine:boolean;type:'TEXT'|'MEDIA';attachment?:ChatAttachment|null;content:string|null;createdAt:string;editedAt:string|null;deletedAt:string|null;replyPreview?:string|null;myReaction?:Reaction|null;peerReaction?:Reaction|null}
export interface ChatAttachment {mediaId:string;name:string;mimeType:string;size:string}
export const MEDIA_MAX=20*1024*1024;
export const ATTACHMENT_MIMES=['image/jpeg','image/png','video/mp4','application/pdf'];
export interface ChatHistory {items:ChatMessage[];nextCursor:string|null}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const date=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v));
export function normalizeText(value:string):string|null {const s=value.trim();if(!s||[...s].length>4000||/[\u0000\uD800-\uDFFF]/u.test(s))return null;return s;}
export function parseMessage(v:unknown,id:string):ChatMessage {
 if(!record(v)||!isId(v.id)||v.conversationId!==id||!isId(v.senderId)||typeof v.isMine!=='boolean'||(v.type!=='TEXT'&&v.type!=='MEDIA')||!date(v.createdAt)||!(v.editedAt===null||date(v.editedAt))||!(v.deletedAt===null||date(v.deletedAt))||(v.deletedAt!==null||v.type==='MEDIA'?v.content!==null:typeof v.content!=='string'||normalizeText(v.content)===null))throw createInvalidResponseError();
 if(v.type==='MEDIA'){const a=v.attachment;if(a!==null&&(!record(a)||!isId(a.mediaId)||typeof a.name!=='string'||!a.name||[...a.name].length>255||typeof a.mimeType!=='string'||!ATTACHMENT_MIMES.includes(a.mimeType)||!isId(a.size)||BigInt(a.size)>BigInt(MEDIA_MAX)))throw createInvalidResponseError();if(v.deletedAt!==null&&a!==null)throw createInvalidResponseError();}else if(v.attachment!==undefined)throw createInvalidResponseError();
 if(v.replyPreview!==undefined&&v.replyPreview!==null&&(typeof v.replyPreview!=='string'||[...v.replyPreview].length>180))throw createInvalidResponseError();
 for(const r of [v.myReaction,v.peerReaction])if(r!==undefined&&r!==null&&(typeof r!=='string'||!Object.prototype.hasOwnProperty.call(reactions,r)))throw createInvalidResponseError();
 if(v.deletedAt!==null&&(v.replyPreview!=null||v.myReaction!=null||v.peerReaction!=null))throw createInvalidResponseError();
 return v as unknown as ChatMessage;
}
export function parseHistory(v:unknown,id:string,cursor:string|null):ChatHistory {
 if(!record(v)||!Array.isArray(v.items)||v.items.length>30||!(v.nextCursor===null||isId(v.nextCursor)))throw createInvalidResponseError();
 const items=v.items.map(m=>parseMessage(m,id));let before=cursor;
 for(const m of items){if(before!==null&&BigInt(m.id)>=BigInt(before))throw createInvalidResponseError();before=m.id;}
 if(v.nextCursor!==null&&(items.length!==30||v.nextCursor!==items.at(-1)?.id))throw createInvalidResponseError();
 return {items,nextCursor:v.nextCursor};
}
function endpoint(id:string){if(!isId(id))throw createInvalidResponseError();return '/messenger/conversations/'+id+'/messages';}
export const messageApi={
 async upload(scope:string,id:string,file:File,signal:AbortSignal){if(!ATTACHMENT_MIMES.includes(file.type)||file.size<1||file.size>MEDIA_MAX)throw createInvalidResponseError();const form=new FormData();form.append('file',file,file.name);const m=parseMessage(await request(endpoint(id).replace(/\/messages$/,'/attachments'),scope,'POST',form,signal),id);if(!m.isMine||m.type!=='MEDIA'||m.deletedAt!==null||!m.attachment)throw createInvalidResponseError();return m;},
 async history(scope:string,id:string,cursor:string|null,signal:AbortSignal){const q=new URLSearchParams({limit:'30'});if(cursor!==null){if(!isId(cursor))throw createInvalidResponseError();q.set('cursor',cursor);}return parseHistory(await request(endpoint(id)+'?'+q,scope,'GET',undefined,signal),id,cursor);},
 async send(scope:string,id:string,content:string,signal:AbortSignal){const text=normalizeText(content);if(text===null)throw createInvalidResponseError();const m=parseMessage(await request(endpoint(id),scope,'POST',{content:text},signal),id);if(!m.isMine||m.type!=='TEXT'||m.deletedAt!==null||m.content!==text)throw createInvalidResponseError();return m;},
 async social(scope:string,id:string,messageId:string,body:SocialAction,signal:AbortSignal){
  if(!isId(messageId))throw createInvalidResponseError();
  if(body.action==='FORWARD'&&!isId(body.targetConversationId))throw createInvalidResponseError();
  if(body.action==='REPLY'){const content=normalizeText(body.content);if(content===null)throw createInvalidResponseError();body={action:'REPLY',content};}
  const v=await request(endpoint(id)+'/'+messageId+'/social',scope,'POST',body,signal);
  if(!record(v)||v.action!==body.action||v.messageId!==messageId)throw createInvalidResponseError();
  if(body.action==='REACT'||body.action==='HIDE'){if(v.message!==null)throw createInvalidResponseError();return null;}
  const m=parseMessage(v.message,body.action==='FORWARD'?body.targetConversationId:id);
  if(!m.isMine||m.deletedAt!==null||(body.action==='REPLY'&&m.content!==body.content))throw createInvalidResponseError();return m;
 },
 async change(scope:string,id:string,messageId:string,action:'EDIT'|'RECALL',expectedEditedAt:string|null,content:string|undefined,signal:AbortSignal){if(!isId(messageId))throw createInvalidResponseError();const text=action==='EDIT'?normalizeText(content??''):null;if(action==='EDIT'&&text===null)throw createInvalidResponseError();const m=parseMessage(await request(endpoint(id)+'/'+messageId+'/actions',scope,'POST',{action,expectedEditedAt,...(action==='EDIT'?{content:text}:{})},signal),id);if(!m.isMine||m.id!==messageId||(action==='RECALL'?m.deletedAt===null:m.deletedAt!==null||m.content!==text))throw createInvalidResponseError();return m;},
};
