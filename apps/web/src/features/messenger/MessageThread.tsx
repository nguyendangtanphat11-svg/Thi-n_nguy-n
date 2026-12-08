import {MessengerAidHistory} from "./MessengerAidHistory";
import {MessengerAidContext} from './MessengerAidContext';
import {MessengerAttachment,MEDIA_ENABLED} from './MessengerAttachment';
import {MessageReport} from './MessengerSafety';
import {createPortal} from 'react-dom';
import {mergeChatMessages} from './message-order';
import {useReadReceipt} from './useReadReceipt';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type FormEvent,type MouseEvent,type ChangeEvent} from 'react';
import {messageApi,normalizeText,reactions,type Reaction,type SocialAction,type ChatMessage} from './message-api';
import {isApiError} from '../../services/api-error';
import {AccountAvatar} from '../community/AccountAvatar';
import {ForwardPicker} from './ForwardPicker';
import {conversationName,type DirectConversation} from './messenger-api';
const blocked=(e:unknown)=>isApiError(e)&&[401,403,404].includes(e.status??0);
const errorText=(e:unknown)=>blocked(e)?'Quyền truy cập đoạn chat không còn hợp lệ.':isApiError(e)&&e.status===429?'Bạn thao tác quá nhanh. Vui lòng thử lại sau.':isApiError(e)&&e.status===409?'Tin nhắn đã thay đổi. Vui lòng tải lại.':'Không thể xác nhận thao tác. Kiểm tra lịch sử trước khi gửi lại.';
const emojis=['😀','😂','❤️','👍','🎉','😊','😮','😢','🙏','👋'];
export function MessageThread({scope,conversation,revision,typing,sendTyping,onChanged}:{scope:string;conversation:DirectConversation;revision:number;typing:boolean;sendTyping:(typing:boolean)=>void;onChanged:()=>void}){
 const id=conversation.conversationId;
 const [report,setReport]=useState<string|null>(null);
 const [messages,setMessages]=useState<ChatMessage[]>([]),[next,setNext]=useState<string|null>(null),[loading,setLoading]=useState(true),[ready,setReady]=useState(false),[denied,setDenied]=useState(false),[error,setError]=useState(''),[mutationError,setMutationError]=useState(''),[draft,setDraft]=useState(''),[emoji,setEmoji]=useState(false),[busy,setBusy]=useState(false),[edit,setEdit]=useState<ChatMessage|null>(null),[menu,setMenu]=useState<string|null>(null),[manual,setManual]=useState(0),[reply,setReply]=useState<ChatMessage|null>(null),[forward,setForward]=useState<ChatMessage|null>(null);
 const scroll=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),pageCount=useRef(1),lock=useRef(false),read=useRef<AbortController|null>(null),write=useRef<AbortController|null>(null),live=useRef(false),generation=useRef(0),anchor=useRef<{bottom:boolean;height:number;top:number;prepend:boolean}|null>(null),typingTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useLayoutEffect(()=>{const el=input.current;if(!el)return;el.style.height='auto';el.style.height=Math.min(128,Math.max(40,el.scrollHeight))+'px';},[draft]);
 const [menuPosition,setMenuPosition]=useState<{left:number;top:number;maxHeight:number}>({left:8,top:8,maxHeight:300});
 function openMenu(event:MouseEvent<HTMLButtonElement>,id:string){
  if(menu===id){setMenu(null);return;}
  const rect=event.currentTarget.getBoundingClientRect(),width=190,margin=8;
  const below=window.innerHeight-rect.bottom-margin,above=rect.top-margin;
  const height=Math.min(300,Math.max(below,above));
  setMenuPosition({left:Math.max(margin,Math.min(rect.left,window.innerWidth-width-margin)),top:below>=height?rect.bottom:Math.max(margin,rect.top-height),maxHeight:Math.max(40,height)});
  setMenu(id);
 }
 useEffect(()=>{if(menu===null)return;const el=scroll.current;const close=()=>setMenu(null);const outside=(e:PointerEvent)=>{if(e.target instanceof Element&&!e.target.closest('.ccmsg-message-menu,.ccmsg-message-actions'))close();};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')close();};el?.addEventListener('scroll',close,{passive:true});window.addEventListener('resize',close);document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{el?.removeEventListener('scroll',close);window.removeEventListener('resize',close);document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[menu]);
 const seenId=useReadReceipt(scope,id,revision,messages,ready&&!denied,scroll);
 const snapshot=(prepend=false)=>{const el=scroll.current;if(el)anchor.current={bottom:el.scrollHeight-el.clientHeight-el.scrollTop<100,height:el.scrollHeight,top:el.scrollTop,prepend};};
 useLayoutEffect(()=>{const a=anchor.current,el=scroll.current;if(!el||!a)return;anchor.current=null;if(a.prepend)el.scrollTop=a.top+el.scrollHeight-a.height;else if(a.bottom)el.scrollTop=el.scrollHeight;},[messages]);
 useEffect(()=>{live.current=true;return()=>{live.current=false;generation.current++;read.current?.abort();write.current?.abort();clearTimeout(typingTimer.current);sendTyping(false);};},[sendTyping]);
 const fail=useCallback((e:unknown)=>{if(blocked(e)){setDenied(true);setReady(false);setMessages([]);setNext(null);setEdit(null);setReply(null);setForward(null);setDraft('');write.current?.abort();}setError(errorText(e));},[]);
 const load=useCallback(async(older:string|null=null)=>{
  if(lock.current)return;
  read.current?.abort();const controller=new AbortController();read.current=controller;const g=++generation.current;setLoading(true);
  try{
   let cursor=older;const all:ChatMessage[]=[];const pages=older?1:pageCount.current;
   for(let i=0;i<pages;i++){const p=await messageApi.history(scope,id,cursor,controller.signal);all.push(...p.items);cursor=p.nextCursor;if(cursor===null)break;}
   if(!live.current||controller.signal.aborted||g!==generation.current)return;
   snapshot(older!==null);setMessages(old=>mergeChatMessages(older?old:[],all));setNext(cursor);if(older)pageCount.current++;setReady(true);setDenied(false);setError('');
  }catch(e){if(live.current&&!controller.signal.aborted&&g===generation.current)fail(e);}finally{if(live.current&&g===generation.current&&!controller.signal.aborted)setLoading(false);}
 },[scope,id,fail]);
 useEffect(()=>{void load();return()=>read.current?.abort();},[load,revision,manual]);
 function changeDraft(value:string){setDraft(value);setMutationError('');if(edit)return;sendTyping(!!value.trim());clearTimeout(typingTimer.current);typingTimer.current=setTimeout(()=>sendTyping(false),1800);}
 async function mutate(action:'SEND'|'EDIT'|'RECALL',target?:ChatMessage){
  if(lock.current||denied||!ready)return;const text=normalizeText(draft);if(action!=='RECALL'&&!text)return;if(action!=='SEND'&&!target)return;if(action==='SEND'&&reply&&text){void social(reply,{action:'REPLY',content:text});return;}
  if(action==='RECALL'&&!window.confirm('Thu hồi tin nhắn với mọi người?'))return;
  lock.current=true;setBusy(true);setError('');setMutationError('');setMenu(null);const controller=new AbortController();write.current=controller;read.current?.abort();generation.current++;setLoading(false);clearTimeout(typingTimer.current);sendTyping(false);
  try{const m=action==='SEND'?await messageApi.send(scope,id,text!,controller.signal):await messageApi.change(scope,id,target!.id,action,target!.editedAt,text??undefined,controller.signal);if(!live.current||controller.signal.aborted)return;snapshot();if(action==='SEND'&&anchor.current)anchor.current.bottom=true;setMessages(old=>mergeChatMessages(old,[m]));if(action!=='RECALL'||edit?.id===m.id){setDraft('');setEdit(null);}setEmoji(false);onChanged();
  }catch(e){if(live.current&&!controller.signal.aborted){if(blocked(e))fail(e);else setMutationError(errorText(e));}}finally{lock.current=false;if(live.current)setBusy(false);}
 }
 async function social(target:ChatMessage,body:SocialAction){
  if(lock.current||denied||!ready)return;
  if(body.action==='HIDE'&&!window.confirm('Xóa tin nhắn ở phía bạn? Người khác vẫn có thể xem.'))return;
  lock.current=true;setBusy(true);setMutationError('');setMenu(null);const controller=new AbortController();write.current=controller;read.current?.abort();generation.current++;setLoading(false);
  try{
   const m=await messageApi.social(scope,id,target.id,body,controller.signal);if(!live.current||controller.signal.aborted)return;
   snapshot();
   if(body.action==='HIDE'){setMessages(old=>old.filter(x=>x.id!==target.id));if(edit?.id===target.id){setEdit(null);setDraft('');}if(reply?.id===target.id)setReply(null);}
   if(body.action==='REACT')setMessages(old=>old.map(x=>x.id===target.id?{...x,myReaction:body.reaction}:x));
   if(body.action==='REPLY'&&m){if(anchor.current)anchor.current.bottom=true;setMessages(old=>mergeChatMessages(old,[m]));setReply(null);setDraft('');setEmoji(false);clearTimeout(typingTimer.current);sendTyping(false);}
   if(body.action==='FORWARD')setForward(null);
   onChanged();
  }catch(e){if(live.current&&!controller.signal.aborted){if(blocked(e)){setMutationError(errorText(e));setManual(v=>v+1);}else setMutationError(errorText(e));}}
  finally{lock.current=false;if(live.current)setBusy(false);}
 }
 async function upload(e:ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];e.target.value='';if(!file||lock.current||denied||!ready||edit||reply)return;
  lock.current=true;setBusy(true);setMutationError('');const controller=new AbortController();write.current=controller;read.current?.abort();generation.current++;setLoading(false);clearTimeout(typingTimer.current);sendTyping(false);
  try{const m=await messageApi.upload(scope,id,file,controller.signal);if(!live.current||controller.signal.aborted)return;snapshot();if(anchor.current)anchor.current.bottom=true;setMessages(old=>mergeChatMessages(old,[m]));onChanged();}
  catch(e){if(live.current&&!controller.signal.aborted){if(blocked(e))fail(e);else setMutationError(errorText(e));}}finally{lock.current=false;if(live.current)setBusy(false);}
 }
 function submit(e:FormEvent){e.preventDefault();void mutate(edit?'EDIT':'SEND',edit??undefined);}
 return <>
 
 {!denied&&ready&&
  <MessengerAidContext
   key={scope+':'+id}
   scope={scope}
   id={id}
   revision={revision}
  />}
{!denied&&ready&&
   <MessengerAidHistory
     key={scope+':history:'+id}
     scope={scope}
     id={id}
     revision={revision}
   />
 }
 <div className="ccmsg-thread" ref={scroll} aria-label="Lịch sử tin nhắn" aria-busy={loading}>
  <div className="ccmsg-thread-spacer" aria-hidden="true"/>
  {next&&<button className="ccmsg-older" disabled={loading||busy||pageCount.current>=5} onClick={()=>void load(next)} type="button">{pageCount.current>=5?'Đã tải tối đa 150 tin nhắn trong phiên':'Tải tin nhắn cũ hơn'}</button>}
  {loading&&!ready&&<p className="ccmsg-note" role="status">Đang tải tin nhắn…</p>}
  {ready&&!messages.length&&<div className="ccmsg-thread-empty"><AccountAvatar userId={conversation.peer.profileVisible?conversation.peer.userId:undefined} name={conversationName(conversation)} size="xxl"/><strong>{conversationName(conversation)}</strong><span>Hãy bắt đầu cuộc trò chuyện.</span></div>}
  {messages.map(m=><div key={m.id} data-message-id={m.id} className={'ccmsg-message'+(m.isMine?' ccmsg-mine':'')}>
   {!m.isMine&&<AccountAvatar userId={conversation.peer.profileVisible?conversation.peer.userId:undefined} name={conversationName(conversation)} size="lg"/>}
   <div className="ccmsg-bubble-wrap"><div className={'ccmsg-bubble'+(m.deletedAt?' ccmsg-recalled':'')}>{!m.deletedAt&&m.replyPreview&&<div className="ccmsg-reply-preview">{m.replyPreview}</div>}{m.deletedAt?'Tin nhắn đã được thu hồi':m.type==='MEDIA'?<MessengerAttachment scope={scope} message={m}/>:m.content}</div>{!m.deletedAt&&(m.myReaction||m.peerReaction)&&<button type="button" className="ccmsg-reaction-badge" disabled={busy||!m.myReaction} aria-label="Bỏ cảm xúc của bạn" onClick={()=>void social(m,{action:'REACT',reaction:null})}>{m.myReaction?reactions[m.myReaction]:''}{m.peerReaction?reactions[m.peerReaction]:''}</button>}<small className="ccmsg-message-time">{new Date(m.createdAt).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'})}{m.editedAt&&!m.deletedAt?' · Đã chỉnh sửa':''}{seenId===m.id?' · Đã xem':''}</small></div>
   <div className="ccmsg-message-actions"><button type="button" className="ccmsg-round" aria-label="Tùy chọn tin nhắn" aria-expanded={menu===m.id} disabled={busy} onClick={e=>openMenu(e,m.id)}>⋯</button>{menu===m.id&&createPortal(<div className="ccmsg-message-menu ccmsg-menu-portal" style={menuPosition}>
   {!m.deletedAt&&<><div className="ccmsg-reaction-picker">{(Object.keys(reactions) as Reaction[]).map(r=><button type="button" key={r} aria-label={'Cảm xúc '+r} aria-pressed={m.myReaction===r} onClick={()=>void social(m,{action:'REACT',reaction:m.myReaction===r?null:r})}>{reactions[r]}</button>)}</div>
   {m.type==='TEXT'&&<><button type="button" onClick={()=>{setReply(m);setEdit(null);setMenu(null);input.current?.focus();}}>Trả lời</button>
   <button type="button" onClick={()=>{setForward(m);setMenu(null);}}>Chuyển tiếp</button></>}
   {m.isMine&&<>{m.type==='TEXT'&&<button type="button" onClick={()=>{setEdit(m);setReply(null);setDraft(m.content??'');setMenu(null);input.current?.focus();}}>Chỉnh sửa</button>}<button type="button" onClick={()=>void mutate('RECALL',m)}>Thu hồi</button></>}</>}
   {!m.isMine&&!m.deletedAt&&<button type="button" onClick={()=>{setReport(m.id);setMenu(null);}}>Báo cáo tin nhắn</button>}
   <button type="button" onClick={()=>void social(m,{action:'HIDE'})}>Xóa ở phía bạn</button></div>,document.body)}</div>
  </div>)}
  {typing&&ready&&!denied&&<p className="ccmsg-typing" role="status">Đang nhập…</p>}
 </div>
 {(error||mutationError)&&<div className="ccmsg-thread-error" role="alert">{error||mutationError}<button type="button" disabled={loading||busy} onClick={()=>{setMutationError('');setManual(v=>v+1);}}>Tải lại</button></div>}
 {report&&!denied&&<MessageReport scope={scope} id={id} mid={report} close={()=>setReport(null)}/>}
 {forward&&<ForwardPicker scope={scope} busy={busy} close={()=>setForward(null)} select={targetConversationId=>void social(forward,{action:'FORWARD',targetConversationId})}/>}
 {reply&&<div className="ccmsg-edit-notice"><span>Đang trả lời: {reply.content}</span><button type="button" disabled={busy} onClick={()=>setReply(null)}>Hủy</button></div>}
 {edit&&<div className="ccmsg-edit-notice">Đang chỉnh sửa tin nhắn <button type="button" disabled={busy} onClick={()=>{setEdit(null);setDraft('');}}>Hủy</button></div>}
 <form className="ccmsg-composer" onSubmit={submit}>
  {MEDIA_ENABLED&&<label className="ccmsg-attachment-pick" title="Gửi ảnh, video hoặc PDF"><span aria-hidden="true">＋</span><input aria-label="Đính kèm tệp" type="file" accept="image/jpeg,image/png,video/mp4,application/pdf" disabled={!ready||denied||busy||!!edit||!!reply} onChange={e=>void upload(e)}/></label>}
  <div className="ccmsg-emoji-wrap"><button className="ccmsg-round" type="button" disabled={!ready||denied||busy} aria-label="Chọn emoji" aria-expanded={emoji} onClick={()=>setEmoji(v=>!v)}>☺</button>{emoji&&<div className="ccmsg-emoji-menu">{emojis.map(e=><button type="button" key={e} onClick={()=>{if([...draft+e].length<=4000)changeDraft(draft+e);setEmoji(false);input.current?.focus();}}>{e}</button>)}</div>}</div>
  <textarea ref={input} rows={1} value={draft} disabled={!ready||denied||busy} maxLength={8000} onChange={e=>changeDraft(e.target.value)} placeholder="Aa" aria-label="Nội dung tin nhắn" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();void mutate(edit?'EDIT':'SEND',edit??undefined);}}}/>
  <button type="submit" className="ccmsg-send" disabled={!ready||denied||busy||!normalizeText(draft)} aria-label={edit?'Lưu chỉnh sửa':'Gửi tin nhắn'}>{busy?'…':edit?'✓':'➤'}</button>
 </form>
 </>;
}
