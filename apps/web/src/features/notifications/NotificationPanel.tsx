import {useNotificationSocket} from './notification-socket';
import {useEffect,useState,useRef} from 'react';
import {request} from '../community/workspace-api';
import {ApiError} from '../../services/api-error';
import {retryDelayMs} from '../community/background-read-gate';
import {Icon} from '../../components/ui';
import './notifications.css';
import { notificationPresentation, validNoticeId } from './notification-presentation';
// ORG-SIMPLE.04.2.14.4C

type Notice={
  campaignId?:string|null;id:string;type:string;title:string;body:string|null;readAt:string|null;createdAt:string;postId:string|null;groupId?:string|null;groupPostId?:string|null};
type Page={items:Notice[];nextCursor:string|null};
const id=validNoticeId;
function obj(x:unknown):x is Record<string,unknown>{return !!x&&typeof x==='object'&&!Array.isArray(x);}
function notice(x:unknown):x is Notice{
  return obj(x)&&
    (
      x.campaignId===undefined||
      x.campaignId===null||
      id(x.campaignId)
    )&&id(x.id)&&typeof x.type==='string'&&typeof x.title==='string'&&(x.body===null||typeof x.body==='string')&&(x.readAt===null||typeof x.readAt==='string')&&typeof x.createdAt==='string'&&Number.isFinite(Date.parse(x.createdAt))&&(x.postId===null||id(x.postId))&&(x.groupId===undefined||x.groupId===null||id(x.groupId))&&(x.groupPostId===undefined||x.groupPostId===null||id(x.groupPostId));}
