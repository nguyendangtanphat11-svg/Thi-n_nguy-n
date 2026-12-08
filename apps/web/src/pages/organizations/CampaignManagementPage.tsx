import {confirmDialog} from '../../shared/site-dialog';
import {CampaignActivityWorkspace as CampaignActivityDrafts} from './CampaignActivityDrafts';
// ORG-SIMPLE.04.2.4
// ORG-SIMPLE.04.2.3

import CampaignContentForm from './CampaignContentForm';

import CampaignGalleryManager from './CampaignGalleryManager';
import {CampaignDirectory} from './CampaignPublicView';
// ORG-UI.06.7.4
import CampaignCardActions from './CampaignCardActions';
// ORG-UI.06.7.3
import {request as deleteCampaignRequest} from '../../features/community/workspace-api';
// ORG-UI.06.5 - Campaign cover integration
import CampaignMediaEditor from './CampaignMediaEditor';
// ORG-UI.05 - Campaign management redesign
import CampaignManagementCard,{CampaignTarget,CampaignPublicationPanel} from './CampaignManagementCard';

import CampaignTestPreview from './CampaignTestPreview';
import {closureActions,closeCampaign} from '../../features/organizations/management-actions.api';
import {ManagementAction} from './ManagementAction';
import {useEffect,useState} from 'react';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {organizationApi} from '../../features/organizations/organization-api';
import {CAMPAIGN_STATUSES} from '../../features/organizations/organization-api.types';
import type {CampaignCategory,CampaignProfile,CampaignStatus,OrganizationProfile,Page} from '../../features/organizations/organization-api.types';
import {displayDate,organizationStatusLabels} from '../../features/organizations/organization-profile-view';
import {campaignStatusLabels,filterCampaignStatus,campaignCategoryLabel,buildCampaignFilter,initialCursor,nextCursor,previousCursor} from '../../features/organizations/campaign-management-view';
import type {CursorState} from '../../features/organizations/campaign-management-view';
import {canDraft,canEdit,campaignHistory,type CampaignHistory} from '../../features/organizations/campaign-draft.api';
import {getOrganizationVerificationHistory,type VerificationHistory} from '../../features/organizations/organization-verification-read.api';
import {verificationLabels} from '../../features/organizations/organization-profile-view';
import {CampaignDraftForm} from './CampaignDraftForm';


import './organization-center.css';
import './campaign-management.css';

