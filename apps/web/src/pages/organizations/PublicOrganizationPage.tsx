import {DirectoryPager} from './OrganizationMarketplaceNav';
import OrganizationBranding from './OrganizationBranding';
import {organizationOwnerBrandingAvailable} from '../../features/organizations/organization-branding-capability';
import type {OrganizationProfile as EditableOrganizationProfile}
 from '../../features/organizations/organization-api.types';
import {getApiErrorMessage as organizationEditError}
 from '../../services/api-error';
import {useRef as useOrganizationEditRef} from 'react';
import type {FormEvent as OrganizationEditEvent} from 'react';

// FIX-ORG-011

import {DemoDonationScope} from './CampaignDemoDonation';
// ORG-SIMPLE.04.3
import OrganizationManagementCenter from './OrganizationManagementCenter';
// ORG-SIMPLE.03.2

import OrganizationOwnerTools from './OrganizationOwnerTools';

import {
  organizationApi as organizationOwnerApi
} from '../../features/organizations/organization-api';

import OrganizationActionMenu from './OrganizationActionMenu';
import {CampaignDirectory,CampaignTile,CampaignDetailView,validCampaign} from './CampaignPublicView';
import {uniqueById} from '../../features/organizations/directory-items';
// ORG-SIMPLE.01-FIX
// ORG-FIX.02
// ORG-FIX.01
import {useEffect,useState,type ReactNode} from 'react';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {isId,request} from '../../features/community/workspace-api';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import OrganizationFollow from './OrganizationFollow';

import './organization-public-v2.css';

type DirectoryItem={
  id:string;
  name:string;
  description?:string|null;
  areaId?:string|null;isTest?:boolean;hasLogo?:boolean;hasCover?:boolean;
};

type Campaign=DirectoryItem&{
  organizationId:string;
  organizationName?:string;categoryName?:string|null;
  startsAt:string;
  endsAt:string;
};

type PublicOrganization=DirectoryItem&{
  description?:string|null;
  createdAt?:string;
  campaigns:Campaign[];
};

function isDirectoryItem(value:unknown):value is DirectoryItem{
  if(!value||typeof value!=='object')return false;
  const item=value as Record<string,unknown>;
  return isId(item.id)&&typeof item.name==='string';
}

const date=(value:string)=>
  new Date(value).toLocaleDateString('vi-VN');

const remaining=(value:string)=>
  Math.max(0,Math.ceil(
    (Date.parse(value)-Date.now())/86400000
  ));

function Mark({name}:{name:string}){
  return <span className="orgv2-mark">
    {name.slice(0,1).toLocaleUpperCase('vi')}
  </span>;
}

