// ORG-SIMPLE.04.1-FIX-V2

import {Dashboard as OrganizationOverview}
  from './OrganizationDashboardPage';

import {Managed as OrganizationResources}
  from './OrganizationResourcesPage';

// ORG-FIX.02
import {request as archiveRequest}
  from '../../features/community/workspace-api';

import {ManagementAction as ArchiveAction}
  from './ManagementAction';

import {request} from '../../features/community/workspace-api';
import {organizationOwnerBrandingAvailable} from '../../features/organizations/organization-branding-capability';
import {ManagementAction} from './ManagementAction';

// ORG-UI.03 - Organization management center

import {
  useEffect,
  useState,
  type ReactNode
} from 'react';

import {organizationApi}
  from '../../features/organizations/organization-api';

import {
  organizationMembershipApi,
  canViewManaged
} from '../../features/organizations/organization-membership.api';

import type {
  OwnMembership
} from '../../features/organizations/organization-membership.api';

import type {
  OrganizationProfile,
  OrganizationSummary
} from '../../features/organizations/organization-api.types';

import {
  organizationStatusLabels
} from '../../features/organizations/organization-profile-view';

import {
  getApiErrorMessage
} from '../../services/api-error';

import {
  CampaignList
} from './CampaignManagementPage';

import {
  Managed as ManagedMembers
} from './OrganizationMembershipPage';

import {
  Campaigns as CampaignReports
} from './CampaignProgressPage';

import './organization-management-center.css';

type Tab=
  'overview'|
  'resources'|
  
  'members'|
  'reports'|
  'settings';

type Read<T>=
  |{key:string;data:T}
  |{key:string;error:string};

function useRead<T>(
  key:string,
  load:(signal:AbortSignal)=>Promise<T>
){

  const [result,setResult]=
    useState<Read<T>>();

  useEffect(()=>{

    const controller=new AbortController();

    void Promise.resolve()
      .then(()=>load(controller.signal))
      .then(data=>{

        if(!controller.signal.aborted){

          setResult({key,data});

        }

      })
      .catch(error=>{

        if(!controller.signal.aborted){

          setResult({
            key,
            error:getApiErrorMessage(error)
          });

        }

      });

    return ()=>controller.abort();

  },[key]);

  return result?.key===key
    ?result
    :undefined;

}

const tabs:readonly {
  id:Tab;
  label:string;
}[]=[

  {
    id:'overview',
    label:'Tổng quan'
  },


  

  {
    id:'members',
    label:'Thành viên'
  },

  {
    id:'resources',
    label:'Nguồn lực'
  },
  {
    id:'reports',
    label:'Tiến độ & báo cáo'
  },

  {
    id:'settings',
    label:'Cài đặt'
  }

];


// ORG-008.7A

type OwnerHeaderImages={
 logo:string;
 cover:string;
};

function parseOwnerHeaderImage(
 raw:unknown,
 slot:'logo'|'cover'
):string{

 if(!raw||typeof raw!=='object')return '';

 const image=raw as Record<string,unknown>;

 const max=(slot==='logo'?2:5)*1024*1024;

 if(
  (image.mimeType!=='image/jpeg'&&
   image.mimeType!=='image/png')||
  typeof image.imageBase64!=='string'||
  !image.imageBase64.length||
  image.imageBase64.length>4*Math.ceil(max/3)||
  image.imageBase64.length%4!==0||
  !/^[A-Za-z0-9+/]+={0,2}$/.test(image.imageBase64)
 )return '';

 return 'data:'+image.mimeType+
  ';base64,'+image.imageBase64;

}

function useOwnerHeaderImages(
 scope:string,
 id:string,
 version:string|null,
 revision:number
):OwnerHeaderImages{

 const [refresh,setRefresh]=useState(0);

 const key=JSON.stringify([
  scope,id,version,revision,refresh
 ]);

 const [state,setState]=useState<{
  key:string;
  images:OwnerHeaderImages;
 }>();

 useEffect(()=>{

  function changed(event:Event){

   const detail=(event as CustomEvent).detail;

   if(detail?.organizationId===id){
    setRefresh(n=>n+1);
   }

  }

  window.addEventListener(
   'cc-organization-branding-changed',
   changed
  );

  return()=>window.removeEventListener(
   'cc-organization-branding-changed',
   changed
  );

 },[id]);

 useEffect(()=>{

  if(!organizationOwnerBrandingAvailable||!version)return;

  const controller=new AbortController();

  async function load(){

   const images:OwnerHeaderImages={
    logo:'',
    cover:''
   };

   for(const slot of ['logo','cover'] as const){

    if(controller.signal.aborted)return;

    try{

     const raw=await request(
      '/me/organizations/'+id+'/branding/'+slot,
      scope,
      'GET',
      undefined,
      controller.signal
     );

     images[slot]=parseOwnerHeaderImage(raw,slot);

    }catch{

     // Keep the default image when unavailable.
     // Never bypass private media authorization.

    }

   }

   if(!controller.signal.aborted){
    setState({key,images});
   }

  }

  void load();

  return()=>controller.abort();

 },[key,scope,id,version]);

 return state?.key===key
  ?state.images
  :{logo:'',cover:''};

}

