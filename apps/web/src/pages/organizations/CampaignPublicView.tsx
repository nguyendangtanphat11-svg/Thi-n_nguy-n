// ORG-SIMPLE.04.2.13E-FINAL.1
// ORG-SIMPLE.04.2.13E-FINAL
import CampaignVolunteerParticipants from './CampaignVolunteerParticipants';

import CampaignPublishedActivity from './CampaignPublishedActivity';
import CampaignVolunteerDemo from './CampaignVolunteerDemo';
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

function validCampaign(value:unknown):value is Campaign{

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
  days=daysLeft(item.endsAt)
}:{
  item:Campaign;
  days?:number;
}){

  const goal=target(item);

  return <a className="cccp-card"
    href={'/campaigns/'+item.id}>

    <div className="cccp-card-picture">

      <Cover item={item}/>

      <span className="cccp-org-mark">
        {(item.organizationName??'C')
          .slice(0,1).toLocaleUpperCase('vi')}
      </span>

      <div className="cccp-progress-overlay">

        <div>
          <small>Mục tiêu chiến dịch</small>
          <strong>{goal??'Chưa có dữ liệu'}</strong>
        </div>

        <span aria-hidden="true">♡</span>

      </div>

    </div>

    <div className="cccp-card-content">

      <h3>{item.name}</h3>

      {item.organizationName&&
        <small>{item.organizationName}</small>
      }

      <p>
        {days>0?'Còn '+days+' ngày':'Đã hết thời hạn'}
      </p>

    </div>

  </a>;
}

// ==========================================
// CAMPAIGN DIRECTORY
// ==========================================

export function CampaignDirectory({
  scope
}:{
  scope:string|null;
}){

  const [search,setSearch]=useState('');
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<Filter>('ALL');
  const [revision,refresh]=useState(0);

  const [result,setResult]=useState<{
    key:string;
    items?:Campaign[];
    error?:boolean;
  }>();

  const key=JSON.stringify([scope,query,revision]);

  useEffect(()=>{

    const controller=new AbortController();

    const params=new URLSearchParams();

    if(query)params.set('q',query);

    void request(
      '/public/campaigns?'+params.toString(),
      scope,
      'GET',
      undefined,
      controller.signal
    ).then(value=>{

      const data=value as {items?:unknown[]};

      if(!Array.isArray(data?.items))
        throw new Error('Invalid response');

      if(!controller.signal.aborted){
        setResult({
          key,
          items:data.items.filter(validCampaign)
        });
      }

    }).catch(()=>{

      if(!controller.signal.aborted)
        setResult({key,error:true});

    });

    return()=>controller.abort();

  },[key,scope,query]);

  const current=result?.key===key?result:undefined;

  const items=(current?.items??[]).filter(item=>
    filter==='ALL'||
    item.contribution?.campaignType===filter
  );

  return <section className="cccp">

    <header className="cccp-heading">
      <h1>Chiến dịch</h1>
    </header>

    <form className="cccp-search"
      onSubmit={event=>{
        event.preventDefault();
        setQuery(search.trim());
      }}>

      <input
        aria-label="Tìm kiếm chiến dịch"
        placeholder="Tìm kiếm chiến dịch..."
        maxLength={100}
        value={search}
        onChange={e=>setSearch(e.target.value)}
      />

      <button type="submit">Tìm kiếm</button>

    </form>

    <div className="cccp-filters">

      {([
        ['ALL','Tất cả'],
        ['FUNDRAISING','Quyên góp'],
        ['VOLUNTEER','Tình nguyện']
      ] as const).map(([value,label])=>

        <button
          key={value}
          type="button"
          aria-pressed={filter===value}
          onClick={()=>setFilter(value)}>

          {label}

        </button>
      )}

    </div>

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
          {filter!=='ALL'&&
            <button type="button"
              onClick={()=>setFilter('ALL')}>
              Xem tất cả
            </button>
          }
        </div>

      :<div className="cccp-grid">

        {items.map(item=>
          <CampaignTile key={item.id} item={item}/>
        )}

      </div>
    }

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

  return <section className="cccp">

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
<CampaignVolunteerDemo
            key={item.id}
            campaignId={item.id}
            isTest={item.isTest}
          />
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

            <div className="cccp-expense-ring">

              <small>Tổng số tiền chi</small>
              <strong>—</strong>

            </div>

            <small>Chưa có dữ liệu kê khai.</small>

          </section>

        }

      </aside>

    </div>

  </section>;
}