type Read<T>={key:string;data:T}|{key:string;failed:true};
function useRead<T>(key:string,load:(s:AbortSignal)=>Promise<T>){
 const [state,setState]=useState<Read<T>>();
 useEffect(()=>{const c=new AbortController();void Promise.resolve().then(()=>load(c.signal)).then(data=>{if(!c.signal.aborted)setState({key,data});},()=>{if(!c.signal.aborted)setState({key,failed:true});});return()=>c.abort();},[key]);
 return state?.key===key?state:undefined;
}
function Loading(){return <p className="cco-panel" role="status">Đang tải dữ liệu…</p>;}
function Failure({retry}:{retry:()=>void}){return <div className="cco-panel" role="alert"><p>Không thể tải dữ liệu. Kiểm tra phiên đăng nhập, quyền truy cập hoặc cấu hình API.</p><button className="ccw-button ccw-outline cco-back" type="button" onClick={retry}>Thử lại</button></div>;}
function Pager({state,next,onChange}:{state:CursorState;next:string|null;onChange:(v:CursorState)=>void}){return <nav className="cco-pagination" aria-label="Phân trang"><button type="button" className="ccw-button ccw-outline" disabled={!state.previous.length} onClick={()=>onChange(previousCursor(state))}>Trang trước</button><span>Trang {state.previous.length+1}</span><button type="button" className="ccw-button ccw-outline" disabled={!next} onClick={()=>onChange(nextCursor(state,next))}>Trang sau</button></nav>;}
function Status({status}:{status:CampaignStatus}){return <span className="cco-status" data-status={status}>{campaignStatusLabels[status]}</span>;}
function CampaignDetail({
  scope,org,id,categories,back,canSubmit,eligible,
  compact=false
}:{
  compact?:boolean;scope:string;org:OrganizationProfile;id:string;categories:CampaignCategory[];back:()=>void;canSubmit:boolean;eligible:boolean}){
 const orgId=org.id;const [editing,setEditing]=useState(compact);
 const [galleryOpen,setGalleryOpen]=useState(false);
 const [activityOpen,setActivityOpen]=useState(false);
 const [saveNotice,setSaveNotice]=useState('');
 const [rev,refresh]=useState(0);const r=useRead<CampaignProfile>(JSON.stringify([scope,orgId,id,rev]),s=>organizationApi.campaignDetail(scope,orgId,id,s));
 const hist=useRead<CampaignHistory>(JSON.stringify([scope,orgId,id,rev]),s=>campaignHistory(scope,orgId,id,s));
 const h=hist&&'data'in hist?hist.data:null;
 const allowed=r&&'data'in r&&canEdit(r.data,h,org,eligible);

 // FIX-ORG-013.4

 const directPublicationVisible=Boolean(

  canSubmit&&
  eligible&&
  import.meta.env.DEV&&
  org.status==='APPROVED'&&
  r&&'data'in r&&
  ['PENDING','APPROVED'].includes(r.data.status)

 );
 const reload=()=>{setEditing(compact);refresh(n=>n+1);};
 const canEditContent=Boolean(

  allowed||

  (

    import.meta.env.DEV&&

    eligible&&

    r&&'data'in r&&

    r.data.status==='PENDING'&&

    ['1','2','3'].includes(r.data.id)&&

    h!==null&&

    !h.hasMore&&

    h.items.every(v=>v.status==='PENDING')

  )

);

if(editing&&canEditContent&&r&&'data'in r){

  return <div className="cc-edit-workspace">

    <button
      type="button"
      className="ccw-button ccw-outline cc-edit-back"
      onClick={async ()=>{

        if(
          !galleryOpen&&
          !(await confirmDialog('Quay lại danh sách? Thay đổi chưa lưu sẽ bị bỏ.'))
        )return;

        back();

      }}>

      ← Danh sách chiến dịch

    </button>

    <header className="cc-edit-header">

      <div>

        <small>QUẢN LÝ CHIẾN DỊCH</small>

        <h1>{r.data.title}</h1>

      </div>

      {!directPublicationVisible&&
       <Status status={r.data.status}/>
      }

    </header>

    {directPublicationVisible&&

      <CampaignPublicationPanel
       campaign={r.data}
       scope={scope}
      />

    }

    {saveNotice&&

      <p className="cc-edit-notice" role="status">
        {saveNotice}
      </p>

    }

    <nav
      className="cc-edit-tabs"
      aria-label="Chỉnh sửa chiến dịch">

      <button
        type="button"
        aria-pressed={!galleryOpen&&!activityOpen}
        onClick={()=>{setGalleryOpen(false);setActivityOpen(false);}}>

        Thông tin

      </button>

      <button
        type="button"
        aria-pressed={galleryOpen}
        onClick={async ()=>{

          if(galleryOpen)return;

          if((await confirmDialog('Hãy lưu nội dung trước khi chuyển sang hình ảnh. Tiếp tục?'))){
            setGalleryOpen(true);setActivityOpen(false);
          }

        }}>

        Hình ảnh

      </button>

      {compact&&

        <button
          type="button"
          aria-pressed={activityOpen}
          onClick={async ()=>{

            if(activityOpen)return;

            if((await confirmDialog('Hãy lưu các thay đổi trước khi chuyển tab. Tiếp tục?'))){
              setGalleryOpen(false);
              setActivityOpen(true);
            }

          }}>

          Hoạt động

        </button>

      }

    </nav>

    {activityOpen?

      <CampaignActivityDrafts
        key={scope+':'+orgId+':'+r.data.id}
        scope={scope}
        orgId={orgId}
        campaignId={r.data.id}
      />

      :galleryOpen?

      <>

        {allowed?

  <CampaignGalleryManager
    key={orgId+':'+r.data.id}
    scope={scope}
    orgId={orgId}
    campaignId={r.data.id}
    onChanged={reload}
  />

  :<section className="cco-panel cc-edit-locked">

    <h2>Hình ảnh chiến dịch</h2>

    <p>
      Chiến dịch đã có hồ sơ xác minh.
      API hiện tại chưa cho phép thay đổi hình ảnh
      ở trạng thái này.
    </p>

  </section>
}

      </>

      :<CampaignContentForm

        key={r.data.updatedAt}

        scope={scope}

        campaign={r.data}

        categories={categories}

        onSaved={()=>{

          setSaveNotice('Đã lưu thay đổi.');

          reload();

          setEditing(true);

        }}

        onCancel={back}

      />

    }

  </div>;

}

 return <><button type="button" className="ccw-button ccw-outline cco-back" onClick={back}>← Danh sách chiến dịch</button>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<article className="cco-panel cco-profile"><div className="cco-content">

 {directPublicationVisible?

  <CampaignPublicationPanel
   campaign={r.data}
   scope={scope}
  />

  :<Status status={r.data.status}/>

 }<div style={{

  display:'flex',

  alignItems:'center',

  justifyContent:'space-between',

  flexWrap:'wrap',

  gap:12

}}>

  <h1>{r.data.title}</h1>

  {canEditContent&&categories.length>0&&

    <button

      type="button"

      className="ccw-button ccw-outline"

      onClick={()=>setEditing(true)}>

      Chỉnh sửa chiến dịch

    </button>

  }

</div>

{r.data.status==='PENDING'&&
 h&&h.items.length===0&&!h.hasMore&&

  <details
    style={{marginBlock:12}}
    className="ccp2-management-menu">

    <summary>••• Quản lý và xóa chiến dịch</summary>

    <ManagementAction

      key={r.data.updatedAt}

      label="Xóa chiến dịch"

      description="Xóa vĩnh viễn bản nháp và cấu hình liên quan. Thao tác này không thể hoàn tác."

      run={async signal=>{

        const result=await deleteCampaignRequest(

          '/me/organizations/'+orgId+

          '/campaigns/'+r.data.id+

          '/delete-draft',

          scope,

          'POST',

          {

            expectedUpdatedAt:r.data.updatedAt

          },

          signal

        ) as {

          campaignId?:unknown;

          organizationId?:unknown;

          deleted?:unknown;

        };

        if(

          result?.campaignId!==r.data.id||

          result.organizationId!==orgId||

          result.deleted!==true

        ){

          throw new Error(
            'Delete result not confirmed'
          );

        }

      }}

      reload={back}

    />

  </details>

}

{import.meta.env.DEV&&allowed&&

  <CampaignMediaEditor

    key={JSON.stringify([
      scope,
      r.data.id,
      r.data.updatedAt,
      rev
    ])}

    scope={scope}

    campaign={r.data}

    onChanged={reload}

  />

}<p className="cco-note">{campaignCategoryLabel(categories,r.data.categoryId)}</p><CampaignTestPreview campaign={r.data} org={org}/><CampaignTarget campaign={r.data}/>
{allowed&&
  <CampaignGalleryManager
    key={orgId+':'+r.data.id}
    scope={scope}
    orgId={orgId}
    campaignId={r.data.id}
    onChanged={reload}
  />
}
<h2>Giới thiệu chiến dịch</h2><p className="cco-description">{r.data.description||'Chưa có mô tả.'}</p><h2>Mục tiêu</h2><p className="cco-description">{r.data.goal||'Chưa có mục tiêu.'}</p><dl className="cco-facts"><div><dt>Bắt đầu</dt><dd>{displayDate(r.data.startsAt)}</dd></div><div><dt>Kết thúc</dt><dd>{displayDate(r.data.endsAt)}</dd></div><div><dt>Cập nhật hồ sơ</dt><dd>{displayDate(r.data.updatedAt)}</dd></div></dl><p className="cco-note">Trạng thái phê duyệt không đồng nghĩa với đã bắt đầu hoạt động.</p><details className="cco-panel">

 <summary>

  Lịch sử xác minh chiến dịch trước đây

 </summary>

 {!hist?

  <p role="status">

   Đang tải lịch sử...

  </p>

  :'failed'in hist?

   <Failure retry={reload}/>

   :h?.items.length?

    <p>

     Kết quả gần nhất:
     {' '+(h?.items[0] ? verificationLabels[h.items[0].status] : 'Chưa xác minh')}

    </p>

    :<p>

      Không có lịch sử xác minh riêng.

     </p>

 }

 <p className="cco-note">

  Lịch sử cũ được giữ lại.
  Không cần gửi hồ sơ xác minh mới
  cho chiến dịch đăng trực tiếp.

 </p>

</details>
{(allowed&&categories.length>0||
  closureActions(r.data,h).length>0)&&

  <details className="ccp2-management-menu">

    <summary>••• Thao tác chiến dịch</summary>

    {allowed&&categories.length>0&&

      <button
        type="button"
        className="ccw-button ccw-outline"
        onClick={()=>setEditing(true)}>

        Chỉnh sửa chiến dịch

      </button>

    }

    {closureActions(r.data,h).map(action=><ManagementAction key={`${r.data.updatedAt}:${rev}:${action}`} label={action==='CANCEL'?'Hủy chiến dịch':'Kết thúc chiến dịch'} description="Chỉ thực hiện khi không còn đăng ký hoặc nhiệm vụ đang mở và không có hồ sơ xác minh đang chờ. Backend sẽ kiểm tra lại toàn bộ điều kiện. Không thể hoàn tác tại giao diện này." run={signal=>closeCampaign(scope,orgId,r.data,h,action,signal)} reload={reload}/>)}

  </details>

}</div></article>}</>;
}
export function CampaignList({
  scope,org,back,canSubmit,compact=false
}:{
  compact?:boolean;scope:string;org:OrganizationProfile;back:()=>void;canSubmit:boolean}){
 const [categoryRev,refreshCategories]=useState(0);const [rev,refresh]=useState(0);
 const [cursor,setCursor]=useState(initialCursor);const [term,setTerm]=useState('');const [query,setQuery]=useState('');const [category,setCategory]=useState('');const [status,setStatus]=useState<CampaignStatus|'ALL'>('ALL');const [selected,select]=useState<string|null>(null);
 const cats=useRead<CampaignCategory[]>(JSON.stringify([scope,categoryRev]),s=>organizationApi.campaignCategories(scope,s));
 const [creating,setCreating]=useState(false);
 const orgRead=useRead<OrganizationProfile>(JSON.stringify([scope,org.id,rev]),s=>organizationApi.detail(scope,org.id,s));
 const orgHist=useRead<VerificationHistory>(JSON.stringify([scope,org.id,rev]),s=>getOrganizationVerificationHistory(scope,org.id,s));
 const current=orgRead&&'data'in orgRead?orgRead.data:null;
 const eligible=!!current&&canDraft(current,orgHist&&'data'in orgHist?orgHist.data:null);
 const categories=cats&&'data'in cats?cats.data:[];
 const r=useRead<Page<CampaignProfile>>(JSON.stringify([scope,org.id,cursor.cursor,query,category,rev]),s=>organizationApi.campaigns(scope,org.id,buildCampaignFilter(query,category,cursor.cursor),s));
 const page=r&&'data'in r?r.data:undefined;

 const [typeFilter,setTypeFilter]=useState<
   'ALL'|'FUNDRAISING'|'VOLUNTEER'
 >('ALL');

 const rows=filterCampaignStatus(
  page?.items??[],
  status
).filter(c=>!compact||c.status!=='CANCELLED').filter(c=>
   typeFilter==='ALL'||
   c.contribution?.campaignType===typeFilter
 );
 if(selected)return <CampaignDetail compact={compact} key={selected} scope={scope} org={current??org} id={selected} categories={categories} canSubmit={canSubmit} eligible={eligible} back={()=>{select(null);refresh(n=>n+1);}}/>;
 if(creating&&eligible&&current&&categories.length)return <CampaignDraftForm scope={scope} org={current} categories={categories} onSaved={c=>{setCreating(false);setCursor(initialCursor());setQuery('');setTerm('');setCategory('');setStatus('ALL');select(c.id);refresh(n=>n+1);}} onCancel={()=>{setCreating(false);refresh(n=>n+1);}}/>;
 return <>{!compact&&(<button type="button" className="ccw-button ccw-outline cco-back" onClick={back}>← Chọn tổ chức khác</button>)}<header className="cco-heading"><p className="cco-kicker">QUẢN LÝ CHIẾN DỊCH</p><h1>Chiến dịch của {org.name}</h1>
<p>{organizationStatusLabels[org.status]}</p>{compact?null:eligible&&categories.length>0?<button type="button" className="ccw-button ccw-primary" onClick={()=>setCreating(true)}>+ Tạo chiến dịch</button>:<p className="cco-note">Chỉ tạo chiến dịch khi tổ chức đã xác minh còn hiệu lực và có danh mục hợp lệ.</p>}{(orgRead&&'failed'in orgRead||orgHist&&'failed'in orgHist)?<Failure retry={()=>refresh(n=>n+1)}/>:null}</header>
 {!compact&&(<form className="cco-panel cco-filters ccp-filters" onSubmit={e=>{e.preventDefault();setCursor(initialCursor());setQuery(term.trim());refresh(n=>n+1);}}><label>Tìm theo tiêu đề<input value={term} maxLength={100} onChange={e=>setTerm(e.target.value)} placeholder="Tên chiến dịch…"/></label><button className="ccw-button ccw-outline" type="submit">Tìm kiếm</button><label>Danh mục<select value={category} disabled={!cats||'failed'in cats} onChange={e=>{setCategory(e.target.value);setCursor(initialCursor());refresh(n=>n+1);}}><option value="">Tất cả danh mục</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Trạng thái<select value={status} onChange={e=>setStatus(CAMPAIGN_STATUSES.find(v=>v===e.target.value)??'ALL')}><option value="ALL">Tất cả trạng thái</option>{CAMPAIGN_STATUSES.map(v=><option key={v} value={v}>{campaignStatusLabels[v]}</option>)}</select></label></form>)}
 <nav
   className="ccp2-type-filter"
   aria-label="Loại chiến dịch">

   {([
     ['ALL','Tất cả'],
     ['FUNDRAISING','Quyên góp'],
     ['VOLUNTEER','Tình nguyện']
   ] as const).map(([value,label])=>

     <button
       type="button"
       key={value}
       aria-pressed={typeFilter===value}
       onClick={()=>setTypeFilter(value)}>

       {label}

     </button>

   )}

 </nav>

 {!cats?<p className="cco-note" role="status">Đang tải danh mục…</p>:'failed'in cats?<div className="cco-panel" role="alert"><p>Chưa tải được danh mục; danh sách vẫn có thể truy vấn theo tiêu đề.</p><button type="button" className="ccw-button ccw-outline" onClick={()=>refreshCategories(n=>n+1)}>Tải lại danh mục</button></div>:null}
 {!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{rows.length?<div className="ccp2-list">

   {rows.map(c=>

     <div key={c.id}
  className="cc-campaign-card-wrapper">

  <CampaignManagementCard

       key={c.id}

       campaign={c} scope={eligible&&import.meta.env.DEV?scope:undefined}

       category={
         campaignCategoryLabel(
           categories,
           c.categoryId
         )
       }

       onOpen={()=>select(c.id)}

     />

  {canSubmit&&

    <CampaignCardActions

      key={JSON.stringify([
        scope,c.id,c.updatedAt,rev
      ])}

      scope={scope}

      campaign={c}

      onOpen={()=>select(c.id)}

      reload={()=>{
    select(null);
    setCursor(initialCursor());
    refresh(n=>n+1);
}}

    />

  }

</div>

   )}

 </div>:<p className="cco-panel">{page?.items.length?'Không có trạng thái phù hợp trong trang này.':'Không có chiến dịch phù hợp với truy vấn.'}</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={v=>{setCursor(v);refresh(n=>n+1);}}/></>}
 <p className="cco-note">Bộ lọc loại và trạng thái áp dụng cho trang hiện tại.</p></>;
}
function Center({scope,canSubmit}:{scope:string;canSubmit:boolean}){
 const [cursor,setCursor]=useState(initialCursor);const [rev,refresh]=useState(0);const [selected,select]=useState<OrganizationProfile|null>(null);
 const r=useRead<Page<OrganizationProfile>>(JSON.stringify([scope,cursor.cursor,rev]),s=>organizationApi.mine(scope,{cursor:cursor.cursor,limit:20},s));
 if(selected)return <CampaignList key={selected.id} scope={scope} org={selected} canSubmit={canSubmit} back={()=>{select(null);refresh(n=>n+1);}}/>;
 return <><header className="cco-heading"><p className="cco-kicker">QUẢN LÝ CỘNG ĐỒNG</p><h1>Chiến dịch</h1><p>Chọn tổ chức bạn sở hữu để xem chiến dịch.</p></header>{!r?<Loading/>:'failed'in r?<Failure retry={()=>refresh(n=>n+1)}/>:<>{r.data.items.some(org=>org.status!=='ARCHIVED')?<div className="cco-grid">{r.data.items.filter(org=>org.status!=='ARCHIVED').map(org=><article key={org.id} className="cco-panel cco-card"><div className="cco-content"><span className="cco-status" data-status={org.status}>{organizationStatusLabels[org.status]}</span><h2>{org.name}</h2><p className="cco-preview">{org.description||'Chưa có mô tả.'}</p><button type="button" className="cco-card-link" aria-label={`Xem chiến dịch của ${org.name}`} onClick={()=>select(org)}>Xem chiến dịch →</button></div></article>)}</div>:<p className="cco-panel">Chưa có tổ chức thuộc quyền OWNER của bạn.</p>}<Pager state={cursor} next={r.data.nextCursor} onChange={v=>{setCursor(v);refresh(n=>n+1);}}/></>}</>;
}
export default function CampaignManagementPage({match,auth}:{match:RouteMatch;auth:AuthState}){
 if(auth.status!=='authenticated'||auth.roles.includes('ADMIN'))return null;
 return <WorkspaceFrame match={match} auth={auth}><div className="cco-shell ccp-shell" key={JSON.stringify([auth.userId,auth.sessionId,match.pathname])}>{new URLSearchParams(
  window.location.search
).get('manage')==='1'

  ?<Center
    scope={auth.sessionId}
    canSubmit={
      auth.permissions.includes('verification.submit')
    }
  />

  :<CampaignDirectory scope={auth.sessionId}/>

}</div></WorkspaceFrame>;
}
