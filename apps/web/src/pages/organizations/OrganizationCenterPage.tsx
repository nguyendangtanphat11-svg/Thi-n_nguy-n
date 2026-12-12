import '../community/volunteer-r6.css';
import {request as presentationRequest} from '../../features/community/workspace-api';
import {getApiErrorMessage as presentationError} from '../../services/api-error';
import {useRef as usePresentationRef} from 'react';
import type {FormEvent as PresentationFormEvent} from 'react';
// ORG-SIMPLE.01-FIX
// ORG-UI.06.7.4
import OrganizationCardActions from './OrganizationCardActions';
// ORG-UI.06.7.2
import OrganizationManagementCenter from './OrganizationManagementCenter';
import FollowedOrganizations from './FollowedOrganizations';
import OrganizationBranding from './OrganizationBranding';

import {OrganizationDiscovery} from './PublicOrganizationPage';
import { useEffect,useState } from 'react';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { organizationApi } from '../../features/organizations/organization-api';
import type { OrganizationStatus,OrganizationProfile,OrganizationDashboard,Page } from '../../features/organizations/organization-api.types';
import { ORGANIZATION_STATUSES } from '../../features/organizations/organization-api.types';
import { organizationStatusLabels,verificationLabels,reasonLabels,filterOrganizations,displayDate } from '../../features/organizations/organization-profile-view';
import { getOrganizationVerificationHistory,type VerificationHistory } from '../../features/organizations/organization-verification-read.api';
import './organization-center.css';
import OrganizationDraftForm from './OrganizationDraftForm';
import OrganizationEvidenceForm from './OrganizationEvidenceForm';
import {pendingEvidenceId} from '../../features/organizations/organization-evidence.api';
import OrganizationVerificationForm from './OrganizationVerificationForm';
import {canSubmitOrganizationProfile} from '../../features/organizations/organization-verification-submit.api';
import {canEditProfile} from '../../features/organizations/organization-draft.api';

type Read<T>={key:string;data:T}|{key:string;failed:true};
function useRead<T>(key:string,load:(signal:AbortSignal)=>Promise<T>){
 const [state,setState]=useState<Read<T>>();
 useEffect(()=>{const c=new AbortController();void Promise.resolve().then(()=>load(c.signal)).then(data=>{if(!c.signal.aborted)setState({key,data});},()=>{if(!c.signal.aborted)setState({key,failed:true});});return()=>c.abort();},[key]);
 return state?.key===key?state:undefined;
}
function Loading(){return <p className="cco-panel" role="status">Đang tải dữ liệu…</p>;}
function Failed({retry}:{retry:()=>void}){return <div className="cco-panel" role="alert"><p>Không thể tải dữ liệu. API có thể chưa được bật hoặc phiên đăng nhập không còn quyền truy cập.</p><button type="button" className="ccw-button ccw-outline" onClick={retry}>Thử lại</button></div>;}
function Status({status}:{status:OrganizationStatus}){return <span className="cco-status" data-status={status}>{organizationStatusLabels[status]}</span>;}
function OrganizationActivity({scope,id}:{scope:string;id:string}){
 const [revision,reload]=useState(0);
 const activity=useRead<OrganizationDashboard>(JSON.stringify([scope,id,revision]),signal=>organizationApi.dashboard(scope,id,signal));
 if(!activity)return <Loading/>;
 if('failed' in activity)return <Failed retry={()=>reload(value=>value+1)}/>;
 const {members,campaigns,progress,operational}=activity.data;
 const figures=[
  ['Thành viên đang tham gia',members.byStatus.ACTIVE],
  ['Chiến dịch đang hoạt động',campaigns.byStatus.ACTIVE],
  ['Cập nhật tiến độ',progress.updateCount],
  ['Báo cáo kết quả',progress.reportCount],
  ...(operational.available?[
   ['Nhiệm vụ tình nguyện',operational.volunteers.totalTasks],
   ['Bản ghi nguồn lực',operational.resources.recordCount],
  ]:[]),
 ] as const;
 return <section className="cco-panel cco-content">
  <h2>Hoạt động của tổ chức</h2>
  <dl className="cco-facts cco-activity-facts">{figures.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value.toLocaleString('vi-VN')}</dd></div>)}</dl>
  <nav className="cco-profile-actions" aria-label="Quản lý hoạt động">
   <a className="ccw-button ccw-outline" href={'/organization-dashboard?organizationId='+id}>Tổng quan chi tiết</a>
   <a className="ccw-button ccw-outline" href="/campaigns">Chiến dịch</a>
   <a className="ccw-button ccw-outline" href="/organization-memberships">Thành viên</a>
   <a className="ccw-button ccw-outline" href="/organization-resources">Nguồn lực</a>
   <a className="ccw-button ccw-outline" href="/campaign-progress">Tiến độ và báo cáo</a>
  </nav>
 </section>;
}