export function OrganizationImage({
  id,slot,scope,available,fallback,ownerPreview=false
}:{
  id:string;
  slot:'logo'|'cover';
  scope:string|null;
  available?:boolean;
  ownerPreview?:boolean;
  fallback:ReactNode;
}){
  const [image,setImage]=useState<{
    key:string;
    src:string;
  }>();

  // FIX-ORG-012

  const [revision,refreshImage]=useState(0);

  const previewAllowed=Boolean(
    ownerPreview&&scope&&organizationOwnerBrandingAvailable
  );

  useEffect(()=>{

    if(!previewAllowed)return;

    function refresh(event:Event){

      const detail=(event as CustomEvent).detail;

      if(detail?.organizationId===id){

        refreshImage(n=>n+1);

      }

    }

    window.addEventListener(
      'cc-organization-branding-changed',
      refresh
    );

    return()=>window.removeEventListener(
      'cc-organization-branding-changed',
      refresh
    );

  },[id,previewAllowed]);

  const key=JSON.stringify([
    id,
    slot,
    scope,
    available,
    previewAllowed,
    revision
  ]);

  useEffect(()=>{
    if(!available&&!previewAllowed)return;

    const controller=new AbortController();

    async function loadImage(){

      if(previewAllowed&&scope){

        try{

          const privateImage=await request(

            '/me/organizations/'+id+'/branding/'+slot,

            scope,

            'GET',

            undefined,

            controller.signal

          );

          if(
            privateImage&&
            typeof privateImage==='object'&&
            'mediaId' in privateImage&&
            privateImage.mediaId!==null
          ){

            return privateImage;

          }

        }catch{

          // Owner preview unavailable.
          // Do not bypass backend authorization.

        }

      }

      if(controller.signal.aborted||!available){

        return null;

      }

      return request(

        '/public/organizations/'+id+'/branding/'+slot,

        scope,

        'GET',

        undefined,

        controller.signal

      );

    }

    void loadImage().then(value=>{
      const v=value as Record<string,unknown>;
      const max=(slot==='logo'?2:5)*1024*1024;

      if(!v||
        !isId(v.mediaId)||
        (v.mimeType!=='image/jpeg'&&v.mimeType!=='image/png')||
        typeof v.imageBase64!=='string'||
        !v.imageBase64.length||
        v.imageBase64.length>4*Math.ceil(max/3)||
        v.imageBase64.length%4!==0||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(v.imageBase64)){
        return;
      }

      if(!controller.signal.aborted){
        setImage({
          key,
          src:`data:${v.mimeType};base64,${v.imageBase64}`
        });
      }
    }).catch(()=>{
      if(!controller.signal.aborted)setImage(undefined);
    });

    return()=>controller.abort();
  },[key,id,slot,scope,available,previewAllowed]);

  if((!available&&!previewAllowed)||image?.key!==key){
    return <>{fallback}</>;
  }

  return <img
    src={image.src}
    alt={slot==='logo'?'Logo tổ chức':'Ảnh bìa tổ chức'}
    loading="lazy"
    onError={()=>setImage(undefined)}
    style={slot==='logo'?{
      width:76,
      height:76,
      borderRadius:'50%',
      objectFit:'cover',
      background:'#fff',
      flexShrink:0
    }:{
      width:'100%',
      height:'100%',
      objectFit:'cover',
      display:'block'
    }}
  />;
}

