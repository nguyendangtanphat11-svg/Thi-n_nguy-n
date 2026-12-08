import { useProfileRevision } from '../community/profile-sync';
import { GroupMemberIdentity } from './GroupMemberIdentity';
import { useEffect, useRef, useState } from 'react';
import { groupDetailApi, type GroupMemberFilters } from './group-detail-api';
import type { GroupDetail, GroupMember, GroupRole } from './group.types';
import { getApiErrorMessage } from '../../services/api-error';
import './group-members-rules.css';
import './group-member-search.css';
import { GroupMemberRoleBadge, GroupMemberSections } from './GroupMemberTools';

type Props = {scope:string; group:GroupDetail; revision?:number};
const roles:Record<GroupRole,string> = {OWNER:'Chủ sở hữu',ADMIN:'Quản trị viên',MODERATOR:'Kiểm duyệt viên',MEMBER:'Thành viên'};
export function GroupMembers(props:Props) {
 if(props.group.membership?.status!=='ACTIVE') return <p className="ccw-panel">Chỉ thành viên được xem danh sách này.</p>;
 return <MemberSearch key={JSON.stringify([props.scope,props.group.id,props.group.membership.role,props.revision])} {...props}/>;
}
function MemberSearch(props:Props){
 const [q,setQ]=useState('');
 const [role,setRole]=useState<GroupRole|'ALL'>('ALL');
 const [applied,setApplied]=useState<GroupMemberFilters>({});
 const term=q.trim();
 const invalid=term.includes(String.fromCharCode(0))||/[\uD800-\uDFFF]/u.test(term);
 const changed=(applied.q??'')!==term||(applied.role??'ALL')!==role;
 function apply(){if(!invalid)setApplied({...(!term?{}:{q:term}),...(role==='ALL'?{}:{role})});}
 return <section className="ccw-panel cc-gmr">
  <div className="ccgm-v2-title"><h2>Thành viên</h2>{props.group.memberCount != null && <span className="ccw-muted">{props.group.memberCount} thành viên</span>}</div>
  <form className="ccw-form cc-gmr-search" onSubmit={e=>{e.preventDefault();apply();}}>
   <label>Tìm thành viên<input type="search" value={q} maxLength={200} onChange={e=>setQ(e.target.value)} placeholder="Tên hiển thị hoặc ID"/></label>
   <label>Chức vụ<select value={role} onChange={e=>{const v=e.target.value;if(v==='ALL'||Object.hasOwn(roles,v))setRole(v as GroupRole|'ALL');}}><option value="ALL">Tất cả</option>{(Object.keys(roles) as GroupRole[]).map(r=><option key={r} value={r}>{roles[r]}</option>)}</select></label>
   <button className="ccw-button ccw-primary" type="submit" disabled={invalid}>Tìm</button>
   {(q||role!=='ALL'||applied.q||applied.role)&&<button className="ccw-button ccw-outline" type="button" onClick={()=>{setQ('');setRole('ALL');setApplied({});}}>Xóa lọc</button>}
  </form>
  {invalid?<p className="ccw-error" role="alert">Từ khóa không hợp lệ.</p>:changed?<p className="ccw-muted">Nhấn Tìm để áp dụng bộ lọc mới.</p>:null}
  <Members key={JSON.stringify([applied.q??'',applied.role??'ALL'])} {...props} filters={applied}/>
 </section>;
}
function Members({scope,group,filters}:Props&{filters:GroupMemberFilters}) {
 const profileRevision=useProfileRevision();
 const [rows,setRows]=useState<GroupMember[]>([]);
 const [cursor,setCursor]=useState<string|null>(null);
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState('');
 const flight=useRef<AbortController|null>(null);
 async function load(next:string|null) {
  if(flight.current&&next!==null)return;
  flight.current?.abort(); const a=new AbortController();flight.current=a;
  setBusy(true);setError('');if(next===null){setRows([]);setCursor(null);}
  try {
   const p=await groupDetailApi.members(scope,group.id,next,a.signal,filters);
   if(a.signal.aborted||flight.current!==a)return;
   setRows(old=>next===null?p.items:[...new Map([...old,...p.items].map(m=>[m.id,m])).values()]);setCursor(p.nextCursor);
  }catch(e){if(!a.signal.aborted&&flight.current===a){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
  finally{if(flight.current===a){flight.current=null;setBusy(false);}}
 }
 useEffect(()=>{
  const clear=()=>{flight.current?.abort();flight.current=null;setRows([]);setCursor(null);setBusy(false);};
  const refresh=()=>{if(document.visibilityState==='visible')void load(null);else clear();};
  refresh();const timer=window.setInterval(refresh,60_000);
  window.addEventListener('focus',refresh);window.addEventListener('community-relationship-updated',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{flight.current?.abort();flight.current=null;window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('community-relationship-updated',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[scope,group.id,profileRevision]);
 return <div className="cc-gmr-results" aria-busy={busy}>
  <div className="ccw-section-head"><p className="ccw-muted" role="status">{busy?'Đang tải kết quả…':`Đã tải ${rows.length} kết quả${cursor?' · còn kết quả khác':''}`}</p><button className="ccw-button ccw-outline" type="button" disabled={busy} onClick={()=>void load(null)}>Làm mới</button></div>
  {error&&<p className="ccw-error" role="alert">{error} <button type="button" onClick={()=>void load(null)}>Thử lại</button></p>}
  <GroupMemberSections rows={rows} member={m=>m} renderRow={m=><article className="cc-gmr-member ccgm-v2-person" key={m.id}><GroupMemberIdentity scope={scope} userId={m.userId} identity={m.identity}>{m.joinedAt?<small>Tham gia {new Date(m.joinedAt).toLocaleDateString('vi-VN')}</small>:null}</GroupMemberIdentity><GroupMemberRoleBadge role={m.role}/></article>}/>
  {busy&&<p role="status">Đang tải thành viên…</p>}
  {!busy&&!error&&!rows.length&&<p className="ccw-muted">Không có thành viên phù hợp với bộ lọc.</p>}
  {!busy&&!error&&cursor&&<button type="button" className="ccw-button ccw-outline" onClick={()=>void load(cursor)}>Tải thêm thành viên</button>}
 </div>;
}
