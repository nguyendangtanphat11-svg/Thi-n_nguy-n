import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui';
import { EmptyState, ErrorState, Skeleton } from '../../components/feedback';
import { getApiErrorMessage, isApiError } from '../../services/api-error';
import { AccountAvatar } from './AccountAvatar';
import { ProfileLink } from './ProfileLink';
import { request } from './workspace-api';
import { changeRelationship } from './profile-relationships';
import { parseDiscoveryPage, type DiscoveryMember } from './discovery-state';
import { mergeSearchPage } from './search-state';

export function MemberDiscovery({ scope, viewer }: { scope: string; viewer: string }) {
  const [rows,setRows] = useState<DiscoveryMember[]>([]);
  const [cursor,setCursor] = useState<string|null>(null);
  const [busy,setBusy] = useState(true);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [pending,setPending] = useState<string|null>(null);
  const flight = useRef<AbortController|null>(null);
  const mutation = useRef(false);
  const live = useRef(false);
  const refreshNeeded = useRef(false);

  async function load(next: string|null) {
    if (mutation.current) { refreshNeeded.current = true; return; }
    if (flight.current) { if(next !== null) return; flight.current.abort(); }
    const a = new AbortController(); flight.current = a;
    setBusy(true); setError('');
    if (next === null) {setRows([]);setCursor(null);}
    try {
      const query = new URLSearchParams({limit:'20'}); if(next) query.set('cursor',next);
      const page = parseDiscoveryPage(await request('/users/discover?'+query,scope,'GET',undefined,a.signal),viewer,next);
      if (!a.signal.aborted && flight.current===a) {
        setRows(old=>mergeSearchPage(next===null?[]:old,page.items,row=>row.userId));setCursor(page.nextCursor);
      }
    } catch(e) {
      if(!a.signal.aborted && flight.current===a) {setRows([]);setCursor(null);setError(getApiErrorMessage(e));}
    } finally { if(flight.current===a){flight.current=null;if(!a.signal.aborted)setBusy(false);} }
  }
  useEffect(()=>{
    live.current=true;void load(null);
    const refresh=()=>{if(document.visibilityState==='visible')void load(null);};
    const timer=window.setInterval(refresh,60_000);
    window.addEventListener('focus',refresh);window.addEventListener('community-profile-updated',refresh);
    window.addEventListener('community-profile-external-update',refresh);window.addEventListener('community-relationship-updated',refresh);
    return()=>{live.current=false;flight.current?.abort();flight.current=null;window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('community-profile-updated',refresh);window.removeEventListener('community-profile-external-update',refresh);window.removeEventListener('community-relationship-updated',refresh);};
    // Parent keys this component by viewer/session.
  },[scope,viewer]);
  async function toggle(row: DiscoveryMember) {
    if(mutation.current||flight.current)return;
    mutation.current=true;setPending(row.userId);setNotice('');setError('');
    try {
      await changeRelationship(scope,row.userId,'follow',!row.following);
      if(live.current){setRows(old=>old.map(item=>item.userId===row.userId?{...item,following:!row.following}:item));setNotice(row.following?'Đã bỏ theo dõi.':'Đã theo dõi thành viên.');}
      // Other components revalidate on this event. This list also refreshes to
      // reconcile current privacy, block and follow state with the server.
      window.dispatchEvent(new Event('community-relationship-updated'));
    } catch(e) {
      if(live.current){setError(getApiErrorMessage(e));if(isApiError(e)&&[401,403,404].includes(e.status??0)){setRows([]);setCursor(null);}}
    } finally {
      mutation.current=false;
      if(live.current){setPending(null);if(refreshNeeded.current){refreshNeeded.current=false;void load(null);}}
    }
  }
  return <section className="ccw-stack ccs-results" aria-label="Khám phá thành viên" aria-busy={busy}>
    <div className="ccs-result-heading"><h2>Khám phá thành viên</h2><Button variant="outline" size="sm" disabled={busy||pending!==null} onClick={()=>void load(null)}>Làm mới</Button></div>
    <p className="ccw-muted">Danh sách hồ sơ công khai, sắp xếp theo mã thành viên giảm dần. Chỉ hiển thị tài khoản đủ điều kiện truy cập.</p>
    {notice&&<p className="ccw-success" role="status">{notice}</p>}
    {error&&<div className="ccw-panel"><ErrorState description={error} onRetry={()=>void load(null)}/></div>}
    {rows.map(row=><article className="ccw-panel ccs-member" key={row.userId}>
      <ProfileLink userId={row.userId} label="Xem hồ sơ"><AccountAvatar userId={row.userId} name={row.displayName||'Thành viên cộng đồng'} size="lg"/></ProfileLink>
      <div className="ccs-member-name"><strong><ProfileLink userId={row.userId}>{row.displayName||'Thành viên cộng đồng'}</ProfileLink></strong><small className="ccw-muted">{row.following?'Đang theo dõi':'Thành viên cộng đồng'}</small></div>
      <div className="ccs-discovery-actions"><Button size="sm" variant={row.following?'outline':'primary'} disabled={busy||pending!==null} loading={pending===row.userId} onClick={()=>void toggle(row)}>{row.following?'Bỏ theo dõi':'Theo dõi'}</Button><ProfileLink userId={row.userId}><span className="ccw-button ccw-outline">Xem hồ sơ</span></ProfileLink></div>
    </article>)}
    {busy&&<div className="ccw-panel"><Skeleton label="Đang tải thành viên" lines={3}/></div>}
    {!busy&&!error&&!rows.length&&<div className="ccw-panel"><EmptyState title="Chưa có thành viên phù hợp"/></div>}
    {!busy&&!error&&cursor!==null&&<Button variant="outline" disabled={pending!==null} onClick={()=>void load(cursor)}>Xem thêm thành viên</Button>}
    {!busy&&!error&&cursor===null&&rows.length>0&&<p className="ccw-muted ccs-end">Đã tải hết danh sách.</p>}
  </section>;
}
