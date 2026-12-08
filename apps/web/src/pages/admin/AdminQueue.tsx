import AdminLocationReviews from './AdminLocationReviews';
import {useEffect,useState} from 'react';
import {request} from '../../features/community/workspace-api';
import AdminAidReports from './AdminAidReports';
import AdminAidMedia from './AdminAidMedia';
import AdminMessengerReports from './AdminMessengerReports';
import AdminCommentDirectory from './AdminCommentDirectory';
import AdminReportDirectory from './AdminReportDirectory';
import {AdminCenterLayout} from '../../layouts/AdminCenterLayout';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';

function ReportWorkspace({scope,messenger}:{scope:string;messenger:boolean}){
 const [selected,select]=useState<'community'|'aid'|'aidMedia'|'messenger'>('community');
 const [aid,setAid]=useState(false),[aidMedia,setAidMedia]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void request('/mutual-aid/availability',scope,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setAid((value as {aidReports?:boolean})?.aidReports===true);})
   .catch(()=>{if(!controller.signal.aborted)setAid(false);});
  void request('/mutual-aid/attachments/availability',scope,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setAidMedia((value as {readable?:boolean})?.readable===true);})
   .catch(()=>{if(!controller.signal.aborted)setAidMedia(false);});
  return()=>controller.abort();
 },[scope]);
 return <div className="ccw-stack">
  <nav className="ccw-panel ccw-tabs" aria-label="Loại báo cáo">
   <button type="button" className="ccw-button ccw-outline" aria-pressed={selected==='community'} onClick={()=>select('community')}>Bài viết và bình luận</button>
   {aid&&<button type="button" className="ccw-button ccw-outline" aria-pressed={selected==='aid'} onClick={()=>select('aid')}>Tương trợ</button>}
   {aidMedia&&<button type="button" className="ccw-button ccw-outline" aria-pressed={selected==='aidMedia'} onClick={()=>select('aidMedia')}>Ảnh và video tương trợ</button>}
   {messenger&&<button type="button" className="ccw-button ccw-outline" aria-pressed={selected==='messenger'} onClick={()=>select('messenger')}>Tin nhắn</button>}
  </nav>
  {selected==='aid'&&aid?<AdminAidReports scope={scope} availabilityConfirmed/>:
   selected==='aidMedia'&&aidMedia?<AdminAidMedia scope={scope}/>:
   selected==='messenger'&&messenger?<>
 <AdminMessengerReports scope={scope}/>
 <AdminLocationReviews key={scope} scope={scope}/>
</>:<AdminReportDirectory scope={scope}/>}
 </div>;
}
export default function AdminQueue({match,auth}:{match:RouteMatch;auth:AuthState}){
 return <AdminCenterLayout match={match} auth={auth}>
  {auth.status==='authenticated'&&auth.roles.includes('ADMIN')&&auth.permissions.includes('community.moderate')?
   match.id==='adminComments'?<AdminCommentDirectory key={auth.sessionId} scope={auth.sessionId}/>:
   <ReportWorkspace key={auth.sessionId} scope={auth.sessionId} messenger={import.meta.env.VITE_MESSENGER_REPORT_REVIEW_ENABLED==='true'&&auth.permissions.includes('message.review_report')}/>:
   <div className="ccw-panel">Bạn không có quyền quản lý nội dung.</div>}
 </AdminCenterLayout>;
}
