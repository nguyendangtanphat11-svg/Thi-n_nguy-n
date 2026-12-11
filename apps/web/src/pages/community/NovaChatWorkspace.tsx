import Markdown from 'react-markdown';
﻿import {useEffect,useRef,useState} from 'react';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {sessionManager} from '../../features/auth/session-manager';
import {request,isId} from '../../features/community/workspace-api';
import {mergeNovaHistory,type NovaChat as Chat,type NovaMessage as Message} from '../../features/community/nova-history';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import './nova-chat.css';
import './nova-redesign.css';

const publicSources={
 organization:{title:'Tổ chức',api:'/public/organizations',href:'/organizations/'},
 campaign:{title:'Chiến dịch',api:'/public/campaigns',href:'/campaigns/'},
 support:{title:'Yêu cầu hỗ trợ',api:'/support/requests',href:'/support/requests/'},
 resource:{title:'Vật phẩm',api:'/resources',href:'/resources/'},
 volunteer:{title:'Tình nguyện',api:'/volunteer/tasks',href:'/mutual-aid/volunteers'},
} as const;
function PublicLookup({scope}:{scope:string}){
 const [items,setItems]=useState<{id:string;label:string;href:string}[]>([]),[status,setStatus]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[scope]);
 return <details><summary>Tra cứu dữ liệu công khai</summary>
 <form className="ccw-form" onSubmit={async event=>{
  event.preventDefault();
  if(pending.current)return;
  const data=new FormData(event.currentTarget),q=String(data.get('q')??'').trim(),kind=data.get('kind');
  if(!q||(kind!=='support'&&kind!=='resource'&&kind!=='volunteer'&&kind!=='organization'&&kind!=='campaign'))return;
  const ctrl=new AbortController();pending.current=ctrl;
  const source=publicSources[kind];
  setItems([]);setStatus('Đang tìm…');
  try{
   const value=await request(source.api+'?'+new URLSearchParams({q,limit:'5'}),scope,'GET',undefined,ctrl.signal);
   if(ctrl.signal.aborted)return;
   if(!value||typeof value!=='object'||!('items' in value)||!Array.isArray(value.items))throw new Error();
   const found=value.items.flatMap(row=>{
    if(!row||!isId(row.id))return [];
    const label=row.title??row.name;
    return typeof label==='string'?[{id:row.id,label,href:source.href+(kind==='volunteer'?'':row.id)}]:[];
   });
   setItems(found);setStatus(found.length?'':'Không có kết quả phù hợp.');
  }catch{if(!ctrl.signal.aborted)setStatus('Không thể tải dữ liệu công khai cho mục này.');}
  finally{if(pending.current===ctrl)pending.current=null;}
 }}>
 <label>Loại nội dung<select name="kind">{Object.entries(publicSources).map(([key,source])=><option key={key} value={key}>{source.title}</option>)}</select></label>
 <label>Từ khóa<input name="q" type="search" required maxLength={100}/></label>
 <button className="ccw-button ccw-outline" disabled={!!pending.current}>Tìm nội dung</button>
 </form>
 {status&&<p role="status">{status}</p>}
 <ul>{items.map(item=><li key={item.id}><a href={item.href}>{item.label}</a></li>)}</ul>
 </details>;
}
export function ChatWorkspace({scope}:{scope:string}){
 const [chats,setChats]=useState<Chat[]>([]),[selected,select]=useState(''),[draft,setDraft]=useState('');
 const [available,setAvailable]=useState<boolean>(),[statusRefresh,refreshStatus]=useState(0);
 const [persistent,setPersistent]=useState(false),[query,search]=useState('');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const removedChatIds=useRef(new Set<string>());
 
  const [activeProvider,setActiveProvider]=useState('');
  const [historyOpen,setHistoryOpen] = useState(false);
  const [lookupOpen,setLookupOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement|null>(null);

  const controller=useRef<AbortController|null>(null);
 const chat=chats.find(item=>item.id===selected);

  useEffect(()=>{
    const el=scrollRef.current;

    if(el){
      el.scrollTop=el.scrollHeight;
    }
  },[selected]);

  useEffect(()=>{
    const el=scrollRef.current;

    if(
      el &&
      el.scrollHeight-el.scrollTop-el.clientHeight<160
    ){
      el.scrollTop=el.scrollHeight;
    }
  },[chat?.messages]);
 useEffect(()=>{
  const check=new AbortController();
  void request('/me/nova/chat/status',scope,'GET',undefined,check.signal)
   .then(value=>{if(!check.signal.aborted){setAvailable((value as {available?:boolean})?.available===true);setPersistent((value as {history?:boolean})?.history===true);}})
   .catch(()=>{if(!check.signal.aborted)setAvailable(false);});
  return()=>check.abort();
 },[scope,statusRefresh]);
 useEffect(()=>()=>controller.current?.abort(),[scope]);
 const root='/me/nova/conversations';
 useEffect(()=>{
  if(!persistent)return;
  const abort=new AbortController();
  void request(root,scope,'GET',undefined,abort.signal).then(value=>{
   if(!abort.signal.aborted&&Array.isArray(value)){
    const removed=new Set(removedChatIds.current);
    setChats(current=>mergeNovaHistory(current,value,removed));
   }
  }).catch(()=>{if(!abort.signal.aborted)setMessage('Không thể tải danh sách hội thoại.');});
  return()=>abort.abort();
 },[persistent,scope]);
 async function open(item:Chat){
  if(busy)return;
  if(!persistent){select(item.id);return;}
  setBusy(true);
  try{const loaded=await request(root+'/'+item.id,scope) as Chat;save(item.id,loaded.messages);select(item.id);}
  catch{setMessage('Không thể mở hội thoại.');}
  finally{setBusy(false);}
 }
 async function editChat(item:Chat,remove=false){
  if(busy)return;
  if(remove&&!window.confirm('Xóa cuộc trò chuyện này?'))return;
  const title=remove?'':window.prompt('Tên cuộc trò chuyện',item.title)?.trim().slice(0,80);
  if(!remove&&!title)return;
  setBusy(true);
  try{
   if(persistent)await request(root+'/'+item.id,scope,remove?'DELETE':'PATCH',remove?undefined:{title});
   if(remove){
    removedChatIds.current.add(item.id);
    setChats(items=>items.filter(value=>value.id!==item.id));
    select('');
   }
   else setChats(items=>items.map(value=>value.id===item.id?{...value,title:title!}:value));
  }catch{setMessage('Không thể lưu thay đổi hội thoại.');}
  finally{setBusy(false);}
 }
 function save(id:string,messages:Message[]){
  setChats(items=>items.map(item=>item.id===id?{...item,messages}:item));
 }
 async function send(existing?:Chat,retry=false){
  if(controller.current||!available)return;
  const content=draft.trim();
  if(!retry&&!content)return;
  if(!existing&&chats.length>=(persistent?30:20)){setMessage('Bạn có thể giữ tối đa 20 cuộc trò chuyện trong phiên này.');return;}
  let current=existing??{id:crypto.randomUUID(),title:content.slice(0,60),messages:[]};
  const previous=current.messages;
  const history=retry&&!persistent?(previous.at(-1)?.role==='assistant'?previous.slice(0,-1):previous):[...previous,{role:'user' as const,content:retry?previous.filter(item=>item.role==='user').at(-1)?.content??'':content}];
  if(history.at(-1)?.role!=='user')return;
  const consentKey='nova-cloud-consent:'+scope;
   let consent=sessionStorage.getItem(consentKey);

   if(consent===null || (import.meta.env.PROD && consent!=='true')){
     consent=window.confirm(
       'Cho phép Nova sử dụng Groq, Gemini và Cloudflare để xử lý nội dung và lịch sử hội thoại? Không nhập dữ liệu riêng tư hoặc bí mật.'
     )?'true':'false';

     sessionStorage.setItem(consentKey,consent);
   }

   const externalConsent=consent==='true';

   if(import.meta.env.PROD&&!externalConsent)return;

   const abort=new AbortController();controller.current=abort;
  setBusy(true);setMessage('');
  let answer='';
  try{
   if(!existing&&persistent){
    const created=await request(root,scope,'POST',{title:current.title}) as Chat;
    current={...created,messages:[]};
   }
   select(current.id);setDraft('');
   if(!existing)setChats(items=>[{...current,messages:history},...items]);else save(current.id,history);
   const token=await sessionManager.getAccessToken(),auth=sessionManager.getSnapshot().auth;
   if(auth.status!=='authenticated'||auth.sessionId!==scope||abort.signal.aborted)return;
   const response=await fetch('/api/v1/me/nova/chat',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:abort.signal,
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({provider:'AUTO',externalConsent,messages:history.slice(-12),...(persistent&&{conversationId:current.id})})});
   if(!response.ok||!response.body)throw new Error(response.status===429?'Nova đang bận. Hãy thử lại sau.':'Nova chưa thể phản hồi.');
   const reader=response.body.getReader(),decoder=new TextDecoder();
   let buffer='',done=false;
   try{
    while(!done){
     const value=await reader.read();if(value.done)break;
     const currentAuth=sessionManager.getSnapshot().auth;
     if(currentAuth.status!=='authenticated'||currentAuth.sessionId!==scope)return;
     buffer+=decoder.decode(value.value,{stream:true});
     let index:number;
     while((index=buffer.indexOf('\n'))!==-1){
      const frame=JSON.parse(buffer.slice(0,index)) as {text?:unknown;done?:boolean;error?:unknown;provider?:unknown;model?:unknown};buffer=buffer.slice(index+1);
      if(frame.error)throw new Error('Kết nối tới Nova bị gián đoạn.');
      

       if(typeof frame.provider==='string'&&typeof frame.model==='string'){
  setActiveProvider(frame.provider+' - '+frame.model);
}

if(typeof frame.text==='string'){
       answer=(answer+frame.text).slice(0,12000);
       save(current.id,[...history,{role:'assistant',content:answer}]);
      }
      if(frame.done){done=true;break;}
     }
    }
    if(!done)throw new Error('Phản hồi chưa hoàn tất.');
   }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  }catch(error){setMessage(abort.signal.aborted?'Đã dừng phản hồi.':error instanceof Error?error.message:'Không thể gửi yêu cầu.');}
  finally{if(controller.current===abort){controller.current=null;setBusy(false);}}
 }
 return <div className="nova2-layout">

    {/* TOP BAR */}
    <header className="nova2-topbar">

      <button
        type="button"
        className="nova2-icon-button"
        title="Lịch sử trò chuyện"
        aria-label="Lịch sử trò chuyện"
        aria-expanded={historyOpen}
        onClick={()=>setHistoryOpen(value=>!value)}
      >
        ☰
      </button>

      <div className="nova2-brand">
        <span className="nova2-logo">✦</span>

        <div>
          <strong>Nova</strong>
          <small>Trợ lý Community Connect</small>
        </div>
      </div>

      <div className="nova2-top-actions">

  

        <button
          type="button"
          className="nova2-icon-button"
          aria-label="Tra cứu dữ liệu công khai"
          aria-expanded={lookupOpen}
          title="Tra cứu"
          onClick={()=>setLookupOpen(value=>!value)}
        >
          ⚲
        </button>

        <button
          type="button"
          className="nova2-icon-button"
          aria-label="Cuộc trò chuyện mới"
          title="Cuộc trò chuyện mới"
          disabled={busy}
          onClick={()=>{
            select('');
            setDraft('');
            setMessage('');
            setHistoryOpen(false);
          }}
        >
          ＋
        </button>

      </div>

    </header>

    {/* OPTIONAL PUBLIC LOOKUP */}
    {lookupOpen && (
      <div className="nova2-lookup">
        <PublicLookup scope={scope}/>
      </div>
    )}

    {/* MAIN WORKSPACE */}
    <div className="nova2-body">

      {historyOpen && (
        <>
          <button
            type="button"
            className="nova2-overlay"
            aria-label="Đóng lịch sử"
            onClick={()=>setHistoryOpen(false)}
          />

          <aside
            className="nova2-history"
            aria-label="Lịch sử hội thoại"
          >

            <div className="nova2-history-heading">
              <strong>Cuộc trò chuyện</strong>

              <button
                type="button"
                className="nova2-icon-button"
                aria-label="Đóng lịch sử"
                onClick={()=>setHistoryOpen(false)}
              >
                ×
              </button>
            </div>

            <button
              type="button"
              className="nova2-new-chat"
              disabled={busy}
              onClick={()=>{
                select('');
                setDraft('');
                setMessage('');
                setHistoryOpen(false);
              }}
            >
              ＋ Cuộc trò chuyện mới
            </button>

            <input
              type="search"
              className="nova2-search"
              aria-label="Tìm hội thoại"
              placeholder="Tìm cuộc trò chuyện..."
              value={query}
              onChange={event=>search(event.target.value)}
            />

            <div className="nova2-history-list">

              {chats.filter(item=>
                item.title.toLocaleLowerCase('vi')
                  .includes(query.trim().toLocaleLowerCase('vi'))
              ).map(item=>(
                <button
                  type="button"
                  key={item.id}
                  className={
                    'nova2-history-item' +
                    (selected===item.id?' is-active':'')
                  }
                  disabled={busy}
                  onClick={()=>{
                    void open(item);
                    setHistoryOpen(false);
                  }}
                >
                  {item.title}
                </button>
              ))}

              {!chats.length && (
                <p>Chưa có cuộc trò chuyện.</p>
              )}

            </div>

            <small>
              {persistent
                ? 'Lịch sử được lưu theo tài khoản.'
                : 'Lịch sử chỉ lưu trong phiên này.'}
            </small>

          </aside>
        </>
      )}

      <div className="nova2-main">

        {/* CONNECTION STATUS */}
        {available!==true && (
          <div className="nova2-connection" role="status">

            {available===undefined
              ? 'Đang kết nối với Nova...'
              : 'Nova hiện chưa khả dụng.'}

            {available===false && (
              <button
                type="button"
                onClick={()=>{
                  setAvailable(undefined);
                  refreshStatus(value=>value+1);
                }}
              >
                Thử lại
              </button>
            )}

          </div>
        )}

        {/* CHAT MANAGEMENT */}
        {chat && (
          <div className="nova2-chat-heading">

            <span>{chat.title}</span>

            <details className="nova2-menu">
              <summary aria-label="Tùy chọn hội thoại">
                ···
              </summary>

              <div className="nova2-menu-content">

                <button
                  type="button"
                  disabled={busy}
                  onClick={()=>void editChat(chat)}
                >
                  Đổi tên
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={()=>void editChat(chat,true)}
                >
                  Xóa cuộc trò chuyện
                </button>

              </div>

            </details>

          </div>
        )}

        {/* SCROLLABLE MESSAGE AREA */}
        <div
          className="nova2-messages"
          ref={scrollRef}
          role="log"
          aria-label="Cuộc trò chuyện Nova"
          aria-busy={busy}
        >

          {(!chat || !chat.messages.length) && (

            <div className="nova2-welcome">

              <div className="nova2-welcome-logo">
                ✦
              </div>

              <h2>Nova có thể giúp gì cho bạn?</h2>

              <p>
                Cùng lan tỏa yêu thương và kết nối cộng đồng.
              </p>

              <div className="nova2-suggestions">

                {[
                  {
                    icon:'✎',
                    title:'Viết bài thiện nguyện',
                    prompt:'Giúp tôi soạn một bài đăng thiện nguyện.'
                  },
                  {
                    icon:'♡',
                    title:'Tìm hoạt động hỗ trợ',
                    prompt:'Hướng dẫn tôi tìm hoạt động hỗ trợ phù hợp.'
                  },
                  {
                    icon:'▤',
                    title:'Hướng dẫn sử dụng',
                    prompt:'Giới thiệu các chức năng của Community Connect.'
                  },
                  {
                    icon:'✦',
                    title:'Lập kế hoạch chiến dịch',
                    prompt:'Giúp tôi lập kế hoạch cho một chiến dịch thiện nguyện.'
                  }
                ].map(item=>(
                  <button
                    type="button"
                    key={item.title}
                    disabled={busy}
                    onClick={()=>setDraft(item.prompt)}
                  >
                    <span aria-hidden="true">
                      {item.icon}
                    </span>

                    {item.title}
                  </button>
                ))}

              </div>

            </div>
          )}

          {chat?.messages.map((entry,index)=>(

            <article
              key={index}
              className={
                'nova2-message ' +
                (
                  entry.role==='user'
                    ? 'nova2-user'
                    : 'nova2-assistant'
                )
              }
            >

              {entry.role==='assistant' && (
                <div className="nova2-avatar">
                  ✦
                </div>
              )}

              <div className="nova2-message-content">

                {entry.role==='assistant' && (
                  <strong className="nova2-sender" title={activeProvider}>
                    Nova
                  </strong>
                )}

                <div className="nova2-text">

                  {entry.role==='assistant' ? (

                    <Markdown
                      skipHtml
                      unwrapDisallowed
                      allowedElements={[
                        'p','h1','h2','h3','h4','h5','h6',
                        'ul','ol','li','strong','em',
                        'blockquote','hr','pre','code','br'
                      ]}
                    >
                      {entry.content}
                    </Markdown>

                  ) : (

                    <p>{entry.content}</p>

                  )}

                </div>

                {entry.role==='assistant' && !busy && (
                  <div className="nova2-message-actions">

                    <button
                      type="button"
                      onClick={()=>void navigator.clipboard
                        .writeText(entry.content)
                        .then(()=>setMessage('Đã sao chép.'))
                        .catch(()=>setMessage('Không thể sao chép.'))
                      }
                    >
                      Sao chép
                    </button>

                    {index===chat.messages.length-1 && (
                      <button
                        type="button"
                        disabled={!available}
                        onClick={()=>void send(chat,true)}
                      >
                        Tạo lại
                      </button>
                    )}

                  </div>
                )}

              </div>

            </article>

          ))}

          {busy && (
            <div
              className="nova2-thinking"
              role="status"
            >
              <span/>
              <span/>
              <span/>
              <small>Nova đang xử lý...</small>
            </div>
          )}

        </div>

        {/* FIXED COMPOSER */}
        <footer className="nova2-footer">

          {message && (
            <p className="nova2-feedback" role="status">
              {message}
            </p>
          )}

          <form
            className="nova2-composer"
            onSubmit={event=>{
              event.preventDefault();
              void send(chat);
            }}
          >

            <textarea
              aria-label="Nhắn tin với Nova"
              placeholder="Hỏi Nova bất cứ điều gì..."
              value={draft}
              maxLength={3000}
              rows={2}
              disabled={busy}
              onChange={event=>setDraft(event.target.value)}
              onKeyDown={event=>{
                if(
                  event.key==='Enter' &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing &&
                  !busy &&
                  available &&
                  draft.trim()
                ){
                  event.preventDefault();
                  void send(chat);
                }
              }}
            />

            

<div className="nova2-composer-actions">

              <span>✦ Nova AI</span>

              {busy ? (

                <button
                  type="button"
                  className="nova2-send"
                  aria-label="Dừng phản hồi"
                  title="Dừng phản hồi"
                  onClick={()=>controller.current?.abort()}
                >
                  ■
                </button>

              ) : (

                <button
                  type="submit"
                  className="nova2-send"
                  disabled={!available||!draft.trim()}
                  aria-label="Gửi tin nhắn"
                  title="Gửi tin nhắn"
                >
                  ↑
                </button>

              )}

            </div>

          </form>

          <p className="nova2-disclaimer">
            Nova có thể mắc lỗi. Hãy kiểm tra thông tin
            quan trọng và không chia sẻ dữ liệu riêng tư.
          </p>

        </footer>

      </div>

    </div>

  </div>;
}

export default function NovaChatWorkspace({match,auth}:{match:RouteMatch;auth:AuthState}){
 return <WorkspaceFrame match={match} auth={auth}>{auth.status==='authenticated'&&!auth.roles.includes('ADMIN')?
  <ChatWorkspace key={auth.sessionId} scope={auth.sessionId}/>:<p role="status">Nova hiện dành cho tài khoản cộng đồng.</p>}</WorkspaceFrame>;
}
