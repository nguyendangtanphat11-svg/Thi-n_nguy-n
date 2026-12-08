import { GroupRolePermissions } from "./GroupRolePermissions";
import { useProfileRevision } from '../community/profile-sync';
import { GroupMemberIdentity } from './GroupMemberIdentity';
import { useEffect, useRef, useState } from 'react';
import { groupAdminApi } from './group-admin-api';
import type { AssignableGroupRole } from './group-admin.types';
import type { GroupDetail, GroupMember, GroupRole } from './group.types';
import { getApiErrorMessage } from '../../services/api-error';
import './group-role-management.css';
import { GroupMemberMenu, GroupMemberRoleBadge, GroupMemberSections, matchesLoadedMember } from './GroupMemberTools';

type Props = { scope: string; viewer: string; group: GroupDetail; onChanged: () => void };
type Row = { member: GroupMember; pageCursor: string | null };
type Selection = { row: Row; action: 'ASSIGN'; role: AssignableGroupRole } | { row: Row; action: 'TRANSFER' };
const roles: readonly AssignableGroupRole[] = ['ADMIN', 'MODERATOR', 'MEMBER'];
const names: Record<GroupRole, string> = { OWNER: 'Chủ sở hữu', ADMIN: 'Quản trị viên', MODERATOR: 'Kiểm duyệt viên', MEMBER: 'Thành viên' };
const owner = (g: GroupDetail) => g.canManage && g.membership?.status === 'ACTIVE' && g.membership.role === 'OWNER';
const eligible = (m: GroupMember, viewer: string) => m.status === 'ACTIVE' && m.userId !== viewer && m.role !== 'OWNER';

export function GroupRoleManagement(props: Props) {
  if (!owner(props.group)) return <section className="ccw-panel"><p role="status">Chỉ chủ sở hữu được thay đổi chức vụ và chuyển quyền sở hữu.</p></section>;
  return <RolePanel key={JSON.stringify([props.scope, props.viewer, props.group.id])} {...props} />;
}