function CampaignCard({item,scope=null}:{item:Campaign;scope?:string|null}){
  return <CampaignTile
    item={item}
    days={remaining(item.endsAt)}
    scope={scope}
  />;
}
export function OrganizationDiscovery(
  {scope,fixedKind}:{
  scope:string|null;
  fixedKind?:'organizations'|'campaigns';
}
){
  const [kind,setKind]=useState<
    'organizations'|'campaigns'
  >(fixedKind??'organizations');

  const [search,setSearch]=useState('');
  const [query,setQuery]=useState('');
  const [revision,refresh]=useState(0);
  const [cursors,setCursors]=useState<(string|null)[]>([null]);
  const cursor=cursors[cursors.length-1];

  const [state,setState]=useState<{
    key:string;
    items?:DirectoryItem[];
    nextCursor?:string|null;
    failed?:boolean;
  }>();

  const key=JSON.stringify([kind,query,scope,revision,cursor]);

  useEffect(()=>{
    const controller=new AbortController();
    const params=new URLSearchParams();

    if(query)params.set('q',query);
    if(cursor)params.set('cursor',cursor);

    void request(
      '/public/'+kind+'?'+params.toString(),
      scope,'GET',undefined,controller.signal
    ).then(value=>{
      const result=value as {items?:unknown[];nextCursor?:unknown};

      if(!Array.isArray(result?.items)){
        throw new Error('Invalid directory response');
      }

      if(!controller.signal.aborted){
        setState({
          key,
          nextCursor:typeof result.nextCursor==='string'&&isId(result.nextCursor)?result.nextCursor:null,
          items:uniqueById<DirectoryItem>(kind==='campaigns'
            ?result.items.filter(validCampaign)
            :result.items.filter(isDirectoryItem))
        });
      }
    }).catch(()=>{
      if(!controller.signal.aborted){
        setState({key,failed:true});
      }
    });

    return()=>controller.abort();
  },[key,kind,query,scope,cursor]);

  const current=state?.key===key?state:undefined;

  return <div className="orgv2 ccorg-v2-directory">
    

    {!fixedKind&&(<div className="orgv2-tabs">
      <button type="button"
        aria-pressed={kind==='organizations'}
        onClick={()=>{setKind('organizations');setCursors([null]);}}>
        Tổ chức
      </button>
      <button type="button"
        aria-pressed={kind==='campaigns'}
        onClick={()=>{setKind('campaigns');setCursors([null]);}}>
        Chiến dịch
      </button>
    </div>)}

    <form className="orgv2-search"
      onSubmit={event=>{
        event.preventDefault();
        setQuery(search.trim());
        setCursors([null]);
      }}>
      <input
        aria-label="Tìm kiếm"
        placeholder={kind==='organizations'
          ?'Tìm kiếm tổ chức...'
          :'Tìm kiếm chiến dịch...'}
        maxLength={100}
        value={search}
        onChange={event=>setSearch(event.target.value)}
      />
      <button type="submit"
        className="orgv2-primary">Tìm kiếm</button>
    </form>

    {!current?<p role="status">Đang tải dữ liệu...</p>
      :current.failed?<div className="orgv2-panel">
        <p>Chưa thể tải danh sách công khai.</p>
        <button type="button"
          className="orgv2-primary"
          onClick={()=>refresh(value=>value+1)}>
          Thử lại
        </button>
      </div>
      :!current.items?.length?<div className="orgv2-panel">
        Chưa có kết quả phù hợp.
      </div>
      :<div className="orgv2-grid">
        {current.items.map(item=>
          kind==='campaigns'
            ?<CampaignCard key={item.id}
                item={item as Campaign} scope={scope}/>
            :<a key={item.id}
                className="orgv2-card orgv2-organization-card"
                href={'/organizations/'+item.id}>
              <div className="orgv2-card-art">
                <div className="orgv2-card-cover">
                  <OrganizationImage
                    id={item.id}
                    slot="cover"
                    scope={scope}
                    available={item.hasCover}
                    fallback={null}
                  />
                </div>
                
                <OrganizationImage
                  id={item.id}
                  slot="logo"
                  scope={scope}
                  available={item.hasLogo}
                  fallback={<Mark name={item.name}/>}
                />
              </div>
              <div className="orgv2-card-body">
                <span className="orgv2-status">
                  {item.isTest?'Đã phê duyệt (Development)':'Đã xác minh'}
                </span>
                <h3>{item.name}</h3>
                {item.description?.trim()&&<p className="ccorg-v2-description">{item.description}</p>}
                <strong>Xem tổ chức →</strong>
              </div>
            </a>
        )}
      </div>
    }
    {current&&!current.failed&&(cursors.length>1||current.nextCursor)&&<DirectoryPager page={cursors.length} previous={cursors.length>1} next={current.nextCursor} onPrevious={()=>setCursors(old=>old.length>1?old.slice(0,-1):old)} onNext={next=>setCursors(old=>[...old,next])}/>}
  </div>;
}