function Loading(){

  return <div
    className="ccorg-hub-panel"
    role="status">

    Đang tải dữ liệu...

  </div>;

}

function Failure({
  message,
  retry
}:{
  message:string;
  retry:()=>void;
}){

  return <div
    className="ccorg-hub-panel"
    role="alert">

    <p>{message}</p>

    <button
      type="button"
      className="ccw-button ccw-outline"
      onClick={retry}>

      Thử lại

    </button>

  </div>;

}

function Overview({
  scope,
  id,
  revision
}:{
  scope:string;
  id:string;
  revision:number;
}){

  const result=useRead<OrganizationSummary>(

    JSON.stringify([
      scope,
      id,
      revision,
      'summary'
    ]),

    signal=>organizationApi.summary(
      scope,
      id,
      signal
    )

  );

  if(!result||'error'in result){
    return null;
  }

  const {
    campaigns,
    members
  }=result.data;

  const figures=[

    {
      label:'Chiến dịch',
      value:campaigns.total
    },

    {
      label:'Đang hoạt động',
      value:campaigns.byStatus.ACTIVE
    },

    {
      label:'Thành viên',
      value:members.byStatus.ACTIVE
    }

  ];

  return <div className="ccorg-hub-stats">

    {figures.map(item=>

      <div key={item.label}>

        <strong>

          {item.value.toLocaleString('vi-VN')}

        </strong>

        <small>{item.label}</small>

      </div>

    )}

  </div>;

}

function Members({
  scope,
  id
}:{
  scope:string;
  id:string;
}){

  const [revision,refresh]=useState(0);

  const result=useRead<OwnMembership>(

    JSON.stringify([
      scope,
      id,
      revision,
      'membership'
    ]),

    signal=>organizationMembershipApi.detail(
      scope,
      id,
      signal
    )

  );

  if(!result)return <Loading/>;

  if('error'in result){

    return <Failure
      message={result.error}
      retry={()=>refresh(n=>n+1)}
    />;

  }

  if(!canViewManaged(result.data)){

    return <section className="ccorg-hub-panel">

      <h2>Thành viên</h2>

      <p>
        Bạn không có quyền quản lý thành viên
        của tổ chức này.
      </p>

    </section>;

  }

  return <ManagedMembers
    key={id}
    scope={scope}
    orgId={id}
    viewer={result.data}
  />;

}

