import CampaignCardProgress from './CampaignCardProgress';
import {uniqueById} from '../../features/organizations/directory-items';
import {navigate} from '../../routes/use-location';
import {DirectoryPager} from './OrganizationMarketplaceNav';
// ORG-SIMPLE.04.2.13E-FINAL.1
// ORG-SIMPLE.04.2.13E-FINAL
import CampaignVolunteerParticipants from './CampaignVolunteerParticipants';

import CampaignPublishedActivity from './CampaignPublishedActivity';
import CampaignVolunteerDemo from './CampaignVolunteerDemo';
import CampaignEnrollment from './CampaignEnrollment';
import CampaignDemoDonation,{
  CampaignFinanceLedger,
  DemoDonationScope
} from './CampaignDemoDonation';

import {useContext} from 'react';
// ORG-SIMPLE.04.2.2B

import {
  CampaignCoverImage,
  CampaignGallery
} from './CampaignGallery';

// ORG-SIMPLE.02

import {useEffect,useState} from 'react';

import {request,isId}
  from '../../features/community/workspace-api';

import './campaign-public-view.css';

type Campaign={
  id:string;
  name:string;
  organizationId:string;
  organizationName?:string;
  categoryName?:string|null;
  description?:string|null;
  startsAt:string;
  endsAt:string;
  isTest?:boolean;
  contribution?:{
    campaignType:'FUNDRAISING'|'VOLUNTEER';
    targetAmount?:string|null;
    targetVolunteers?:number|null;
  }|null;
};

type Filter='ALL'|'FUNDRAISING'|'VOLUNTEER';

function daysLeft(value:string){
  return Math.max(
    0,
    Math.ceil((Date.parse(value)-Date.now())/86400000)
  );
}

function money(value:unknown){
  if(typeof value!=='string'||!/^\d{1,18}$/.test(value))
    return null;

  return BigInt(value).toLocaleString('vi-VN')+' đ';
}

function target(item:Campaign){

  if(item.contribution?.campaignType==='FUNDRAISING')
    return money(item.contribution.targetAmount);

  if(item.contribution?.campaignType==='VOLUNTEER'){
    const count=item.contribution.targetVolunteers;

    if(typeof count==='number'&&
       Number.isSafeInteger(count)&&count>0){

      return count.toLocaleString('vi-VN')+' người';

    }
  }

  return null;
}

export function validCampaign(value:unknown):value is Campaign{

  if(!value||typeof value!=='object')return false;

  const v=value as Record<string,unknown>;

  return typeof v.id==='string'&&isId(v.id)&&
    typeof v.organizationId==='string'&&
    isId(v.organizationId)&&
    typeof v.name==='string'&&
    typeof v.startsAt==='string'&&
    typeof v.endsAt==='string'&&
    Number.isFinite(Date.parse(v.startsAt))&&
    Number.isFinite(Date.parse(v.endsAt));
}

function Cover({item}:{item:Campaign}){

  return <>

    <CampaignCoverImage
      campaignId={item.id}
    />

    {item.isTest&&
      <span className="cccp-demo">
        Chiến dịch mẫu
      </span>
    }

  </>;

}

export function CampaignTile({
  item,
  days=daysLeft(item.endsAt),scope=null
}:{
  item:Campaign;
  days?:number;
  scope?:string|null;
}){

  const goal=target(item);

  return <a className="cccp-card"
    href={'/campaigns/'+item.id}>

    <div className="cccp-card-picture">

      <Cover item={item}/>

      {!item.isTest&&<span className="ccorg-r3-status">{Date.parse(item.startsAt)>Date.now()?'Sắp diễn ra':Date.parse(item.endsAt)>Date.now()?'Đang diễn ra':'Hết thời hạn'}</span>}
      <span className="ccorg-v2-campaign-type">{item.contribution?.campaignType==='VOLUNTEER'?'Tình nguyện':item.contribution?.campaignType==='FUNDRAISING'?'Gây quỹ':'Chiến dịch'}</span>

    </div>

    <div className="cccp-card-content">

      <h3>{item.name}</h3>

      {item.organizationName&&
        <small>{item.organizationName}</small>
      }

      {item.description?.trim()&&<p className="ccorg-r3-description">{item.description}</p>}
      {item.categoryName&&<small className="ccorg-r3-category">{item.categoryName}</small>}
      <div className="ccorg-v2-target"><small>Mục tiêu</small><strong>{goal??'Chưa có dữ liệu'}</strong></div>
      <CampaignCardProgress campaignId={item.id} scope={scope} isTest={item.isTest} kind={item.contribution?.campaignType}/>
      <p className="ccorg-r4-time">{Date.parse(item.startsAt)>Date.now()?'Sắp diễn ra':days>0?'Còn '+days+' ngày':'Đã hết thời hạn'}</p>
      <strong className="ccorg-v2-card-link">Xem chi tiết →</strong>

    </div>

  </a>;
}

