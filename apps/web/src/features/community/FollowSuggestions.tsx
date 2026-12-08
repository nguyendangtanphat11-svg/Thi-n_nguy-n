import { useEffect, useRef, useState } from 'react';
import { FeedIcon } from './FeedIcon';
import { Button } from '../../components/ui';
import { Skeleton } from '../../components/feedback';
import { getApiErrorMessage } from '../../services/api-error';
import { AccountAvatar } from './AccountAvatar';
import { ProfileLink } from './ProfileLink';
import { request } from './workspace-api';
import { changeRelationship } from './profile-relationships';
import type { DiscoveryMember } from './discovery-state';
import { parseFollowSuggestions } from './follow-suggestions-state';
import './follow-suggestions.css';

export function FollowSuggestions({ scope, viewer }: { scope: string; viewer: string }) {
  const [dismissed,setDismissed]=useState<string[]>([]);
  const [rows, setRows] = useState<DiscoveryMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string|null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const flight = useRef<AbortController|null>(null);
  const mutation = useRef(false);
  const live = useRef(false);
  const deferred = useRef(false);

  async function load() {
    if (mutation.current) { deferred.current = true; setRows([]); return; }
    flight.current?.abort();
    const a = new AbortController(); flight.current = a;
    setRows([]); setLoading(true); setError('');
    try {
      const result = await request('/users/suggestions', scope, 'GET', undefined, a.signal);
      const items = parseFollowSuggestions(result, viewer);
      if (live.current && !a.signal.aborted && flight.current === a) setRows(items);
    } catch (e) {
      if (live.current && !a.signal.aborted && flight.current === a) setError(getApiErrorMessage(e));
    } finally {
      if (flight.current === a) { flight.current = null; if (live.current && !a.signal.aborted) setLoading(false); }
    }
  }
  useEffect(() => {
    live.current = true; void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(); else { flight.current?.abort(); setRows([]); } };
    const events = ['focus','community-profile-updated','community-profile-external-update','community-relationship-updated'];
    events.forEach(event => window.addEventListener(event, refresh));
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      live.current = false; flight.current?.abort(); flight.current = null;
      events.forEach(event => window.removeEventListener(event, refresh));
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
    // Parent keys by authenticated viewer and session, as in MemberDiscovery.
  }, [scope, viewer]);

  async function follow(row: DiscoveryMember) {
    if (mutation.current || flight.current || !live.current) return;
    mutation.current = true; setPending(row.userId); setNotice(''); setError('');
    try {
      await changeRelationship(scope, row.userId, 'follow', true);
      if (live.current) {
        setRows(old => old.filter(item => item.userId !== row.userId));
        setNotice('Đã theo dõi thành viên.');
        window.dispatchEvent(new Event('community-relationship-updated'));
      }
    } catch (e) {
      if (live.current) { setRows([]); setError(getApiErrorMessage(e)); }
    } finally {
      mutation.current = false;
      if (live.current) {
        setPending(null);
        if (deferred.current) { deferred.current = false; void load(); }
      }
    }
  }
  return <section className="ccw-panel ccw-info cc-follow-suggestions" aria-label="Gợi ý theo dõi" aria-busy={loading || pending !== null}>
    <div className="cc-suggestions-heading"><h2>Gợi ý theo dõi</h2><button type="button" disabled={loading || pending!==null} onClick={()=>{setDismissed([]);void load();}} aria-label="Làm mới gợi ý" title="Làm mới gợi ý"><FeedIcon name="refresh"/></button></div>
    {notice&&<p role="status" className="ccw-success">{notice}</p>}
    {error&&<p role="alert" className="ccw-error">{error} <button type="button" disabled={pending!==null} onClick={()=>void load()}>Thử lại</button></p>}
    {loading&&<Skeleton label="Đang tải gợi ý" lines={3}/>}
    {!loading&&!error&&!rows.some(row=>!dismissed.includes(row.userId))&&<div className="ccf-suggestions-empty"><span><FeedIcon name="person"/></span><p>Chưa có gợi ý mới</p><small>Khám phá thêm thành viên để mở rộng kết nối của bạn.</small></div>}
    {rows.filter(row=>!dismissed.includes(row.userId)).map(row=><article key={row.userId} className="cc-suggestions-row">
      <ProfileLink userId={row.userId} label="Xem hồ sơ"><AccountAvatar userId={row.userId} name={row.displayName||'Thành viên cộng đồng'} size="md"/></ProfileLink>
      <div className="cc-suggestions-person"><strong><ProfileLink userId={row.userId}>{row.displayName||'Thành viên cộng đồng'}</ProfileLink></strong><small>Thành viên cộng đồng</small>
      <Button size="sm" variant="outline" loading={pending===row.userId} disabled={loading||pending!==null} onClick={()=>void follow(row)}>Theo dõi</Button></div><button type="button" className="cc-suggestion-dismiss" aria-label="Ẩn gợi ý" disabled={pending!==null} onClick={()=>setDismissed(old=>[...old,row.userId])}><FeedIcon name="close"/></button>
    </article>)}
    <a className="cc-suggestions-all" href="/friends?tab=discover">Xem tất cả thành viên <FeedIcon name="arrow"/></a>
  </section>;
}