function DirectOrganizationEditor({
 scope,
 id,
 onClose
}:{
 scope:string;
 id:string;
 onClose:()=>void;
}){

 const [profile,setProfile]=
  useState<EditableOrganizationProfile>();

 const [description,setDescription]=useState('');
 const [revision,refresh]=useState(0);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [uncertain,setUncertain]=useState(false);

 const active=
  useOrganizationEditRef<AbortController|null>(null);

 useEffect(()=>{

  const controller=new AbortController();

  setProfile(undefined);
  setError('');
  setUncertain(false);

  void request(

   '/me/organizations/'+id+'/presentation',

   scope,
   'GET',
   undefined,
   controller.signal

  ).then(raw=>{

   const data=raw as EditableOrganizationProfile;

   if(
    !data||
    data.id!==id||
    data.status!=='APPROVED'||
    typeof data.name!=='string'||
    !Number.isFinite(Date.parse(data.updatedAt))
   ){

    throw new Error('Invalid organization profile');

   }

   if(!controller.signal.aborted){

    setProfile(data);
    setDescription(data.description??'');

   }

  }).catch(e=>{

   if(!controller.signal.aborted){

    setError(organizationEditError(e));

   }

  });

  return()=>controller.abort();

 },[scope,id,revision]);

 useEffect(()=>{

  return()=>active.current?.abort();

 },[]);

 async function save(
  e:OrganizationEditEvent<HTMLFormElement>
 ){

  e.preventDefault();

  if(
   !profile||
   busy||
   uncertain||
   active.current||
   description.trim().length>4000||
   description.trim()===(profile.description??'').trim()
  )return;

  const c=new AbortController();

  active.current=c;

  setBusy(true);
  setError('');
  setNotice('');

  try{

   const raw=await request(

    '/me/organizations/'+id+'/presentation',

    scope,
    'PATCH',

    {
     name:profile.name,
     description:description.trim(),
     expectedUpdatedAt:profile.updatedAt
    },

    c.signal

   );

   const saved=raw as EditableOrganizationProfile;

   if(
    !saved||
    saved.id!==id||
    saved.status!=='APPROVED'||
    saved.name!==profile.name||
    saved.description!==description.trim()||
    !Number.isFinite(Date.parse(saved.updatedAt))||
    Date.parse(saved.updatedAt)<=Date.parse(profile.updatedAt)
   ){

    throw new Error('Invalid save response');

   }

   if(!c.signal.aborted){

    setProfile(saved);
    setDescription(saved.description??'');
    setNotice('Đã lưu thông tin giới thiệu.');

   }

  }catch(e){

   if(!c.signal.aborted){

    setError(organizationEditError(e));
    setUncertain(true);

   }

  }finally{

   if(active.current===c){

    active.current=null;

    if(!c.signal.aborted)setBusy(false);

   }

  }

 }

 const fieldStyle={

  display:'block',
  width:'100%',
  boxSizing:'border-box' as const,
  border:'1px solid #d4e2d9',
  borderRadius:10,
  padding:'12px 14px',
  background:'var(--surface,#fff)',
  color:'inherit',
  font:'inherit'

 };

 return <section
  className="orgv2-panel"
  style={{
   marginTop:16,
   padding:24,
   borderRadius:14
  }}
 >

  <header style={{
   display:'flex',
   justifyContent:'space-between',
   alignItems:'center',
   gap:12,
   marginBottom:20
  }}>

   <div>

    <h2 style={{margin:'0 0 5px'}}>

     Chỉnh sửa hồ sơ tổ chức

    </h2>

    <small>

     Quản lý ảnh nhận diện và giới thiệu

    </small>

   </div>

   <button
    type="button"
    className="ccw-button ccw-outline"
    disabled={busy}
    onClick={onClose}
   >

    Đóng

   </button>

  </header>

  {!profile&&!error&&

   <p role="status">

    Đang tải hồ sơ...

   </p>

  }

  {error&&

   <div role="alert"
    style={{
     border:'1px solid #e2bcbc',
     padding:14,
     borderRadius:10,
     marginBottom:16
    }}
   >

    <p>{error}</p>

    <button
     type="button"
     className="ccw-button ccw-outline"
     disabled={busy}
     onClick={()=>refresh(n=>n+1)}
    >

     Tải lại hồ sơ

    </button>

   </div>

  }

  {profile&&<>

   <section style={{
    border:'1px solid #dce6df',
    padding:18,
    borderRadius:12,
    marginBottom:22
   }}>

    <h3>Ảnh đại diện và ảnh bìa</h3>

    <OrganizationBranding

     key={profile.updatedAt}

     scope={scope}

     id={profile.id}

     name={profile.name}

     updatedAt={profile.updatedAt}

     onChanged={()=>{
      window.dispatchEvent(

        new CustomEvent(
          'cc-organization-branding-changed',
          {
            detail:{
              organizationId:id
            }
          }
        )

      );


      setNotice(
       'Đã cập nhật yêu cầu thay đổi hình ảnh. '+
       'Ảnh công khai phụ thuộc vào trạng thái kiểm duyệt.'
      );

      refresh(n=>n+1);

     }}

    />

   </section>

   <form
    onSubmit={save}
    style={{
     display:'grid',
     gap:16
    }}
   >

    <h3 style={{margin:0}}>

     Thông tin giới thiệu

    </h3>

    <label style={{display:'grid',gap:8}}>

     <strong>Tên tổ chức</strong>

     <input
      readOnly
      value={profile.name}
      style={fieldStyle}
     />

     <small>

      Tên đã xác minh cần được xét duyệt lại
      nếu muốn thay đổi.

     </small>

    </label>

    <label style={{display:'grid',gap:8}}>

     <strong>Giới thiệu tổ chức</strong>

     <textarea
      rows={8}
      maxLength={4000}
      value={description}
      disabled={busy||uncertain}
      onChange={e=>setDescription(e.target.value)}
      style={{
       ...fieldStyle,
       lineHeight:1.7,
       resize:'vertical'
      }}
     />

    </label>

    <small>

     {description.length}/4000 ký tự.
     Chỉ sử dụng thông tin công khai của tổ chức.

    </small>

    <div style={{
     display:'flex',
     justifyContent:'flex-end',
     flexWrap:'wrap',
     gap:10
    }}>

     <button
      type="button"
      className="ccw-button ccw-outline"
      disabled={busy}
      onClick={()=>refresh(n=>n+1)}
     >

      Tải lại

     </button>

     <button
      type="submit"
      className="ccw-button ccw-primary"
      disabled={
       busy||
       uncertain||
       description.trim()===(profile.description??'').trim()
      }
     >

      {busy?'Đang lưu...':'Lưu thông tin'}

     </button>

    </div>

   </form>

  </>}

  {notice&&

   <p role="status"
    style={{
     marginTop:16,
     color:'#16654c'
    }}
   >

    {notice}

   </p>

  }

 </section>;

}

