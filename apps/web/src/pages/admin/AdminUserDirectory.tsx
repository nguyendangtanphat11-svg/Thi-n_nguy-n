import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { AdminCenterLayout } from '../../layouts/AdminCenterLayout';
import { Avatar, Icon } from '../../components/ui';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { request } from '../../features/community/workspace-api';
import { createInvalidResponseError, getApiErrorMessage, isApiError } from '../../services/api-error';
import { parseAdminUsers, statuses, userQuery, managementAccountOptions, validAccountReply, type AccountAction, type AdminUser, type UserStatus, type AdminUserPage } from '../../features/admin/admin-users-model';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import { AdminUserDetails, InviteUser } from '../../features/admin/AdminUserTools';
import '../../features/admin/admin-users.css';

const statusLabels: Record<UserStatus,string> = { PENDING:'Chờ kích hoạt', ACTIVE:'Đang hoạt động', SUSPENDED:'Tạm đình chỉ', LOCKED:'Bị khóa' };
const actionLabels: Record<AccountAction,string> = {EDIT_NAME:'Chỉnh sửa tên',SUSPEND:'Đình chỉ',RESTORE:'Khôi phục',REVOKE_SESSIONS:'Thu hồi phiên',HARD_DELETE:'Xóa vĩnh viễn'};
function Directory({ scope, ownId, canReadProfile, canManage }: { scope: string; ownId: string; canReadProfile: boolean; canManage:boolean }) {
  const [selection,setSelection] = useState<{row:AdminUser;action:AccountAction}|null>(null);
  const [detailId,setDetailId]=useState<string|null>(null);
  const [inviting,setInviting]=useState(false);
  const [inviteBusy,setInviteBusy]=useState(false);
  const [displayName,setDisplayName] = useState('');
  const [saving,setSaving] = useState(false);
  const [notice,setNotice] = useState('');
  const [rowNotice,setRowNotice] = useState<{id:string;message:string}|null>(null);
  const [actionError,setActionError] = useState('');
  const running = useRef(false);
  const [draft,setDraft] = useState('');
  const [query,setQuery] = useState('');
  const [role,setRole] = useState('');
  const [status,setStatus] = useState<UserStatus|''>('');
  const [cursors,setCursors] = useState<(string|null)[]>([null]);
  const [revision,setRevision] = useState(0);
  const [result,setResult] = useState<{key:string; page:AdminUserPage}|null>(null);
  const [error,setError] = useState<{key:string; message:string}|null>(null);
  const cursor = cursors[cursors.length-1] ?? null;
  const key = JSON.stringify([scope,query,status,role,cursor,revision]);
  const page = result?.key === key ? result.page : null;
  const message = error?.key === key ? error.message : '';
  const busy = !page && !message;
  useEffect(()=>{
    const ctrl = new AbortController(); let active = true;
    setResult(null); setError(null);
    void request('/admin/users/list?'+userQuery(query,status,cursor)+(role?'&role='+encodeURIComponent(role):''),scope,'GET',undefined,ctrl.signal).then(v=>{
      const parsed = parseAdminUsers(v,cursor,status); if (!parsed) throw createInvalidResponseError();
      if(active) setResult({key,page:parsed});
    }).catch(e=>{if(active) setError({key,message:getApiErrorMessage(e)});});
    return ()=>{active=false;ctrl.abort();};
  },[scope,query,status,role,cursor,revision,key]);
  function search(e:FormEvent<HTMLFormElement>) { e.preventDefault(); if(running.current||inviteBusy)return;setSelection(null);setDetailId(null);setInviting(false);setRowNotice(null);setNotice(''); setCursors([null]);setQuery(draft.trim());setRevision(v=>v+1); }
  function refresh(){setSelection(null);setDetailId(null);setRowNotice(null);setNotice('');setCursors([null]);setRevision(v=>v+1);}
  function choose(row:AdminUser, action:AccountAction) { if(running.current||inviteBusy)return; setDetailId(null);setInviting(false);setSelection({row,action});setDisplayName(row.displayName??'');setActionError('');setNotice('');setRowNotice(null); }
  async function manage(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); if(!selection||running.current||inviteBusy)return;
    const {row,action}=selection;
    if(!managementAccountOptions(row,ownId,canManage).includes(action))return;
    if(action==='EDIT_NAME'&&(!displayName.trim()||displayName.trim()===row.displayName)){setActionError('Nhập tên hiển thị mới.');return;}
    running.current=true;setSaving(true);setActionError('');setNotice('');
    try {
      const body={action,expectedStatus:row.status,reason:actionLabels[action]+' từ trang quản trị',...(action==='EDIT_NAME'?{displayName:displayName.trim(),expectedName:row.displayName}:{}),...(action==='HARD_DELETE'?{confirmId:row.userId}: {})};
      const response=await request(`/admin/users/${row.userId}/manage`,scope,'POST',body);
      if(!validAccountReply(response,row.userId,action,row.status))throw createInvalidResponseError();
      setRowNotice({id:row.userId,message:`${actionLabels[action]} tài khoản #${row.userId} thành công.${action==='REVOKE_SESSIONS'?' Các phiên đã bị thu hồi.':''}`});
      setSelection(null);setDetailId(null);setRevision(v=>v+1);
      window.dispatchEvent(new Event('community-relationship-updated'));
    }catch(error){setActionError(isApiError(error)&&error.code==='MFA_REQUIRED'?'Phiên ADMIN chưa được xác minh MFA.':getApiErrorMessage(error));}
    finally{running.current=false;setSaving(false);}
  }
  return <div className="ccw-stack">
    <header className="cca-overview-head"><span className="ccw-kicker">ADMIN CENTER / USERS</span><h1>Quản lý người dùng</h1><p>Quản lý tài khoản, vai trò và trạng thái.</p></header>
    <section className="ccw-panel cca-user-directory">
      <div className="cca-user-head"><h2>Danh sách tài khoản</h2><div className="cca-account-buttons">{canManage&&<button type="button" className="ccw-button ccw-primary" disabled={saving||inviteBusy} onClick={()=>{setInviting(true);setSelection(null);setDetailId(null);setNotice('');setRowNotice(null);}}>Thêm USER</button>}<a className="ccw-button ccw-outline" href="/admin/users">Cấp tài khoản ADMIN</a></div></div>
      <form onSubmit={search} className="cca-user-filters">
        <label>Tìm kiếm<input type="search" value={draft} maxLength={100} onChange={e=>setDraft(e.target.value)} placeholder="ID, tên hoặc email"/></label>
        <label>Vai trò<select value={role} disabled={saving||inviteBusy} onChange={e=>{setRole(e.target.value);setSelection(null);setDetailId(null);setInviting(false);setRowNotice(null);setCursors([null]);}}><option value="">Tất cả</option>{['USER','VOLUNTEER','SPONSOR','COORDINATOR','ADMIN'].map(code=><option key={code}>{code}</option>)}</select></label>
        <label>Trạng thái<select value={status} disabled={saving||inviteBusy} onChange={e=>{setSelection(null);setDetailId(null);setInviting(false);setRowNotice(null);setStatus(e.target.value as UserStatus|'');setCursors([null]);setRevision(v=>v+1);}}><option value="">Tất cả</option>{statuses.map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></label>
        <button className="ccw-button ccw-primary" type="submit" disabled={saving||inviteBusy}><Icon name="search"/> Tìm kiếm</button>
        <button className="ccw-button ccw-outline" type="button" disabled={saving||inviteBusy} onClick={refresh}><Icon name="refresh"/> Làm mới</button>
      </form>
      <p className="ccw-muted">20 tài khoản mỗi trang</p>
      {inviting&&canManage&&<InviteUser scope={scope} onBusy={setInviteBusy} onClose={()=>setInviting(false)} onCreated={text=>{setInviting(false);refresh();setNotice(text);}}/>}
      {busy&&<p role="status">Đang tải danh sách…</p>}{message&&<p role="alert" className="ccw-error">{message}</p>}
      {page&&page.items.length===0&&<p role="status">Không có tài khoản phù hợp.</p>}
      {page&&page.items.length>0&&<div className="cca-user-table-scroll"><table className="cca-user-table"><thead><tr><th scope="col">Tài khoản</th><th scope="col">Trạng thái</th><th scope="col">Vai trò đang hoạt động</th><th scope="col">Email</th><th scope="col">Ngày tạo</th><th scope="col">Thao tác</th></tr></thead><tbody>{page.items.map(row=>{
        const name=row.displayName?.trim()||row.fullName?.trim()||`Tài khoản #${row.userId}`;
        return <Fragment key={row.userId}><tr><td><div className="cca-user-identity">{canReadProfile&&row.hasPublicAvatar?<AccountAvatar userId={row.userId} name={name} size="sm"/>:<Avatar name={name} size="sm"/>}<div><strong>{name}</strong><small>ID: {row.userId}{row.userId===ownId?' · Bạn':''}</small>{row.fullName&&row.fullName!==name&&<small>{row.fullName}</small>}</div></div></td><td><span className="cca-user-status" data-status={row.status}>{statusLabels[row.status]}</span></td><td>{row.roles.length?row.roles.join(', '):'—'}</td><td><div className="cca-user-email">{row.accountEmail??'—'}<small>{row.emailVerified?'Đã xác minh':'Chưa xác minh'}</small></div></td><td>{new Date(row.createdAt).toLocaleDateString('vi-VN')}</td><td><div className="cca-account-buttons"><button type="button" className="ccw-button ccw-outline" disabled={saving||inviteBusy} onClick={()=>{setDetailId(id=>id===row.userId?null:row.userId);setSelection(null);setInviting(false);setRowNotice(null);}}>Chi tiết</button>{managementAccountOptions(row,ownId,canManage).map(action=><button key={action} type="button" className="ccw-button ccw-outline" disabled={saving||inviteBusy} onClick={()=>choose(row,action)}>{actionLabels[action]}</button>)}{managementAccountOptions(row,ownId,canManage).length===0&&<small>Không có thao tác</small>}</div></td></tr>
        {detailId===row.userId&&<tr className="cca-user-inline-row"><td colSpan={6}><AdminUserDetails key={detailId+':'+revision} scope={scope} id={detailId} onClose={()=>setDetailId(null)}/></td></tr>}
        {selection?.row.userId===row.userId&&<tr className="cca-user-inline-row"><td colSpan={6}><form className="cca-account-action" onSubmit={manage}><h3>{actionLabels[selection.action]} · #{selection.row.userId}</h3><p>{selection.action==='HARD_DELETE'?'Xóa vĩnh viễn tài khoản khỏi database, bao gồm hồ sơ và thông tin đăng nhập. Không thể khôi phục. Tài khoản còn dữ liệu nghiệp vụ sẽ bị chặn xóa.':selection.action==='SUSPEND'?'Đình chỉ truy cập toàn hệ thống và thu hồi phiên đăng nhập.':selection.action==='RESTORE'?'Cho phép đăng nhập lại; phiên cũ vẫn bị thu hồi.':selection.action==='REVOKE_SESSIONS'?'Thu hồi toàn bộ phiên và token chưa sử dụng; trạng thái ACTIVE không đổi.':'Cập nhật tên hiển thị.'}</p>
      {selection.action==='EDIT_NAME'&&<label>Tên hiển thị mới<input value={displayName} maxLength={100} required disabled={saving||inviteBusy} onChange={e=>setDisplayName(e.target.value)}/></label>}
      {actionError&&<p role="alert" className="ccw-error">{actionError}</p>}
      <div className="cca-account-buttons"><button type="submit" className="ccw-button ccw-primary" disabled={saving||inviteBusy}>{saving?'Đang xử lý…':selection.action==='HARD_DELETE'?'Xác nhận xóa vĩnh viễn':'Xác nhận'}</button><button type="button" className="ccw-button ccw-outline" disabled={saving||inviteBusy} onClick={()=>setSelection(null)}>Hủy</button></div></form></td></tr>}
        {rowNotice?.id===row.userId&&<tr className="cca-user-inline-row"><td colSpan={6}><p role="status" className="cca-user-success">{rowNotice.message}</p></td></tr>}
        </Fragment>;
      })}</tbody></table></div>}
      {notice&&<p role="status" className="cca-user-success">{notice}</p>}
      {rowNotice&&page&&!page.items.some(row=>row.userId===rowNotice.id)&&<p role="status" className="cca-user-success">{rowNotice.message}</p>}
      <div className="cca-user-pagination"><span>Trang {cursors.length}</span><button type="button" className="ccw-button ccw-outline" disabled={saving||inviteBusy||busy||cursors.length===1} onClick={()=>{setSelection(null);setDetailId(null);setInviting(false);setRowNotice(null);setCursors(c=>c.slice(0,-1));setRevision(v=>v+1);}}>Trang trước</button><button type="button" className="ccw-button ccw-outline" disabled={saving||inviteBusy||busy||!page?.nextCursor} onClick={()=>{if(page?.nextCursor){setSelection(null);setDetailId(null);setInviting(false);const next=page.nextCursor;setCursors(c=>[...c,next]);setRevision(v=>v+1);}}}>Trang sau</button></div>
    </section>
  </div>;
}
export default function AdminUserDirectory({match,auth}:{match:RouteMatch;auth:AuthState}) {
  return <AdminCenterLayout match={match} auth={auth}>{auth.status==='authenticated'&&auth.roles.includes('ADMIN')&&auth.permissions.includes('role.manage')&&<Directory key={auth.sessionId+':'+auth.userId+':'+auth.permissions.includes('profile.read')+':'+auth.permissions.includes('community.moderate')} scope={auth.sessionId} ownId={auth.userId} canReadProfile={auth.permissions.includes('profile.read')} canManage={auth.permissions.includes('community.moderate')}/>}</AdminCenterLayout>;
}
