import {useEffect,useRef,useState} from 'react';
import {request,isId} from '../../features/community/workspace-api';
import {MESSENGER_ENABLED,messengerApi} from '../../features/messenger/messenger-api';
import {REQUESTS_ENABLED,requestApi} from '../../features/messenger/request-api';
import {sessionManager} from '../../features/auth/session-manager';
import {floatingChat} from '../../features/messenger/floating-chat-store';
import {navigate} from '../../routes/use-location';
import {getApiErrorMessage} from '../../services/api-error';
function showConversation(scope:string,id:string){
 if(window.matchMedia('(max-width: 767px)').matches)navigate('/messages/'+id);
 else floatingChat.open(scope,id);
}
async function lookupContact(scope:string,kind:'support'|'resource',id:string,signal:AbortSignal){
 const raw=await request((kind==='support'?'/support/pledges/':'/resource-requests/')+id+'/contact',scope,'GET',undefined,signal);
 if(!raw||typeof raw!=='object'||!('peerUserId' in raw)||!isId(raw.peerUserId)||!('mode' in raw)||(raw.mode!=='DIRECT'&&raw.mode!=='REQUEST'))throw new Error('Không xác nhận được người trao đổi.');
 return {peerUserId:raw.peerUserId,mode:raw.mode};
}
export async function openDirectAidChat(scope:string,kind:'support'|'resource',id:string,signal:AbortSignal){
 if(!MESSENGER_ENABLED)return;
 const contact=await lookupContact(scope,kind,id,signal);
 if(contact.mode!=='DIRECT'||signal.aborted)return;
 const chat=await messengerApi.start(scope,contact.peerUserId,signal);
 const auth=sessionManager.getSnapshot().auth;
 if(!signal.aborted&&auth.status==='authenticated'&&auth.sessionId===scope)showConversation(scope,chat.conversationId);
}
export function AidContactButton({scope,kind,id}:{scope:string;kind:'support'|'resource';id:string}){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');const pending=useRef<AbortController|null>(null);
 useEffect(()=>{setBusy(false);setNotice('');return()=>{pending.current?.abort();pending.current=null;};},[scope,kind,id]);
 if(!MESSENGER_ENABLED||!isId(id))return null;
 async function open(){
  if(pending.current)return;const c=new AbortController();pending.current=c;setBusy(true);setNotice('');
  const current=()=>{const a=sessionManager.getSnapshot().auth;return !c.signal.aborted&&a.status==='authenticated'&&a.sessionId===scope&&a.permissions.includes('message.use')&&!a.roles.includes('ADMIN');};
  try{
   if(!current())return;
   const raw=await lookupContact(scope,kind,id,c.signal);
   if(!current())return;
   if(raw.mode==='DIRECT'){const chat=await messengerApi.start(scope,raw.peerUserId,c.signal);if(current())showConversation(scope,chat.conversationId);return;}
   if(!REQUESTS_ENABLED){setNotice('Hai bên chưa kết bạn. Lời mời nhắn tin chưa được bật.');return;}
   if(!window.confirm('Gửi lời mời trò chuyện? Chỉ có thể nhắn tin khi người nhận đồng ý.'))return;
   const result=await requestApi.send(scope,raw.peerUserId,c.signal);
   if(!current())return;
   if(result.state==='ACCEPTED')showConversation(scope,result.conversationId);
   else setNotice(result.state==='INCOMING'?'Bạn có lời mời đến. Mở Messenger để xác nhận.':'Đã gửi lời mời. Chờ người nhận chấp nhận trong Messenger.');
  }catch(e){if(current())setNotice(getApiErrorMessage(e));}finally{if(pending.current===c){pending.current=null;setBusy(false);}}
 }
 return <div className="ccma-contact"><button type="button" className="ccw-button ccw-primary" disabled={busy} onClick={()=>void open()}>{busy?'Đang kiểm tra…':'Trao đổi qua Messenger'}</button>{notice&&<p role="status">{notice} <a href="/messages">Mở Messenger</a></p>}</div>;
}
