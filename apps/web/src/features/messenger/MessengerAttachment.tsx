import {useEffect,useRef,useState} from 'react';
import {sessionManager} from '../auth/session-manager';
import {createHttpError,createInvalidResponseError} from '../../services/api-error';
import {isId} from '../community/workspace-api';
import {MEDIA_MAX,ATTACHMENT_MIMES,type ChatMessage,type ChatAttachment} from './message-api';
import './messenger-attachment.css';
export const MEDIA_ENABLED=import.meta.env.VITE_MESSENGER_MEDIA_ENABLED==='true';
function requireScope(scope:string){const a=sessionManager.getSnapshot().auth;if(a.status!=='authenticated'||a.sessionId!==scope)throw createInvalidResponseError();}
export async function loadAttachment(scope:string,cid:string,mid:string,a:ChatAttachment,signal:AbortSignal){
 if(!isId(cid)||!isId(mid)||!isId(a.mediaId)||!isId(a.size)||BigInt(a.size)>BigInt(MEDIA_MAX)||!ATTACHMENT_MIMES.includes(a.mimeType))throw createInvalidResponseError();
 requireScope(scope);const token=await sessionManager.getAccessToken();requireScope(scope);
 const r=await fetch(`/api/v1/messenger/conversations/${cid}/messages/${mid}/attachments/${a.mediaId}`,{method:'GET',headers:{Authorization:`Bearer ${token}`,Accept:a.mimeType},credentials:'omit',mode:'same-origin',cache:'no-store',redirect:'error',signal});
 requireScope(scope);if(!r.ok)throw await createHttpError(r);const size=Number(r.headers.get('content-length'));
 if(size!==Number(a.size)||size<1||size>MEDIA_MAX||r.headers.get('content-type')?.split(';')[0]!==a.mimeType){await r.body?.cancel();throw createInvalidResponseError();}
 // Bound the actual body even if a server sends an incorrect Content-Length.
 const reader=r.body?.getReader();if(!reader)throw createInvalidResponseError();const bytes=new Uint8Array(size);let offset=0;
 try{for(;;){const part=await reader.read();if(part.done)break;if(offset+part.value.length>size)throw createInvalidResponseError();bytes.set(part.value,offset);offset+=part.value.length;}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 if(offset!==size)throw createInvalidResponseError();requireScope(scope);return new Blob([bytes],{type:a.mimeType});
}
export function MessengerAttachment({scope,message}:{scope:string;message:ChatMessage}){
 const a=message.attachment;const [url,setUrl]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');const active=useRef<AbortController|null>(null),objectUrl=useRef('');
 useEffect(()=>()=>{active.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);},[scope,message.id,a?.mediaId]);
 if(!a)return <span>Tệp không khả dụng</span>;
 const file=a;async function load(){if(active.current)return;const controller=new AbortController();active.current=controller;setBusy(true);setError('');try{const blob=await loadAttachment(scope,message.conversationId,message.id,file,controller.signal);if(controller.signal.aborted)return;const next=URL.createObjectURL(blob);if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=next;setUrl(next);}catch{if(!controller.signal.aborted)setError('Không thể tải tệp. Kiểm tra quyền truy cập hoặc thử lại.');}finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setBusy(false);}}}
 return <div className="ccmsg-attachment"><strong>{a.name}</strong><small>{Math.ceil(Number(a.size)/1024)} KB</small>{url&&a.mimeType.startsWith('image/')&&<img src={url} alt={a.name} loading="lazy"/>}{url&&a.mimeType==='video/mp4'&&<video src={url} controls preload="metadata"/>}{url?<a href={url} download={a.name}>Tải xuống</a>:<button type="button" disabled={busy} onClick={()=>void load()}>{busy?'Đang tải…':a.mimeType==='application/pdf'?'Chuẩn bị tải PDF':'Xem tệp'}</button>}{error&&<small role="alert">{error}</small>}</div>;
}