// R5: public logo only; absence of a logo is not evidence of verification.
function DirectoryOrganizationLogo({item,scope}:{item:Campaign;scope:string|null}){
  const [src,setSrc]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void request('/public/organizations/'+item.organizationId+'/branding/logo',scope,'GET',undefined,controller.signal).then(raw=>{
      if(controller.signal.aborted||!raw||typeof raw!=='object')return;
      const data=raw as Record<string,unknown>;
      if(!isId(data.mediaId)||(data.mimeType!=='image/jpeg'&&data.mimeType!=='image/png')||typeof data.imageBase64!=='string'||!data.imageBase64.length||data.imageBase64.length>4*Math.ceil(2*1024*1024/3)||data.imageBase64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(data.imageBase64))return;
      setSrc('data:'+data.mimeType+';base64,'+data.imageBase64);
    }).catch(()=>{});
    return()=>controller.abort();
  },[item.organizationId,scope]);
  return <span className="ccorg-r5-logo" title={item.organizationName??'Tổ chức thực hiện'}>{src?<img src={src} alt="" loading="lazy" onError={()=>setSrc('')}/>:<span aria-hidden="true">{item.organizationName?.trim().slice(0,1).toLocaleUpperCase('vi')||'•'}</span>}</span>;
}

function DirectoryCampaignTile({item,scope}:{item:Campaign;scope:string|null}){
  const days=daysLeft(item.endsAt);
  const timing=Date.parse(item.startsAt)>Date.now()?'Sắp diễn ra':days>0?'Còn '+days+' ngày':'Đã hết thời hạn';
  const kind=item.contribution?.campaignType;
  const label=kind==='FUNDRAISING'?'Gây quỹ':kind==='VOLUNTEER'?'Tình nguyện':'Chiến dịch';
  return <a className="ccorg-r5-card" href={'/campaigns/'+item.id}>
    <div className="ccorg-r5-picture">
      <CampaignCoverImage campaignId={item.id}/>
      <DirectoryOrganizationLogo key={JSON.stringify([item.organizationId,scope])} item={item} scope={scope}/>
      <span className="ccorg-r5-kind">{item.isTest?'Mô phỏng · ':''}{label}</span>
      <div className="ccorg-r5-overlay">
        <CampaignCardProgress campaignId={item.id} scope={scope} isTest={item.isTest} kind={kind} overlay fallbackGoal={target(item)}/>
      </div>
    </div>
    <div className="ccorg-r5-card-copy">
      <h2>{item.name}</h2>
      {item.organizationName&&<p className="ccorg-r5-org-name">{item.organizationName}</p>}
      <p className="ccorg-r5-meta">{item.categoryName&&<><span>{item.categoryName}</span><span aria-hidden="true">·</span></>}<span>{timing}</span></p>
    </div>
  </a>;
}

// ==========================================
// CAMPAIGN DIRECTORY
// ==========================================

