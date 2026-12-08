import {useEffect,useRef,useState} from 'react';
import type {ReviewDetail} from '../../features/organizations/admin-organization-review.api';
import {isRejectionReason,rejectionReasons,rejectionLabels,rejectReview,type RejectionReason} from '../../features/organizations/admin-review-decision.api';
import './admin-review-decision.css';

export function AdminReviewDecisionForm({scope,detail,back}:{scope:string;detail:ReviewDetail;back:()=>void}){
 const [reason,setReason]=useState<RejectionReason|''>('');
 const [confirmed,setConfirmed]=useState(false);
 const [state,setState]=useState<'idle'|'sending'|'success'|'unknown'>('idle');
 const requestRef=useRef<AbortController|null>(null);
 useEffect(()=>()=>{requestRef.current?.abort();},[]);
 async function submit(){
  if(requestRef.current||state!=='idle'||!confirmed||!isRejectionReason(reason))return;
  const controller=new AbortController();requestRef.current=controller;setState('sending');
  try{await rejectReview(scope,detail.key,detail.expectedUpdatedAt,reason,controller.signal);if(!controller.signal.aborted)setState('success');}
  catch{if(!controller.signal.aborted)setState('unknown');}
 }
 return <div className="ccar-decision">
  <p role="status">{detail.key.kind==='organization'?'ADMIN có thể phê duyệt hồ sơ đủ điều kiện tại phần kiểm tra minh chứng phía trên hoặc từ chối hồ sơ có căn cứ.':'Phê duyệt chiến dịch chưa khả dụng.'}</p>
  {state==='success'?<><p role="status">Đã từ chối hồ sơ. Hàng đợi sẽ được làm mới khi quay lại.</p><button type="button" onClick={back}>Về hàng đợi</button></>:state==='unknown'?<><p role="alert">Không xác nhận được kết quả. Hồ sơ có thể đã thay đổi hoặc yêu cầu bị từ chối. Quay lại hàng đợi để tải lại trạng thái; không tự gửi lại quyết định.</p><button type="button" onClick={back}>Tải lại hàng đợi</button></>:<form onSubmit={e=>{e.preventDefault();void submit();}}>
   <h4>Từ chối hồ sơ</h4><p>Chỉ thực hiện khi có căn cứ xét duyệt. Theo quy trình hiện tại, hồ sơ đã bị từ chối chưa hỗ trợ gửi lại; không dùng hồ sơ thật để thử chức năng.</p>
   <label>Lý do từ chối<select required value={reason} disabled={state==='sending'} onChange={e=>{setReason(isRejectionReason(e.target.value)?e.target.value:'');setConfirmed(false);}}><option value="">Chọn lý do</option>{rejectionReasons.map(r=><option key={r} value={r}>{rejectionLabels[r]}</option>)}</select></label>
   <label className="ccar-decision-check"><input type="checkbox" checked={confirmed} disabled={state==='sending'} onChange={e=>setConfirmed(e.target.checked)}/> Tôi xác nhận quyết định từ chối hồ sơ này.</label>
   <button className="ccar-reject" type="submit" disabled={state==='sending'||!confirmed||!reason}>{state==='sending'?'Đang gửi quyết định…':'Xác nhận từ chối'}</button>
  </form>}
 </div>;
}
