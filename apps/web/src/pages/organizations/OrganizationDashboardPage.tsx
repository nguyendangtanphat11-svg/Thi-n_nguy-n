import {isId,request} from '../../features/community/workspace-api';
import {useEffect,useState} from 'react';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {organizationApi} from '../../features/organizations/organization-api';
import type {OrganizationProfile,OrganizationDashboard,Page} from '../../features/organizations/organization-api.types';
import {organizationStatusLabels} from '../../features/organizations/organization-profile-view';
import {initialCursor,nextCursor,previousCursor} from '../../features/organizations/campaign-management-view';
import {dashboardView,barShare,formatCount} from '../../features/organizations/organization-dashboard-view';
import type {Metric} from '../../features/organizations/organization-dashboard-view';
import './organization-center.css';
import './organization-dashboard.css';

type Read<T>={key:string;data:T}|{key:string;failed:true};
function useRead<T>(key:string,load:(signal:AbortSignal)=>Promise<T>){
 const [state,setState]=useState<Read<T>>();
 useEffect(()=>{const c=new AbortController();void Promise.resolve().then(()=>load(c.signal)).then(data=>{if(!c.signal.aborted)setState({key,data});},()=>{if(!c.signal.aborted)setState({key,failed:true});});return()=>c.abort();},[key]);
 return state?.key===key?state:undefined;
}
function Loading(){return <p className="cco-panel" role="status">Đang tải dữ liệu…</p>;}
function Failure({retry}:{retry:()=>void}){return <section className="cco-panel ccdash-section" role="alert"><p>Không thể tải dữ liệu. Kiểm tra quyền quản lý, kết nối và cấu hình API.</p><button type="button" className="ccw-button ccw-outline" onClick={retry}>Thử lại</button></section>;}
function Metrics({items}:{items:readonly Metric[]}){return <dl className="ccdash-metrics">{items.map(m=><div key={m.label}><dt>{m.label}</dt><dd>{formatCount(m.value)}</dd></div>)}</dl>;}
function Breakdown({title,items,total}:{title:string;items:readonly Metric[];total:number}){return <section className="cco-panel ccdash-section"><h2>{title}</h2><p className="cco-note">Tổng bản ghi: {formatCount(total)}</p>{total===0?<p>Chưa có bản ghi.</p>:null}<dl className="ccdash-bars">{items.map(m=><div key={m.label}><dt>{m.label}</dt><dd><span className="ccdash-track" aria-hidden="true"><span style={{width:`${barShare(m.value,total)}%`}}/></span><strong>{formatCount(m.value)}</strong></dd></div>)}</dl></section>;}
type TaskRow={taskId:string;title:string;status:string;startsAt:string|null;endsAt:string|null;scope:string};
type TaskPage={items:TaskRow[];nextCursor:string|null};
const taskStates:Record<string,string>={PENDING:'Chờ xử lý',OPEN:'Đang tuyển',CLOSED:'Đã đóng đăng ký',COMPLETED:'Hoàn thành',CANCELLED:'Đã hủy'};
function OrganizationTasks({scope,orgId}:{scope:string;orgId:string}){
 const [cursor,setCursor]=useState<string|null>(null),[revision,reload]=useState(0);
 const [view,setView]=useState<'list'|'board'>('list');
 const data=useRead<TaskPage>(JSON.stringify([scope,orgId,cursor,revision]),async signal=>{
  const params=new URLSearchParams({limit:'20',...(cursor&&{beforeId:cursor})});
  const result=await request('/me/organizations/'+orgId+'/coordination/volunteer-tasks?'+params,scope,'GET',undefined,signal);
  return result as TaskPage;
 });
 const render=(row:TaskRow)=><article className="cco-task" key={row.taskId}>
  <h3>{row.title}</h3><p>{taskStates[row.status]??'Trạng thái khác'} · {row.scope==='CAMPAIGN'?'Chiến dịch':'Tổ chức'}</p>
  {row.startsAt&&<time dateTime={row.startsAt}>{new Date(row.startsAt).toLocaleString('vi-VN')}</time>}
 </article>;
 return <section className="cco-panel ccdash-section">
  <h2>Công việc tình nguyện</h2>
  <div className="cco-profile-actions">
   <button type="button" className="ccw-button ccw-outline" aria-pressed={view==='list'} onClick={()=>setView('list')}>Danh sách</button>
   <button type="button" className="ccw-button ccw-outline" aria-pressed={view==='board'} onClick={()=>setView('board')}>Theo trạng thái</button>
  </div>
  {!data?<Loading/>:'failed' in data?<Failure retry={()=>reload(value=>value+1)}/>:<>
   {!data.data.items.length?<p>Chưa có công việc.</p>:view==='list'?data.data.items.map(render):
    <div className="cco-task-board">{Array.from(new Set(data.data.items.map(row=>row.status))).map(status=>[status,data.data.items.filter(row=>row.status===status)] as const).map(([status,rows])=>
     <section key={status}><h3>{taskStates[status]??'Trạng thái khác'}</h3>{rows?.map(render)}</section>)}</div>}
   <div className="cco-profile-actions">
    {cursor&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setCursor(null)}>Trang đầu</button>}
    {data.data.nextCursor&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setCursor(data.data.nextCursor)}>Trang sau</button>}
   </div>
  </>}
 </section>;
}
export function Dashboard({scope,org,back}:{scope:string;org:OrganizationProfile;back:()=>void}){
 const [rev,refresh]=useState(0);
 const r=useRead<OrganizationDashboard>(JSON.stringify([scope,org.id,rev]),s=>organizationApi.dashboard(scope,org.id,s));
 const v=r&&'data'in r?dashboardView(r.data):null;
 return <><button type="button" className="ccw-button ccw-outline cco-back" onClick={back}>← Chọn tổ chức khác</button><header className="cco-panel ccdash-hero"><p className="cco-kicker">TỔNG QUAN TỔ CHỨC</p><h1>{org.name}</h1><span className="cco-status" data-status={org.status}>{organizationStatusLabels[org.status]}</span><p>Thống kê nội bộ theo dữ liệu hiện có.</p><button type="button" className="ccw-button ccw-outline" disabled={!r} onClick={()=>refresh(n=>n+1)}>Làm mới dữ liệu</button></header>
 {!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:v?<><section className="cco-panel ccdash-section"><h2>Tổng quan</h2><Metrics items={v.headline}/><p className="cco-note">Tổng số bản ghi, không phải tỷ lệ hoàn thành hay số mục tiêu đạt được.</p></section><div className="ccdash-breakdowns"><Breakdown title="Thành viên theo trạng thái" items={v.members} total={r.data.members.total}/><Breakdown title="Chiến dịch theo trạng thái" items={v.campaigns} total={r.data.campaigns.total}/></div><section className="cco-panel ccdash-section"><h2>Nhiệm vụ tình nguyện &amp; nguồn lực</h2>{v.operational?<><h3>Nhiệm vụ theo phạm vi</h3><Metrics items={v.operational.volunteers}/><h3>Nguồn lực</h3><Metrics items={v.operational.resources}/><p className="cco-note">Chỉ tính bản ghi thuộc tổ chức; không phải tổng số lượng vật phẩm hoặc số lượng thuộc chiến dịch.</p></>:<p role="status">Không khả dụng: tổ chức cần được phê duyệt và có xác minh còn hiệu lực. Thống kê lịch sử vẫn hiển thị ở trên.</p>}</section>{v.operational&&<OrganizationTasks scope={scope} orgId={org.id}/>}<p className="cco-note">Nhật ký và báo cáo là số bản ghi; báo cáo chưa được xác minh độc lập.</p></>:null}</>;
}
function Center({scope}:{scope:string}){
 const initialId=new URLSearchParams(location.search).get('organizationId');
 const [direct,setDirect]=useState(()=>isId(initialId)?initialId:null);
 const target=useRead<OrganizationProfile>(JSON.stringify([scope,direct]),signal=>direct?organizationApi.detail(scope,direct,signal):Promise.reject());
 const [cursor,setCursor]=useState(initialCursor);const [rev,refresh]=useState(0);const [selected,select]=useState<OrganizationProfile|null>(null);
 const r=useRead<Page<OrganizationProfile>>(JSON.stringify([scope,cursor.cursor,rev]),s=>organizationApi.mine(scope,{cursor:cursor.cursor,limit:20},s));
 if(direct&&target&&'data' in target)return <Dashboard key={direct} scope={scope} org={target.data} back={()=>setDirect(null)}/>;
 if(direct&&!target)return <Loading/>;
 if(direct&&target&&'failed' in target)return <Failure retry={()=>setDirect(null)}/>;
 if(selected)return <Dashboard key={selected.id} scope={scope} org={selected} back={()=>select(null)}/>;
 return <><header className="cco-heading"><p className="cco-kicker">QUẢN LÝ TỔ CHỨC</p><h1>Tổng quan hoạt động</h1><p>Chọn tổ chức bạn sở hữu để xem thống kê nội bộ.</p></header>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.length?<div className="cco-grid">{r.data.items.map(o=><article key={o.id} className="cco-panel ccdash-section"><span className="cco-status" data-status={o.status}>{organizationStatusLabels[o.status]}</span><h2>{o.name}</h2><p className="cco-preview">{o.description||'Chưa có mô tả.'}</p><button type="button" className="ccw-button ccw-outline" onClick={()=>select(o)}>Xem tổng quan →</button></article>)}</div>:<p className="cco-panel">Chưa có tổ chức thuộc quyền OWNER.</p>}<nav className="cco-pagination" aria-label="Phân trang tổ chức"><button type="button" className="ccw-button ccw-outline" disabled={!cursor.previous.length} onClick={()=>setCursor(previousCursor)}>Trang trước</button><span>Trang {cursor.previous.length+1}</span><button type="button" className="ccw-button ccw-outline" disabled={!r.data.nextCursor} onClick={()=>setCursor(c=>nextCursor(c,r.data.nextCursor))}>Trang sau</button></nav></>}</>;
}
export default function OrganizationDashboardPage({match,auth}:{match:RouteMatch;auth:AuthState}){if(auth.status!=='authenticated'||auth.roles.includes('ADMIN'))return null;return <WorkspaceFrame match={match} auth={auth}><div className="cco-shell" key={JSON.stringify([auth.userId,auth.sessionId,match.pathname])}><Center scope={auth.sessionId}/></div></WorkspaceFrame>;}
