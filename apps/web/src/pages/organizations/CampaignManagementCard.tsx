import {
 useState as usePublicationState,
 useEffect as usePublicationEffect,
 useRef as usePublicationRef
} from 'react';

import {request as publicationRequest}
 from '../../features/community/workspace-api';

import {getApiErrorMessage as publicationError}
 from '../../services/api-error';

// FIX-ORG-013

// ORG-UI.06.5

import CampaignCoverImage
  from './CampaignCoverImage';

import type {
  CampaignProfile
} from '../../features/organizations/organization-api.types';

import {
  campaignStatusLabels
} from '../../features/organizations/campaign-management-view';

import {
  displayDate
} from '../../features/organizations/organization-profile-view';

import './campaign-management-v2.css';

export function contributionLabel(c:CampaignProfile){

  switch(c.contribution?.campaignType){

    case 'FUNDRAISING':
      return 'Quyên góp';

    case 'VOLUNTEER':
      return 'Tình nguyện';

    default:
      return 'Chưa phân loại';

  }

}

export function CampaignTarget({
  campaign
}:{
  campaign:CampaignProfile;
}){

  const config=campaign.contribution;

  let target='Chưa thiết lập';

  if(
    config?.campaignType==='FUNDRAISING'&&
    /^[1-9][0-9]{0,17}$/.test(config.targetAmount)
  ){

    target=BigInt(config.targetAmount)
      .toLocaleString('vi-VN')+' ₫';

  }

  if(config?.campaignType==='VOLUNTEER'){

    target=config.targetVolunteers
      .toLocaleString('vi-VN')+' người';

  }

  return <div className="ccp2-target">

    <small>

      {config?.campaignType==='FUNDRAISING'

        ?'Mục tiêu quyên góp'

        :config?.campaignType==='VOLUNTEER'

          ?'Mục tiêu tình nguyện'

          :'Mục tiêu đóng góp'}

    </small>

    <strong>{target}</strong>

    {config?.campaignType==='FUNDRAISING'&&

      <small>Chưa mở nhận tiền thật.</small>

    }

  </div>;

}

function useDirectCampaignPublication(
 campaign:CampaignProfile,
 scope?:string
){

 const canPublish=Boolean(
  scope&&
  import.meta.env.DEV&&
  ['localhost','127.0.0.1','[::1]'].includes(
   window.location.hostname
  )&&
  ['PENDING','APPROVED'].includes(campaign.status)&&
  Date.parse(campaign.endsAt)>Date.now()
 );

 const path='/me/organizations/'+
  campaign.organizationId+
  '/campaigns/'+campaign.id+
  '/direct-publication';

 const key=JSON.stringify([
  scope,campaign.id,campaign.updatedAt
 ]);

 type Publication={
  key:string;
  published:boolean;
  phase:'UPCOMING'|'RUNNING';
 };

 const [publication,setPublication]=
  usePublicationState<Publication|null>(null);

 const [busy,setBusy]=usePublicationState(false);
 const [error,setError]=usePublicationState('');

 const active=usePublicationRef<AbortController|null>(null);

 function parsePublication(raw:unknown):Publication{

  if(!raw||typeof raw!=='object'){
   throw new Error('Invalid publication response');
  }

  const r=raw as Record<string,unknown>;

  if(
   r.campaignId!==campaign.id||
   r.version!==campaign.updatedAt||
   r.simulation!==true||
   typeof r.published!=='boolean'||
   (r.phase!=='UPCOMING'&&r.phase!=='RUNNING')
  ){
   throw new Error('Invalid publication response');
  }

  return {
   key,
   published:r.published,
   phase:r.phase
  };

 }

 usePublicationEffect(()=>{

  setPublication(null);
  setError('');

  if(!canPublish||!scope)return;

  const c=new AbortController();

  void publicationRequest(
   path,scope,'GET',undefined,c.signal
  ).then(raw=>{

   if(!c.signal.aborted){
    setPublication(parsePublication(raw));
   }

  }).catch(e=>{

   if(!c.signal.aborted){
    setError(publicationError(e));
   }

  });

  return()=>c.abort();

 },[key,path,scope,canPublish]);

 usePublicationEffect(()=>{
  return()=>active.current?.abort();
 },[key]);

 const currentPublication=
  publication?.key===key?publication:null;

 async function publish(){

  if(
   !canPublish||
   !scope||
   active.current||
   busy||
   !currentPublication||
   currentPublication.published
  )return;

  if(!window.confirm(
   'Đăng chiến dịch mô phỏng lên Community Connect? '+
   'Chiến dịch không tiếp nhận tiền thật.'
  ))return;

  const c=new AbortController();
  active.current=c;

  setBusy(true);
  setError('');

  try{

   const raw=await publicationRequest(
    path,
    scope,
    'POST',
    {
     expectedUpdatedAt:campaign.updatedAt,
     simulation:true
    },
    c.signal
   );

   const saved=parsePublication(raw);

   if(!saved.published){
    throw new Error('Publication not confirmed');
   }

   if(!c.signal.aborted){
    setPublication(saved);
   }

  }catch(e){

   if(!c.signal.aborted){
    setError(publicationError(e));
    setPublication(null);
   }

  }finally{

   if(active.current===c){
    active.current=null;
    if(!c.signal.aborted)setBusy(false);
   }

  }

 }

 return {canPublish,currentPublication,busy,error,publish};

}


// FIX-ORG-013.4