// ORG-008.6

function ApprovedOrganizationPresentation({
 scope,
 profile,
 onChanged
}:{
 scope:string;
 profile:OrganizationProfile;
 onChanged:()=>void;
}){

 const [description,setDescription]=
  useState(profile.description??'');

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const [uncertain,setUncertain]=useState(false);

 const active=
  usePresentationRef<AbortController|null>(null);

 useEffect(()=>{

  return()=>active.current?.abort();

 },[]);

 const changed=
  description.trim()!==(profile.description??'').trim();

 async function save(e:PresentationFormEvent<HTMLFormElement>){

  e.preventDefault();

  if(
   active.current||
   uncertain||
   !changed||
   description.trim().length>4000
  )return;

  const controller=new AbortController();

  active.current=controller;

  setBusy(true);
  setError('');

  try{

   const saved=await presentationRequest(

    '/me/organizations/'+profile.id+'/presentation',

    scope,

    'PATCH',

    {
     name:profile.name,
     description:description.trim(),
     expectedUpdatedAt:profile.updatedAt
    },

    controller.signal

   ) as Partial<OrganizationProfile>;

   if(
    !saved||
    saved.id!==profile.id||
    saved.status!=='APPROVED'||
    saved.name!==profile.name||
    saved.description!==description.trim()||
    typeof saved.updatedAt!=='string'||
    !Number.isFinite(Date.parse(saved.updatedAt))||
    Date.parse(saved.updatedAt)<=
     Date.parse(profile.updatedAt)
   ){

    throw new Error('Invalid organization response');

   }

   if(!controller.signal.aborted){

    onChanged();

   }

  }catch(e){

   if(!controller.signal.aborted){

    setError(presentationError(e));

    setUncertain(true);

   }

  }finally{

   if(active.current===controller){

    active.current=null;

    if(!controller.signal.aborted){

     setBusy(false);

    }

   }

  }

 }

 return <section className="cco-panel">

  <h2>Thông tin giới thiệu tổ chức</h2>

  <p className="cco-note">

   Cập nhật phần giới thiệu và mục tiêu hoạt động.
   Tên tổ chức đã xác minh được giữ nguyên.

  </p>

  <form onSubmit={save}>

   <fieldset disabled={busy||uncertain}>

    <label>

     Tên tổ chức

     <input
      value={profile.name}
      readOnly
     />

    </label>

    <label>

     Giới thiệu tổ chức

     <textarea
      rows={7}
      maxLength={4000}
      value={description}
      onChange={e=>setDescription(e.target.value)}
      placeholder="Giới thiệu mục tiêu và hoạt động cộng đồng..."
     />

    </label>

    <small>

     {description.length}/4000 ký tự

    </small>

    <p className="cco-note">

     Chỉ sử dụng thông tin công khai của tổ chức.
     Không nhập địa chỉ nhà riêng, giấy tờ tùy thân
     hoặc thông tin liên hệ cá nhân.

    </p>

   </fieldset>

   {error&&

    <p role="alert">

     {error}

    </p>

   }

   {uncertain&&

    <p role="status">

     Chưa xác nhận được kết quả lưu.
     Hãy tải lại hồ sơ trước khi thử lại.

    </p>

   }

   <div className="cco-draft-actions">

    <button
     type="button"
     className="ccw-button ccw-outline"
     disabled={busy}
     onClick={onChanged}
    >

     Tải lại hồ sơ

    </button>

    <button
     type="submit"
     className="ccw-button ccw-primary"
     disabled={busy||uncertain||!changed}
    >

     {busy?'Đang lưu...':'Lưu giới thiệu'}

    </button>

   </div>

  </form>

 </section>;

}

