import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AccountAvatar } from './AccountAvatar';
import { ProfileLink } from './ProfileLink';
import { FeedIcon } from './FeedIcon';
import { isId, request, type SessionScope } from './workspace-api';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import { useAuth } from '../../hooks/useAuth';
import './post-like-people.css';

type Person = {userId:string; displayName:string|null};
type Page = {items:Person[]; nextCursor:string|null};
const record = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
function person(v:unknown):v is Person {
  return record(v) && isId(v.userId) && (v.displayName===null || typeof v.displayName==='string');
}
async function list(scope:string, path:string, cursor:string|null, signal:AbortSignal):Promise<Page> {
  const q = new URLSearchParams({limit:'20'});
  if(cursor!==null)q.set('cursor',cursor);
  const v=await request(path+'?'+q,scope,'GET',undefined,signal);
  if(!record(v)||!Array.isArray(v.items)||v.items.length>20||!v.items.every(person)||new Set(v.items.map(p=>p.userId)).size!==v.items.length||!(v.nextCursor===null||isId(v.nextCursor))||(v.nextCursor!==null&&(v.items.length!==20||(cursor!==null&&BigInt(v.nextCursor)>=BigInt(cursor)))))throw createInvalidResponseError();
  return {items:v.items,nextCursor:v.nextCursor};
}
export function PostLikePeople({scope,postId,groupId,count}:{scope:SessionScope;postId:string;groupId?:string;count:number}) {
  const [open,setOpen]=useState(false);
  const valid=scope!==null&&isId(postId)&&(groupId===undefined||isId(groupId));
  const path=groupId===undefined?`/posts/${postId}/likes`:`/groups/${groupId}/posts/${postId}/likes`;
  const label=<><span className="cc-like-people-icon"><FeedIcon name="like"/></span>{count} lượt thích</>;
  if(!valid||count===0)return <span className="cc-like-people-static">{label}</span>;
  return <><button className="cc-like-people-trigger" type="button" aria-haspopup="dialog" aria-label={`Xem người đã thích (${count} lượt thích)`} onClick={()=>setOpen(true)}>{label}</button>{open&&scope!==null&&<PeopleDialog key={JSON.stringify([scope,path,count])} scope={scope} path={path} count={count} onClose={()=>setOpen(false)}/>}</>;
}
function PeopleDialog({scope,path,count,onClose}:{scope:string;path:string;count:number;onClose:()=>void}){
  const {auth}=useAuth();
  const dialog=useRef<HTMLDialogElement>(null), flight=useRef<AbortController|null>(null);
  const [rows,setRows]=useState<Person[]>([]),[cursor,setCursor]=useState<string|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  async function load(next:string|null){
    if(flight.current)return;
    const a=new AbortController();flight.current=a;setLoading(true);setError('');
    try {const r=await list(scope,path,next,a.signal);if(!a.signal.aborted){setRows(old=>next===null?r.items:[...old,...r.items.filter(p=>!old.some(x=>x.userId===p.userId))]);setCursor(r.nextCursor);}}
    catch(e){if(!a.signal.aborted){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
    finally{if(flight.current===a){flight.current=null;if(!a.signal.aborted)setLoading(false);}}
  }
  useEffect(()=>{
    const el=dialog.current;
    if(!el)return;
    const previous=document.activeElement;
    el.showModal();void load(null);
    return ()=>{flight.current?.abort();flight.current=null;if(el.open)el.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};
  },[scope,path]);
  // Close on session changes or when the tab is hidden; no persistent identity cache.
  useEffect(()=>{if(auth.status!=='authenticated'||auth.sessionId!==scope)onClose();},[auth,scope,onClose]);
  useEffect(()=>{const hide=()=>{if(document.visibilityState!=='visible')onClose();};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[onClose]);
  return createPortal(<dialog className="cc-like-people-dialog" ref={dialog} aria-label="Những người đã thích" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="cc-like-people-panel"><header><h2>Những người đã thích</h2><button type="button" aria-label="Đóng" autoFocus onClick={onClose}>×</button></header>
    <div className="cc-like-people-summary"><span className="cc-like-people-icon"><FeedIcon name="like"/></span><strong>Tất cả · {count}</strong></div>
    <div className="cc-like-people-list" aria-busy={loading}>
      {rows.map(p=>{const name=p.displayName?.trim()||'Thành viên cộng đồng';const own=auth.status==='authenticated'&&auth.userId===p.userId;return <div className="cc-like-person" key={p.userId}><ProfileLink userId={p.userId} own={own} label={`Xem hồ sơ ${name}`}><AccountAvatar userId={p.userId} own={own} name={name} size="md"/></ProfileLink><ProfileLink userId={p.userId} own={own}>{name}{own?' (Bạn)':''}</ProfileLink><span className="cc-like-people-icon"><FeedIcon name="like"/></span></div>;})}
      {loading&&<p role="status">Đang tải…</p>}{error&&<div role="alert"><p>{error}</p><button type="button" onClick={()=>void load(null)}>Thử lại</button></div>}
      {!loading&&!error&&!rows.length&&<p>Không có hồ sơ được phép hiển thị.</p>}
      {cursor!==null&&!error&&<button type="button" className="cc-like-more" disabled={loading} onClick={()=>void load(cursor)}>Xem thêm</button>}
    </div><footer>Chỉ hiển thị những hồ sơ bạn có quyền xem.</footer></div></dialog>,document.body);
}
