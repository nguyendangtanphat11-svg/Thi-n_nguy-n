import {useEffect,useRef,useState} from 'react';
import {isId,request} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';

type Report={id:string;kind:'SUPPORT'|'RESOURCE';targetId:string;reason:string;status:string};
type Detail=Report&{signals?:('MULTIPLE_REPORTS'|'PRIORITY_REVIEW')[];history:{action:string;reason:string|null;createdAt:string}[]};
type Page={items:Report[];nextCursor:string|null};
const statusLabels:Record<string,string>={PENDING:'Chờ xử lý',UPHELD:'Có căn cứ',DISMISSED:'Bác bỏ'};
const reasons:Record<string,string>={FRAUD:'Lừa đảo',SPAM:'Spam',UNSAFE_CONTENT:'Nội dung không an toàn',MISLEADING:'Thông tin sai lệch',OTHER:'Vi phạm khác'};
const path='/admin/mutual-aid/reports';

export default function AdminAidReports({scope,availabilityConfirmed=false}:{scope:string;availabilityConfirmed?:boolean}){
 const [enabled,setEnabled]=useState(availabilityConfirmed),[filters,setFilters]=useState(''),[cursor,setCursor]=useState('');
 const [revision,reload]=useState(0),[page,setPage]=useState<Page>(),[detail,setDetail]=useState<Detail>();
 const [selected,select]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false),mutation=useRef<AbortController|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  if(!availabilityConfirmed)void request('/mutual-aid/availability',scope,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setEnabled((value as {aidReports?:boolean})?.aidReports===true);})
   .catch(()=>{if(!controller.signal.aborted)setError('Không thể kiểm tra trạng thái hàng đợi tương trợ.');});
  return()=>{controller.abort();mutation.current?.abort();};
 },[scope,availabilityConfirmed]);
 useEffect(()=>{
  if(!enabled)return;
  const controller=new AbortController();
  setPage(undefined);
  void request(path+'?limit=20'+filters+(cursor?'&cursor='+cursor:''),scope,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setPage(value as Page);})
   .catch(error=>{if(!controller.signal.aborted)setError(getApiErrorMessage(error));});
  return()=>controller.abort();
 },[scope,enabled,filters,cursor,revision]);
 useEffect(()=>{
  setDetail(undefined);
  if(!enabled||!isId(selected))return;
  const controller=new AbortController();
  void request(path+'/'+selected,scope,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setDetail(value as Detail);})
   .catch(error=>{if(!controller.signal.aborted)setError(getApiErrorMessage(error));});
  return()=>controller.abort();
 },[scope,enabled,selected,revision]);
 if(!enabled)return error?<p role="alert">{error}</p>:null;
 return <section className="ccw-panel ccw-stack">
  <h2>Báo cáo tương trợ</h2>
  <form className="ccw-form" onSubmit={event=>{
   event.preventDefault();const data=new FormData(event.currentTarget),query=new URLSearchParams();
   for(const [key,value] of data)if(typeof value==='string'&&value.trim())query.set(key,value.trim());
   setFilters('&'+query);setCursor('');select('');setError('');setNotice('');reload(v=>v+1);
  }}>
   <label>Loại hồ sơ<select name="kind"><option value="">Tất cả</option><option value="SUPPORT">Yêu cầu hỗ trợ</option><option value="RESOURCE">Vật phẩm</option></select></label>
   <label>Trạng thái<select name="status">{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <label>ID hồ sơ<input name="targetId" inputMode="numeric" pattern="[1-9][0-9]{0,19}"/></label>
   <button className="ccw-button ccw-outline" disabled={busy}>Áp dụng</button>
  </form>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!page&&!error&&<p role="status">Đang tải…</p>}
  {page?.items.length===0&&<p>Không có báo cáo trong phạm vi đã phân công.</p>}
  {page?.items.map(row=><div className="ccw-queue-row" key={row.id}>
   <span>#{row.id} · {row.kind==='SUPPORT'?'Yêu cầu':'Vật phẩm'} #{row.targetId} · {reasons[row.reason]??row.reason}</span>
   <button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>{select(row.id);setError('');}}>Xem báo cáo</button>
  </div>)}
  {cursor&&<button type="button" disabled={busy} onClick={()=>{select('');setCursor('');}}>Trang đầu</button>}
  {page?.nextCursor&&<button type="button" disabled={busy} onClick={()=>{select('');setCursor(page.nextCursor??'');}}>Trang sau</button>}
  {detail&&<section className="ccw-stack" key={detail.id}>
   <h3>Báo cáo #{detail.id}</h3><p>{statusLabels[detail.status]} · {reasons[detail.reason]??detail.reason}</p>
   <a href={(detail.kind==='SUPPORT'?'/support/requests/':'/resources/')+detail.targetId}>Xem hồ sơ</a>
   {!!detail.signals?.length&&<div>
    <h4>Gợi ý xem xét</h4>
    <ul>{detail.signals.map(signal=><li key={signal}>{signal==='MULTIPLE_REPORTS'?'Có nhiều báo cáo đang chờ cho hồ sơ này.':'Lý do được báo cáo cần ưu tiên kiểm tra.'}</li>)}</ul>
   </div>}
   {detail.history.length>0&&<ul>{detail.history.map((entry,index)=><li key={index}>
    {entry.action==='AID_REPORT_UPHELD'?'Có căn cứ':'Bác bỏ'} · {new Date(entry.createdAt).toLocaleString('vi-VN')} · {entry.reason}
   </li>)}</ul>}
   {detail.status==='PENDING'&&<form className="ccw-form" onSubmit={async event=>{
    event.preventDefault();if(mutation.current)return;
    const data=new FormData(event.currentTarget);
    if(!window.confirm('Lưu quyết định xử lý báo cáo?'))return;
    const controller=new AbortController();mutation.current=controller;setBusy(true);setError('');setNotice('');
    try{
     await request(path+'/'+detail.id+'/decision',scope,'POST',{decision:data.get('decision'),reason:data.get('reason')},controller.signal);
     if(!controller.signal.aborted)setNotice('Đã lưu quyết định. Trạng thái hiển thị của hồ sơ không thay đổi.');
    }catch(error){if(!controller.signal.aborted)setError(getApiErrorMessage(error));}
    finally{if(mutation.current===controller)mutation.current=null;if(!controller.signal.aborted){setBusy(false);reload(v=>v+1);}}
   }}>
    <label>Quyết định<select name="decision"><option value="UPHELD">Có căn cứ</option><option value="DISMISSED">Bác bỏ</option></select></label>
    <label>Lý do<textarea name="reason" required maxLength={500}/></label>
    <button className="ccw-button ccw-primary" disabled={busy}>Lưu quyết định</button>
   </form>}
  </section>}
 </section>;
}
