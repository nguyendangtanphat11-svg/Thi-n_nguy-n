import { useEffect,useRef,useState } from 'react';
import { groupApi } from './group-api';
import type { DiscoveryGroup, GroupCategory, GroupFilters as Filters } from './group.types';
import { GroupCard } from './GroupCard';
import { GroupFilters } from './GroupFilters';
import { getApiErrorMessage } from '../../services/api-error';
import { useProfileRevision } from '../community/profile-sync';
import './groups.css';
export function GroupDiscovery({scope,viewer}:{scope:string;viewer:string}) {
 return <DiscoveryBody key={JSON.stringify([scope,viewer])} scope={scope}/>;
}
function DiscoveryBody({scope}:{scope:string}) {
 const [categories,setCategories]=useState<GroupCategory[]>([]),[categoryError,setCategoryError]=useState('');
 const [filters,setFilters]=useState<Filters>({}),[mode,setMode]=useState<'discover'|'recommendations'>('discover');
 const [rows,setRows]=useState<DiscoveryGroup[]>([]),[cursor,setCursor]=useState<string|null>(null),[busy,setBusy]=useState(true),[pending,setPending]=useState<string|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[revision,refresh]=useState(0);
 const flight=useRef<AbortController|null>(null),live=useRef(false),lock=useRef(false); const profileRevision=useProfileRevision();
 useEffect(()=>{live.current=true;return()=>{live.current=false;flight.current?.abort();};},[]);
 useEffect(()=>{const a=new AbortController();setCategoryError('');void groupApi.categories(scope,a.signal).then(v=>{if(!a.signal.aborted)setCategories(v);}).catch(e=>{if(!a.signal.aborted){setCategories([]);setCategoryError(getApiErrorMessage(e));}});return()=>a.abort();},[scope,revision]);
 async function load(next:string|null){
  if(lock.current)return;flight.current?.abort();const a=new AbortController();flight.current=a;setBusy(true);setError('');if(next===null){setRows([]);setCursor(null);}
  try{const api=mode==='recommendations'?groupApi.recommendations:filters.q?groupApi.search:groupApi.discover;const page=await api(scope,{...filters,cursor:next},a.signal);if(a.signal.aborted||flight.current!==a)return;setRows(old=>next?[...new Map([...old,...page.items].map(r=>[r.id,r])).values()]:page.items);setCursor(page.nextCursor);}
  catch(e){if(!a.signal.aborted&&flight.current===a){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
  finally{if(flight.current===a){flight.current=null;if(!a.signal.aborted)setBusy(false);}}
 }
 useEffect(()=>{void load(null);return()=>{flight.current?.abort();flight.current=null;};},[scope,filters,mode,revision,profileRevision]);
 useEffect(()=>{const check=()=>{if(document.visibilityState==='visible'&&!lock.current)refresh(n=>n+1);};const timer=window.setInterval(check,60000);window.addEventListener('focus',check);return()=>{window.clearInterval(timer);window.removeEventListener('focus',check);};},[]);
 async function act(row:DiscoveryGroup,cancel:boolean){if(lock.current||flight.current)return;if(cancel?row.membership?.status!=='PENDING':!row.canJoin)return;lock.current=true;setPending(row.id);setNotice('');setError('');try{if(cancel){await groupApi.cancelJoin(scope,row.id);if(live.current)setNotice('Đã hủy yêu cầu tham gia.');}else{const m=await groupApi.join(scope,row.id);if(live.current)setNotice(m.status==='ACTIVE'?'Đã tham gia nhóm.':m.status==='PENDING'?'Đã gửi yêu cầu tham gia.':'Đã nhận kết quả từ máy chủ.');}if(live.current)window.dispatchEvent(new Event('community-group-membership-updated'));}catch(e){if(live.current)setError(getApiErrorMessage(e));}finally{lock.current=false;if(live.current){setPending(null);refresh(n=>n+1);}}}
 return <section className="ccw-stack cc-group-discovery" aria-label="Khám phá nhóm" aria-busy={busy||pending!==null}>
  <GroupFilters categories={categories} busy={busy||pending!==null} onApply={f=>{setNotice('');setRows([]);setCursor(null);setFilters(f);}}/>
  <div className="ccgl-section-head"><h2>{mode==='discover'?'Khám phá cộng đồng':'Nhóm dành cho bạn'}</h2><button type="button" className="ccgl-refresh" disabled={busy||pending!==null} onClick={()=>refresh(n=>n+1)}>↻ Làm mới</button></div>
  <div className="ccgl-subtabs" aria-label="Chế độ khám phá">{(['discover','recommendations'] as const).map(t=><button key={t} type="button" aria-pressed={mode===t} disabled={busy||pending!==null} onClick={()=>{if(t===mode)return;setRows([]);setCursor(null);setNotice('');setMode(t);}}>{t==='discover'?'Tất cả nhóm':'Gợi ý cho bạn'}</button>)}</div>
  {categoryError&&<p role="alert" className="ccw-error">Không tải được danh mục: {categoryError}</p>}{notice&&<p role="status" className="ccw-success">{notice}</p>}{error&&<p role="alert" className="ccw-error">{error}</p>}
  <div className="cc-group-grid ccgl-grid">{rows.map(row=><GroupCard key={row.id} scope={scope} group={row} busy={busy||pending!==null} onJoin={()=>void act(row,false)} onCancel={()=>void act(row,true)}/>)}</div>
  {busy&&<p role="status" className="ccw-muted">Đang tải nhóm…</p>}{!busy&&!error&&!rows.length&&<p className="ccw-panel ccw-muted">Không tìm thấy nhóm phù hợp.</p>}
  {cursor&&!error&&<button type="button" className="ccw-button ccw-outline ccgl-more" disabled={busy||pending!==null} onClick={()=>void load(cursor)}>Xem thêm nhóm</button>}
 </section>;
}
