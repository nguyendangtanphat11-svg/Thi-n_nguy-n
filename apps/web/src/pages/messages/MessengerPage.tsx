import {GroupChatWorkspace} from '../../features/messenger/GroupChatWorkspace';
import {GROUP_CHAT_ENABLED} from '../../features/messenger/group-chat-api';
import {MessengerRequests} from '../../features/messenger/MessengerRequests';
import {REQUESTS_ENABLED} from '../../features/messenger/request-api';
import {ConversationMute,ConversationPin} from '../../features/messenger/MessengerSafety';
import {ConversationPreferences} from '../../features/messenger/ConversationPreferences';
import '../../features/messenger/inbox-preferences.css';
import {ConversationSearch} from '../../features/messenger/ConversationSearch';
import { useEffect, useState, useRef, type FormEvent } from 'react';
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { CommunityUiIcon } from '../../features/community/CommunityUiIcon';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { MESSENGER_ENABLED, messengerApi, conversationName, type DirectConversation, type InboxPage, type InboxView, inboxPreview } from '../../features/messenger/messenger-api';
import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';
import { isApiError } from '../../services/api-error';
import {friendApi, type FriendPage} from '../../features/friends/friend-api';
import {useMessengerRealtime} from '../../features/messenger/useMessengerRealtime';
import {MessageThread} from '../../features/messenger/MessageThread';
import {StartChatButton} from '../../features/messenger/StartChatButton';
import '../../features/messenger/messenger-layout.css';