export function CampaignPublicationPanel({
 campaign,
 scope
}:{
 campaign:CampaignProfile;
 scope?:string|undefined;
}){

 const {
  canPublish,
  currentPublication,
  busy,
  error,
  publish
 }=useDirectCampaignPublication(campaign,scope);

 const expired=
  Date.parse(campaign.endsAt)<=Date.now();

 const upcoming=
  Date.parse(campaign.startsAt)>Date.now();

 const status=currentPublication?.published
  ?expired
    ?'Hết thời hạn'
    :upcoming
      ?'Sắp diễn ra'
      :'Đang hoạt động'
  :currentPublication
    ?'Bản nháp'
    :'Chưa xác nhận trạng thái công khai';

 return <section
  className="cco-panel"
  style={{
   width:'100%',
   boxSizing:'border-box',
   padding:18,
   borderRadius:12,
   marginBlock:14
  }}
 >

  <div style={{
   display:'flex',
   justifyContent:'space-between',
   alignItems:'center',
   flexWrap:'wrap',
   gap:14
  }}>

   <div>

    <h3 style={{
     margin:'0 0 8px',
     fontSize:17
    }}>

     Trạng thái công khai

    </h3>

    <strong>

     {status}

    </strong>

    <p className="cco-note"
     style={{margin:'6px 0'}}
    >

     Tổ chức đủ điều kiện được tự đăng
     chiến dịch mà không cần xét duyệt riêng.

    </p>

   </div>

   <div style={{
    display:'flex',
    flexWrap:'wrap',
    gap:8
   }}>

    {canPublish&&
     currentPublication&&
     !currentPublication.published&&
     !expired&&

      <button
       type="button"
       className="ccw-button ccw-primary"
       disabled={busy}
       onClick={()=>void publish()}
      >

       {busy?'Đang đăng...':'Đăng chiến dịch'}

      </button>

    }

    {currentPublication?.published&&!expired&&

      <a
       className="ccw-button ccw-outline"
       href={'/campaigns/'+campaign.id}
      >

       Xem chiến dịch

      </a>

    }

   </div>

  </div>

  {!currentPublication&&!error&&canPublish&&

   <p role="status">

    Đang kiểm tra trạng thái công khai...

   </p>

  }

  {error&&

   <p role="alert" style={{
    color:'#b42318'
   }}>

    {error}. Tải lại hồ sơ để kiểm tra.

   </p>

  }

  <small className="cco-note">

   Hãy lưu thông tin trước khi đăng.
   Chỉ nội dung đã lưu được công khai.
   Chiến dịch Development sử dụng dữ liệu mô phỏng.

  </small>

 </section>;

}

export default function CampaignManagementCard({

  campaign,

  category,

  scope,

  onOpen

}:{

  campaign:CampaignProfile;

  category:string;
  scope?:string|undefined;

  onOpen:()=>void;

}){

  const type=campaign.contribution?.campaignType;

 const {canPublish,currentPublication,busy,error,publish}=useDirectCampaignPublication(campaign,scope);

  return <article className="ccp2-card">

    <div className="ccp2-card-main">

      <div
        className="ccp2-thumb"
        data-type={type??'UNKNOWN'}>

        <CampaignCoverImage

          key={JSON.stringify([
            scope,
            campaign.id,
            campaign.updatedAt,
            campaign.status
          ])}

          scope={scope}

          campaign={campaign}

          fallback={
            type==='FUNDRAISING'?'₫':
            type==='VOLUNTEER'?'♡':'⚑'
          }

        />

      </div>

      <div className="ccp2-card-info">

        <div className="ccp2-labels">

          <span>{contributionLabel(campaign)}</span>

          <span
            className="cco-status"
            data-status={campaign.status}>

            {currentPublication?.published
 ?(
   currentPublication.phase==='UPCOMING'
    ?'Sắp diễn ra · Mô phỏng'
    :'Đang hoạt động · Mô phỏng'
  )
 :canPublish&&!currentPublication
  ?'Chưa xác nhận công khai'
  :currentPublication
   ?'Chưa công khai'
   :campaignStatusLabels[campaign.status]
}

          </span>

        </div>

        <h2>

          <button
            type="button"
            className="ccp2-title"
            onClick={onOpen}>

            {campaign.title}

          </button>

        </h2>

        <small>{category}</small>

      </div>

    </div>

    <p className="ccp2-description">

      {campaign.description||'Chưa có mô tả.'}

    </p>

    <CampaignTarget campaign={campaign}/>

    <small className="ccp2-period">

      {displayDate(campaign.startsAt)}

      {' – '}

      {displayDate(campaign.endsAt)}

    </small>

    <div className="ccp2-footer">

 {canPublish&&<>

  {error&&

   <p role="alert"
    style={{
     color:'#b42318',
     fontSize:13
    }}
   >

    {error}. Tải lại trang để kiểm tra trạng thái.

   </p>

  }

  {currentPublication&&!currentPublication.published&&

   <button
    type="button"
    className="ccw-button ccw-primary"
    disabled={busy}
    onClick={()=>void publish()}
   >

    {busy?'Đang đăng...':'Đăng chiến dịch'}

   </button>

  }

  {currentPublication?.published&&

   <a
    className="ccw-button ccw-outline"
    href={'/organizations/'+campaign.organizationId}
   >

    Xem trên trang tổ chức

   </a>

  }

 </>}

      <button
        type="button"
        className="ccw-button ccw-outline"
        onClick={onOpen}>

        Quản lý chiến dịch →

      </button>

    </div>

  </article>;

}