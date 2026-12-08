import { useEffect, useRef, useState, type FormEvent } from 'react';
import { groupAdminApi } from './group-admin-api';
import type { ModerationRow, ModerationComment, CommentDecisionInput } from './group-admin.types';
import type { GroupPostStatus } from './group-detail.types';
import type { GroupDetail } from './group.types';
import { isId } from '../community/workspace-api';
import { getApiErrorMessage } from '../../services/api-error';
import './group-comment-moderation.css';

type Props = { scope: string; group: GroupDetail; onChanged: () => void };
type Action = CommentDecisionInput['action'];
const statuses: GroupPostStatus[] = ['APPROVED', 'PENDING', 'REJECTED', 'HIDDEN'];
const labels: Record<GroupPostStatus, string> = { APPROVED: 'Đã duyệt', PENDING: 'Chờ duyệt', REJECTED: 'Từ chối', HIDDEN: 'Đã ẩn' };
const allowed = (g: GroupDetail) => g.membership?.status === 'ACTIVE' && g.adminCapabilities?.comments===true;
const validReason = (s: string) => s.trim().length > 0 && s.trim().length <= 2000 && !s.includes('\0') && !/[\uD800-\uDFFF]/u.test(s);
const actionAllowed = (c: ModerationComment, action: Action) => action === 'HIDE' ? c.canHide && c.status === 'APPROVED' : c.canDelete;

export function GroupCommentModeration(props: Props) {
  if (!allowed(props.group)) return <section className="ccw-panel"><p role="status">Bạn không có quyền kiểm duyệt bình luận nhóm.</p></section>;
  return <Moderation key={JSON.stringify([props.scope, props.group.id, props.group.membership?.role])} {...props} />;
}

