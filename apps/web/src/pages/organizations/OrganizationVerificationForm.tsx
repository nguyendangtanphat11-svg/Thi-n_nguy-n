import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {OrganizationProfile} from '../../features/organizations/organization-api.types';
import {submitOrganizationVerification} from '../../features/organizations/organization-verification-submit.api';
import {getApiErrorMessage} from '../../services/api-error';
import './organization-verification-submit.css';
export default function OrganizationVerificationForm({scope,profile,onCancel,onSubmitted}:{scope:string;profile:OrganizationProfile;onCancel:()=>void;onSubmitted:()=>void}){
 const [confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[error,setError]=useState('');
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!confirmed||active.current||failed)return;
  const c=new AbortController();active.current=c;setBusy(true);setError('');
  try{await submitOrganizationVerification(scope,profile.id,profile.updatedAt,c.signal);if(!c.signal.aborted)onSubmitted();}
  catch(e){if(!c.signal.aborted){setError(getApiErrorMessage(e));setFailed(true);}}
  finally{if(active.current===c){active.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 return <section className="cco-panel cco-verify-submit" aria-labelledby="cco-verify-title"><h2 id="cco-verify-title">{profile.status==='REJECTED'?'Gửi lại hồ sơ xác minh':'Gửi hồ sơ xác minh'}</h2><p>Kiểm tra thông tin tổ chức trước khi gửi vào hàng đợi xác minh.</p><dl className="cco-facts"><div><dt>Tên tổ chức</dt><dd>{profile.name}</dd></div><div><dt>Mã địa bàn</dt><dd>{profile.areaId}</dd></div></dl><p className="cco-verify-description">{profile.description||'Chưa có mô tả.'}</p><p className="cco-note">Sau khi gửi, hồ sơ sẽ được khóa chỉnh sửa trong thời gian ADMIN xét duyệt. Nếu bị từ chối, bạn có thể chỉnh sửa và gửi lại hồ sơ. Lịch sử xét duyệt trước đó vẫn được lưu. Sau khi gửi, bạn có thể bổ sung điều lệ và báo cáo hoạt động để ADMIN kiểm tra. Gửi hồ sơ không đồng nghĩa với đã xác minh. Không gửi tài liệu cá nhân hoặc thông tin riêng tư qua biểu mẫu này.</p><form onSubmit={submit}><label className="cco-verify-confirm"><input type="checkbox" checked={confirmed} disabled={busy||failed} onChange={e=>setConfirmed(e.target.checked)} required/><span>Tôi đã kiểm tra thông tin và hiểu hồ sơ sẽ được khóa chỉnh sửa.</span></label>{error&&<p role="alert">{error}</p>}{failed&&<p role="status">Kết quả gửi chưa được xác nhận. Quay về hồ sơ để tải lại trạng thái trước khi thực hiện thao tác khác.</p>}<div className="cco-verify-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={onCancel}>{failed?'Kiểm tra lại hồ sơ':'Hủy'}</button><button type="submit" className="ccw-button ccw-primary" disabled={!confirmed||busy||failed}>{busy?'Đang gửi…':'Gửi xác minh'}</button></div></form></section>;
}
