import {useEffect,useRef,useState} from 'react';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {organizationApi} from '../../features/organizations/organization-api';
import type {Page,OrganizationProfile,CampaignProfile} from '../../features/organizations/organization-api.types';
import {displayDate} from '../../features/organizations/organization-profile-view';
import {initialCursor,nextCursor,previousCursor,campaignStatusLabels} from '../../features/organizations/campaign-management-view';
import type {CursorState} from '../../features/organizations/campaign-management-view';
import {campaignProgressApi,entryLabel,MILESTONES,OUTCOMES,REGISTRATION_STATUSES,milestoneLabels,outcomeLabels,registrationLabels} from '../../features/organizations/campaign-progress.api';
import type {Kind,ProgressRecord,ProgressStatistics} from '../../features/organizations/campaign-progress.api';
import './organization-center.css';
import './campaign-progress.css';
type Read<T>={key:string;data:T}|{key:string;failed:true};
function useRead<T>(key:string,load:(signal:AbortSignal)=>Promise<T>){const [state,setState]=useState<Read<T>>();useEffect(()=>{const c=new AbortController();void Promise.resolve().then(()=>load(c.signal)).then(data=>{if(!c.signal.aborted)setState({key,data});},()=>{if(!c.signal.aborted)setState({key,failed:true});});return()=>c.abort();},[key]);return state?.key===key?state:undefined;}
function Loading(){return <p className="cco-panel" role="status">Đang tải dữ liệu…</p>;}
function Failure({retry}:{retry:()=>void}){return <section className="cco-panel" role="alert"><p>Không thể tải dữ liệu. Kiểm tra kết nối, quyền quản lý và cấu hình API. Thống kê có thể không khả dụng nếu vượt giới hạn dữ liệu.</p><button type="button" className="ccw-button ccw-outline" onClick={retry}>Thử lại</button></section>;}
function Pager({state,next,onChange}:{state:CursorState;next:string|null;onChange:(v:CursorState)=>void}){return <nav className="cco-pagination" aria-label="Phân trang"><button type="button" className="ccw-button ccw-outline" disabled={!state.previous.length} onClick={()=>onChange(previousCursor(state))}>Trang trước</button><span>Trang {state.previous.length+1}</span><button type="button" className="ccw-button ccw-outline" disabled={!next} onClick={()=>onChange(nextCursor(state,next))}>Trang sau</button></nav>;}
function Back({onClick,children}:{onClick:()=>void;children:string}){return <button type="button" className="ccw-button ccw-outline cco-back" onClick={onClick}>{children}</button>;}
function EntryCard({row}:{row:ProgressRecord}){return <><small>{displayDate(row.createdAt)} · #{row.id}</small><h2>{entryLabel(row)}</h2>{row.kind==='REPORT'?<p className="cco-note">Kết quả tự báo cáo, chưa được xác minh độc lập.</p>:null}{!row.contentAvailable?<p className="cco-note">Bản ghi cũ hoặc không có nội dung chuẩn hóa.</p>:null}</>;}
function Detail({scope,orgId,campaignId,kind,id,back}:{scope:string;orgId:string;campaignId:string;kind:Kind;id:string;back:()=>void}){const [rev,refresh]=useState(0);const r=useRead<ProgressRecord>(JSON.stringify([scope,orgId,campaignId,kind,id,rev]),s=>campaignProgressApi.detail(scope,orgId,campaignId,kind,id,s));return <><Back onClick={back}>← Quay lại danh sách</Back>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<article className="cco-panel ccprog-entry"><EntryCard row={r.data}/></article>}</>;}

