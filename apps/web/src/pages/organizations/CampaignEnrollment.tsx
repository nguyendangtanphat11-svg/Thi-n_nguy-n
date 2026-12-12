import {useEffect,useState} from 'react';
import {campaignRegistrationApi,registrationStatusLabels,type CampaignEnrollment as Enrollment} from '../../features/organizations/campaign-registration.api';
import {isApiError} from '../../services/api-error';
import {ManagementAction} from './ManagementAction';

export default function CampaignEnrollment({scope,campaignId}:{scope:string;campaignId:string}){
  const [revision,reload]=useState(0);
  const [result,setResult]=useState<Enrollment|'closed'|'failed'>();
  useEffect(()=>{
    const controller=new AbortController();
    void campaignRegistrationApi.enrollment(scope,campaignId,controller.signal).then(data=>{
      if(!controller.signal.aborted)setResult(data);
    },error=>{
      if(controller.signal.aborted)return;
      setResult(isApiError(error)&&(error.status===403||error.status===404||error.status===503)?'closed':'failed');
    });
    return ()=>controller.abort();
  },[scope,campaignId,revision]);

  function refresh(){
    setResult(undefined);
    reload(value=>value+1);
  }

  if(!result)return <p role="status">Đang tải thông tin đăng ký…</p>;
  if(result==='closed')return <p>Đăng ký tình nguyện chưa khả dụng.</p>;
  if(result==='failed')return <>
    <p role="alert">Không tải được thông tin đăng ký.</p>
    <button type="button" className="ccw-button ccw-outline" onClick={refresh}>Thử lại</button>
  </>;

  return <>
    <p>{result.approvedCount.toLocaleString('vi-VN')} / {result.targetVolunteers.toLocaleString('vi-VN')} tình nguyện viên đã được duyệt</p>
    {result.status&&<>
      <p role="status">Đăng ký của bạn · {registrationStatusLabels[result.status]}</p>
      <a href="/campaign-registrations">Xem đăng ký của tôi</a>
    </>}
    {result.accepting&&<ManagementAction
      label="Đăng ký tham gia"
      description="Gửi đăng ký để tổ chức xét duyệt. Bạn có thể theo dõi trạng thái trong danh sách đăng ký của mình."
      run={signal=>campaignRegistrationApi.enroll(scope,campaignId,signal)}
      reload={refresh}
    />}
    {!result.status&&!result.accepting&&<p>Chiến dịch hiện chưa nhận thêm đăng ký.</p>}
  </>;
}
