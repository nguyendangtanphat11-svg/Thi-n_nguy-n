import { useEffect, useRef, useState } from 'react';
import { GroupCardShell } from './GroupCard';
import { getApiErrorMessage } from '../../services/api-error';
import { useProfileRevision } from '../community/profile-sync';
import { groupApi } from './group-api';
import { GroupFilters } from './GroupFilters';
import type { DiscoveryGroup, GroupCategory, GroupFilters as Filters, GroupRole } from './group.types';
import './groups.css';
import './my-groups.css';

type Tab = 'ACTIVE' | 'MANAGED' | 'PENDING';
const labels: Record<GroupRole,string> = {OWNER:'Chủ nhóm',ADMIN:'Quản trị viên',MODERATOR:'Kiểm duyệt viên',MEMBER:'Thành viên'};
export function MyGroups({scope,viewer}:{scope:string;viewer:string}) {
  return <MyGroupsBody key={JSON.stringify([scope,viewer])} scope={scope}/>;
}
function MyGroupsBody({scope}:{scope:string}) {
  const [tab,setTab]=useState<Tab>('ACTIVE');
  const [filters,setFilters]=useState<Filters>({});
  const [categories,setCategories]=useState<GroupCategory[]>([]);
  const [categoryError,setCategoryError]=useState('');
  const [rows,setRows]=useState<DiscoveryGroup[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [busy,setBusy]=useState(true);
  const [pending,setPending]=useState<string|null>(null);
  const [selected,setSelected]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [revision,refresh]=useState(0);
  const flight=useRef<AbortController|null>(null), live=useRef(false), lock=useRef(false);
  const profileRevision=useProfileRevision();
  const deferred=useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false;flight.current?.abort();};},[]);
  useEffect(()=>{const a=new AbortController();setCategoryError('');void groupApi.categories(scope,a.signal).then(v=>{if(!a.signal.aborted)setCategories(v);}).catch(e=>{if(!a.signal.aborted){setCategories([]);setCategoryError(getApiErrorMessage(e));}});return()=>a.abort();},[scope,revision]);
  async function load(next:string|null){
    if(lock.current){deferred.current=true;return;}
    flight.current?.abort();const a=new AbortController();flight.current=a;
    setBusy(true);setError('');setSelected(null);
    if(next===null){setRows([]);setCursor(null);}
    try{
      const page=await groupApi.mine(scope,{...filters,membershipStatus:tab==='PENDING'?'PENDING':'ACTIVE',cursor:next},a.signal);
      if(a.signal.aborted||flight.current!==a)return;
      setRows(old=>next?[...new Map([...old,...page.items].map(r=>[r.id,r])).values()]:page.items);
      setCursor(page.nextCursor);
    }catch(e){if(!a.signal.aborted&&flight.current===a){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
    finally{if(flight.current===a){flight.current=null;if(!a.signal.aborted)setBusy(false);}}
  }
  useEffect(()=>{void load(null);return()=>{flight.current?.abort();flight.current=null;};},[scope,tab,filters,revision,profileRevision]);
  useEffect(()=>{
    const check=()=>{if(document.visibilityState!=='visible')return;if(lock.current){deferred.current=true;return;}refresh(n=>n+1);};
    const timer=window.setInterval(check,60000);
    window.addEventListener('focus',check);window.addEventListener('community-group-membership-updated',check);
    document.addEventListener('visibilitychange',check);
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',check);window.removeEventListener('community-group-membership-updated',check);document.removeEventListener('visibilitychange',check);};
  },[]);
  async function act(row:DiscoveryGroup){
    const m=row.membership;
    if(lock.current||flight.current||selected!==row.id||!m||m.role==='OWNER'||(m.status!=='ACTIVE'&&m.status!=='PENDING'))return;
    lock.current=true;let success=false;setPending(row.id);setError('');setNotice('');
    try{
      if(m.status==='PENDING')await groupApi.cancelJoin(scope,row.id);else await groupApi.leave(scope,row.id);
      success=true;if(live.current){setRows(old=>old.filter(r=>r.id!==row.id));setNotice(m.status==='PENDING'?'Đã hủy yêu cầu tham gia.':'Đã rời nhóm.');window.dispatchEvent(new Event('community-group-membership-updated'));}
    }catch(e){if(live.current){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
    finally{lock.current=false;if(live.current){setPending(null);setSelected(null);deferred.current=false;if(success)refresh(n=>n+1);}}
  }
  const visible=tab==='MANAGED'?rows.filter(r=>r.membership?.status==='ACTIVE'&&r.membership.role!=='MEMBER'):rows;
  return <section className="ccw-stack cc-my-groups" aria-label="Nhóm của tôi" aria-busy={busy||pending!==null}>
    <GroupFilters categories={categories} busy={busy||pending!==null} onApply={f=>{setRows([]);setCursor(null);setNotice('');setFilters(f);}}/>
    <div className="ccgl-section-head"><h2>Nhóm của tôi</h2><button type="button" className="ccgl-refresh" disabled={busy||pending!==null} onClick={()=>refresh(n=>n+1)}>↻ Làm mới</button></div>
    <div className="ccgl-subtabs" aria-label="Trạng thái nhóm">{(['ACTIVE','MANAGED','PENDING'] as const).map(t=><button key={t} type="button" aria-pressed={tab===t} disabled={busy||pending!==null} onClick={()=>{if(t===tab)return;setRows([]);setCursor(null);setSelected(null);setNotice('');setTab(t);}}>{t==='ACTIVE'?'Đã tham gia':t==='MANAGED'?'Đang quản lý':'Chờ xét duyệt'}</button>)}</div>
    {categoryError&&<p className="ccw-error" role="alert">Không tải được danh mục: {categoryError}</p>}
    {notice&&<p role="status" className="ccw-success">{notice}</p>}{error&&<p role="alert" className="ccw-error">{error}</p>}
    <div className="cc-group-grid ccgl-grid">{visible.map(row=>{const m=row.membership;if(!m)return null;return <GroupCardShell key={row.id} scope={scope} group={row}>
      <span className="cc-my-group-role">{m.status==='PENDING'?'Đang chờ xét duyệt':labels[m.role]}</span>
      {m.role!=='OWNER'&&<button className="ccw-button ccw-outline" type="button" disabled={busy||pending!==null} onClick={()=>setSelected(row.id)}>{m.status==='PENDING'?'Hủy yêu cầu':'Rời nhóm'}</button>}
      {selected===row.id&&m.role!=='OWNER'&&<div className="cc-my-group-confirm"><p>{m.status==='PENDING'?'Bạn muốn hủy yêu cầu tham gia nhóm?':'Bạn muốn rời nhóm này? Bạn sẽ mất quyền thành viên và quyền quản lý nếu có.'}</p><div className="cc-group-actions"><button type="button" className="ccw-button ccw-danger" disabled={busy||pending!==null} onClick={()=>void act(row)}>Xác nhận</button><button type="button" className="ccw-button ccw-outline" disabled={pending!==null} onClick={()=>setSelected(null)}>Quay lại</button></div></div>}
    </GroupCardShell>;})}</div>
    {busy&&<p role="status">Đang tải nhóm…</p>}{!busy&&!error&&!visible.length&&<p className="ccw-panel ccw-muted">{cursor?'Chưa có nhóm phù hợp trong các trang đã tải. Chọn Xem thêm nhóm.':tab==='PENDING'?'Không có yêu cầu đang chờ.':'Không có nhóm phù hợp.'}</p>}
    {cursor&&!error&&<button type="button" className="ccw-button ccw-outline ccgl-more" disabled={busy||pending!==null} onClick={()=>void load(cursor)}>Xem thêm nhóm</button>}
  </section>;
}