function Profile({scope,id,back,canSubmit}:{scope:string;id:string;back:()=>void;canSubmit:boolean}){
 const [view,setView]=useState<'profile'|'activity'>('profile');
 const [revision,refresh]=useState(0);const [historyRevision,refreshHistory]=useState(0);const [editing,setEditing]=useState(false);const [submitting,setSubmitting]=useState(false);const [notice,setNotice]=useState('');const [attaching,setAttaching]=useState(false);
 const profile=useRead<OrganizationProfile>(JSON.stringify([scope,id,revision]),s=>organizationApi.detail(scope,id,s));
 const history=useRead<VerificationHistory>(JSON.stringify([scope,id,historyRevision]),s=>getOrganizationVerificationHistory(scope,id,s));
 const loadedHistory=history&&'data'in history?history.data:null;

 const latestVerification=loadedHistory?.items[0];

 const canEditApprovedPresentation=Boolean(

  canSubmit&&
  import.meta.env.DEV&&
  profile&&
  'data' in profile&&
  profile.data.status==='APPROVED'&&
  latestVerification?.status==='APPROVED'&&
  latestVerification.reviewedAt&&
  latestVerification.expiresAt&&
  Date.parse(latestVerification.reviewedAt)<=Date.now()&&
  Date.parse(latestVerification.expiresAt)>Date.now()

 );
 const eligible=profile&&'data'in profile&&canSubmitOrganizationProfile(profile.data,loadedHistory,canSubmit);
 const evidenceId=profile&&'data'in profile?pendingEvidenceId(profile.data,loadedHistory,canSubmit&&(
  (import.meta.env.DEV &&
   import.meta.env.VITE_ORGANIZATION_EVIDENCE_ENABLED === "true")
  ||
  (import.meta.env.PROD &&
   import.meta.env.VITE_PROD_ORGANIZATION_UI_ENABLED === "true")
)):null;
 function returnFromEvidence(){setAttaching(false);refresh(n=>n+1);refreshHistory(n=>n+1);}
 if(attaching&&evidenceId&&profile&&'data'in profile)return <OrganizationEvidenceForm key={profile.data.updatedAt} scope={scope} profile={profile.data} verificationId={evidenceId} onCancel={returnFromEvidence} onSaved={()=>{setNotice('Đã gửi minh chứng. Chưa được phê duyệt.');returnFromEvidence();}}/>;
 function returnToProfile(){setSubmitting(false);refresh(n=>n+1);refreshHistory(n=>n+1);}
 if(submitting&&eligible&&profile&&'data'in profile)return <OrganizationVerificationForm key={profile.data.updatedAt} scope={scope} profile={profile.data} onCancel={returnToProfile} onSubmitted={()=>{setNotice('Đã gửi hồ sơ xác minh. Chờ ADMIN kiểm tra; chưa được phê duyệt.');returnToProfile();}}/>;
 if(editing&&canSubmit&&profile&&'data'in profile&&canEditProfile(profile.data.status,loadedHistory))return <OrganizationDraftForm key={profile.data.updatedAt} scope={scope} initial={profile.data} onCancel={()=>{setEditing(false);refresh(n=>n+1);refreshHistory(n=>n+1);}} onSaved={()=>{setEditing(false);setNotice('Đã lưu thay đổi.');refresh(n=>n+1);refreshHistory(n=>n+1);}}/>;
 return <>{notice&&<p role="status" className="cco-panel">{notice}</p>}<button type="button" className="ccw-button ccw-outline cco-back" onClick={back}>← Về tổng quan</button>
 {!profile?<Loading/>:'failed'in profile?<Failed retry={()=>refresh(n=>n+1)}/>:<>{/* FIX-ORG-009-SETTINGS */}

<section className="cco-panel"
 style={{
  padding:'20px 24px',
  borderRadius:12
 }}
>

 <div style={{
  display:'flex',
  justifyContent:'space-between',
  alignItems:'center',
  flexWrap:'wrap',
  gap:12
 }}>

  <div>

   <h2 style={{
    fontSize:21,
    margin:'0 0 6px'
   }}>

    Cài đặt tổ chức

   </h2>

   <small>

    Quản lý hồ sơ và xác minh

   </small>

  </div>

  <Status status={profile.data.status}/>

 </div>

 <dl style={{
  display:'grid',
  gridTemplateColumns:
   'repeat(auto-fit,minmax(min(100%,150px),1fr))',
  gap:14,
  margin:'20px 0 0'
 }}>

  <div>

   <dt>Mã tổ chức</dt>

   <dd style={{
    margin:'5px 0 0',
    fontWeight:600
   }}>

    #{profile.data.id}

   </dd>

  </div>

  <div>

   <dt>Ngày tạo</dt>

   <dd style={{
    margin:'5px 0 0',
    fontWeight:600
   }}>

    {displayDate(profile.data.createdAt)}

   </dd>

  </div>

  <div>

   <dt>Cập nhật gần nhất</dt>

   <dd style={{
    margin:'5px 0 0',
    fontWeight:600
   }}>

    {displayDate(profile.data.updatedAt)}

   </dd>

  </div>

 </dl>

</section>
 <nav className="cco-panel cco-profile-actions" aria-label="Nội dung hồ sơ tổ chức">
  <button className="ccw-button ccw-outline" type="button" aria-pressed={view==='profile'} onClick={()=>setView('profile')}>Xác minh tổ chức</button>
  <button className="ccw-button ccw-outline" type="button" aria-pressed={view==='activity'} onClick={()=>setView('activity')}>Hoạt động</button>
 </nav>
 {view==='activity'?<OrganizationActivity scope={scope} id={id}/>:<>{canSubmit&&(
  canEditProfile(profile.data.status,loadedHistory)||
  (
    import.meta.env.DEV&&
    profile.data.status==='APPROVED'&&
    ['1','2','3'].includes(profile.data.id)
  )
)&&
<OrganizationBranding
    key={'branding:'+profile.data.updatedAt}
    scope={scope}
    id={id}
    name={profile.data.name}
    updatedAt={profile.data.updatedAt}
    onChanged={()=>{

      refresh(n=>n+1);

      window.dispatchEvent(

        new CustomEvent(
          'cc-organization-branding-changed',
          {detail:{organizationId:id}}
        )

      );

    }}
  />
}{canEditApprovedPresentation&&

  <ApprovedOrganizationPresentation

   key={'presentation:'+profile.data.updatedAt}

   scope={scope}

   profile={profile.data}

   onChanged={()=>{

    refresh(n=>n+1);

    refreshHistory(n=>n+1);

   }}

  />

 }

 <History result={history} retry={()=>refreshHistory(n=>n+1)}/>{canSubmit&&canEditProfile(profile.data.status,loadedHistory)&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setEditing(true)}>{profile.data.status==='REJECTED'?'Chỉnh sửa hồ sơ bị từ chối':'Chỉnh sửa hồ sơ nháp'}</button>}{eligible&&<button type="button" className="ccw-button ccw-primary" onClick={()=>{setNotice('');setSubmitting(true);}}>{profile.data.status==='REJECTED'?'Gửi lại hồ sơ xác minh':'Gửi hồ sơ xác minh'}</button>}{evidenceId&&

 <section className="cco-panel"
  style={{
   padding:20,
   borderRadius:12
  }}
 >

  {/* FIX-ORG-009-EVIDENCE */}

  <h3 style={{
   margin:'0 0 8px'
  }}>

   Hồ sơ minh chứng

  </h3>

  <p style={{
   fontSize:14,
   lineHeight:1.6
  }}>

   Hoàn thiện tài liệu để ADMIN
   xem xét hồ sơ tổ chức.

  </p>

  <div style={{
   display:'grid',
   gap:10,
   margin:'16px 0'
  }}>

   <div style={{
    border:'1px solid #dce5df',
    padding:14,
    borderRadius:10
   }}>

    <strong>01. Điều lệ hoạt động</strong>

    <p style={{
     margin:'6px 0 0',
     fontSize:13
    }}>

     Mục đích và nguyên tắc hoạt động.

    </p>

   </div>

   <div style={{
    border:'1px solid #dce5df',
    padding:14,
    borderRadius:10
   }}>

    <strong>02. Báo cáo hoạt động</strong>

    <p style={{
     margin:'6px 0 0',
     fontSize:13
    }}>

     Các chương trình và kết quả hoạt động.

    </p>

   </div>

  </div>

  <p className="cco-note">

   Đây là danh sách tài liệu yêu cầu,
   không phải trạng thái tài liệu đã nộp.
   Chỉ gửi nội dung công khai không chứa
   dữ liệu cá nhân.

  </p>

  <button type="button" className="ccw-button ccw-outline" onClick={()=>{setNotice('');setAttaching(true);}}>Bổ sung minh chứng</button>

 </section>

}<p className="cco-note">Hãy bổ sung điều lệ và báo cáo hoạt động sau khi gửi hồ sơ xác minh. Hồ sơ chưa được công khai khi ADMIN chưa phê duyệt.</p></>}</>}
 </>;
}
function History({result,retry}:{result:Read<VerificationHistory>|undefined;retry:()=>void}){
 return <section className="cco-panel cco-history"><h2>Lịch sử xác minh</h2>{!result?<Loading/>:'failed'in result?<Failed retry={retry}/>:<>{result.data.items.length===0?<p>Chưa có hồ sơ xác minh.</p>:<ol>{result.data.items.map(v=><li key={v.id}><strong>{verificationLabels[v.status]}</strong><small>Gửi lúc {displayDate(v.createdAt)}</small>{v.reviewedAt&&<small>Xét duyệt: {displayDate(v.reviewedAt)}</small>}{v.expiresAt&&<small>Hết hạn: {displayDate(v.expiresAt)}</small>}{v.reason&&<p>{reasonLabels[v.reason]}</p>}</li>)}</ol>}{result.data.hasMore&&<p className="cco-note">Hiển thị tối đa 50 hồ sơ gần nhất theo giới hạn API.</p>}</>}</section>;
}
function Center({scope,canCreate}:{scope:string;canCreate:boolean}){
 const [creating,setCreating]=useState(()=>canCreate&&new URLSearchParams(window.location.search).get('create')==='1');const [notice,setNotice]=useState('');
 useEffect(()=>{const url=new URL(window.location.href);if(url.searchParams.has('create')){url.searchParams.delete('create');window.history.replaceState(window.history.state,'',url);}},[]);
 const [selected,select]=useState<string|null>(null);const [cursor,setCursor]=useState<string|null>(null);const [stack,setStack]=useState<(string|null)[]>([]);const [revision,refresh]=useState(0);const [search,setSearch]=useState('');const [status,setStatus]=useState<OrganizationStatus|'ALL'>('ALL');
 const result=useRead<Page<OrganizationProfile>>(JSON.stringify([scope,cursor,revision]),s=>organizationApi.mine(scope,{cursor,limit:20},s));
 if(creating&&canCreate)return <OrganizationDraftForm scope={scope} onCancel={()=>{setCreating(false);setCursor(null);setStack([]);refresh(n=>n+1);}} onSaved={saved=>{setCreating(false);setCursor(null);setStack([]);setSearch('');setStatus('ALL');refresh(n=>n+1);setNotice('Đã tạo hồ sơ nháp. Hãy bổ sung và gửi hồ sơ xác minh.');select(saved.id);}}/>;
 if(selected)return <>{notice&&<p role="status" className="cco-panel">{notice}</p>}<OrganizationManagementCenter
  key={selected}
  scope={scope}
  id={selected}
  canSubmit={canCreate}
  back={()=>{
    select(null);
    setNotice('');
    refresh(n=>n+1);
  }}
  renderSettings={back=>
    <Profile
      key={selected}
      scope={scope}
      id={selected}
      canSubmit={canCreate}
      back={back}
    />
  }
/></>;
 const page=result&&'data'in result?result.data:undefined;const rows=filterOrganizations(page?.items??[],search,status).filter(r=>status!=="ALL"||r.status!=="ARCHIVED");
 return <><header className="cco-heading"><div><p className="cco-kicker">QUẢN LÝ CỘNG ĐỒNG</p><h1>Tổ chức của tôi</h1><p>Hồ sơ tổ chức bạn sở hữu và trạng thái xác minh.</p></div>{canCreate?<button type="button" className="ccw-button ccw-primary" onClick={()=>setCreating(true)}>+ Tạo tổ chức</button>:<p className="cco-note">Tài khoản chưa có quyền tạo hồ sơ (verification.submit).</p>}</header>
 <section className="cco-panel cco-filters" aria-label="Bộ lọc tổ chức"><label>Tìm trong trang hiện tại<input value={search} onChange={e=>setSearch(e.target.value)} maxLength={200} placeholder="Tên tổ chức…"/></label><label>Trạng thái<select value={status} onChange={e=>{const v=e.target.value;setStatus(v==='ALL'?'ALL':ORGANIZATION_STATUSES.find(s=>s===v)??'ALL');}}><option value="ALL">Chưa lưu trữ</option>{ORGANIZATION_STATUSES.map(s=><option key={s} value={s}>{organizationStatusLabels[s]}</option>)}</select></label></section>
 {!result?<Loading/>:'failed'in result?<Failed retry={()=>refresh(n=>n+1)}/>:<>{rows.length===0?<p className="cco-panel">{page?.items.length?'Không có kết quả phù hợp trong trang này.':'Chưa có tổ chức thuộc quyền OWNER của bạn.'}</p>:<div className="cco-grid">{rows.map(r=><article className="cco-panel cco-card" key={r.id}><div className="cco-cover" aria-hidden="true"><span>{r.name.slice(0,1).toLocaleUpperCase('vi')}</span></div><div className="cco-content"><Status status={r.status}/><div className="cc-org-card-heading">

  <h2>{r.name}</h2>

  {canCreate&&

    <OrganizationCardActions

      key={JSON.stringify([
        scope,r.id,r.updatedAt,revision
      ])}

      scope={scope}

      org={r}

      onOpen={()=>select(r.id)}

      reload={()=>{
    select(null);
    setCursor(null);
    setStack([]);
    refresh(n=>n+1);
}}

    />

  }

</div><p className="cco-preview">{r.description||'Chưa có mô tả.'}</p><small>Mã #{r.id} · {displayDate(r.updatedAt)}</small><button type="button" className="cco-card-link" aria-label={`Xem hồ sơ ${r.name}`} onClick={()=>select(r.id)}>Xem hồ sơ →</button></div></article>)}</div>}
 <nav className="cco-pagination" aria-label="Phân trang tổ chức"><button type="button" className="ccw-button ccw-outline" disabled={!stack.length} onClick={()=>{setCursor(stack[stack.length-1]??null);setStack(a=>a.slice(0,-1));}}>Trang trước</button><span>Trang {stack.length+1}</span><button type="button" className="ccw-button ccw-outline" disabled={!page?.nextCursor} onClick={()=>{if(page?.nextCursor){setStack(a=>[...a,cursor]);setCursor(page.nextCursor);}}}>Trang sau</button></nav></>}
 </>;
}
export default function OrganizationCenterPage({match,auth}:{match:RouteMatch;auth:AuthState}){
 if(auth.status!=='authenticated'||auth.roles.includes('ADMIN'))return null;
 return <WorkspaceFrame match={match} auth={auth}><div className="cco-shell ccorg-v2-page" key={JSON.stringify([auth.userId,auth.sessionId,match.pathname])}><OrganizationHome scope={auth.sessionId} canCreate={auth.permissions.includes('verification.submit')}/></div></WorkspaceFrame>;
}


function OrganizationHome(
 {scope,canCreate}:{scope:string;canCreate:boolean}
){
 // ORG-008.5
 const [tab,setTab]=useState<
  'discover'|'following'|'mine'
 >(()=>{

  const view=new URLSearchParams(
   window.location.search
  ).get('view');

  if(view==='mine')return 'mine';

  if(view==='following')return 'following';

  return 'discover';

 });

  return <>
    <header className="org-simple-header">

  {tab!=='mine'&&<h1>Tổ chức</h1>}

  <div className="org-simple-tools">
    {canCreate&&tab!=='mine'&&<a className="ccorg-r9-create" href="/organizations?view=mine&create=1">+ Tạo tổ chức</a>}

    <select
      aria-label="Lọc tổ chức"
      value={tab}
      onChange={event=>{

        const value=event.target.value;

        if(
          value==='discover'||
          value==='following'||
          value==='mine'
        ){
          setTab(value);
        }

      }}>

      <option value="discover">
        Tất cả tổ chức
      </option>

      <option value="following">
        Đang theo dõi
      </option>

      <option value="mine">
        Tổ chức của tôi
      </option>

    </select>



  </div>

</header>

   {tab==='discover'&&
     <OrganizationDiscovery scope={scope} fixedKind="organizations"/>}

   {tab==='following'&&
     <FollowedOrganizations key={scope} scope={scope}/>}

   {tab==='mine'&&<>
     <details className="ccorg-r6-tools">
       <summary>Thành viên, đăng ký và công cụ quản lý</summary>
       <nav aria-label="Công cụ tổ chức">
         <a href="/organization-memberships">Thành viên của tôi</a>
         <a href="/campaign-registrations">Đăng ký chiến dịch</a>
         {canCreate&&<><a href="/organization-resources">Nguồn lực tổ chức</a><a href="/campaign-progress">Tiến độ &amp; báo cáo</a><a href="/organization-dashboard">Tổng quan quản lý</a></>}
       </nav>
     </details>
     <Center scope={scope} canCreate={canCreate}/>
   </>}
 </>;
}
