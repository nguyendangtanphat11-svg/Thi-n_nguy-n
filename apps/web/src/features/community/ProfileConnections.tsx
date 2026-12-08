// QA-PROFILE-005
import { useEffect,useRef,useState } from 'react';
import { Button,Modal } from '../../components/ui';
import { Loading,ErrorState,EmptyState } from '../../components/feedback';
import { getApiErrorMessage,isApiError } from '../../services/api-error';
import { useProfileRevision } from './profile-sync';
import { AccountAvatar } from './AccountAvatar';
import { ProfileLink } from './ProfileLink';
import { readCounts,readRelationship,changeRelationship,readConnections,type Counts,type Relationship,type Connection,type ConnectionKind } from './profile-relationships';
import { navigate } from '../../routes/use-location';

export function ConnectionCounts({scope,id,refresh=0}:{scope:string;id?:string;refresh?:number}){
 const revision=useProfileRevision();
 const [result,setResult]=useState<{key:string;data:Counts}|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const key=`${scope}:${id??'me'}:${revision}:${refresh}:${retry}`;
 useEffect(()=>{const a=new AbortController();setError('');void readCounts(scope,id,a.signal).then(data=>{if(!a.signal.aborted)setResult({key,data});}).catch(e=>{if(!a.signal.aborted){setResult(null);setError(getApiErrorMessage(e));}});return()=>a.abort();},[scope,id,key]);
 const base=id?`/profile/${id}`:'/profile';
 const counts=result?.key===key?result.data:null;
 return <div className="ccp-connection-counts">{counts?<><a href={`${base}?tab=followers`}><strong>{counts.followers.toLocaleString('vi-VN')}</strong> người theo dõi</a><a href={`${base}?tab=following`}><strong>{counts.following.toLocaleString('vi-VN')}</strong> đang theo dõi</a></>:error?<button type="button" onClick={()=>setRetry(v=>v+1)}>Không tải được số theo dõi · Thử lại</button>:<small role="status">Đang tải số theo dõi…</small>}</div>;
}

export function MemberRelationshipActions({scope,id,onChanged,onDenied}:{scope:string;id:string;onChanged:()=>void;onDenied:()=>void}){
 const [state,setState]=useState<Relationship|null>(null),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const lock=useRef(false),live=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{const a=new AbortController();setError('');void readRelationship(scope,id,a.signal).then(v=>{if(!a.signal.aborted)setState(v);}).catch(e=>{if(!a.signal.aborted){setState(null);setError(getApiErrorMessage(e));}});return()=>a.abort();},[scope,id,retry]);
 async function apply(kind:'follow'|'block'){
  if(!state||lock.current)return;lock.current=true;setBusy(true);setError('');
  try {
   await changeRelationship(scope,id,kind,kind==='block'||!state.following);
   if(kind==='block') {if(window.location.pathname===`/profile/${id}`)navigate('/friends?tab=blocks',true);return;}
   if(!live.current)return;
   setState(null);window.dispatchEvent(new Event('community-relationship-updated'));onChanged();
   const fresh=await readRelationship(scope,id);
   if(live.current)setState(fresh);
  } catch(e){if(live.current){setError(getApiErrorMessage(e));if(kind==='follow'&&isApiError(e)&&[401,404].includes(e.status??0))onDenied();}}
  finally{lock.current=false;if(live.current){setBusy(false);setConfirm(false);}}
 }
 return <div className="ccp-relationship-actions"><div className="ccp-relationship-buttons">
  <Button variant={state?.following?'outline':'primary'} loading={busy&&!confirm} disabled={!state||state.blocked||busy} onClick={()=>void apply('follow')}>{state?.following?'Đang theo dõi':'Theo dõi'}</Button>
  <details className="ccp-more-actions">
  <summary aria-label="Thao tác khác" title="Thao tác khác">
    <span aria-hidden="true">···</span>
  </summary>
  <div className="ccp-more-menu">
    <button
      type="button"
      disabled={!state||state.blocked||busy}
      onClick={()=>setConfirm(true)}
    >
      Chặn thành viên
    </button>
  </div>
</details></div>
  {error&&<div role="alert" className="ccp-hint">{error} <button type="button" onClick={()=>setRetry(v=>v+1)}>Thử lại</button></div>}
  <Modal open={confirm} title="Chặn thành viên này?" onClose={()=>{if(!busy)setConfirm(false);}}><p>Hai tài khoản sẽ không thể xem hồ sơ của nhau theo chính sách chặn hiện tại. Bạn có thể bỏ chặn trong trang cá nhân của mình.</p><div className="ccp-actions"><Button variant="outline" disabled={busy} onClick={()=>setConfirm(false)}>Hủy</Button><Button variant="danger" loading={busy} onClick={()=>void apply('block')}>Xác nhận chặn</Button></div></Modal>
 </div>;
}

export function MemberConnections({scope,id,kind,refresh=0,onDenied}:{scope:string;id:string;kind:ConnectionKind;refresh?:number;onDenied:()=>void}){
 const revision=useProfileRevision();
 const [rows,setRows]=useState<Connection[]>([]),[cursor,setCursor]=useState<string|null>(null),[query,setQuery]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(true),[retry,setRetry]=useState(0);
 const flight=useRef<AbortController|null>(null);
 async function load(next:string|null){
  flight.current?.abort();const a=new AbortController();flight.current=a;setBusy(true);setError('');
  try {const p=await readConnections(scope,id,kind,next,a.signal);if(!a.signal.aborted){setRows(old=>next?[...old,...p.items.filter(x=>!old.some(y=>y.userId===x.userId))]:p.items);setCursor(p.nextCursor);}}
  catch(e){if(!a.signal.aborted){setRows([]);setCursor(null);setError(getApiErrorMessage(e));if(isApiError(e)&&[401,403,404].includes(e.status??0))onDenied();}}
  finally{if(!a.signal.aborted)setBusy(false);}
 }
 useEffect(()=>{setRows([]);setCursor(null);void load(null);return()=>flight.current?.abort();},[scope,id,kind,revision,refresh,retry]);
 const filtered=rows.filter(x=>(x.displayName||'Thành viên cộng đồng').toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
 return <section className="ccw-panel ccp-connections"><h2>{kind==='followers'?'Người theo dõi':'Đang theo dõi'}</h2>
  <label className="ccw-form">Tìm trong danh sách đã tải<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tên thành viên"/></label>
  {error?<ErrorState description={error} onRetry={()=>setRetry(v=>v+1)}/>:<><ul>{filtered.map(m=><li key={m.userId}><ProfileLink userId={m.userId} label="Xem hồ sơ thành viên"><AccountAvatar userId={m.userId} name={m.displayName||'Thành viên cộng đồng'}/></ProfileLink><ProfileLink userId={m.userId}>{m.displayName||'Thành viên cộng đồng'}</ProfileLink></li>)}</ul>
  {busy&&<Loading/>}{!busy&&!filtered.length&&<EmptyState title={query?'Không tìm thấy trong danh sách đã tải':'Chưa có thành viên hiển thị'}/>}{cursor&&<Button variant="outline" disabled={busy} onClick={()=>void load(cursor)}>Xem thêm</Button>}</>}
 </section>;
}