export function CampaignDirectory({
  scope,canCreate=false
}:{
  scope:string|null;
  canCreate?:boolean;
}){

  const [search,setSearch]=useState('');
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<Filter>('ALL');
  const [phase,setPhase]=useState<'ALL'|'UPCOMING'|'RUNNING'>('ALL');
  const [organizationId,setOrganizationId]=useState<string|null>(()=>{const id=new URLSearchParams(window.location.search).get('organizationId');return id&&isId(id)?id:null;});
  const [revision,refresh]=useState(0);
  const [cursors,setCursors]=useState<(string|null)[]>([null]);
  const cursor=cursors[cursors.length-1];

  const [result,setResult]=useState<{
    key:string;
    items?:Campaign[];
    nextCursor?:string|null;
    error?:boolean;
  }>();

  const key=JSON.stringify([scope,query,revision,filter,phase,organizationId,cursor]);

  useEffect(()=>{

    const controller=new AbortController();

    const params=new URLSearchParams();

    if(query)params.set('q',query);
    if(filter!=='ALL')params.set('campaignType',filter);
    if(phase!=='ALL')params.set('phase',phase);
    if(organizationId)params.set('organizationId',organizationId);
    if(cursor)params.set('cursor',cursor);

    void request(
      '/public/campaigns?'+params.toString(),
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      const data=value as {items?:unknown[];nextCursor?:unknown};

      if(!Array.isArray(data?.items))
        throw new Error('Invalid response');

      if(!controller.signal.aborted){
        setResult({
          key,
          nextCursor:typeof data.nextCursor==='string'&&isId(data.nextCursor)?data.nextCursor:null,
          items:uniqueById(data.items.filter(validCampaign))
        });
      }

    }).catch(()=>{

      if(!controller.signal.aborted)
        setResult({key,error:true});

    });

    return()=>controller.abort();

  },[key,scope,query,filter,phase,organizationId,cursor]);

  const current=result?.key===key?result:undefined;

  const items=current?.items??[];

  return <section className="cccp ccorg-v2-directory ccorg-r5-directory">
    <header className="ccorg-r5-heading"><h1>Danh sách chiến dịch</h1></header>
    <div className="ccorg-r9-filter-row">
    <div className="ccorg-r5-filters" role="group" aria-label="Loại chiến dịch">
      {([['ALL','Tất cả'],['FUNDRAISING','Gây quỹ'],['VOLUNTEER','Tình nguyện']] as const).map(([value,label])=>
        <button key={value} type="button" aria-pressed={filter===value} onClick={()=>{setFilter(value);setCursors([null]);}}>{label}</button>)}
    </div>
    {scope&&<a className="ccorg-r9-create" href="/campaigns?manage=1">Quản lý chiến dịch</a>}
    {canCreate&&<a className="ccorg-v2-mine" href="/organizations?view=mine&create=1">+ Tạo tổ chức</a>}
    </div>
    <div className="ccorg-r5-toolbar">
      <div className="ccorg-r5-tools">
        <select aria-label="Thời gian chiến dịch" value={phase} onChange={e=>{const v=e.target.value;if(v==='ALL'||v==='UPCOMING'||v==='RUNNING'){setPhase(v);setCursors([null]);}}}>
          <option value="ALL">Tất cả thời gian</option><option value="UPCOMING">Sắp diễn ra</option><option value="RUNNING">Đang diễn ra</option>
        </select>
        <button type="button" className="ccorg-r5-refresh" aria-label="Làm mới danh sách" title="Làm mới danh sách" onClick={()=>refresh(n=>n+1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 8a7 7 0 0 1 11.7-2L20 9M4 15l2.8 3A7 7 0 0 0 18.5 16"/></svg></button>
      </div>
      <form className="ccorg-r5-search" onSubmit={e=>{e.preventDefault();setQuery(search.trim());setCursors([null]);}}>
        <input aria-label="Tìm kiếm chiến dịch" placeholder="Tìm kiếm tên chiến dịch" maxLength={100} value={search} onChange={e=>setSearch(e.target.value)}/>
        <button type="submit" aria-label="Tìm kiếm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/></svg></button>
      </form>
    </div>
    {organizationId&&<div className="ccorg-v2-org-filter"><a href={'/organizations/'+organizationId}>Chiến dịch của tổ chức này</a><button type="button" onClick={()=>{setOrganizationId(null);setCursors([null]);const url=new URL(window.location.href);url.searchParams.delete('organizationId');window.history.replaceState(null,'',url);}}>Bỏ lọc tổ chức</button></div>}
    {!current?

      <p className="cccp-empty" role="status">
        Đang tải chiến dịch...
      </p>

      :current.error?

        <div className="cccp-empty" role="alert">
          <p>Không thể tải danh sách chiến dịch.</p>

          <button
            type="button"
            onClick={()=>refresh(n=>n+1)}>
            Thử lại
          </button>
        </div>

      :items.length===0?

        <div className="cccp-empty">
          <strong>Chưa có chiến dịch công khai phù hợp</strong>
          <p>Chiến dịch đủ điều kiện sẽ xuất hiện tại đây.</p>
          {(filter!=='ALL'||phase!=='ALL'||query)&&
            <button type="button"
              onClick={()=>{setFilter('ALL');setPhase('ALL');setSearch('');setQuery('');setCursors([null]);}}>
              Xóa bộ lọc tìm kiếm
            </button>
          }
        </div>

      :<div className="ccorg-r5-grid">
        {items.map(item=><DirectoryCampaignTile key={item.id} item={item} scope={scope}/>)}
      </div>
    }
    {current&&!current.error&&(cursors.length>1||current.nextCursor)&&<DirectoryPager page={cursors.length} previous={cursors.length>1} next={current.nextCursor} onPrevious={()=>setCursors(old=>old.length>1?old.slice(0,-1):old)} onNext={next=>setCursors(old=>[...old,next])}/>}

  </section>;
}

// ==========================================
// CAMPAIGN DETAILS
// ==========================================

type Tab='story'|'activity'|'donors'|'ledger';

export function CampaignDetailView({
  item,
  startLabel,
  endLabel
}:{
  item:Campaign;
  startLabel:string;
  endLabel:string;
}){

  // ORG-SIMPLE.04.2.13E-A
  const [tab,setTab]=useState<Tab>('story');

  const [donationHistoryTarget,setDonationHistoryTarget]=
    useState<HTMLDivElement|null>(null);

  const financeScope=useContext(DemoDonationScope);

  const demoFinance=Boolean(
    import.meta.env.DEV&&
    ['localhost','127.0.0.1','[::1]']
      .includes(window.location.hostname)&&
    item.isTest===true&&
    item.contribution?.campaignType==='FUNDRAISING'
  );
  const [notice,setNotice]=useState('');

  const goal=target(item);

  const volunteer=
    item.contribution?.campaignType==='VOLUNTEER';

  async function share(){

    try{
      await navigator.clipboard.writeText(
        window.location.origin+'/campaigns/'+item.id
      );

      setNotice('Đã sao chép liên kết chiến dịch.');

    }catch{
      setNotice('Không thể sao chép liên kết.');
    }

  }

  return <section className="cccp ccorg-r3-detail">

    <div className="cccp-top">

      <a href="/campaigns">← Chiến dịch</a>

      <button type="button"
        className="cccp-outline"
        onClick={()=>void share()}>

        Chia sẻ

      </button>

    </div>

    {notice&&<p role="status">{notice}</p>}

    <header className="cccp-detail-title">

      <h1>{item.name}</h1>
      {item.organizationName&&<a className="ccorg-r3-organizer-link" href={'/organizations/'+item.organizationId}>{item.organizationName}</a>}

      {item.categoryName&&
        <span>{item.categoryName}</span>
      }

      {item.isTest&&
        <span>Chiến dịch mẫu</span>
      }

    </header>

    <div className="cccp-detail-grid">

      <div className="cccp-detail-main">

        <CampaignGallery key={item.id} campaignId={item.id}/>

        <section className="cccp-panel">

          <nav className="cccp-tabs"
            aria-label="Nội dung chiến dịch">

            {([
              ['story','Câu chuyện'],
              ['activity','Hoạt động'],
              ['donors',volunteer
                ?'Người tham gia'
                :'Danh sách ủng hộ']
            ] as const).map(([id,label])=>

              <button
                type="button"
                key={id}
                aria-pressed={tab===id}
                onClick={()=>setTab(id)}>

                {label}

              </button>
            )}

          {demoFinance&&
              <button
                type="button"
                aria-pressed={tab==='ledger'}
                onClick={()=>setTab('ledger')}>
                Sao kê thu – chi
              </button>
            }

          </nav>

          <div className="cccp-tab-content">

            {tab==='ledger'&&demoFinance&&(
              financeScope
                ?<CampaignFinanceLedger
                    key={financeScope+':'+item.id}
                    scope={financeScope}
                    campaignId={item.id}
                  />
                :<p>Đăng nhập để xem sao kê mô phỏng.</p>
            )}

            {tab==='story'&&<>

              <h2>Câu chuyện chiến dịch</h2>

              <p className="cccp-description">
                {item.description?.trim()||
                  'Chưa có nội dung giới thiệu công khai.'}
              </p>

              <small>
                {startLabel} – {endLabel}
              </small>

            </>}

            {tab==='activity'&&

  <CampaignPublishedActivity

    key={item.id}

    campaignId={item.id}

    isTest={item.isTest}

  />

}

            {tab==='donors'&&demoFinance&&<>
  <h2>Danh sách ủng hộ</h2>

  {financeScope
    ? <div
        key={financeScope+':'+item.id}
        ref={setDonationHistoryTarget}
        className="cccp-donation-history"
      />
    : <p>Đăng nhập để xem danh sách ủng hộ.</p>
  }
</>}

{tab==='donors'&&(volunteer||!demoFinance)&&<>

              <h2>
                {volunteer
                  ?'Người tham gia'
                  :'Danh sách ủng hộ'}
              </h2>

              {volunteer?

          <div className="cccp-volunteer-participants">
  {/* ORG-SIMPLE.04.2.13E-FIX.03 */}
<CampaignVolunteerParticipants
  key={item.id}
  campaignId={item.id}
  isTest={item.isTest}
/>
</div>

          :<p>Dữ liệu chưa khả dụng.</p>

        }

            </>}

          </div>

        </section>

      </div>

      <aside className="cccp-detail-side">

        <section className="cccp-panel cccp-funding">

          <a className="cccp-organizer"
            href={'/organizations/'+item.organizationId}>

            <span className="cccp-avatar">
              {(item.organizationName??'T').slice(0,1)}
            </span>

            <div>
              <small>{volunteer?"Tổ chức thực hiện":"Người vận động"}</small>
              <strong>
                {item.organizationName??'Tổ chức'}
              </strong>
            </div>

          </a>

          <hr/>

          <div className="cccp-metrics">

            <div>
              <small>Mục tiêu chiến dịch</small>
              <strong>{goal??'Chưa có dữ liệu'}</strong>
            </div>

            <div>
              <small>Thời gian còn lại</small>
              <strong>
                {daysLeft(item.endsAt)} ngày
              </strong>
            </div>

          </div>

          {!demoFinance&&!volunteer&&<div className="cccp-total">

            <small>
              {volunteer
                ?'Số người tham gia'
                :'Đã ghi nhận'}
            </small>

            <strong>Chưa có dữ liệu</strong>

          </div>}

          {/* Ledger is available in the existing tab. */}

          {volunteer?

          <>
{item.isTest?<CampaignVolunteerDemo campaignId={item.id} isTest/>:financeScope
  ?<CampaignEnrollment key={financeScope+':'+item.id} scope={financeScope} campaignId={item.id}/>
  :<a className="ccw-button ccw-outline" href="/login" onClick={event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    navigate('/login',false,{returnTo:'/campaigns/'+item.id});
  }}>Đăng nhập để đăng ký</a>}
<small className="cccp-note">
  Khi tham gia, tên và ảnh đại diện có thể
  hiển thị theo quyền riêng tư của hồ sơ.
</small>
</>

          :<CampaignDemoDonation
    campaign={item}
    historyTarget={donationHistoryTarget}
  />

        }

          {!demoFinance&&!volunteer&&
            <small className="cccp-note">
              Chức năng đóng góp chưa được mở.
            </small>
          }

        </section>

        <section className="cccp-panel cccp-recipient">

          <h2>Tổ chức tiếp nhận</h2>

          <a href={'/organizations/'+item.organizationId}>

            <span className="cccp-avatar">
              {(item.organizationName??'T').slice(0,1)}
            </span>

            <strong>
              {item.organizationName??'Xem tổ chức'}
            </strong>

          </a>

        </section>

        {!volunteer&&!demoFinance&&<section className="cccp-panel cccp-expenses">

            <h2>Kê khai khoản chi</h2>

            <small>Chưa có dữ liệu kê khai.</small>

          </section>

        }

      </aside>

    </div>

  </section>;
}