async function list(scope:string,unread:boolean,cursor:string|null,signal?:AbortSignal):Promise<Page>{const q=new URLSearchParams({limit:'20',unread:String(unread)});if(cursor)q.set('cursor',cursor);const r=await request('/me/notifications?'+q,scope,'GET',undefined,signal);if(!obj(r)||!Array.isArray(r.items)||!r.items.every(notice)||!(r.nextCursor===null||id(r.nextCursor)))throw new Error('Dữ liệu không hợp lệ');return {items:r.items,nextCursor:r.nextCursor};}
const changed=()=>window.dispatchEvent(new Event('cc-notifications-changed'));
export function NotificationPanel({scope,compact=false}:{scope:string;compact?:boolean}){
 const [unread,setUnread]=useState(false),[items,setItems]=useState<Notice[]>([]),[cursor,setCursor]=useState<string|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[rev,setRev]=useState(0);
 const generation=useRef(0);
 const pendingRefresh=useRef(false);
 useEffect(()=>{const refresh=()=>{if(busy)pendingRefresh.current=true;else setRev(v=>v+1);};window.addEventListener('cc-notifications-realtime',refresh);return()=>window.removeEventListener('cc-notifications-realtime',refresh);},[scope,busy]);
 useEffect(()=>{if(!busy&&pendingRefresh.current){pendingRefresh.current=false;setRev(v=>v+1);}},[busy]);
 useEffect(()=>{const g=++generation.current,c=new AbortController();setBusy(true);setError('');setItems([]);setCursor(null);list(scope,unread,null,c.signal).then(r=>{if(g===generation.current&&!c.signal.aborted){setItems(r.items);setCursor(r.nextCursor);}}).catch(()=>{if(!c.signal.aborted)setError('Không thể tải thông báo.');}).finally(()=>{if(!c.signal.aborted)setBusy(false);});return()=>{c.abort();generation.current++;};},[scope,unread,rev]);
 async function more(){if(busy||!cursor)return;const g=generation.current;setBusy(true);try{const r=await list(scope,unread,cursor);if(g===generation.current){setItems(v=>[...v,...r.items.filter(n=>!v.some(x=>x.id===n.id))]);setCursor(r.nextCursor);}}catch{if(g===generation.current)setError('Không thể tải thêm.');}finally{if(g===generation.current)setBusy(false);}}
 async function read(n?:Notice){if(busy)return;const g=generation.current;setBusy(true);setError('');try{await request(n?'/me/notifications/'+n.id+'/read':'/me/notifications/read-all',scope,'PATCH');if(g===generation.current){changed();setRev(v=>v+1);}}catch{if(g===generation.current){setError('Không thể cập nhật thông báo.');setBusy(false);}}}
 return <section className="ccn-panel" aria-label="Thông báo"><div className="ccn-heading"><h2>Thông báo</h2><button type="button" disabled={busy} onClick={()=>void read()}>Đọc tất cả</button></div><div className="ccn-tabs"><button type="button" aria-pressed={!unread} onClick={()=>setUnread(false)}>Tất cả</button><button type="button" aria-pressed={unread} onClick={()=>setUnread(true)}>Chưa đọc</button><button type="button" disabled={busy} onClick={()=>setRev(v=>v+1)}>Làm mới</button></div>{error&&<p role="alert">{error}</p>}{items.map(n=>{const presentation=notificationPresentation(n);return <article key={n.id} className={'ccn-item'+(!n.readAt?' ccn-unread':'')}><Icon name={presentation.icon}/><div><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.createdAt).toLocaleString('vi-VN')}</small><div className="ccn-actions">{!n.readAt&&<button type="button" disabled={busy} onClick={()=>void read(n)}>Đánh dấu đã đọc</button>}{presentation.link && <a href={presentation.link.href}>{presentation.link.label}</a>}</div></div></article>;})}{busy&&<p role="status">Đang tải…</p>}{!busy&&!error&&!items.length&&<p>Không có thông báo.</p>}{cursor&&!compact&&<button type="button" disabled={busy} onClick={()=>void more()}>Tải thêm</button>}{compact&&<a className="ccn-all" href="/notifications">Xem tất cả thông báo</a>}</section>;
}
export function NotificationBell({scope}:{scope:string}){
 useNotificationSocket(scope);
 const [open,setOpen]=useState(false),[count,setCount]=useState<number|null>(null);const root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
   let active=true, running=false, queued=false;
   let nextAllowed=0;
   let timer:number|undefined;
   setCount(null);
   function schedule(){
     if(!active||document.hidden)return;
     queued=true;
     if(running||timer!==undefined)return;
     timer=window.setTimeout(()=>{
       timer=undefined;
       if(!active||document.hidden)return;
       if(Date.now()<nextAllowed){schedule();return;}
       void refresh();
     },Math.min(60_000,Math.max(0,nextAllowed-Date.now())));
   }
   async function refresh(){
     if(!active||document.hidden||running)return;
     queued=false;running=true;nextAllowed=Date.now()+5_000;
     try{
       const r=await request('/me/notifications/unread-count',scope);
       if(active&&obj(r)&&typeof r.unreadCount==='number'&&Number.isSafeInteger(r.unreadCount)&&r.unreadCount>=0)setCount(r.unreadCount);
     }catch(error){
       if(active){
         setCount(null);
         if(error instanceof ApiError&&error.status===429)nextAllowed=Math.max(nextAllowed,Date.now()+retryDelayMs(error.retryAfter));
       }
     }finally{running=false;if(queued)schedule();}
   }
   schedule();
   const poll=window.setInterval(schedule,60_000);
   window.addEventListener('cc-notifications-changed',schedule);
   window.addEventListener('cc-notifications-realtime',schedule);
   document.addEventListener('visibilitychange',schedule);
   return()=>{active=false;window.clearInterval(poll);if(timer!==undefined)window.clearTimeout(timer);window.removeEventListener('cc-notifications-changed',schedule);window.removeEventListener('cc-notifications-realtime',schedule);document.removeEventListener('visibilitychange',schedule);};
 },[scope]);
 useEffect(()=>{if(!open)return;const click=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false);};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus();}};document.addEventListener('pointerdown',click);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',click);document.removeEventListener('keydown',key);};},[open]);
 return <div className="ccn-bell" ref={root}><button ref={button} type="button" className="cc-social-icon" aria-label={'Thông báo'+(count===null?'':': '+count+' chưa đọc')} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Icon name="notifications" size="lg"/>{count!==null&&count>0&&<span className="ccn-count">{count>99?'99+':count}</span>}</button>{open&&<div className="ccn-dropdown"><NotificationPanel scope={scope} compact/></div>}</div>;
}