type Load<T>={kind:'loading'}|{kind:'ready';data:T}|{kind:'error';message:string};
function errorMessage(error:unknown){
  if(isApiError(error)){
    if(error.status===404)return 'Không tìm thấy dữ liệu hoặc API Messenger chưa được kích hoạt.';
    if(error.status===429)return 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.';
    if(error.status===401||error.status===403)return 'Phiên đăng nhập hoặc quyền truy cập không còn hợp lệ.';
  }
  return 'Không thể tải dữ liệu Messenger. Vui lòng thử lại.';
}
function PeerAvatar({conversation,size='lg'}:{conversation:DirectConversation;size?:'lg'|'xl'|'xxl'}){
  return <AccountAvatar userId={conversation.peer.profileVisible?conversation.peer.userId:undefined} name={conversationName(conversation)} size={size}/>;
}
function Empty({title,description,action=false}:{title:string;description:string;action?:boolean}){
  return <div className="ccmsg-empty"><span className="ccmsg-empty-icon"><CommunityUiIcon name="chat_bubble"/></span><h2>{title}</h2><p>{description}</p>{action&&<a className="ccmsg-primary" href="/friends">Xem bạn bè</a>}</div>;
}
function ConversationRail({scope,selected,refreshSignal,openGroups}:{scope:string;selected:string|null;refreshSignal:number;openGroups:()=>void}){
  const [load,setLoad]=useState<Load<InboxPage>>({kind:'loading'});
  const [cursor,setCursor]=useState<string|null>(null);
  const [revision,setRevision]=useState(0);
  const [pending,setPending]=useState(false);
  const [draft,setDraft]=useState(''),[q,setQ]=useState(''),[newChat,setNewChat]=useState(false),[requestsOpen,setRequestsOpen]=useState(false),[view,setView]=useState<InboxView>('ACTIVE');
  function search(e:FormEvent){e.preventDefault();setCursor(null);setQ(draft.trim());setRevision(v=>v+1);}

  useEffect(()=>{
    const controller=new AbortController();let active=true;
    setPending(true);if(cursor===null)setLoad(old=>old.kind==='ready'?old:{kind:'loading'});
    void messengerApi.inbox(scope,q,cursor,controller.signal,view).then(data=>{
      if(!active)return;
      setLoad(old=>({kind:'ready',data:{items:cursor!==null&&old.kind==='ready'?[...old.data.items,...data.items.filter(item=>!old.data.items.some(previous=>previous.conversationId===item.conversationId))]:data.items,nextCursor:data.nextCursor}}));
    }).catch(error=>{if(active)setLoad({kind:'error',message:errorMessage(error)});}).finally(()=>{if(active)setPending(false);});
    return()=>{active=false;controller.abort();};
  },[scope,cursor,revision,q,view]);
  const refresh=()=>{setCursor(null);setRevision(v=>v+1);};
  useEffect(()=>{setCursor(null);setRevision(v=>v+1);},[refreshSignal]);
  return <aside className="ccmsg-rail" aria-label="Danh sách đoạn chat">
    <header className="ccmsg-rail-head"><h1>Đoạn chat</h1><button className="ccmsg-round" type="button" onClick={refresh} disabled={pending} aria-label="Làm mới danh sách" title="Làm mới danh sách">↻</button><button className="ccmsg-round" type="button" aria-label="Tạo đoạn chat" title="Tạo đoạn chat" aria-expanded={newChat} onClick={()=>{setRequestsOpen(false);setNewChat(v=>!v);}}><CommunityUiIcon name="edit"/></button>{REQUESTS_ENABLED&&<button className="ccmsg-round" type="button" title="Lời mời nhắn tin" aria-label="Lời mời nhắn tin" onClick={()=>{setNewChat(false);setRequestsOpen(v=>!v);}}>✉</button>}</header>
    {GROUP_CHAT_ENABLED&&<button type="button" className="ccmsg-load" onClick={openGroups}>👥 Chat nhóm</button>}
    {requestsOpen?<MessengerRequests scope={scope} close={()=>setRequestsOpen(false)} onChanged={refresh}/>:newChat?<NewChatPicker scope={scope} close={()=>setNewChat(false)}/>:<>
    <form className="ccmsg-search" onSubmit={search}><input type="search" aria-label="Tìm đoạn chat theo tên" placeholder="Tìm kiếm trên Messenger" value={draft} maxLength={100} onChange={e=>setDraft(e.target.value)}/><button type="submit">Tìm</button></form>
    <div className="ccmsg-inbox-tabs" role="group" aria-label="Lọc đoạn chat">{([{id:'ACTIVE',label:'Tất cả'},{id:'UNREAD',label:'Chưa đọc'},{id:'PINNED',label:'Đã ghim'},{id:'ARCHIVED',label:'Lưu trữ'}] as const).map(t=><button key={t.id} type="button" aria-pressed={view===t.id} onClick={()=>{setLoad({kind:'loading'});setCursor(null);setView(t.id);setRevision(v=>v+1);}}>{t.label}</button>)}</div>
    <div className="ccmsg-rail-caption">{q?'Kết quả tìm kiếm':view==='ARCHIVED'?'Đoạn chat đã lưu trữ':view==='UNREAD'?'Đoạn chat chưa đọc':'Tất cả cuộc trò chuyện'}</div>
    <div className="ccmsg-rail-list" aria-busy={pending}>
      {load.kind==='loading'?<p className="ccmsg-note" role="status">Đang tải đoạn chat...</p>:load.kind==='error'?<div className="ccmsg-error" role="alert"><p>{load.message}</p><button type="button" onClick={refresh}>Thử lại</button></div>:load.data.items.length===0?<div className="ccmsg-list-empty"><CommunityUiIcon name="chat_bubble"/><strong>{q?'Không tìm thấy đoạn chat':view==='UNREAD'?'Không có tin chưa đọc':view==='ARCHIVED'?'Chưa lưu trữ đoạn chat':'Chưa có đoạn chat'}</strong><p>{q?'Thử tìm tên khác.':view==='ACTIVE'?'Chọn bạn bè để bắt đầu trò chuyện.':'Chuyển bộ lọc để xem các đoạn chat khác.'}</p>{view==='ACTIVE'&&<button type="button" className="ccmsg-primary" onClick={()=>setNewChat(true)}>Tạo đoạn chat</button>}</div>:<>
        {load.data.items.map(c=><a key={c.conversationId} className={'ccmsg-row'+((c.unreadCount??0)>0?' ccmsg-unread-row':'')} href={'/messages/'+c.conversationId} aria-current={selected===c.conversationId?'page':undefined}><PeerAvatar conversation={c}/><span><strong>{conversationName(c)}</strong><small className="ccmsg-preview">{inboxPreview(c)}</small></span><span className="ccmsg-inbox-meta"><time dateTime={c.updatedAt}>{new Date(c.updatedAt).toLocaleDateString('vi-VN',{day:'numeric',month:'numeric'})}</time>{(c.unreadCount??0)>0&&<span className="ccmsg-unread-badge" aria-label={`${c.unreadCount===100?'Ít nhất 100':c.unreadCount} tin chưa đọc`}>{c.unreadCount===100?'99+':c.unreadCount}</span>}</span></a>)}
        {load.data.nextCursor!==null&&<button className="ccmsg-load" type="button" disabled={pending} onClick={()=>setCursor(load.data.nextCursor)}> {pending?'Đang tải...':'Xem thêm đoạn chat'} </button>}
      </>}
    </div></>}
  </aside>;
}
function NewChatPicker({scope,close}:{scope:string;close:()=>void}){
 const [draft,setDraft]=useState(''),[q,setQ]=useState(''),[cursor,setCursor]=useState<string|null>(null),[revision,setRevision]=useState(0),[pending,setPending]=useState(true),[load,setLoad]=useState<Load<FriendPage>>({kind:'loading'});
 useEffect(()=>{const controller=new AbortController();setPending(true);if(cursor===null)setLoad({kind:'loading'});void friendApi.list(scope,'friends',q,cursor,undefined,controller.signal).then(data=>{if(!controller.signal.aborted)setLoad(old=>({kind:'ready',data:{items:cursor!==null&&old.kind==='ready'?[...old.data.items,...data.items.filter(item=>!old.data.items.some(previous=>previous.userId===item.userId))]:data.items,nextCursor:data.nextCursor}}));}).catch(e=>{if(!controller.signal.aborted)setLoad({kind:'error',message:errorMessage(e)});}).finally(()=>{if(!controller.signal.aborted)setPending(false);});return()=>controller.abort();},[scope,q,cursor,revision]);
 const refresh=()=>{setCursor(null);setRevision(v=>v+1);};
 return <><div className="ccmsg-picker-head"><strong>Đoạn chat mới</strong><button className="ccmsg-round" type="button" onClick={close} aria-label="Đóng danh sách bạn bè">×</button></div><form className="ccmsg-search" onSubmit={e=>{e.preventDefault();setQ(draft.trim());refresh();}}><input type="search" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={100} placeholder="Tìm bạn bè" aria-label="Tìm bạn bè"/><button type="submit">Tìm</button></form><div className="ccmsg-rail-list" aria-busy={pending}>{load.kind==='loading'?<p className="ccmsg-note">Đang tải bạn bè…</p>:load.kind==='error'?<div className="ccmsg-error" role="alert">{load.message}<button type="button" onClick={refresh}>Thử lại</button></div>:<>{load.data.items.filter(p=>p.relationship==='FRIENDS').map(p=><div className="ccmsg-picker-row" key={p.userId}><AccountAvatar userId={p.profileVisible?p.userId:undefined} name={p.profileVisible?p.displayName??'Thành viên cộng đồng':'Thành viên riêng tư'} size="lg"/><strong>{p.profileVisible?p.displayName??'Thành viên cộng đồng':'Thành viên riêng tư'}</strong><StartChatButton scope={scope} userId={p.userId}/></div>)}{load.data.items.length===0&&<div className="ccmsg-list-empty"><p>Không tìm thấy bạn bè.</p><a href="/friends">Xem bạn bè</a></div>}{load.data.nextCursor!==null&&<button type="button" className="ccmsg-load" disabled={pending} onClick={()=>setCursor(load.data.nextCursor)}>Xem thêm</button>}</>}</div></>;
}
function ConversationPane({scope,id,refreshSignal,typing,sendTyping,onChanged}:{scope:string;id:string;refreshSignal:number;typing:boolean;sendTyping:(v:boolean)=>void;onChanged:()=>void}){
  const [load,setLoad]=useState<Load<DirectConversation>>({kind:'loading'});
  const [revision,setRevision]=useState(0);
  const [details,setDetails]=useState(()=>window.matchMedia('(min-width: 1150px)').matches);
  useEffect(()=>{
    const controller=new AbortController();let active=true;
    void messengerApi.detail(scope,id,controller.signal).then(data=>{if(active)setLoad({kind:'ready',data});}).catch(error=>{if(active)setLoad({kind:'error',message:errorMessage(error)});});
    return()=>{active=false;controller.abort();};
  },[scope,id,revision,refreshSignal]);
  const c=load.kind==='ready'?load.data:null;
  return <div className={'ccmsg-conversation'+(details&&c?' ccmsg-details-open':'')}>
    <section className="ccmsg-chat" aria-label="Cuộc trò chuyện">
      <header className="ccmsg-chat-head"><a className="ccmsg-round ccmsg-back" href="/messages" aria-label="Quay lại đoạn chat">‹</a>
        {c?<><PeerAvatar conversation={c}/><div className="ccmsg-chat-title"><strong>{conversationName(c)}</strong><small>Hội thoại cá nhân</small></div><button className="ccmsg-round ccmsg-info-toggle" aria-expanded={details} aria-controls="ccmsg-details" type="button" aria-label="Thông tin đoạn chat" onClick={()=>setDetails(v=>!v)}><CommunityUiIcon name="info"/></button></>:<strong>Đoạn chat</strong>}
      </header>
      {c?<MessageThread scope={scope} conversation={c} revision={refreshSignal} typing={typing} sendTyping={sendTyping} onChanged={onChanged}/>:<div className="ccmsg-chat-content">
        {load.kind==='loading'?<p className="ccmsg-note" role="status">Đang tải hội thoại...</p>:load.kind==='error'?<div className="ccmsg-error" role="alert"><p>{load.message}</p><button type="button" onClick={()=>setRevision(v=>v+1)}>Thử lại</button><a href="/messages">Về danh sách đoạn chat</a></div>:null}
      </div>}
    </section>
    {c&&<aside id="ccmsg-details" className="ccmsg-details" aria-label="Thông tin đoạn chat">
      <header><h2>Thông tin đoạn chat</h2><button type="button" className="ccmsg-round" onClick={()=>setDetails(false)} aria-label="Đóng thông tin">×</button></header>
      <div className="ccmsg-peer"><PeerAvatar conversation={c} size="xxl"/><strong>{conversationName(c)}</strong><small>Hội thoại cá nhân</small>{c.peer.profileVisible&&<a href={'/profile/'+c.peer.userId}>Xem hồ sơ</a>}</div>
      <ConversationPreferences scope={scope} id={id} revision={refreshSignal} onChanged={onChanged}/>
      <ConversationPin key={"pin:"+scope+":"+id} scope={scope} id={id} revision={refreshSignal} onChanged={onChanged}/>
      <ConversationMute key={"mute:"+scope+":"+id} scope={scope} id={id} revision={refreshSignal} onChanged={onChanged}/>
      <ConversationSearch scope={scope} id={id} revision={refreshSignal}/>
    </aside>}
  </div>;
}
export default function MessengerPage({match,auth}:{match:RouteMatch;auth:AuthState}){
  const allowed=auth.status==='authenticated'&&!auth.roles.includes('ADMIN')&&auth.permissions.includes('message.use');
  const selected=match.id==='conversation'?match.params.conversationId??null:null;
  return <WorkspaceFrame match={match} auth={auth} fullWidth>
    {!allowed||auth.status!=='authenticated'?<Empty title="Không có quyền truy cập" description="Bạn cần tài khoản có quyền sử dụng tin nhắn."/>:!MESSENGER_ENABLED?<Empty title="Messenger chưa được kích hoạt" description="Cần bật cấu hình Messenger sau khi kiểm tra Backend."/>:
      <MessengerWorkspace key={auth.sessionId+':'+auth.userId} scope={auth.sessionId} selected={selected}/> }
  </WorkspaceFrame>;
}
function MessengerWorkspace({scope,selected}:{scope:string;selected:string|null}){
  const [refreshSignal,setRefreshSignal]=useState(0),[typing,setTyping]=useState(false),[groupMode,setGroupMode]=useState(false);
  const lastRefresh=useRef(0),pendingRefresh=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const changed=()=>{if(pendingRefresh.current!==undefined)return;const delay=Math.max(0,4000-(Date.now()-lastRefresh.current));pendingRefresh.current=setTimeout(()=>{pendingRefresh.current=undefined;lastRefresh.current=Date.now();setRefreshSignal(v=>v+1);},delay);};
  useEffect(()=>()=>clearTimeout(pendingRefresh.current),[]);
  const sendTyping=useMessengerRealtime(scope,selected,{onChanged:changed,onTyping:setTyping});
  useEffect(()=>{if(import.meta.env.VITE_MESSENGER_REALTIME_ENABLED==='true')return;const timer=setInterval(()=>setRefreshSignal(v=>v+1),20000);return()=>clearInterval(timer);},[]);
  if(groupMode)return <GroupChatWorkspace scope={scope} close={()=>setGroupMode(false)}/>;
  return <div className={'ccmsg-workspace'+(selected?' ccmsg-selected':'')}>
        <ConversationRail scope={scope} selected={selected} refreshSignal={refreshSignal} openGroups={()=>setGroupMode(true)}/>
        {selected?<ConversationPane key={selected} scope={scope} id={selected} refreshSignal={refreshSignal} typing={typing} sendTyping={sendTyping} onChanged={changed}/>:<div className="ccmsg-conversation"><section className="ccmsg-chat ccmsg-start" aria-label="Cuộc trò chuyện"><Empty title="Tin nhắn của bạn" description="Chọn một đoạn chat ở danh sách bên trái để mở cuộc trò chuyện." action/></section><aside className="ccmsg-details ccmsg-no-peer" aria-label="Thông tin đoạn chat"><h2>Thông tin đoạn chat</h2><p>Chọn một cuộc trò chuyện để xem thông tin.</p></aside></div>}
      </div>;
}
