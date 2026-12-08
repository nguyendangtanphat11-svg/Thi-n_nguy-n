import { useCallback, useState, type FormEvent } from 'react';
import { AdminCenterLayout } from '../../layouts/AdminCenterLayout';
import { useAdminRead } from '../../features/admin/useAdminRead';
import { createInvalidResponseError } from '../../services/api-error';
import { actions, targetLabels, parseAuditPage, auditFilters } from '../../features/admin/admin-audit-model';
import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';
import '../../features/admin/admin-audit.css';

function Journal({scope,ownId}:{scope:string;ownId:string}) {
  const [filters,setFilters]=useState('');
  const [pages,setPages]=useState<string[]>([]);
  const [validation,setValidation]=useState('');
  const [selected,setSelected]=useState<string|null>(null);
  const cursor=pages.at(-1);
  const parse=useCallback((v:unknown)=>{
    const page=parseAuditPage(v);
    if(page.rows.some(r=>r.actorId!==ownId||(cursor!==undefined&&BigInt(r.id)>=BigInt(cursor))))throw createInvalidResponseError();
    return page;
  },[ownId,cursor]);
  const params=new URLSearchParams(filters);params.set('limit','20');if(cursor)params.set('cursor',cursor);
  const {data,error,retry}=useAdminRead(scope,'/admin/audit/own?'+params.toString(),parse);
  function search(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    try {const next=auditFilters(new FormData(e.currentTarget));setValidation('');setPages([]);setSelected(null);setFilters(next.toString());retry();}
    catch(e){setValidation(e instanceof Error?e.message:'Bộ lọc không hợp lệ.');}
  }
  function reset(){setValidation('');setSelected(null);setPages([]);setFilters('');retry();}
  return <div className="ccw-stack cca-audit"><header className="cca-overview-head"><span className="ccw-kicker">ADMIN CENTER / AUDIT</span><h1>Nhật ký kiểm duyệt của tôi</h1><p>Chỉ hiển thị thao tác kiểm duyệt do tài khoản đang đăng nhập thực hiện.</p></header>
    <section className="ccw-panel ccw-stack"><div className="ccw-section-head"><h2>Tổng hợp trang hiện tại</h2><button type="button" className="ccw-button ccw-outline" onClick={()=>{setSelected(null);retry();}}>Làm mới</button></div>
      <div className="cca-audit-stats">{Object.entries(targetLabels).map(([key,label])=><article key={key}><span>{label}</span><strong>{data?data.rows.filter(r=>r.targetType===key).length:'—'}</strong></article>)}</div><p className="ccw-muted">Số bản ghi theo bộ lọc trên trang hiện tại, không phải tổng toàn hệ thống.</p>
      <form className="ccw-form cca-audit-filters" onSubmit={search} onReset={reset}>
        <label>ID nhật ký hoặc đối tượng<input name="q" inputMode="numeric" pattern="[1-9][0-9]{0,19}" maxLength={20}/></label>
        <label>Hành động<select name="action"><option value="">Tất cả</option>{Object.entries(actions).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        <label>Từ thời điểm<input type="datetime-local" name="from"/></label><label>Đến trước thời điểm<input type="datetime-local" name="until"/></label>
        <div className="cca-audit-actions"><button className="ccw-button ccw-primary" type="submit">Lọc nhật ký</button><button className="ccw-button ccw-outline" type="reset">Xóa bộ lọc</button></div>
      </form><p className="ccw-muted">Thời gian theo múi giờ trình duyệt. Mốc kết thúc không bao gồm chính thời điểm đó.</p>{validation&&<p role="alert" className="ccw-error">{validation}</p>}
    </section>
    <section className="ccw-panel ccw-stack"><h2>Danh sách nhật ký</h2>{error?<p role="alert" className="ccw-error">{error} <button className="ccw-button ccw-outline" onClick={retry}>Thử lại</button></p>:!data?<p role="status">Đang tải…</p>:<>
      {!data.rows.length?<p>Không có nhật ký phù hợp.</p>:<div className="cca-audit-table-wrap"><table className="cca-audit-table"><thead><tr><th scope="col">ID</th><th scope="col">Hành động</th><th scope="col">Đối tượng</th><th scope="col">Thời gian</th><th scope="col">Chi tiết</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.id}><td>#{r.id}</td><td>{actions[r.action]}</td><td>{targetLabels[r.targetType]} #{r.targetId}</td><td>{new Date(r.createdAt).toLocaleString('vi-VN')}</td><td><button type="button" className="ccw-button ccw-outline" aria-expanded={selected===r.id} onClick={()=>setSelected(v=>v===r.id?null:r.id)}>{selected===r.id?'Đóng':'Xem'}</button>{selected===r.id&&<div className="cca-audit-detail"><p>Người thực hiện: #{r.actorId} (bạn)</p><p>Mã hành động: {r.action}</p><p>Loại đối tượng: {r.targetType}</p></div>}</td></tr>)}</tbody></table></div>}
      <div className="cca-audit-actions"><span>Trang {pages.length+1} · {data.rows.length} bản ghi</span><button type="button" className="ccw-button ccw-outline" disabled={!pages.length} onClick={()=>{setSelected(null);setPages(p=>p.slice(0,-1));}}>Trang trước</button><button type="button" className="ccw-button ccw-outline" disabled={!data.next} onClick={()=>{if(data.next){const next=data.next;setSelected(null);setPages(p=>[...p,next]);}}}>Trang sau</button></div></>}
    </section></div>;
}
export default function OwnAudit({match,auth}:{match:RouteMatch;auth:AuthState}) {
  return <AdminCenterLayout match={match} auth={auth}>{auth.status==='authenticated'&&auth.roles.includes('ADMIN')&&auth.permissions.includes('community.moderate')&&<Journal key={auth.sessionId+':'+auth.userId} scope={auth.sessionId} ownId={auth.userId}/>}</AdminCenterLayout>;
}