function ProgressComposer({
 scope,orgId,campaignId,kind,onSaved
}:{
 scope:string;
 orgId:string;
 campaignId:string;
 kind:Kind;
 onSaved:()=>void;
}){

 const options=kind==='UPDATE'?MILESTONES:OUTCOMES;

 const [value,setValue]=useState<string>('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');

 const active=useRef<AbortController|null>(null);

 useEffect(()=>{
  return()=>{
   active.current?.abort();
   active.current=null;
  };
 },[]);

 async function save(){

  if(!value||active.current)return;

  const controller=new AbortController();

  active.current=controller;
  setBusy(true);
  setError('');
  setMessage('');

  try{

   await campaignProgressApi.create(
    scope,orgId,campaignId,kind,value,
    controller.signal
   );

   if(controller.signal.aborted)return;

   setValue('');
   setMessage('Đã lưu bản ghi thành công.');

   onSaved();

  }catch{

   if(!controller.signal.aborted){
    setError(
     'Không thể lưu bản ghi. Kiểm tra trạng thái chiến dịch, quyền quản lý và kết nối.'
    );
   }

  }finally{

   if(active.current===controller){
    active.current=null;
    setBusy(false);
   }

  }

 }

 return <section className="cco-panel ccprog-entry">

  <h2>
   {kind==='UPDATE'
    ?'Cập nhật tiến độ'
    :'Gửi báo cáo kết quả'}
  </h2>

  <form onSubmit={event=>{
   event.preventDefault();
   void save();
  }}>

   <label>

    {kind==='UPDATE'?'Cột mốc hoạt động':'Kết quả thực hiện'}

    <select
     value={value}
     disabled={busy}
     required
     onChange={event=>setValue(event.target.value)}
    >

     <option value="">Chọn nội dung</option>

     {options.map(option=><option
      key={option}
      value={option}>
      {kind==='UPDATE'
       ?milestoneLabels[option as keyof typeof milestoneLabels]
       :outcomeLabels[option as keyof typeof outcomeLabels]}
     </option>)}

    </select>

   </label>

   {kind==='REPORT'&&
    <p className="cco-note">
     Kết quả do tổ chức tự báo cáo,
     chưa được xác minh độc lập.
    </p>}

   <button
    type="submit"
    className="ccw-button"
    disabled={busy||!value}
   >
    {busy?'Đang lưu...':'Lưu bản ghi'}
   </button>

  </form>

  {error&&<p role="alert">{error}</p>}
  {message&&<p role="status">{message}</p>}

 </section>;
}
function Entries({scope,orgId,campaignId,kind,canWrite}:{scope:string;orgId:string;campaignId:string;kind:Kind;canWrite:boolean}){const [cursor,setCursor]=useState(initialCursor);const [selected,select]=useState<string|null>(null);const [rev,refresh]=useState(0);const r=useRead<Page<ProgressRecord>>(JSON.stringify([scope,orgId,campaignId,kind,cursor.cursor,rev]),s=>campaignProgressApi.list(scope,orgId,campaignId,kind,{beforeId:cursor.cursor,limit:20},s));if(selected)return <Detail scope={scope} orgId={orgId} campaignId={campaignId} kind={kind} id={selected} back={()=>select(null)}/>;return <><h2>{kind==='UPDATE'?'Nhật ký tiến độ':'Báo cáo kết quả'}</h2>
{canWrite&&<ProgressComposer
 scope={scope}
 orgId={orgId}
 campaignId={campaignId}
 kind={kind}
 onSaved={()=>{
  setCursor(initialCursor());
  refresh(n=>n+1);
 }}
/>}{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.length?<ol className="ccprog-timeline">{r.data.items.map(row=><li key={row.id} className="cco-panel ccprog-entry"><EntryCard row={row}/><button type="button" className="cco-card-link" onClick={()=>select(row.id)}>Xem bản ghi #{row.id} →</button></li>)}</ol>:<p className="cco-panel">Chưa có bản ghi.</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={setCursor}/></>}</>;}
function Counts({items}:{items:readonly (readonly [string,number])[]}){return <dl className="ccprog-counts">{items.map(([label,n])=><div key={label}><dt>{label}</dt><dd>{n.toLocaleString('vi-VN')}</dd></div>)}</dl>;}
function Statistics({scope,orgId,campaignId}:{scope:string;orgId:string;campaignId:string}){const [rev,refresh]=useState(0);const r=useRead<ProgressStatistics>(JSON.stringify([scope,orgId,campaignId,rev]),s=>campaignProgressApi.statistics(scope,orgId,campaignId,s));if(!r)return <Loading/>;if('failed'in r)return <Failure retry={()=>refresh(n=>n+1)}/>;const d=r.data;return <><section className="cco-panel ccprog-entry"><h2>Tổng quan chiến dịch</h2><p>Trạng thái: {campaignStatusLabels[d.campaignStatus]}</p><Counts items={[["Tổng đăng ký",d.registrations.total],["Nhật ký",d.updates.total],["Báo cáo",d.reports.total]]}/></section><section className="cco-panel ccprog-entry"><h2>Trạng thái đăng ký</h2><Counts items={[...REGISTRATION_STATUSES.map(s=>[registrationLabels[s],d.registrations.byStatus[s]] as const),['Không nhận diện',d.registrations.unknown]]}/></section><section className="cco-panel ccprog-entry"><h2>Cột mốc ghi nhận</h2><Counts items={[...MILESTONES.map(s=>[milestoneLabels[s],d.updates.byMilestone[s]] as const),['Không khả dụng',d.updates.unavailable]]}/><h3>Bản ghi nhật ký gần nhất</h3>{d.updates.latest?<EntryCard row={d.updates.latest}/>:<p>Chưa có nhật ký.</p>}</section><section className="cco-panel ccprog-entry"><h2>Kết quả tự báo cáo</h2><Counts items={[...OUTCOMES.map(s=>[outcomeLabels[s],d.reports.byOutcome[s]] as const),['Không khả dụng',d.reports.unavailable]]}/><h3>Bản báo cáo gần nhất</h3>{d.reports.latest?<EntryCard row={d.reports.latest}/>:<p>Chưa có báo cáo.</p>}<p className="cco-note">Số liệu là số bản ghi, không phải số mục tiêu đã đạt. Không suy diễn tỷ lệ hoàn thành chiến dịch.</p></section></>;}
function Managed({scope,org,campaign,back}:{scope:string;org:OrganizationProfile;campaign:CampaignProfile;back:()=>void}){const [mode,setMode]=useState<Kind|'STATS'>('STATS');return <><Back onClick={back}>← Chọn chiến dịch khác</Back><header className="cco-heading"><p className="cco-kicker">{org.name}</p><h1>{campaign.title}</h1><p>Nhật ký và báo cáo chiến dịch</p></header><nav className="ccprog-tabs" aria-label="Tiến độ chiến dịch">{([['STATS','Thống kê'],['UPDATE','Nhật ký'],['REPORT','Báo cáo']] as const).map(([k,label])=><button type="button" key={k} aria-pressed={mode===k} onClick={()=>setMode(k)}>{label}</button>)}</nav>{mode==='STATS'?<Statistics scope={scope} orgId={org.id} campaignId={campaign.id}/>:<Entries key={mode} scope={scope} orgId={org.id} campaignId={campaign.id} kind={mode}
canWrite={
 import.meta.env.PROD&&
 import.meta.env.VITE_PROD_CAMPAIGN_PROGRESS_WRITE_ENABLED==='true'&&
 org.status==='APPROVED'&&
 (
  mode==='UPDATE'
   ?campaign.status==='ACTIVE'&&
    Date.parse(campaign.startsAt)<=Date.now()&&
    Date.now()<Date.parse(campaign.endsAt)
   :campaign.status==='COMPLETED'&&
    Date.now()>=Date.parse(campaign.endsAt)
 )
}
/>}</>;}
export function Campaigns({scope,org,back}:{scope:string;org:OrganizationProfile;back:()=>void}){const [cursor,setCursor]=useState(initialCursor);const [rev,refresh]=useState(0);const [selected,select]=useState<CampaignProfile|null>(null);const r=useRead<Page<CampaignProfile>>(JSON.stringify([scope,org.id,cursor.cursor,rev]),s=>organizationApi.campaigns(scope,org.id,{cursor:cursor.cursor,limit:20},s));if(selected)return <Managed key={selected.id} scope={scope} org={org} campaign={selected} back={()=>select(null)}/>;return <><Back onClick={back}>← Chọn tổ chức khác</Back><h2>{org.name} — Chiến dịch</h2>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.length?<div className="cco-grid">{r.data.items.map(c=><article key={c.id} className="cco-panel ccprog-entry"><span className="cco-status" data-status={c.status}>{campaignStatusLabels[c.status]}</span><h2>{c.title}</h2><p className="cco-preview">{c.description}</p><button type="button" className="cco-card-link" onClick={()=>select(c)}>Xem tiến độ →</button></article>)}</div>:<p className="cco-panel">Chưa có chiến dịch.</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={setCursor}/></>}</>;}
function Center({scope}:{scope:string}){const [cursor,setCursor]=useState(initialCursor);const [rev,refresh]=useState(0);const [selected,select]=useState<OrganizationProfile|null>(null);const r=useRead<Page<OrganizationProfile>>(JSON.stringify([scope,cursor.cursor,rev]),s=>organizationApi.mine(scope,{cursor:cursor.cursor,limit:20},s));return <>{selected?<Campaigns key={selected.id} scope={scope} org={selected} back={()=>select(null)}/>:<><header className="cco-heading"><p className="cco-kicker">QUẢN LÝ TỔ CHỨC</p><h1>Tiến độ &amp; báo cáo</h1><p>Chọn tổ chức bạn sở hữu để theo dõi chiến dịch.</p></header>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.length?<div className="cco-grid">{r.data.items.map(o=><article key={o.id} className="cco-panel ccprog-entry"><h2>{o.name}</h2><p className="cco-preview">{o.description||'Chưa có mô tả.'}</p><button type="button" className="cco-card-link" onClick={()=>select(o)}>Xem chiến dịch →</button></article>)}</div>:<p className="cco-panel">Chưa có tổ chức thuộc quyền OWNER.</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={setCursor}/></>}</>}<p className="cco-note">Backend kiểm tra quyền quản lý và điều kiện chiến dịch trên từng yêu cầu.</p></>;}
export default function CampaignProgressPage({match,auth}:{match:RouteMatch;auth:AuthState}){if(auth.status!=='authenticated'||auth.roles.includes('ADMIN'))return null;return <WorkspaceFrame match={match} auth={auth}><div className="cco-shell" key={JSON.stringify([auth.userId,auth.sessionId,match.pathname])}><Center scope={auth.sessionId}/></div></WorkspaceFrame>;}