function OrganizationProfile(
  {data,scope,canSubmit}:{
  data:PublicOrganization;
  scope:string|null;
  canSubmit:boolean;
}
){
  const [tab,setTab]=useState<
    'activity'|'campaigns'|'photos'|'about'|'manage'|'manageCampaigns'
  >('activity');

  const ownerKey=JSON.stringify([
    scope,data.id
  ]);

  const [authorizedOwner,setAuthorizedOwner]=
    useState<string|null>(null);

  const canManage=
    authorizedOwner===ownerKey;

  useEffect(()=>{

    setAuthorizedOwner(null);

    if(!scope)return;

    const controller=new AbortController();

    void organizationOwnerApi.detail(
      scope,
      data.id,
      controller.signal
    ).then(org=>{

      if(
        !controller.signal.aborted&&
        org.id===data.id&&
        org.status==='APPROVED'
      ){
        setAuthorizedOwner(ownerKey);
      }

    }).catch(()=>{

      if(!controller.signal.aborted){
        setAuthorizedOwner(null);
      }

    });

    return()=>controller.abort();

  },[scope,data.id,ownerKey]);

  const [shareOpen,setShareOpen]=useState(false);

  const [editingOrganization,setEditingOrganization]=
    useState(false);
  const [shareNotice,setShareNotice]=useState('');

  const shareUrl=new URL(
    '/organizations/'+data.id,
    window.location.origin
  ).href;

  const tabs=[
    ['activity','Tổng quan'],
    ['campaigns','Chiến dịch'],
    ['photos','Hình ảnh'],
    ['about','Giới thiệu']
  ] as const;

  async function share(){
    setShareNotice('');

    if(typeof navigator.share==='function'){
      try{
        await navigator.share({
          title:data.name,
          url:shareUrl
        });
        return;
      }catch(error){
        if(error instanceof Error&&error.name==='AbortError'){
          return;
        }
      }
    }

    setShareOpen(true);
  }

  async function copyLink(){
    try{
      await navigator.clipboard.writeText(shareUrl);
      setShareNotice('Đã sao chép liên kết.');
    }catch{
      setShareNotice('Hãy chọn và sao chép liên kết bên dưới.');
    }
  }

  const about=<section className="orgv2-panel orgv5-about">
    <h2>Giới thiệu tổ chức</h2>

    <p className="orgv5-description">
      {data.description?.trim()||
        'Tổ chức chưa cập nhật nội dung giới thiệu công khai.'}
    </p>

    {data.createdAt&&
      <div className="orgv5-info-line">
        <span>Tham gia Community Connect</span>
        <strong>{date(data.createdAt)}</strong>
      </div>}

    <div className="orgv5-info-line">
      <span>Trạng thái</span>
      <strong>
        {data.isTest?'Đã phê duyệt (Development)':'Đã xác minh'}
      </strong>
    </div>
  </section>;

  const campaigns=<section className="orgv5-section">
    <div className="orgv5-section-heading">
      <h2>Chiến dịch của tổ chức</h2>
      <small>{data.campaigns.length} chiến dịch hiển thị</small>
      <a className="ccorg-v2-mine" href={'/campaigns?organizationId='+data.id}>Xem toàn bộ chiến dịch →</a>
    </div>

    {data.campaigns.length
      ?<div className="orgv2-grid">
        {data.campaigns.map(item=>
          <CampaignCard key={item.id} item={item} scope={scope}/>
        )}
      </div>
      :<div className="orgv2-panel orgv5-empty">
        <strong>Chưa có chiến dịch công khai</strong>
        <p>Các chiến dịch của tổ chức sẽ xuất hiện tại đây.</p>
      </div>}
  </section>;

  const photos=<section className="orgv2-panel">
    <h2>Hình ảnh tổ chức</h2>

    {!data.hasLogo&&!data.hasCover
      ?<div className="orgv5-empty">
        Tổ chức chưa có hình ảnh công khai.
      </div>
      :<div className="orgv5-gallery">
        {data.hasCover&&
          <figure>
            <div className="orgv5-photo">
              <OrganizationImage
                id={data.id}
                slot="cover"
                scope={scope}
                available={data.hasCover}
                fallback={<span>Ảnh chưa khả dụng</span>}
              />
            </div>
            <figcaption>Ảnh bìa tổ chức</figcaption>
          </figure>}

        {data.hasLogo&&
          <figure>
            <div className="orgv5-photo">
              <OrganizationImage
                id={data.id}
                slot="logo"
                scope={scope}
                available={data.hasLogo}
                fallback={<Mark name={data.name}/>}
              />
            </div>
            <figcaption>Logo tổ chức</figcaption>
          </figure>}
      </div>}
  </section>;

  return <div className="orgv2 orgv5-profile">
    <header className="orgv2-profile">
      <div className="orgv2-cover">
        <OrganizationImage
          id={data.id}
          slot="cover"
          scope={scope}
          available={data.hasCover}
          ownerPreview={
            canManage&&canSubmit&&
            import.meta.env.DEV&&!!data.isTest
          }
          fallback={<>
            <span>COMMUNITY CONNECT</span>
            <strong>Kết nối yêu thương</strong>
          </>}
        />
      </div>

      <div className="orgv2-identity">
        <OrganizationImage
          id={data.id}
          slot="logo"
          scope={scope}
          available={data.hasLogo}
          ownerPreview={
            canManage&&canSubmit&&
            import.meta.env.DEV&&!!data.isTest
          }
          fallback={<Mark name={data.name}/>}
        />

        <div>
          <h1>{data.name}</h1>

          <span className="orgv2-status">
            {data.isTest?'Đã phê duyệt (Development)':'Đã xác minh'}
          </span>

          <p>Tổ chức thiện nguyện</p>

          {canManage&&canSubmit&&
           import.meta.env.DEV&&data.isTest&&

            <small style={{
              display:'block',
              marginTop:6,
              opacity:.75
            }}>

              Xem trước hình ảnh dành cho chủ tổ chức

            </small>

          }
        </div>
      </div>

      <div className="orgv5-actions">
        {scope&&
          <OrganizationFollow
            key={data.id+':'+scope}
            id={data.id}
            scope={scope}
          />}
        <button
          type="button"
          className="orgv2-primary"
          onClick={()=>setTab('campaigns')}>
          Xem chiến dịch
        </button>

        
        {canManage&&canSubmit&&scope&&
         import.meta.env.DEV&&data.isTest&&

          <button
           type="button"
           className="orgv2-primary"
           aria-expanded={editingOrganization}
           onClick={()=>setEditingOrganization(v=>!v)}
          >

           {editingOrganization
            ?'Đóng chỉnh sửa'
            :'Chỉnh sửa hồ sơ'}

          </button>

        }

        <button
          type="button"
          className="orgv5-share"
          onClick={()=>void share()}>
          Chia sẻ
        </button>
      
        {scope&&

          <OrganizationActionMenu

            key={scope+':'+data.id}

            id={data.id}

            scope={scope}

          />

        }

</div>

      

      


      {shareOpen&&<div className="orgv5-share-panel">
        <label>
          Liên kết tổ chức
          <input
            readOnly
            value={shareUrl}
            onFocus={event=>event.currentTarget.select()}
          />
        </label>

        <button
          type="button"
          className="orgv2-primary"
          onClick={()=>void copyLink()}>
          Sao chép
        </button>

        <button
          type="button"
          className="orgv5-share"
          onClick={()=>setShareOpen(false)}>
          Đóng
        </button>

        {shareNotice&&
          <p role="status">{shareNotice}</p>}
      </div>}

      <nav className="orgv2-tabs"
        aria-label="Nội dung tổ chức">

        {tabs.map(([value,label])=>
          <button
            key={value}
            type="button"
            aria-pressed={tab===value}
            onClick={()=>setTab(value)}>
            {label}
          </button>
        )}
      
        {canManage&&

          <button
            type="button"
            aria-pressed={tab==='manage'}
            onClick={()=>setTab('manage')}>

            Quản lý tổ chức

          </button>

        }


        {canManage&&

          <button

            type="button"

            aria-pressed={tab==='manageCampaigns'}

            onClick={()=>setTab('manageCampaigns')}>

            Quản lý chiến dịch

          </button>

        }

</nav>
    </header>

    {editingOrganization&&
     canManage&&canSubmit&&scope&&
     import.meta.env.DEV&&data.isTest&&

      <DirectOrganizationEditor

       key={ownerKey}

       scope={scope}

       id={data.id}

       onClose={()=>setEditingOrganization(false)}

      />

    }

    <div className={
      'orgv2-profile-grid'+
      ((tab==='manage'||tab==='manageCampaigns')
        ?' org-management-mode'
        :'')
    }>
      <main className="orgv2-main">
        {tab==='activity'&&<>
          {about}
          {campaigns}
        </>}

        {tab==='campaigns'&&campaigns}
        {tab==='photos'&&photos}
        {tab==='about'&&about}

        {(tab==='manage'||tab==='manageCampaigns')&&

          <section className="org-management-page">

            {canManage&&scope?

              <div className="org-unified-management">

  <OrganizationManagementCenter

    key={ownerKey+':'+tab}

    mode={
      tab==='manageCampaigns'
        ?'campaigns'
        :'organization'
    }

    scope={scope}

    id={data.id}

    canSubmit={canSubmit}

    back={()=>setTab('activity')}

    renderSettings={()=>(
      <OrganizationOwnerTools
        id={data.id}
        scope={scope}
      />
    )}

  />

</div>

              :<p role="status">
                Không có quyền quản lý tổ chức.
              </p>

            }

          </section>

        }
      </main>

      <aside className="orgv2-sidebar">
        <section className="orgv2-panel">
          <h3>Tổng quan tổ chức</h3>

          <div className="orgv5-stat">
            <strong>{data.campaigns.length}</strong>
            <span>Chiến dịch đang hiển thị</span>
          </div>

          <div className="orgv5-stat">
            <strong>
              {Number(!!data.hasLogo)+Number(!!data.hasCover)}
            </strong>
            <span>Hình ảnh đại diện công khai</span>
          </div>
        </section>

        {data.isTest&&
          <section className="orgv2-panel orgv5-test-note">
            Hồ sơ dùng để kiểm thử nội bộ.
          </section>}
      </aside>
    </div>
  </div>;
}
function CampaignProfile({data}:{data:Campaign}){
  return <CampaignDetailView
    item={data}
    startLabel={date(data.startsAt)}
    endLabel={date(data.endsAt)}
  />;
}
function PublicProfile(
  {match,scope,canSubmit}:{
  match:RouteMatch;
  scope:string|null;
  canSubmit:boolean;
}
){
  const [result,setResult]=useState<
    PublicOrganization|Campaign
  >();
  const [error,setError]=useState(false);

  const campaign=match.id==='campaign';
  const id=match.params[
    campaign?'campaignId':'organizationId'
  ];

  useEffect(()=>{
    if(!isId(id)){
      setError(true);
      return;
    }

    const controller=new AbortController();

    void request(
      (campaign
        ?'/public/campaigns/'
        :'/public/organizations/')+id,
      scope,'GET',undefined,controller.signal
    ).then(value=>{
      if(controller.signal.aborted)return;
      if(campaign){
        if(!validCampaign(value)||value.id!==id)throw new Error('Invalid campaign');
        setResult(value);
      }else{
        if(!isDirectoryItem(value)||value.id!==id||!('campaigns' in value)||!Array.isArray(value.campaigns)){
          throw new Error('Invalid organization');
        }
        const campaigns=value.campaigns.filter(validCampaign).filter(item=>item.organizationId===id);
        setResult({...value,campaigns:uniqueById(campaigns)});
      }
    }).catch(()=>{
      if(!controller.signal.aborted)setError(true);
    });

    return()=>controller.abort();
  },[id,campaign,scope]);

  if(error)return <p className="orgv2-panel" role="alert">
    Hồ sơ chưa khả dụng công khai.
  </p>;

  if(!result)return <p role="status">
    Đang tải hồ sơ...
  </p>;

  return 'campaigns' in result
    ?<OrganizationProfile data={result} scope={scope} canSubmit={canSubmit}/>
    :<CampaignProfile data={result}/>;
}

export default function PublicOrganizationPage(
  {match,auth}:{match:RouteMatch;auth:AuthState}
){
  const scope=auth.status==='authenticated'
    ?auth.sessionId:null;

  if(match.id==='organizations'||match.id==='campaigns'){
    return <WorkspaceFrame match={match} auth={auth}>
      <div className="ccorg-v2-page">
        {match.id==='campaigns'
          ?<CampaignDirectory scope={scope}/>
          :<>
            <header className="org-simple-header"><h1>Tổ chức thiện nguyện</h1></header>
            <OrganizationDiscovery scope={scope} fixedKind="organizations"/>
          </>}
      </div>
    </WorkspaceFrame>;
  }

  return <WorkspaceFrame match={match} auth={auth}>
    <div className="ccorg-v2-page"><DemoDonationScope.Provider value={scope}><PublicProfile
      key={match.pathname+':'+(scope??auth.status)}
      match={match}
      scope={scope}
      canSubmit={
        auth.status==='authenticated'&&
        auth.permissions.includes('verification.submit')
      }
    /></DemoDonationScope.Provider></div>
  </WorkspaceFrame>;
}
