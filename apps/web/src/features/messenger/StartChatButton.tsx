import {navigate} from '../../routes/use-location';
import {floatingChat} from './floating-chat-store';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {sessionManager} from '../auth/session-manager';
import {CommunityUiIcon} from '../community/CommunityUiIcon';
import {MESSENGER_ENABLED,messengerApi} from './messenger-api';
import {getApiErrorMessage} from '../../services/api-error';
export function StartChatButton({scope,userId,disabled=false}:{scope:string;userId:string;disabled?:boolean}){
 const auth=useSyncExternalStore(sessionManager.subscribe,sessionManager.getSnapshot).auth;
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>{setBusy(false);setError('');return()=>{pending.current?.abort();pending.current=null;};},[scope,userId]);
 if(!MESSENGER_ENABLED||auth.status!=='authenticated'||auth.sessionId!==scope||auth.userId===userId||auth.roles.includes('ADMIN')||!auth.permissions.includes('message.use'))return null;
 async function start(){if(pending.current||disabled)return;const controller=new AbortController();pending.current=controller;setBusy(true);setError('');try{const c=await messengerApi.start(scope,userId,controller.signal);const fresh=sessionManager.getSnapshot().auth;if(!controller.signal.aborted&&fresh.status==='authenticated'&&fresh.sessionId===scope&&fresh.permissions.includes('message.use')&&!fresh.roles.includes('ADMIN')){if(window.location.pathname.startsWith('/messages')||window.matchMedia('(max-width: 640px)').matches||!floatingChat.open(scope,c.conversationId))navigate('/messages/'+c.conversationId);}}catch(e){if(!controller.signal.aborted)setError(getApiErrorMessage(e));}finally{if(pending.current===controller){pending.current=null;setBusy(false);}}}
 return <div className="ccmsg-start-action"><button className="ccfr-btn ccfr-primary" type="button" disabled={busy||disabled} onClick={()=>void start()}><CommunityUiIcon name="chat_bubble"/>{busy?'Đang mở…':'Nhắn tin'}</button>{error&&<small role="alert">{error}</small>}</div>;
}
