import {registrationAction,changeRegistration} from '../../features/organizations/management-actions.api';
import {ManagementAction} from './ManagementAction';
import {useEffect,useState} from 'react';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {organizationApi} from '../../features/organizations/organization-api';
import type {Page,OrganizationProfile,CampaignProfile} from '../../features/organizations/organization-api.types';
import {displayDate} from '../../features/organizations/organization-profile-view';
import {initialCursor,nextCursor,previousCursor,campaignStatusLabels} from '../../features/organizations/campaign-management-view';
import type {CursorState} from '../../features/organizations/campaign-management-view';
import {campaignRegistrationApi,REGISTRATION_STATUSES,registrationStatusLabels} from '../../features/organizations/campaign-registration.api';
import type {CampaignRegistration,RegistrationStatus,RegistrationFilter} from '../../features/organizations/campaign-registration.api';
import './organization-center.css';
import './campaign-registration.css';

type Read<T>={key:string;data:T}|{key:string;failed:true};
function useRead<T>(key:string,load:(s:AbortSignal)=>Promise<T>){
 const [state,setState]=useState<Read<T>>();
 useEffect(()=>{const c=new AbortController();void Promise.resolve().then(()=>load(c.signal)).then(data=>{if(!c.signal.aborted)setState({key,data});},()=>{if(!c.signal.aborted)setState({key,failed:true});});return()=>c.abort();},[key]);
 return state?.key===key?state:undefined;
}
function Loading(){return <p className="cco-panel" role="status">Đang tải dữ liệu…</p>;}
function Failure({retry}:{retry:()=>void}){return <div className="cco-panel" role="alert"><p>Không thể tải dữ liệu. Kiểm tra phiên đăng nhập, quyền truy cập và cấu hình API.</p><button className="ccw-button ccw-outline" type="button" onClick={retry}>Thử lại</button></div>;}
function Pager({state,next,onChange}:{state:CursorState;next:string|null;onChange:(v:CursorState)=>void}){return <nav className="cco-pagination" aria-label="Phân trang"><button type="button" className="ccw-button ccw-outline" disabled={!state.previous.length} onClick={()=>onChange(previousCursor(state))}>Trang trước</button><span>Trang {state.previous.length+1}</span><button type="button" className="ccw-button ccw-outline" disabled={!next} onClick={()=>onChange(nextCursor(state,next))}>Trang sau</button></nav>;}
function Back({onClick,children}:{onClick:()=>void;children:string}){return <button type="button" className="ccw-button ccw-outline cco-back" onClick={onClick}>{children}</button>;}
function Status({status}:{status:RegistrationStatus}){return <span className="cco-status ccr-status" data-status={status}>{registrationStatusLabels[status]}</span>;}
function RegistrationFacts({row}:{row:CampaignRegistration}){return <dl className="cco-facts"><div><dt>Mã đăng ký</dt><dd>#{row.registrationId}</dd></div><div><dt>Mã chiến dịch</dt><dd>#{row.campaignId}</dd></div><div><dt>Ngày đăng ký</dt><dd>{displayDate(row.createdAt)}</dd></div><div><dt>Trạng thái</dt><dd><Status status={row.status}/></dd></div></dl>;}
type Managed={orgId:string;campaign:CampaignProfile};
function RegistrationControls({scope,row,managed,reload}:{scope:string;row:CampaignRegistration;managed?:Managed;reload:()=>void}){
 const action=registrationAction(row,!!managed);if(!action)return null;
 const labels={APPROVE:'Approve',CANCEL:'Hủy đăng ký',REJECT:'Từ chối đăng ký',REMOVE:'Loại bỏ đăng ký'};
 return <>{managed&&row.status==='PENDING'&&import.meta.env.PROD&&
 <ManagementAction
  label={'Ch\u1ea5p nh\u1eadn \u0111\u0103ng k\u00fd'}
  description={'X\u00e9t duy\u1ec7t \u0111\u0103ng k\u00fd theo s\u1ed1 l\u01b0\u1ee3ng c\u00f2n l\u1ea1i.'}
  run={signal=>changeRegistration(scope,row,'APPROVE',{orgId:managed.orgId,campaignId:managed.campaign.id},signal)}
  reload={reload}
 />}
 <ManagementAction label={labels[action]} description="Thao tác kết thúc lượt đăng ký hiện tại. Chưa hỗ trợ đăng ký lại. Backend kiểm tra quyền và trạng thái mới nhất." run={signal=>changeRegistration(scope,row,action,managed?{orgId:managed.orgId,campaignId:managed.campaign.id}:undefined,signal)} reload={reload}/></>;
}
function Detail({scope,selected,managed,back}:{scope:string;selected:CampaignRegistration;managed?:Managed;back:()=>void}){
 const [rev,refresh]=useState(0);
 const r=useRead<CampaignRegistration>(JSON.stringify([scope,managed?.orgId,selected.campaignId,selected.registrationId,rev]),async s=>{
  const row=managed?await campaignRegistrationApi.managedDetail(scope,managed.orgId,managed.campaign.id,selected.registrationId,s):await campaignRegistrationApi.detail(scope,selected.campaignId,s);
  if(row.registrationId!==selected.registrationId)throw Error('Registration changed');return row;
 });
 return <><Back onClick={back}>← Danh sách đăng ký</Back>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<article className="cco-panel ccr-detail"><h1>{managed?.campaign.title??`Chiến dịch #${r.data.campaignId}`}</h1><h2>Chi tiết đăng ký</h2><RegistrationFacts row={r.data}/><p className="cco-note">Thông tin nội bộ. Trạng thái được phê duyệt không phải xác nhận đã tham gia hoặc hoàn thành chiến dịch.</p><RegistrationControls key={`${r.data.registrationId}:${rev}`} scope={scope} row={r.data} managed={managed} reload={()=>refresh(n=>n+1)}/></article>}</>;
}
function Registrations({scope,managed}:{scope:string;managed?:Managed}){
 const [cursor,setCursor]=useState(initialCursor);const [filter,setFilter]=useState<RegistrationStatus|'ALL'>('ALL');const [selected,select]=useState<CampaignRegistration|null>(null);const [rev,refresh]=useState(0);
 const f:RegistrationFilter={beforeId:cursor.cursor,limit:20,...(filter==='ALL'?{}:{status:filter})};
 const r=useRead<Page<CampaignRegistration>>(JSON.stringify([scope,managed?.orgId,managed?.campaign.id,cursor.cursor,filter,rev]),s=>managed?campaignRegistrationApi.managed(scope,managed.orgId,managed.campaign.id,f,s):campaignRegistrationApi.mine(scope,f,s));
 if(selected)return <Detail key={selected.registrationId} scope={scope} selected={selected} managed={managed} back={()=>{select(null);refresh(n=>n+1);}}/>;
 return <><section className="cco-panel ccr-filter"><h2>{managed?`Đăng ký — ${managed.campaign.title}`:'Lịch sử đăng ký của tôi'}</h2><label>Trạng thái<select value={filter} onChange={e=>{setFilter(REGISTRATION_STATUSES.find(v=>v===e.target.value)??'ALL');setCursor(initialCursor());}}><option value="ALL">Tất cả</option>{REGISTRATION_STATUSES.map(v=><option key={v} value={v}>{registrationStatusLabels[v]}</option>)}</select></label></section>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.length?<div className="cco-panel ccr-list">{r.data.items.map(row=><article className="ccr-entry" key={row.registrationId}><div><h3>{managed?`Đăng ký #${row.registrationId}`:`Chiến dịch #${row.campaignId}`}</h3><p>Ngày đăng ký: {displayDate(row.createdAt)}</p></div><Status status={row.status}/><button type="button" className="cco-card-link" onClick={()=>select(row)} aria-label={`Xem đăng ký ${row.registrationId}`}>Xem chi tiết →</button></article>)}</div>:<p className="cco-panel">Không có đăng ký phù hợp.</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={setCursor}/></>}<p className="cco-note">Lọc trạng thái trên máy chủ. Đăng ký mới và phê duyệt vẫn khóa; hủy, từ chối và loại bỏ có trong chi tiết khi phù hợp.</p></>;
}
function CampaignPicker({scope,org,back}:{scope:string;org:OrganizationProfile;back:()=>void}){
 const [cursor,setCursor]=useState(initialCursor);const [selected,select]=useState<CampaignProfile|null>(null);const [rev,refresh]=useState(0);
 const r=useRead<Page<CampaignProfile>>(JSON.stringify([scope,org.id,cursor.cursor,rev]),s=>organizationApi.campaigns(scope,org.id,{cursor:cursor.cursor,limit:20},s));
 if(selected)return <><Back onClick={()=>select(null)}>← Chọn chiến dịch khác</Back><Registrations key={selected.id} scope={scope} managed={{orgId:org.id,campaign:selected}}/></>;
 return <><Back onClick={back}>← Chọn tổ chức khác</Back><h2 className="ccr-heading">Chiến dịch của {org.name}</h2>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.length?<div className="cco-grid">{r.data.items.map(c=><article className="cco-panel cco-card" key={c.id}><div className="cco-content"><span className="cco-status" data-status={c.status}>{campaignStatusLabels[c.status]}</span><h3>{c.title}</h3><button className="cco-card-link" type="button" onClick={()=>select(c)}>Xem đăng ký →</button></div></article>)}</div>:<p className="cco-panel">Tổ chức chưa có chiến dịch.</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={setCursor}/></>}</>;
}
function ManagedPicker({scope}:{scope:string}){
 const [cursor,setCursor]=useState(initialCursor);const [selected,select]=useState<OrganizationProfile|null>(null);const [rev,refresh]=useState(0);
 const r=useRead<Page<OrganizationProfile>>(JSON.stringify([scope,cursor.cursor,rev]),s=>organizationApi.mine(scope,{cursor:cursor.cursor,limit:20},s));
 if(selected)return <CampaignPicker key={selected.id} scope={scope} org={selected} back={()=>select(null)}/>;
 return <><h2 className="ccr-heading">Chọn tổ chức bạn sở hữu</h2>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.length?<div className="cco-grid">{r.data.items.map(o=><article className="cco-panel cco-card" key={o.id}><div className="cco-content"><h3>{o.name}</h3><button className="cco-card-link" type="button" onClick={()=>select(o)}>Chọn chiến dịch →</button></div></article>)}</div>:<p className="cco-panel">Chưa có tổ chức thuộc quyền OWNER của bạn.</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={setCursor}/></>}<p className="cco-note">Backend kiểm tra quyền quản lý trên từng yêu cầu. Bộ chọn hiện dùng danh sách tổ chức của OWNER.</p></>;
}
function Center({scope}:{scope:string}){const [mode,setMode]=useState<'own'|'managed'>('own');return <><header className="cco-heading"><p className="cco-kicker">QUẢN LÝ CHIẾN DỊCH</p><h1>Đăng ký chiến dịch</h1><p>Theo dõi trạng thái đăng ký và quản lý danh sách theo chiến dịch.</p></header><nav className="ccr-tabs" aria-label="Phạm vi đăng ký"><button type="button" aria-pressed={mode==='own'} onClick={()=>setMode('own')}>Đăng ký của tôi</button><button type="button" aria-pressed={mode==='managed'} onClick={()=>setMode('managed')}>Quản lý đăng ký</button></nav>{mode==='own'?<Registrations scope={scope}/>:<ManagedPicker scope={scope}/>}</>;}
export default function CampaignRegistrationPage({match,auth}:{match:RouteMatch;auth:AuthState}){if(auth.status!=='authenticated'||auth.roles.includes('ADMIN'))return null;return <WorkspaceFrame match={match} auth={auth}><div className="cco-shell ccr-shell" key={JSON.stringify([auth.userId,auth.sessionId,match.pathname])}><Center scope={auth.sessionId}/></div></WorkspaceFrame>;}