export default function OrganizationManagementCenter({

  scope,

  id,

  canSubmit,

  back,

  renderSettings, mode="organization"

}:{

  scope:string;

  id:string;

  canSubmit:boolean;

  back:()=>void;

  renderSettings:(back:()=>void)=>ReactNode;
  mode?:'organization'|'campaigns';

}){

  const [tab,setTab]=
    useState<Tab|null>(null);

  const [revision,refresh]=useState(0);

  const result=useRead<OrganizationProfile>(

    JSON.stringify([
      scope,
      id,
      revision,
      'profile'
    ]),

    signal=>organizationApi.detail(
      scope,
      id,
      signal
    )

  );

  const ownerImages=useOwnerHeaderImages(
    scope,
    id,
    canSubmit&&result&&'data' in result&&
      ['PENDING','APPROVED','REJECTED'].includes(result.data.status)
      ?result.data.updatedAt
      :null,
    revision
  );

  function changeTab(next:Tab){

    setTab(next);

    refresh(n=>n+1);

  }

  if(!result){

    return <>

      <button
        type="button"
        className="ccw-button ccw-outline"
        onClick={back}>

        Quay lại

      </button>

      <Loading/>

    </>;

  }

  if('error'in result){

    return <>

      <button
        type="button"
        className="ccw-button ccw-outline"
        onClick={back}>

        Quay lại

      </button>

      <Failure
        message={result.error}
        retry={()=>refresh(n=>n+1)}
      />

    </>;

  }

  const org=result.data;

  // ORG-008.1
  const activeTab=tab??(
    org.status==='PENDING'
      ?'settings'
      :'overview'
  );

  // ORG-SIMPLE.04.3
  // Independent campaign management workspace.

  if(mode==='campaigns'){

    return <section
      className="ccorg-hub ccorg-campaign-workspace">

      <CampaignList

        compact

        key={id}

        scope={scope}

        org={org}

        canSubmit={canSubmit}

        back={back}

      />

    </section>;

  }

  return <div className="ccorg-hub">

    <div className="ccorg-hub-top">

      <button
        type="button"
        className="ccorg-hub-back"
        onClick={back}>

        ← Tổ chức của tôi

      </button>

      <span>Quản lý tổ chức</span>

    </div>

    <section className="ccorg-hub-header">

      <div
       className="ccorg-hub-cover"
       style={{
        position:'relative',
        overflow:'hidden'
       }}
      >

       {ownerImages.cover?

        <img
         src={ownerImages.cover}
         alt="Ảnh bìa tổ chức"
         style={{
          position:'absolute',
          inset:0,
          width:'100%',
          height:'100%',
          objectFit:'cover'
         }}
        />

        :

        <div className="ccorg-hub-pattern"/>

       }

      </div>

      <div className="ccorg-hub-identity">

        <div
        className="ccorg-hub-avatar"
        style={{overflow:'hidden',padding:0}}
       >

        {ownerImages.logo?

         <img
          src={ownerImages.logo}
          alt="Ảnh đại diện tổ chức"
          style={{
           width:'100%',
           height:'100%',
           display:'block',
           objectFit:'cover'
          }}
         />

         :

         org.name.trim()
          .slice(0,2)
          .toLocaleUpperCase('vi')

        }

       </div>

        <div className="ccorg-hub-name">

          <h1>{org.name}</h1>

          <span
            className="cco-status"
            data-status={org.status}>

            {organizationStatusLabels[org.status]}

          </span>

        </div>

      </div>

      {/* FIX-ORG-009-DESCRIPTION */}

{org.description&&

 <details style={{
  margin:'12px 20px',
  padding:'12px 16px',
  border:'1px solid #dce5df',
  borderRadius:10
 }}>

  <summary style={{
   cursor:'pointer',
   fontWeight:600,
   fontSize:14
  }}>

   Xem giới thiệu tổ chức

  </summary>

  <p className="ccorg-hub-description"
   style={{
    whiteSpace:'pre-wrap',
    overflowWrap:'anywhere',
    lineHeight:1.7,
    marginTop:12
   }}
  >

   {org.description}

  </p>

 </details>

}

      <Overview
        scope={scope}
        id={id}
        revision={revision}
      />

      <nav
        className="ccorg-hub-tabs"
        aria-label="Quản lý tổ chức">

        {tabs.map(item=>

          <button
            type="button"
            key={item.id}
            aria-pressed={activeTab===item.id}
            onClick={()=>changeTab(item.id)}>

            {item.label}

          </button>

        )}

      </nav>

    </section>

    <div className="ccorg-hub-content">

      {activeTab==='overview'&&

        <OrganizationOverview
          key={id}
          scope={scope}
          org={org}
          back={()=>changeTab('overview')}
        />

      }

      {activeTab==='resources'&&

        <OrganizationResources
          key={id}
          scope={scope}
          org={org}
          back={()=>changeTab('overview')}
        />

      }


      {/* ORG-UI.03.3 - Organization archive */}

      {activeTab==='settings'&&org.status==='APPROVED'&&

        <section className="cco-panel">

          <ArchiveAction
            key={org.id+':'+org.updatedAt}
            label="Xóa tổ chức khỏi công khai"
            description="Lưu trữ tổ chức và hủy chiến dịch chưa hoạt động đủ điều kiện. Giữ lại hồ sơ và lịch sử."
            run={async signal=>{

              const result=await archiveRequest(

                '/me/organizations/'+
                  org.id+'/archive-unused',

                scope,

                'POST',

                {
                  expectedUpdatedAt:org.updatedAt
                },

                signal

              );

              if(
                !result||
                typeof result!=='object'||
                !('organizationId'in result)||
                result.organizationId!==org.id||
                !('status'in result)||
                result.status!=='ARCHIVED'
              ){

                throw Error(
                  'Chưa xác nhận lưu trữ.'
                );

              }

            }}
            reload={back}
          />

        </section>

      }

      {org.status==='ARCHIVED'&&

        <section className="cco-panel">

          <strong>Tổ chức đã lưu trữ</strong>

          <p>
            Lịch sử được giữ lại.
            Không thể tạo chiến dịch mới.
          </p>

        </section>

      }

      

      {activeTab==='members'&&

        <Members
          key={id}
          scope={scope}
          id={id}
        />

      }

      {activeTab==='reports'&&

        <CampaignReports
          key={id}
          scope={scope}
          org={org}
          back={back}
        />

      }

      {activeTab==='settings'&&

        <>

          {renderSettings(
            ()=>changeTab('overview')
          )}

          {/* ORG-UI.03.1 - Organization deletion */}

          {org.status==='PENDING'&&

            <section className="cco-panel">

              <h2>Quản lý tổ chức</h2>

              <ManagementAction
                key={org.id+':'+org.updatedAt}
                label="Xóa tổ chức nháp"
                description="Chỉ xóa được tổ chức chưa gửi xác minh, chưa có chiến dịch hoặc thành viên khác. Thao tác không thể hoàn tác."
                run={async signal=>{

                  const result=await request(
                    '/me/organizations/'+
                    org.id+'/delete-draft',
                    scope,
                    'POST',
                    {
                      expectedUpdatedAt:
                        org.updatedAt
                    },
                    signal
                  );

                  if(
                    !result||
                    typeof result!=='object'||
                    !('deleted'in result)||
                    result.deleted!==true||
                    !('organizationId'in result)||
                    result.organizationId!==org.id
                  ){

                    throw Error(
                      'Chưa xác nhận kết quả xóa.'
                    );

                  }

                }}
                reload={back}
              />

            </section>

          }

        </>

      }

    </div>

  </div>;

}
