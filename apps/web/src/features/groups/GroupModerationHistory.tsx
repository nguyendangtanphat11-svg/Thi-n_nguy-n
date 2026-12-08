import { useEffect, useRef, useState } from 'react';
import { groupAdminApi } from './group-admin-api';
import type { GroupHistoryRow, HistoryTarget } from './group-admin.types';
import type { GroupDetail } from './group.types';
import { getApiErrorMessage } from '../../services/api-error';
import './group-moderation-history.css';

type Props = { scope: string; group: GroupDetail };
type Filter = HistoryTarget | 'ALL';
const targets: HistoryTarget[] = ['GROUP', 'MEMBER', 'POST', 'COMMENT', 'RULE', 'INVITATION'];
const labels: Record<HistoryTarget, string> = { GROUP:'Nhóm', MEMBER:'Thành viên', POST:'Bài viết', COMMENT:'Bình luận', RULE:'Nội quy', INVITATION:'Lời mời' };
const actions: Record<string, string> = {
  APPROVE_GROUP_POST:'Phê duyệt bài viết', REJECT_GROUP_POST:'Từ chối bài viết', HIDE_GROUP_POST:'Ẩn bài viết',
  HIDE_GROUP_COMMENT:'Ẩn bình luận', DELETE_GROUP_COMMENT:'Xóa mềm bình luận',
  GROUP_MEDIA_APPROVE:'Phê duyệt media', GROUP_MEDIA_AUTO_APPROVE:'Tự động duyệt media', GROUP_MEDIA_ATTACH:'Đính kèm media',
  PIN_GROUP_POST:'Ghim bài viết', UNPIN_GROUP_POST:'Bỏ ghim bài viết', FEATURE_GROUP_POST:'Đưa bài vào nổi bật', UNFEATURE_GROUP_POST:'Bỏ khỏi nổi bật', LOCK_GROUP_POST_COMMENTS:'Tắt bình luận', UNLOCK_GROUP_POST_COMMENTS:'Mở lại bình luận',
  CREATE_RULE:'Thêm nội quy', UPDATE_RULE:'Cập nhật nội quy', DELETE_RULE:'Xóa nội quy',
};
function access(g: GroupDetail): 'manager' | 'moderator' | null {
  if (g.membership?.status !== 'ACTIVE') return null;
  if (g.adminCapabilities?.history===true && (g.membership.role === 'OWNER' || g.membership.role === 'ADMIN')) return 'manager';
  return g.adminCapabilities?.history===true ? 'moderator' : null;
}
const allowed = (level: 'manager' | 'moderator', target: HistoryTarget) => level === 'manager' || target === 'POST' || target === 'COMMENT';
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle:'medium', timeStyle:'medium' });
export function GroupModerationHistory(props: Props) {
  const level = access(props.group);
  if (!level) return <section className="ccw-panel"><p role="status">Bạn không có quyền xem lịch sử kiểm duyệt nhóm.</p></section>;
  return <HistoryPanel key={JSON.stringify([props.scope, props.group.id, props.group.membership?.role, level])} scope={props.scope} gid={props.group.id} level={level}/>;
}
function HistoryPanel({scope,gid,level}:{scope:string;gid:string;level:'manager'|'moderator'}) {
  const [filter,setFilter] = useState<Filter>('ALL');
  const [search,setSearch] = useState('');
  const [rows,setRows] = useState<GroupHistoryRow[]>([]);
  const [cursor,setCursor] = useState<string|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [updated,setUpdated] = useState<Date|null>(null);
  const live = useRef(false);
  const flight = useRef<AbortController|null>(null);
  async function load(kind: Filter, after: string|null = null) {
    if (!live.current) return;
    flight.current?.abort(); const a = new AbortController(); flight.current = a;
    const current = () => live.current && flight.current === a && !a.signal.aborted;
    setLoading(true); setError('');
    if (after === null) { setRows([]); setCursor(null); setUpdated(null); }
    try {
      const fresh = await groupAdminApi.detail(scope,gid,a.signal);
      if (!current()) return;
      const freshLevel = access(fresh);
      if (!freshLevel || freshLevel !== level) throw new Error('Quyền nhóm đã thay đổi. Vui lòng làm mới trang chi tiết nhóm.');
      if (kind !== 'ALL' && !allowed(freshLevel,kind)) throw new Error('Bạn không có quyền xem loại nhật ký này.');
      const page = await groupAdminApi.history(scope,gid,kind === 'ALL' ? undefined : kind,after,a.signal);
      if (!current()) return;
      // Do not render unexpected data even if the server returns a broader projection.
      if (page.items.some(row => !allowed(freshLevel,row.targetType))) throw new Error('Phản hồi lịch sử vượt phạm vi quyền truy cập.');
      setRows(old => after === null ? page.items : [...old,...page.items.filter(row => !old.some(x => x.id === row.id))]);
      setCursor(page.nextCursor); setUpdated(new Date());
    } catch (e) {
      if (current()) { setRows([]); setCursor(null); setUpdated(null); setError(getApiErrorMessage(e)); }
    } finally {
      if (flight.current === a) { flight.current = null; if (live.current && !a.signal.aborted) setLoading(false); }
    }
  }
  useEffect(() => {
    live.current = true; void load(filter);
    const refresh = () => { if (document.visibilityState === 'visible') void load(filter); };
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    return () => { live.current = false; flight.current?.abort(); flight.current = null; window.removeEventListener('focus',refresh); document.removeEventListener('visibilitychange',refresh); };
  },[scope,gid,level,filter]);
  const q = search.trim().toLocaleLowerCase('vi-VN');
  const visible = rows.filter(r => !q || [r.id,r.actorId,r.targetId,r.action,actions[r.action] ?? '',labels[r.targetType],r.reason ?? ''].some(v => v.toLocaleLowerCase('vi-VN').includes(q)));
  return <section className="ccw-panel ccgmh" aria-label="Lịch sử kiểm duyệt nhóm">
    <header className="ccgmh-head"><div><h2>Lịch sử quản trị và kiểm duyệt</h2><p className="ccw-muted">Nhật ký chỉ đọc. {level === 'moderator' ? 'Chỉ hiển thị nhật ký bài viết và bình luận.' : 'Hiển thị nhật ký theo phạm vi quản trị nhóm.'}</p></div>
      <button className="ccw-button ccw-outline" type="button" disabled={loading} onClick={()=>void load(filter)}>Làm mới</button></header>
    <div className="ccgmh-filters">
      <label>Loại đối tượng<select value={filter} onChange={e=>{flight.current?.abort();setRows([]);setCursor(null);setError('');setUpdated(null);setLoading(true);setFilter(e.target.value as Filter);}}><option value="ALL">Tất cả được phép</option>{targets.filter(t=>allowed(level,t)).map(t=><option key={t} value={t}>{labels[t]}</option>)}</select></label>
      <label>Tìm trong nhật ký đã tải<input type="search" value={search} maxLength={200} placeholder="Mã, hành động, lý do…" onChange={e=>setSearch(e.target.value)}/></label>
    </div>
    {error && <p role="alert" className="ccw-error">{error}</p>}
    <p className="ccw-muted" role="status">{loading ? 'Đang tải nhật ký…' : error ? 'Không thể tải nhật ký.' : `${visible.length}/${rows.length} bản ghi đã tải`}{updated && !loading ? ` · Cập nhật ${dateFormat.format(updated)}` : ''}</p>
    {!loading && !error && visible.length===0 && <p className="ccgmh-empty">{rows.length ? 'Không có bản ghi phù hợp trong dữ liệu đã tải.' : 'Chưa có nhật ký phù hợp.'}</p>}
    <ol className="ccgmh-list">{visible.map(r=><li key={r.id} className="ccgmh-row">
      <div className="ccgmh-row-head"><strong>{Object.hasOwn(actions,r.action) ? actions[r.action] : r.action}</strong><time dateTime={r.createdAt}>{dateFormat.format(new Date(r.createdAt))}</time></div>
      <dl><div><dt>Nhật ký</dt><dd>#{r.id}</dd></div><div><dt>Người thực hiện</dt><dd>#{r.actorId}</dd></div><div><dt>Đối tượng</dt><dd>{labels[r.targetType]} #{r.targetId}</dd></div><div><dt>Mã hành động</dt><dd>{r.action}</dd></div></dl>
      <div className="ccgmh-reason"><strong>Lý do</strong><p>{r.reason ?? 'Không ghi nhận lý do.'}</p></div>
    </li>)}</ol>
    {cursor!==null && !error && <button className="ccw-button ccw-outline" type="button" disabled={loading} onClick={()=>void load(filter,cursor)}>Tải thêm nhật ký</button>}
    <p className="ccw-muted">Tìm kiếm chỉ áp dụng cho các bản ghi đã tải. Không phải tổng số nhật ký trong nhóm.</p>
  </section>;
}
