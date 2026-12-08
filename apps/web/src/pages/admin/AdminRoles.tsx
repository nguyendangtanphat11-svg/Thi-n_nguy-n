import { permissionLabel, roleLabel } from '../../features/admin/rbac-labels';
import { useState } from 'react';
import { RolePermissions } from '../../features/admin/RolePermissions';
import { AdminCenterLayout } from '../../layouts/AdminCenterLayout';
import { AssignMemberRole } from '../../features/admin/AssignMemberRole';
import { useAdminRead } from '../../features/admin/useAdminRead';
import { createInvalidResponseError } from '../../services/api-error';
import { isId } from '../../features/community/workspace-api';
import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';
import '../../features/admin/admin-roles.css';

function roles(value:unknown) {
  if (!value || typeof value!=='object' || !('data' in value) || !Array.isArray(value.data)) throw createInvalidResponseError();
  const rows=value.data.map((row:unknown)=>{
    if (!row || typeof row!=='object') throw createInvalidResponseError();
    const r=row as Record<string,unknown>;
    if (!isId(r.id)||typeof r.code!=='string'||typeof r.name!=='string'||typeof r.isActive!=='boolean'||!Array.isArray(r.permissions)||!r.permissions.every(p=>typeof p==='string')) throw createInvalidResponseError();
    return {id:r.id,code:r.code,name:r.name,isActive:r.isActive,permissions:[...new Set(r.permissions as string[])]};
  });
  if(new Set(rows.map(r=>r.id)).size!==rows.length||new Set(rows.map(r=>r.code)).size!==rows.length) throw createInvalidResponseError();
  return rows;
}
type Role=ReturnType<typeof roles>[number];
function permissions(value:unknown){
  if(!value||typeof value!=='object'||!('data' in value)||!Array.isArray(value.data))throw createInvalidResponseError();
  return value.data.map((item:unknown)=>{
    if(!item||typeof item!=='object'||!('code' in item)||typeof item.code!=='string')throw createInvalidResponseError();
    return item.code;
  });
}
function Matrix({rows,extra=[]}:{rows:Role[];extra?:string[]}){
  const [query,setQuery]=useState('');
  const codes=[...new Set([...extra,...rows.flatMap(r=>r.permissions)])].sort();
  const shown=codes.filter(p=>(permissionLabel(p)+' '+p).toLocaleLowerCase('vi-VN').includes(query.trim().toLocaleLowerCase('vi-VN')));
  return <section className="ccw-panel ccw-stack"><h2>Ma trận phân quyền</h2>
    <p className="ccw-muted">Quyền gắn với vai trò, không phải quyền hiệu lực của từng tài khoản. Vai trò tạm ngừng được ghi rõ.</p>
    <label className="ccw-form">Tìm tên hoặc mã quyền<input type="search" value={query} maxLength={100} onChange={e=>setQuery(e.target.value)}/></label>
    <p className="ccw-muted">{shown.length}/{codes.length} mã quyền · Có / Không</p>
    <div className="cca-role-scroll"><table className="cca-role-table"><thead><tr><th scope="col">Tên quyền</th>{rows.map(r=><th scope="col" key={r.id}>{roleLabel(r.code,r.name)}<small>{r.code}</small>{!r.isActive&&<small>Tạm ngừng</small>}</th>)}</tr></thead><tbody>
    {shown.map(p=><tr key={p}><th scope="row">{permissionLabel(p)}<small style={{display:"block",fontWeight:400}}>{p}</small></th>{rows.map(r=><td key={r.id} data-granted={r.permissions.includes(p)}>{r.permissions.includes(p)?'Có':'Không'}</td>)}</tr>)}
    </tbody></table></div>{!shown.length&&<p>Không có mã quyền phù hợp.</p>}
  </section>;
}
function FullMatrix({scope,rows}:{scope:string;rows:Role[]}){
  const {data,error,retry}=useAdminRead(scope,'/admin/permissions',permissions);
  return <>{error?<section className="ccw-panel"><p role="alert">{error}</p><button type="button" className="ccw-button ccw-outline" onClick={retry}>Tải lại danh mục quyền</button><p>Ma trận bên dưới chỉ gồm quyền đã gắn.</p></section>:!data?<p role="status">Đang tải danh mục quyền…</p>:null}<Matrix rows={rows} extra={data??[]}/></>;
}
function Catalogue({scope,ownId,canEdit}:{scope:string;ownId:string;canEdit:boolean}) {
  const [editing,setEditing]=useState('');
  const {data,error,retry}=useAdminRead(scope,'/admin/roles',roles);
  function refresh(){setEditing('');retry();}
  return <div className="ccw-stack">
    <header className="cca-overview-head"><span className="ccw-kicker">ADMIN CENTER / RBAC</span><h1>Vai trò và quyền</h1><p>Tra cứu và quản lý phân quyền theo chính sách hiện hành.</p></header>
    <section className="ccw-panel ccw-stack"><div className="ccw-section-head"><h2>Danh sách vai trò</h2><button type="button" className="ccw-button ccw-outline" onClick={refresh}>Làm mới</button></div>
    {error?<p role="alert" className="ccw-error">{error}</p>:!data?<p role="status">Đang tải…</p>:data.length===0?<p>Chưa có vai trò.</p>:<div className="cca-role-grid">{data.map(role=><article className="cca-role-card" key={role.id}>
      <h3>{roleLabel(role.code,role.name)}</h3><strong>{role.code}</strong><p>{role.isActive?'Đang hoạt động':'Tạm ngừng'} · {role.permissions.length} quyền</p>
      {role.code==='ADMIN'&&<p className="ccw-muted">Vai trò được bảo vệ.</p>}
      <details><summary>Xem quyền đã gắn</summary><ul>{role.permissions.map(p=><li key={p}>{permissionLabel(p)} <small>({p})</small></li>)}</ul></details>
      {canEdit&&role.isActive&&role.code!=='ADMIN'&&<><button type="button" className="ccw-button ccw-outline" aria-expanded={editing===role.id} onClick={()=>setEditing(editing===role.id?'':role.id)}>{editing===role.id?'Đóng chỉnh sửa':'Chỉnh sửa quyền'}</button>{editing===role.id&&<RolePermissions key={role.id} scope={scope} id={role.id} name={roleLabel(role.code,role.name)} initial={role.permissions} onSaved={refresh}/>}</>}
    </article>)}</div>}</section>
    {data&&data.length>0&&<>{canEdit?<FullMatrix key={JSON.stringify(data)} scope={scope} rows={data}/>:<Matrix rows={data}/>}<section className="ccw-panel"><AssignMemberRole scope={scope} ownId={ownId} roles={data.filter(r=>r.isActive&&r.code!=='ADMIN')}/></section></>}
  </div>;
}
export default function AdminRoles({match,auth}:{match:RouteMatch;auth:AuthState}) {
  return <AdminCenterLayout match={match} auth={auth}>{auth.status==='authenticated'&&auth.roles.includes('ADMIN')&&auth.permissions.includes('role.manage')&&<Catalogue key={auth.sessionId+':'+auth.permissions.includes('permission.manage')} scope={auth.sessionId} ownId={auth.userId} canEdit={auth.permissions.includes('permission.manage')}/>}</AdminCenterLayout>;
}