function Moderation({ scope, group, onChanged }: Props) {
  const gid = group.id;
  const [status, setStatus] = useState<GroupPostStatus>('APPROVED');
  const [posts, setPosts] = useState<ModerationRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const [selected, setSelected] = useState<{ id: string; title: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const live = useRef(false), flight = useRef<AbortController | null>(null), locked = useRef(false);
  function lock(value: boolean) { locked.current = value; if (live.current) setBusy(value); }
  async function load(after: string | null = null) {
    if (!live.current || locked.current) return;
    flight.current?.abort(); const a = new AbortController(); flight.current = a;
    setLoading(true); setError('');
    if (after === null) { setPosts([]); setCursor(null); }
    try {
      const fresh = await groupAdminApi.detail(scope, gid, a.signal);
      if (!allowed(fresh)) throw new Error('Bạn không còn quyền kiểm duyệt.');
      if (!fresh.adminCapabilities?.posts) { setPosts([]); setCursor(null); return; }
      if (a.signal.aborted) return;
      const page = await groupAdminApi.queue(scope, gid, status, after, a.signal);
      if (!a.signal.aborted && live.current) {
        setPosts(old => after === null ? page.items : [...old, ...page.items.filter(p => !old.some(o => o.id === p.id))]);
        setCursor(page.nextCursor);
      }
    } catch (e) {
      if (!a.signal.aborted && live.current) { setPosts([]); setCursor(null); setSelected(null); setError(getApiErrorMessage(e)); }
    } finally { if (flight.current === a) { flight.current = null; if (live.current) setLoading(false); } }
  }
  useEffect(() => {
    live.current = true; void load();
    return () => { live.current = false; flight.current?.abort(); flight.current = null; };
  }, [scope, gid, status]);
  function selectPost(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const id = manual.trim();
    if (locked.current || loading || !isId(id)) return;
    setSelected({ id, title: `Bài viết #${id}` });
  }
  return <section className="ccw-panel ccgcm-panel">
    <header className="ccgcm-head"><div><h2>Kiểm duyệt bình luận</h2><p className="ccw-muted">Nhóm {group.name}</p></div><button type="button" className="ccw-button ccw-outline" disabled={busy || loading} onClick={() => { setSelected(null); void load(); }}>Làm mới bài viết</button></header>
    {group.adminCapabilities?.posts && <div className="ccgcm-actions" role="group" aria-label="Trạng thái bài viết">{statuses.map(s => <button type="button" key={s} className={`ccw-button ${status === s ? 'ccw-primary' : 'ccw-outline'}`} aria-pressed={status === s} disabled={busy} onClick={() => { if (locked.current || s === status) return; setSelected(null); setPosts([]); setCursor(null); setLoading(true); setStatus(s); }}>{labels[s]}</button>)}</div>}
    <form className="ccgcm-manual" onSubmit={selectPost}><label>Mở bình luận theo ID bài viết<input value={manual} maxLength={20} inputMode="numeric" onChange={e => setManual(e.target.value)} disabled={busy} placeholder="ID bài viết" /></label><button className="ccw-button ccw-outline" disabled={busy || loading || !isId(manual.trim())}>Mở</button></form>
    <p className="ccw-muted">{group.adminCapabilities?.posts ? 'Hàng đợi không chứa bài viết của bạn. Có thể mở bài viết bằng ID; Backend vẫn xác minh phạm vi nhóm và quyền truy cập.' : 'Bạn có quyền kiểm duyệt bình luận nhưng không có quyền kiểm duyệt bài viết. Mở bình luận bằng ID bài viết.'}</p>
    {error && <p role="alert" className="ccw-error">{error}</p>}
    {loading && <p role="status">Đang tải bài viết…</p>}
    {group.adminCapabilities?.posts && !loading && !error && posts.length === 0 && <p className="ccw-muted">Không có bài viết trong hàng đợi này.</p>}
    <div className="ccgcm-posts">{posts.map(p => <button key={p.id} type="button" className={`ccgcm-post ${selected?.id === p.id ? 'ccgcm-selected' : ''}`} aria-pressed={selected?.id === p.id} disabled={busy || loading} onClick={() => { if (!locked.current) setSelected({ id: p.id, title: p.title }); }}><strong>{p.title}</strong><span>#{p.id} · Tác giả #{p.authorId} · {labels[p.status]}</span></button>)}</div>
    {cursor !== null && <button type="button" className="ccw-button ccw-outline" disabled={busy || loading} onClick={() => { setSelected(null); void load(cursor); }}>Tải thêm bài viết</button>}
    {selected && <Comments key={selected.id} scope={scope} gid={gid} pid={selected.id} title={selected.title} onClose={() => { if (!locked.current) setSelected(null); }} onLock={lock} onChanged={onChanged} />}
  </section>;
}

type CommentsProps = { scope: string; gid: string; pid: string; title: string; onClose: () => void; onLock: (v: boolean) => void; onChanged: () => void };
function Comments({ scope, gid, pid, title, onClose, onLock, onChanged }: CommentsProps) {
  const [rows, setRows] = useState<ModerationComment[]>([]), [cursor, setCursor] = useState<string | null>(null);
  const [filter, setFilter] = useState<GroupPostStatus | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState<{ row: ModerationComment; action: Action } | null>(null);
  const [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const live = useRef(false), flight = useRef<AbortController | null>(null), mutation = useRef(false);
  function resetChoice() { setChoice(null); setReason(''); setConfirmed(false); }
  async function load(after: string | null = null) {
    if (!live.current || mutation.current) return;
    flight.current?.abort(); const a = new AbortController(); flight.current = a;
    setLoading(true); setError(''); resetChoice();
    if (after === null) { setRows([]); setCursor(null); }
    try {
      const fresh = await groupAdminApi.detail(scope, gid, a.signal);
      if (!allowed(fresh)) throw new Error('Bạn không còn quyền kiểm duyệt.');
      if (a.signal.aborted) return;
      const page = await groupAdminApi.comments(scope, gid, pid, after, a.signal);
      if (!a.signal.aborted && live.current) { setRows(old => after === null ? page.items : [...old, ...page.items.filter(c => !old.some(o => o.id === c.id))]); setCursor(page.nextCursor); }
    } catch (e) { if (!a.signal.aborted && live.current) { setRows([]); setCursor(null); setError(getApiErrorMessage(e)); } }
    finally { if (flight.current === a) { flight.current = null; if (live.current) setLoading(false); } }
  }
  useEffect(() => {
    live.current = true; void load();
    return () => { live.current = false; flight.current?.abort(); flight.current = null; };
  }, [scope, gid, pid]);
  function choose(row: ModerationComment, action: Action) {
    if (mutation.current || loading || !actionAllowed(row, action)) return;
    setChoice({ row, action }); setReason(''); setConfirmed(false); setNotice('');
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (mutation.current || loading || !choice || !confirmed || !validReason(reason) || !actionAllowed(choice.row, choice.action)) return;
    const { row, action } = choice;
    if (!rows.some(c => c.id === row.id && c.fingerprint === row.fingerprint && actionAllowed(c, action))) return;
    mutation.current = true; setBusy(true); onLock(true); setNotice(''); setError('');
    let changed = false, message = '';
    try {
      if (!allowed(await groupAdminApi.detail(scope, gid))) throw new Error('Bạn không còn quyền kiểm duyệt.');
      if (!live.current) return;
      // The server atomically checks the original reviewed fingerprint and permission.
      await groupAdminApi.decideComment(scope, gid, pid, row.id, { action, reason: reason.trim(), fingerprint: row.fingerprint, confirm: true });
      changed = true; message = action === 'HIDE' ? 'Đã ẩn bình luận.' : 'Đã xóa mềm bình luận.';
    } catch (err) { message = 'Chưa xác nhận được thao tác. Kiểm tra trạng thái mới trước khi thử lại. ' + getApiErrorMessage(err); }
    finally {
      mutation.current = false;
      if (live.current) { setBusy(false); onLock(false); resetChoice(); setNotice(message); void load(); if (changed) onChanged(); }
    }
  }
  const visible = rows.filter(c => (filter === 'ALL' || c.status === filter) && (!query.trim() || c.id.includes(query.trim()) || c.authorId.includes(query.trim()) || c.content.toLocaleLowerCase('vi-VN').includes(query.trim().toLocaleLowerCase('vi-VN'))));
  return <section className="ccgcm-comments" aria-label="Danh sách bình luận kiểm duyệt">
    <header className="ccgcm-head"><div><h3>{title}</h3><p className="ccw-muted">Bài viết #{pid} · {rows.length} bình luận đã tải</p></div><div className="ccgcm-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy || loading} onClick={() => { setNotice(''); void load(); }}>Làm mới</button><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={onClose}>Đóng</button></div></header>
    <div className="ccgcm-filters"><label>Lọc trạng thái<select value={filter} disabled={busy} onChange={e => { setFilter(e.target.value as GroupPostStatus | 'ALL'); resetChoice(); }}><option value="ALL">Tất cả</option>{statuses.map(s => <option key={s} value={s}>{labels[s]}</option>)}</select></label><label>Tìm bình luận đã tải<input value={query} disabled={busy} onChange={e => { setQuery(e.target.value); resetChoice(); }} placeholder="ID, tác giả hoặc nội dung" /></label></div>
    {notice && <p className="ccgcm-notice" role="status">{notice}</p>}
    {error && <p className="ccw-error" role="alert">{error}</p>}
    {loading && <p role="status">Đang tải bình luận…</p>}
    {!loading && !error && !visible.length && <p className="ccw-muted">Không có bình luận phù hợp trong dữ liệu đã tải.</p>}
    {visible.map(c => <article className="ccgcm-row" key={c.id}>
      <header className="ccgcm-head"><div><strong>Bình luận #{c.id}</strong><p className="ccw-muted">Tác giả #{c.authorId} · {new Date(c.createdAt).toLocaleString('vi-VN')}</p><p className="ccw-muted">{c.parentId === null ? 'Bình luận gốc' : `Phản hồi bình luận #${c.parentId}`}</p></div><span className="ccgcm-status">{labels[c.status]}</span></header>
      <p className="ccgcm-content">{c.content}</p>
      {choice?.row.id === c.id ? <form className="ccgcm-confirm" onSubmit={submit}>
        <strong>{choice.action === 'HIDE' ? 'Xác nhận ẩn bình luận' : 'Xác nhận xóa mềm bình luận'}</strong>
        <p className="ccw-muted">{choice.action === 'HIDE' ? 'Thay đổi trạng thái thành HIDDEN.' : 'Đánh dấu đã xóa, không xóa vật lý dữ liệu.'} Quyết định được ghi nhật ký.</p>
        <label>Lý do kiểm duyệt<textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={2000} disabled={busy} required /></label>
        <span className="ccw-muted">{reason.length}/2.000</span>
        <label className="ccgcm-check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={busy} />Tôi xác nhận quyết định này.</label>
        <div className="ccgcm-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={resetChoice}>Hủy</button><button type="submit" className="ccw-button ccw-primary" disabled={busy || loading || !confirmed || !validReason(reason)}>{busy ? 'Đang xử lý…' : 'Xác nhận'}</button></div>
      </form> : <div className="ccgcm-actions">
        {actionAllowed(c, 'HIDE') && <button type="button" className="ccw-button ccw-outline" disabled={busy || loading || choice !== null} onClick={() => choose(c, 'HIDE')}>Ẩn</button>}
        {actionAllowed(c, 'DELETE') && <button type="button" className="ccw-button ccw-outline ccgcm-danger" disabled={busy || loading || choice !== null} onClick={() => choose(c, 'DELETE')}>Xóa mềm</button>}
        {!c.canHide && !c.canDelete && <span className="ccw-muted">Không có quyền xử lý bình luận này.</span>}
      </div>}
    </article>)}
    {cursor !== null && <button type="button" className="ccw-button ccw-outline" disabled={busy || loading || choice !== null} onClick={() => void load(cursor)}>Tải thêm bình luận</button>}
    <p className="ccw-muted">Tìm kiếm và lọc chỉ áp dụng trên bình luận đã tải.</p>
  </section>;
}
