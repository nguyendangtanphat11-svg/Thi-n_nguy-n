import {useEffect,useRef,useState,type FormEvent} from 'react';
import {request} from '../community/workspace-api';
import {createInvalidResponseError,getApiErrorMessage} from '../../services/api-error';
import {parseAdminUserDetail,parseInviteReply,type AdminUserDetail} from './admin-users-model';

export function AdminUserDetails({scope,id,onClose}:{scope:string;id:string;onClose:()=>void}) {
  const [data,setData]=useState<AdminUserDetail|null>(null);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{const ctrl=new AbortController();setData(null);setError('');
    void request('/admin/users/'+id+'/detail',scope,'GET',undefined,ctrl.signal).then(value=>{
      const parsed=parseAdminUserDetail(value,id);if(!parsed)throw createInvalidResponseError();if(!ctrl.signal.aborted)setData(parsed);
    }).catch(e=>{if(!ctrl.signal.aborted)setError(getApiErrorMessage(e));});
    return()=>ctrl.abort();
  },[scope,id,revision]);
  return <section className="cca-account-action" aria-label="Chi tiết tài khoản">
    <div className="cca-user-head"><h3>Chi tiết tài khoản #{id}</h3><button className="ccw-button ccw-outline" type="button" onClick={onClose}>Đóng</button></div>
    {!data&&!error&&<p role="status">Đang tải chi tiết…</p>}
    {error&&<><p role="alert" className="ccw-error">{error}</p><button className="ccw-button ccw-outline" onClick={()=>setRevision(v=>v+1)}>Thử lại</button></>}
    {data&&<dl className="cca-user-details"><dt>Họ tên</dt><dd>{data.fullName??data.displayName??'—'}</dd><dt>Email</dt><dd>{data.accountEmail??'—'}</dd><dt>Tên hiển thị</dt><dd>{data.displayName??'—'}</dd><dt>Trạng thái</dt><dd>{data.status}</dd><dt>Vai trò đang hoạt động</dt><dd>{data.roles.join(', ')||'—'}</dd><dt>Xác minh email</dt><dd>{data.emailVerified?'Đã xác minh':'Chưa xác minh'}</dd><dt>Ngày tạo</dt><dd>{new Date(data.createdAt).toLocaleString('vi-VN')}</dd><dt>Cập nhật tài khoản</dt><dd>{new Date(data.updatedAt).toLocaleString('vi-VN')}</dd><dt>Phiên đang hoạt động</dt><dd>{data.activeSessions??'Không có quyền xem'}</dd><dt>Tài khoản được bảo vệ</dt><dd>{data.protectedAccount?'Có':'Không'}</dd></dl>}
  </section>;
}
export function InviteUser({scope,onCreated,onClose,onBusy}:{scope:string;onCreated:(notice:string)=>void;onClose:()=>void;onBusy:(busy:boolean)=>void}) {
  const [saving,setSaving]=useState(false);const lock=useRef(false);const [error,setError]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(lock.current)return;
    const form=new FormData(event.currentTarget);
    const email=String(form.get('email')??'').trim(),fullName=String(form.get('fullName')??'').trim(),password=String(form.get('password')??'');
    const reason='Tạo tài khoản từ trang quản trị';
    if(fullName.length<2||/[\u0000-\u001f\u007f]/u.test(fullName)||Array.from(password).length<15||Array.from(password).length>128){setError('Kiểm tra họ tên và mật khẩu (15–128 ký tự).');return;}
    lock.current=true;setSaving(true);onBusy(true);setError('');
    try {
      const result=parseInviteReply(await request('/admin/users/invite',scope,'POST',{email,fullName,password,reason}));
      if(!result)throw createInvalidResponseError();
      onCreated('Đã tạo USER #'+result.userId+' ở trạng thái chờ xác minh. '+(result.emailDelivery==='ACCEPTED'?'SMTP đã tiếp nhận email xác minh.':'Gửi email thất bại; người dùng có thể yêu cầu gửi lại mã xác minh.')+' Sau khi xác minh, người dùng đăng nhập bằng mật khẩu đã tạo.');
    }catch(e){setError(getApiErrorMessage(e)+' Nếu kết quả không rõ, kiểm tra danh sách trước khi thử lại.');}
    finally{lock.current=false;setSaving(false);onBusy(false);}
  }
  return <form className="cca-account-action" onSubmit={submit}><h3>Thêm tài khoản USER</h3><p>Người dùng cần xác minh email trước khi đăng nhập.</p>
    <label>Họ và tên<input name="fullName" required minLength={2} maxLength={150} disabled={saving} autoComplete="off"/></label>
    <label>Email người nhận<input name="email" type="email" required maxLength={255} disabled={saving} autoComplete="off"/></label>
    <label>Mật khẩu<input name="password" type="password" required minLength={15} maxLength={128} disabled={saving} autoComplete="new-password"/></label>
    {error&&<p className="ccw-error" role="alert">{error}</p>}
    <div className="cca-account-buttons"><button className="ccw-button ccw-primary" disabled={saving}>{saving?'Đang tạo…':'Tạo tài khoản'}</button><button className="ccw-button ccw-outline" type="button" disabled={saving} onClick={onClose}>Hủy</button></div>
  </form>;
}
