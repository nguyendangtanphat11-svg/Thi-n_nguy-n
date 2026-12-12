import './volunteer-r6.css';
import {VolunteerCoordinator,VolunteerProgress} from './VolunteerCoordinator';
import {useEffect,useState,type FormEvent} from 'react';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {request,isId} from '../../features/community/workspace-api';
import {getApiErrorMessage,isApiError} from '../../services/api-error';
import './volunteer-detail.css';
import './charity-marketplace-v2.css';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';

type Task={id:string;title:string;status:string;createdAt:string;startsAt:string|null;endsAt:string|null;capacity:number;available:number;areaId?:string|null};
type Entry={id:string;name:string};
type Profile={id:string;status:string;areaId:string|null;skills:Entry[]};
type Registration={id:string;taskId:string;status:string};
function page<T>(v:unknown):{items:T[];nextCursor:string|null}{
 if(!v||typeof v!=='object'||!('items' in v)||!Array.isArray(v.items)||!('nextCursor' in v)||
 !(v.nextCursor===null||isId(v.nextCursor)))throw new Error('Phản hồi không hợp lệ.');
 return {items:v.items,nextCursor:v.nextCursor};
}
const taskTime=(value:string)=>new Date(value).toLocaleString('vi-VN',{dateStyle:'medium',timeStyle:'short'});
function TaskDetail({task,areaName,scope,profileActive,registration,busy,onRegister,onClose}:{task:Task;areaName?:string;scope:string|null;profileActive:boolean;registration?:Registration;busy:boolean;onRegister:()=>void;onClose:()=>void}){
 const [shareStatus,setShareStatus]=useState(''),[manualUrl,setManualUrl]=useState('');
 const href='/mutual-aid/volunteers?task='+task.id;
 async function share(){
  const url=new URL(href,window.location.origin).href;
  try{await navigator.clipboard.writeText(url);setManualUrl('');setShareStatus('Đã sao chép liên kết.');}
  catch{setManualUrl(url);setShareStatus('Chọn và sao chép liên kết bên dưới.');}
 }
 return <section className="ccw-panel ccv-task-detail" aria-label="Chi tiết nhiệm vụ tình nguyện">
  <h3>{task.title}</h3><p>Hoạt động tình nguyện trực tuyến · {task.status==='OPEN'?'Đang mở':task.status==='CLOSED'?'Đã đóng':'Đã kết thúc'}</p>
  <dl><div><dt>Đăng lúc</dt><dd>{taskTime(task.createdAt)}</dd></div>
   {areaName&&<div><dt>Khu vực</dt><dd>{areaName}</dd></div>}
   <div><dt>Bắt đầu</dt><dd>{task.startsAt?taskTime(task.startsAt):'Chưa xác định'}</dd></div>
   <div><dt>Kết thúc</dt><dd>{task.endsAt?taskTime(task.endsAt):'Chưa xác định'}</dd></div>
   <div><dt>Vị trí</dt><dd>{task.available} còn lại / {task.capacity} tổng</dd></div></dl>
  <div className="ccv-task-actions"><button className="ccw-button ccw-outline" type="button" onClick={()=>void share()}>Chia sẻ</button>
   {scope&&profileActive&&!registration&&task.status==='OPEN'&&task.available>0&&<button className="ccw-button ccw-primary" type="button" disabled={busy} onClick={onRegister}>Đăng ký</button>}
   <button className="ccw-button ccw-outline" type="button" onClick={onClose}>Đóng chi tiết</button></div>
  {shareStatus&&<p role="status">{shareStatus}</p>}
  {manualUrl&&<input aria-label="Liên kết nhiệm vụ" readOnly value={manualUrl} onFocus={event=>event.currentTarget.select()} onClick={event=>event.currentTarget.select()}/>}
  {!scope&&<p>Đăng nhập để đăng ký nhiệm vụ.</p>}
  {scope&&!profileActive&&<p>Cần hồ sơ tình nguyện đang hoạt động để đăng ký. <a href="#volunteer-profile">Đến hồ sơ của bạn</a></p>}
  {registration&&<p role="status">{['PENDING','APPROVED'].includes(registration.status)?'Bạn đã có đăng ký đang chờ hoặc đã được chấp nhận cho nhiệm vụ này.':'Bạn đã từng đăng ký nhiệm vụ này. Xem kết quả trong Đăng ký và lịch sử.'}</p>}
  {task.available===0&&<p>Hiện không còn vị trí.</p>}
 </section>;
}
function Center({scope}:{scope:string|null}){
 const [rows,setRows]=useState<Task[]>([]),[skills,setSkills]=useState<Entry[]>([]),[own,setOwn]=useState<Profile|null>(null),[areas,setAreas]=useState<Entry[]>([]);
 const [history,setHistory]=useState<Registration[]>([]),[cursor,setCursor]=useState<string|null>(null);
 const [query,setQuery]=useState(''),[draft,setDraft]=useState(''),[area,setArea]=useState('');
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 const [progress,setProgress]=useState<Registration|null>(null);
 const [revision,refresh]=useState(0),[selected,setSelected]=useState<Task|null>(null);
 useEffect(()=>{
  const ctrl=new AbortController();
  void request('/mutual-aid/areas',scope,'GET',undefined,ctrl.signal)
   .then(value=>{if(!ctrl.signal.aborted&&Array.isArray(value))setAreas(value as Entry[]);})
   .catch(()=>{});
  return()=>ctrl.abort();
 },[scope]);
 useEffect(()=>{
  const ctrl=new AbortController();
  setLoading(true);setError('');
  const search='/volunteer/tasks?limit=20&status=OPEN'+(query?'&q='+encodeURIComponent(query):'');
  void Promise.all([
   request(search,scope,'GET',undefined,ctrl.signal),
   scope?request('/me/volunteer-profile',scope,'GET',undefined,ctrl.signal).catch(e=>{if(isApiError(e)&&e.status===404)return null;throw e;}):null,
   scope?request('/volunteer/skills?limit=50',scope,'GET',undefined,ctrl.signal):null,
   scope?request('/me/volunteer-registrations',scope,'GET',undefined,ctrl.signal):null,
  ]).then(([tasks,p,available,regs])=>{
   if(ctrl.signal.aborted)return;
   const results=page<Task>(tasks);setRows(results.items);setCursor(results.nextCursor);
   setOwn(p as Profile|null);setArea((p as Profile|null)?.areaId??'');
   setSkills(available?page<Entry>(available).items:[]);setHistory(regs?page<Registration>(regs).items:[]);
  }).catch(e=>{if(!ctrl.signal.aborted)setError(getApiErrorMessage(e));})
    .finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});
  return ()=>ctrl.abort();
 },[scope,query,revision]);
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get('task');
  if(!isId(id))return;
  const ctrl=new AbortController();
  void request('/volunteer/tasks/'+id,scope,'GET',undefined,ctrl.signal)
   .then(value=>{if(!ctrl.signal.aborted)setSelected(value as Task);})
   .catch(error=>{if(!ctrl.signal.aborted)setError(getApiErrorMessage(error));});
  return()=>ctrl.abort();
 },[scope,revision]);
 async function mutate(path:string,method:'POST'|'PATCH'|'DELETE',body?:object){
  if(!scope||busy)return;
  setBusy(true);setError('');setNotice('');
  try{await request(path,scope,method,body);setNotice('Đã lưu thay đổi.');refresh(v=>v+1);}
  catch(e){setError(getApiErrorMessage(e));}finally{setBusy(false);}
 }
 async function more(){
  if(!cursor||busy)return;
  setBusy(true);
  try{const next=page<Task>(await request('/volunteer/tasks?limit=20&status=OPEN&cursor='+cursor+(query?'&q='+encodeURIComponent(query):''),scope));
   setRows(r=>[...r,...next.items]);setCursor(next.nextCursor);
  }catch(e){setError(getApiErrorMessage(e));}finally{setBusy(false);}
 }
 async function inspect(id:string){
  setBusy(true);
  try{setSelected(await request('/volunteer/tasks/'+id,scope) as Task);}
  catch(e){setError(getApiErrorMessage(e));}finally{setBusy(false);}
 }
 const p='/me/volunteer-profile';
 return <div className="ccw-stack"><header className="ccw-panel"><h1>Trung tâm tình nguyện</h1><p>Nhiệm vụ trực tuyến với tài liệu công khai.</p></header>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{loading&&<p role="status">Đang tải…</p>}
 <section className="ccw-panel"><h2>Nhiệm vụ đang mở</h2><form className="ccw-form" onSubmit={(e:FormEvent)=>{e.preventDefault();setQuery(draft.trim());}}>
 <label>Tìm theo tên<input disabled={busy} type="search" maxLength={100} value={draft} onChange={e=>setDraft(e.target.value)}/></label>
 <button className="ccw-button ccw-outline" disabled={busy}>Tìm kiếm</button></form>
 {!error&&!loading&&!rows.length&&<p>Chưa có nhiệm vụ đang mở.</p>}
 {rows.map(t=><article className="ccw-queue-row" key={t.id}><div><h3>{t.title}</h3><p>{t.available} vị trí còn lại</p></div><button disabled={busy} className="ccw-button ccw-outline" onClick={()=>void inspect(t.id)}>Xem chi tiết</button></article>)}
 {cursor&&<button disabled={busy} className="ccw-button ccw-outline" onClick={()=>void more()}>Xem thêm</button>}
 {selected&&<TaskDetail key={selected.id} task={selected} areaName={areas.find(area=>area.id===selected.areaId)?.name} scope={scope} profileActive={own?.status==='ACTIVE'} registration={history.find(reg=>reg.taskId===selected.id)} busy={busy}
  onRegister={()=>void mutate('/volunteer/tasks/'+selected.id+'/registrations','POST')} onClose={()=>setSelected(null)}/>}
 {selected&&<section className="ccma-volunteer-related-r3" aria-label="Nhiệm vụ tình nguyện khác"><header><h2>Nhiệm vụ tình nguyện khác</h2><a href="/mutual-aid">Xem tất cả →</a></header>{loading?<p role="status">Đang tải nhiệm vụ…</p>:error?<p>Chưa tải được danh sách đề xuất.</p>:rows.filter(t=>t.id!==selected.id&&t.status==='OPEN'&&t.available>0).length===0?<p>Chưa có nhiệm vụ khác trong danh sách hiện tại.</p>:<div>{rows.filter(t=>t.id!==selected.id&&t.status==='OPEN'&&t.available>0).slice(0,3).map(t=><a key={t.id} href={'/mutual-aid/volunteers?task='+t.id}><strong>{t.title}</strong><small>{areas.find(area=>area.id===t.areaId)?.name??'Chưa xác định khu vực'}</small><span>{t.available} vị trí còn lại</span></a>)}</div>}</section>}</section>
 {scope&&!loading&&!error&&<><section className="ccw-panel" id="volunteer-profile"><h2>Hồ sơ của bạn</h2>{own&&<p>Trạng thái: {own.status}</p>}
 <form className="ccw-form" onSubmit={e=>{e.preventDefault();void mutate(p,own?'PATCH':'POST',{areaId:area});}}>
 <label>Mã ID địa bàn<input required pattern="[1-9][0-9]{0,19}" inputMode="numeric" value={area} onChange={e=>setArea(e.target.value)}/></label>
 <button className="ccw-button ccw-primary" disabled={busy}>{own?'Lưu hồ sơ':'Tạo hồ sơ'}</button></form>
 {own&&<><button className="ccw-button ccw-outline" disabled={busy} onClick={()=>void mutate(p+(own.status==='ACTIVE'?'/pause':'/resume'),'POST')}>{own.status==='ACTIVE'?'Tạm ngừng':'Tiếp tục hoạt động'}</button>
 <h3>Kỹ năng</h3>{skills.map(s=>{const linked=own.skills.some(x=>x.id===s.id);return <button key={s.id} disabled={busy} className="ccw-button ccw-outline" onClick={()=>void (linked?mutate(p+'/skills/'+s.id,'DELETE'):mutate(p+'/skills','POST',{skillId:s.id}))}>{linked?'Gỡ ':'Thêm '}{s.name}</button>;})}</>}</section>
 <section className="ccw-panel"><h2>Đăng ký và lịch sử</h2>{!history.length&&<p>Chưa có lượt đăng ký.</p>}{history.map(r=><div className="ccw-queue-row" key={r.id}><span>Nhiệm vụ #{r.taskId} · {r.status}</span>
 <button className="ccw-button ccw-outline" onClick={()=>setProgress(r)}>Tiến độ</button>
 {['PENDING','APPROVED'].includes(r.status)&&<button disabled={busy} className="ccw-button ccw-outline" onClick={()=>{if(window.confirm('Hủy lượt đăng ký này?'))void mutate('/volunteer/registrations/'+r.id+'/cancel','POST');}}>Hủy đăng ký</button>}</div>)}</section></>}
 {scope&&progress&&<VolunteerProgress key={progress.id} scope={scope} id={progress.id} canUpdate={history.some(r=>r.id===progress.id&&r.status==="APPROVED")}/>}
 </div>;
}
function AvailableVolunteerCenter({scope,coordinator}:{scope:string|null;coordinator:boolean}){
 const [available,setAvailable]=useState<boolean>(),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  void request('/mutual-aid/availability',scope,'GET',undefined,controller.signal)
   .then(value=>{if(!controller.signal.aborted)setAvailable((value as {volunteer?:boolean})?.volunteer===true);})
   .catch(e=>{if(!controller.signal.aborted)setError(getApiErrorMessage(e));});
  return ()=>controller.abort();
 },[scope]);
 return <div className="ccw-stack"><a href="/mutual-aid">Trung tâm tương trợ</a>
 {available?<><Center scope={scope}/>{coordinator&&scope&&<VolunteerCoordinator scope={scope}/>}</>:
 <section className="ccw-panel"><h1>Tình nguyện</h1>
 {error?<p role="alert">{error}</p>:available===false?<p>Chức năng chưa khả dụng trong môi trường này.</p>:<p role="status">Đang kiểm tra khả dụng…</p>}</section>}</div>;
}
export default function VolunteerCenter({match,auth}:{match:RouteMatch;auth:AuthState}){
 const scope=auth.status==='authenticated'?auth.sessionId:null;
 const coordinator=auth.status==='authenticated'&&auth.roles.includes('ADMIN')&&auth.permissions.includes('coordination.assign');
 return <WorkspaceFrame match={match} auth={auth}>
 <AvailableVolunteerCenter key={scope??auth.status} scope={scope} coordinator={coordinator}/></WorkspaceFrame>;
}
