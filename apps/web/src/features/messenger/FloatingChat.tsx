import {useEffect,useState,useSyncExternalStore,useRef} from 'react';
import {createPortal} from 'react-dom';
import {floatingChat,type FloatingChatState} from './floating-chat-store';
import {MESSENGER_ENABLED,messengerApi,conversationName,type DirectConversation,type InboxPage,inboxPreview} from './messenger-api';
import {MessageThread} from './MessageThread';
import {useMessengerRealtime} from './useMessengerRealtime';
import {AccountAvatar} from '../community/AccountAvatar';
import {CommunityUiIcon} from '../community/CommunityUiIcon';
import type {AuthState} from '../../routes/auth-state';
import './messenger-layout.css';
import './floating-chat.css';
export function FloatingChat({auth,pathname}:{auth:AuthState;pathname:string}){
 const chat=useSyncExternalStore(floatingChat.subscribe,floatingChat.getSnapshot);
 const full=pathname==='/messages'||pathname.startsWith('/messages/');
 useEffect(()=>{if(full&&chat)floatingChat.close(chat.scope,chat.id);},[full,chat]);
 if(full||!MESSENGER_ENABLED||auth.status!=='authenticated'||auth.roles.includes('ADMIN')||!auth.permissions.includes('message.use'))return null;
 const active=!chat||chat.scope!==auth.sessionId?null:chat;
 // Portal avoids clipping and stacking contexts in the full-width workspace.
 return createPortal(active?(active.minimized?<div className="ccmsg-float-min"><button type="button" aria-label="Mở đoạn chat" title="Mở đoạn chat" onClick={()=>floatingChat.minimize(active.scope,active.id,false)}><CommunityUiIcon name="chat_bubble"/> <span>Mở đoạn chat</span></button><button type="button" aria-label="Đóng đoạn chat" onClick={()=>floatingChat.close(active.scope,active.id)}>×</button></div>:<FloatingWindow key={active.scope+':'+active.id} chat={active}/>):<FloatingLauncher key={auth.sessionId} scope={auth.sessionId}/>,document.body);
}
function FloatingLauncher({scope}:{scope:string}){
 const [open,setOpen]=useState(false),[page,setPage]=useState<InboxPage|null>(null),[error,setError]=useState(false),[revision,setRevision]=useState(0);
 const dock=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const controller=new AbortController();setPage(null);setError(false);void messengerApi.inbox(scope,'',null,controller.signal).then(data=>{if(!controller.signal.aborted)setPage(data);}).catch(()=>{if(!controller.signal.aborted)setError(true);});return()=>controller.abort();},[scope,open,revision]);
 useEffect(()=>{if(!open)return;function outside(event:PointerEvent){if(event.target instanceof Node&&!dock.current?.contains(event.target))setOpen(false);}function escape(event:KeyboardEvent){if(event.key==='Escape')setOpen(false);}document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
 return <div className="ccmsg-launcher" ref={dock}>
  {open&&<section className="ccmsg-launcher-panel" aria-label="Đoạn chat gần đây"><header><strong>Đoạn chat</strong><button type="button" aria-label="Đóng danh sách" onClick={()=>setOpen(false)}>×</button></header><div className="ccmsg-launcher-list">{error?<div className="ccmsg-launcher-status" role="alert">Không tải được đoạn chat.<button type="button" onClick={()=>setRevision(v=>v+1)}>Thử lại</button></div>:!page?<p role="status" className="ccmsg-launcher-status">Đang tải…</p>:page.items.length===0?<p className="ccmsg-launcher-status">Chưa có đoạn chat. <a href="/friends">Xem bạn bè</a></p>:page.items.map(c=><button type="button" key={c.conversationId} className="ccmsg-launcher-row" onClick={()=>floatingChat.open(scope,c.conversationId)}><AccountAvatar userId={c.peer.profileVisible?c.peer.userId:undefined} name={conversationName(c)} size="lg"/><span><strong>{conversationName(c)}</strong><small>{inboxPreview(c)}</small></span></button>)}</div><a className="ccmsg-launcher-link" href="/messages">Xem tất cả trong Messenger</a></section>}
  <button type="button" className="ccmsg-launcher-button" aria-label={open?'Đóng danh sách đoạn chat':'Mở đoạn chat nổi'} title="Tin nhắn" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><CommunityUiIcon name="chat_bubble"/></button>
 </div>;
}
function FloatingWindow({chat}:{chat:FloatingChatState}){
 const {scope,id}=chat;
 const [c,setC]=useState<DirectConversation|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0),[typing,setTyping]=useState(false);
 const lastRefresh=useRef(0),pending=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 function changed(){if(pending.current!==undefined)return;pending.current=setTimeout(()=>{pending.current=undefined;lastRefresh.current=Date.now();setRevision(v=>v+1);},Math.max(0,4000-(Date.now()-lastRefresh.current)));}
 const sendTyping=useMessengerRealtime(scope,id,{onChanged:changed,onTyping:setTyping});
 useEffect(()=>()=>clearTimeout(pending.current),[]);
 useEffect(()=>{if(import.meta.env.VITE_MESSENGER_REALTIME_ENABLED==='true')return;const timer=setInterval(()=>setRevision(v=>v+1),20000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{const controller=new AbortController();void messengerApi.detail(scope,id,controller.signal).then(v=>{if(!controller.signal.aborted){setC(v);setError('');}}).catch(()=>{if(!controller.signal.aborted){setC(null);setError('Không thể mở đoạn chat. Kiểm tra lại quyền truy cập.');}});return()=>controller.abort();},[scope,id,revision]);
 return <section className="ccmsg-floating" aria-label="Đoạn chat nổi"><header className="ccmsg-float-head">{c&&<AccountAvatar userId={c.peer.profileVisible?c.peer.userId:undefined} name={conversationName(c)} size="lg"/>}<strong>{c?conversationName(c):'Tin nhắn'}</strong><button type="button" title="Thu nhỏ" aria-label="Thu nhỏ" onClick={()=>floatingChat.minimize(scope,id,true)}>−</button><a href={'/messages/'+id} title="Mở Messenger" aria-label="Mở Messenger">↗</a><button type="button" title="Đóng" aria-label="Đóng" onClick={()=>floatingChat.close(scope,id)}>×</button></header>{c?<MessageThread scope={scope} conversation={c} revision={revision} typing={typing} sendTyping={sendTyping} onChanged={changed}/>:<div className="ccmsg-float-loading">{error?<><p role="alert">{error}</p><button type="button" onClick={()=>setRevision(v=>v+1)}>Thử lại</button></>:<p role="status">Đang mở đoạn chat…</p>}</div>}</section>;
}