function RolePanel({ scope, viewer, group, onChanged }: Props) {
  const profileRevision = useProfileRevision();
  const gid = group.id;
  const [rows, setRows] = useState<Row[]>([]), [cursor, setCursor] = useState<string | null>(null);
  const [query, setQuery] = useState(''), [filter, setFilter] = useState<GroupRole | 'ALL'>('ALL');
  const [selected, setSelected] = useState<Selection | null>(null), [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [denied, setDenied] = useState(false);
  const [error, setError] = useState(''), [actionError, setActionError] = useState(''), [notice, setNotice] = useState('');
  const active = useRef(false), lock = useRef(false), flight = useRef<AbortController | null>(null);
  const relinquished = useRef(false);
  function close() { setSelected(null); setConfirmed(false); }
  async function load(next: string | null = null) {
    if (!active.current || lock.current || relinquished.current) return;
    if (flight.current) { if (next !== null) return; flight.current.abort(); }
    const a = new AbortController(); flight.current = a;
    setLoading(true); setError(''); close();
    if (next === null) { setRows([]); setCursor(null); }
    try {
      const current = await groupAdminApi.detail(scope, gid, a.signal);
      if (!owner(current)) { if (!a.signal.aborted && active.current) { setDenied(true); setRows([]); setCursor(null); } return; }
      const page = await groupAdminApi.members(scope, gid, 'members', next, a.signal);
      if (a.signal.aborted || !active.current || flight.current !== a) return;
      const batch = page.items.map(member => ({ member, pageCursor: next }));
      setDenied(false); setRows(old => next === null ? batch : [...new Map([...old, ...batch].map(r => [r.member.id, r])).values()]); setCursor(page.nextCursor);
    } catch (e) {
      if (!a.signal.aborted && active.current && flight.current === a) { setRows([]); setCursor(null); setError(getApiErrorMessage(e)); }
    } finally { if (flight.current === a) { flight.current = null; if (active.current && !a.signal.aborted) setLoading(false); } }
  }
  useEffect(() => {
    active.current = true; void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(); else if (!lock.current) { flight.current?.abort(); flight.current = null; setRows([]); setCursor(null); close(); } };
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    window.addEventListener('community-relationship-updated', refresh);
    return () => { active.current = false; flight.current?.abort(); flight.current = null; window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('community-relationship-updated', refresh); };
  }, [scope, viewer, gid, profileRevision]);
  function choose(value: Selection) { if (lock.current || flight.current || denied) return; setSelected(value); setConfirmed(false); setActionError(''); setNotice(''); }
  async function apply() {
    if (!selected || !confirmed || lock.current || flight.current || denied || relinquished.current || !owner(group)) return;
    const choice = selected, target = choice.row.member;
    if (!eligible(target, viewer) || (choice.action === 'ASSIGN' && choice.role === target.role)) return;
    lock.current = true; setBusy(true); setActionError(''); setNotice('');
    let sentTransfer = false;
    try {
      const current = await groupAdminApi.detail(scope, gid);
      if (!owner(current)) throw new Error('Bạn không còn là chủ sở hữu nhóm.');
      const page = await groupAdminApi.members(scope, gid, 'members', choice.row.pageCursor);
      const fresh = page.items.find(m => m.id === target.id);
      if (!fresh || fresh.userId !== target.userId || fresh.role !== target.role || !eligible(fresh, viewer)) throw new Error('Thành viên đã thay đổi. Vui lòng xem lại danh sách.');
      if (!active.current) return;
      if (choice.action === 'ASSIGN') {
        const result = await groupAdminApi.assignRole(scope, gid, target.id, choice.role);
        if (result.userId !== target.userId) throw new Error('Phản hồi thành viên không khớp.');
        if (active.current) setNotice(`Đã cập nhật thành viên #${target.userId} thành ${names[choice.role]}.`);
      } else {
        sentTransfer = true;
        const result = await groupAdminApi.transferOwnership(scope, gid, target.id, true);
        if (result.ownerId !== target.userId) throw new Error('Phản hồi chủ sở hữu không khớp.');
        relinquished.current = true;
        if (active.current) { setDenied(true); setRows([]); setCursor(null); setNotice(`Đã chuyển quyền sở hữu cho thành viên #${target.userId}. Bạn hiện là quản trị viên.`); }
      }
      if (active.current) onChanged();
    } catch (e) {
      if (active.current) { setActionError('Chưa xác nhận được kết quả: ' + getApiErrorMessage(e)); if (sentTransfer) onChanged(); }
    } finally {
      lock.current = false;
      if (active.current) { close(); setBusy(false); if (!relinquished.current) void load(); }
    }
  }
  const visible = rows.filter(({member:m}) => matchesLoadedMember(m,query) && (filter === 'ALL' || m.role === filter));
  return <section className="ccw-stack ccgr-management" aria-label="Quản lý chức vụ nhóm" aria-busy={loading || busy}>
    <div className="ccw-panel ccw-stack"><h2>Chức vụ và quyền sở hữu</h2><p className="ccw-muted">Chức vụ chỉ có hiệu lực trong nhóm này. Chủ sở hữu có thể bổ nhiệm hoặc thu hồi quyền của thành viên đang hoạt động.</p></div>
    {!denied && !relinquished.current && import.meta.env.VITE_GROUP_CUSTOM_PERMISSIONS_ENABLED === "true" && <GroupRolePermissions key={JSON.stringify([scope,viewer,gid])} scope={scope} gid={gid} disabled={busy || loading} onChanged={onChanged} />}
    {notice && <p className="ccw-success" role="status">{notice}</p>}
    {error && <p className="ccw-error" role="alert">{error}</p>}
    {actionError && <p className="ccw-error" role="alert">{actionError}</p>}
    {denied ? <div className="ccw-panel"><p role="status">Quyền chủ sở hữu không còn khả dụng.</p></div> : <section className="ccw-panel ccw-stack">
      <div className="ccgr-head"><h3>Thành viên đang hoạt động</h3><button type="button" className="ccw-button ccw-outline" disabled={busy || loading} onClick={() => void load()}>Làm mới</button></div>
      <div className="ccgr-filters ccw-form"><label>Tìm trong danh sách đã tải<input type="search" maxLength={200} value={query} disabled={busy} onChange={e => { setQuery(e.target.value); close(); }} placeholder="Tên hiển thị hoặc ID" /></label><label>Chức vụ<select value={filter} disabled={busy} onChange={e => { const value = e.target.value; if (value === 'ALL' || value === 'OWNER' || value === 'ADMIN' || value === 'MODERATOR' || value === 'MEMBER') setFilter(value); close(); }}><option value="ALL">Tất cả</option>{(['OWNER', ...roles] as const).map(role => <option key={role} value={role}>{names[role]}</option>)}</select></label></div>
      <GroupMemberSections rows={visible} member={row=>row.member} renderRow={row => { const m = row.member; return <article className="ccgr-row ccgm-v2-person" key={m.id}>
        <div className="ccgr-head ccgm-v2-person-head"><GroupMemberIdentity scope={scope} userId={m.userId} identity={m.identity}/><GroupMemberRoleBadge role={m.role}/>{eligible(m, viewer) && <GroupMemberMenu disabled={busy||loading} items={[...roles.filter(role=>role!==m.role).map(role=>({label:role==='MEMBER'?'Thu hồi chức vụ':`Bổ nhiệm ${names[role].toLowerCase()}`,onSelect:()=>choose({row,action:'ASSIGN',role})})),{label:'Chuyển quyền sở hữu',danger:true,onSelect:()=>choose({row,action:'TRANSFER'})}]}/>}</div>
        {selected?.row.member.id === m.id && <div className="ccgr-confirm"><strong>{selected.action === 'TRANSFER' ? `Chuyển quyền sở hữu cho #${m.userId}?` : `${names[m.role]} → ${names[selected.role]}`}</strong><p>{selected.action === 'TRANSFER' ? 'Bạn sẽ trở thành quản trị viên nhóm. Chỉ chủ sở hữu mới có quyền chuyển lại quyền sở hữu; bạn không thể tự hoàn tác.' : 'Thay đổi quyền chỉ áp dụng trong nhóm này.'}</p><label className="ccgr-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} /> Tôi xác nhận thao tác này.</label><div className="ccgr-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={close}>Hủy</button><button type="button" className={'ccw-button '+(selected.action === 'TRANSFER' ? 'ccw-danger' : 'ccw-primary')} disabled={!confirmed || busy || loading} onClick={() => void apply()}>{busy ? 'Đang xử lý…' : 'Xác nhận'}</button></div></div>}
      </article>; }}/>
      {loading && <p className="ccw-muted" role="status">Đang tải danh sách…</p>}
      {!loading && !error && visible.length === 0 && <p className="ccw-muted">Không có thành viên phù hợp trong các trang đã tải.</p>}
      {cursor && !error && <button className="ccw-button ccw-outline" type="button" disabled={loading || busy} onClick={() => void load(cursor)}>Tải thêm</button>}
    </section>}
  </section>;
}
