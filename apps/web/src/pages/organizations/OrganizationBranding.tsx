import {useEffect,useRef,useState} from 'react';
import {request,isId} from '../../features/community/workspace-api';
import {groupMediaApi} from '../../features/groups/group-media-api';
import {organizationOwnerBrandingUnavailable,useOrganizationOwnerBranding} from '../../features/organizations/organization-branding-capability';
import './organization-branding.css';

type Slot='logo'|'cover';
type ImageData={mediaId:string|null;src:string|null};

const slots=['logo','cover'] as const;

function parseImage(value:unknown,slot:Slot):ImageData{
  if(!value||typeof value!=='object'){
    throw new Error('Invalid media response');
  }

  const v=value as Record<string,unknown>;

  if(v.mediaId===null)return {mediaId:null,src:null};

  const max=(slot==='logo'?2:5)*1024*1024;

  if(!isId(v.mediaId)||
    (v.mimeType!=='image/jpeg'&&v.mimeType!=='image/png')||
    typeof v.imageBase64!=='string'||
    !v.imageBase64.length||
    v.imageBase64.length>4*Math.ceil(max/3)||
    v.imageBase64.length%4!==0||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(v.imageBase64)){
    throw new Error('Invalid media response');
  }

  return {
    mediaId:v.mediaId,
    src:`data:${v.mimeType};base64,${v.imageBase64}`,
  };
}

export default function OrganizationBranding({
  scope,id,name,updatedAt,onChanged,localPublished=false
}:{
  scope:string;
  id:string;
  name:string;
  updatedAt:string;
  onChanged:()=>void;
  localPublished?:boolean;
}){
  const branding=useOrganizationOwnerBranding(!localPublished||import.meta.env.DEV?scope:null);
  const [loaded,setLoaded]=useState<{key:string;images:Record<Slot,ImageData>}>();
  const key=JSON.stringify([scope,id,updatedAt]);
  const images=branding.read&&loaded?.key===key?loaded.images:undefined;
  const [busy,setBusy]=useState<Slot|null>(null);
  const [error,setError]=useState('');
  const [uncertain,setUncertain]=useState(false);
  const active=useRef<AbortController|null>(null);

  const path=(slot:Slot)=>
    '/me/organizations/'+id+'/branding/'+slot;

  useEffect(()=>{
    if(!branding.read)return;
    const controller=new AbortController();

    async function load(){
      // Read sequentially to avoid competing with upload limits.
      const logo=parseImage(
        await request(path('logo'),scope,'GET',
          undefined,controller.signal),'logo'
      );

      const cover=parseImage(
        await request(path('cover'),scope,'GET',
          undefined,controller.signal),'cover'
      );

      if(!controller.signal.aborted)setLoaded({key,images:{logo,cover}});
    }

    void load().catch(()=>{
      if(!controller.signal.aborted){
        setError('Không thể tải hình ảnh tổ chức.');
      }
    });

    return()=>controller.abort();
  },[scope,id,key,branding.read]);

  useEffect(()=>()=>active.current?.abort(),[]);

  async function change(slot:Slot,file:File|null){
    if(!branding.write||active.current||uncertain||!images)return;

    if(file===null&&!window.confirm('Gỡ hình ảnh này?')){
      return;
    }

    const controller=new AbortController();
    active.current=controller;
    setBusy(slot);
    setError('');

    try{
      let mediaId:string|null=null;

      if(file){
        const kind=slot==='logo'?'avatar':'cover';

        const prepared=await groupMediaApi.prepare(
          scope,kind,file,undefined,controller.signal
        );

        mediaId=await groupMediaApi.upload(
          scope,kind,prepared,controller.signal
        );
      }

      const result=await request(
        path(slot),scope,'PATCH',
        {mediaId,expectedUpdatedAt:updatedAt},
        controller.signal
      ) as {mediaId?:unknown};

      if(!result||result.mediaId!==mediaId){
        throw new Error('Unexpected branding response');
      }

      if(!controller.signal.aborted)onChanged();

    }catch{
      if(!controller.signal.aborted){
        setError('Chưa xác nhận được thay đổi. Hãy tải lại hồ sơ.');
        setUncertain(true);
      }
    }finally{
      if(active.current===controller){
        active.current=null;

        if(!controller.signal.aborted)setBusy(null);
      }
    }
  }

  if(!branding.read){
    return <section className="cco-panel org-branding">
      <h2>Hình ảnh tổ chức</h2>
      <p role="status">{branding.loading?'Đang kiểm tra khả năng tải ảnh.':organizationOwnerBrandingUnavailable}</p>
    </section>;
  }

  return <section className="cco-panel org-branding">
    <div className="org-branding-heading">
      <h2>Hình ảnh tổ chức</h2>
      <small>{localPublished?'Ảnh có thể hiển thị công khai tại Local.':'Hình ảnh hồ sơ riêng tư'}</small>
    </div>

    <div className="org-branding-cover">
      {images?.cover.src
        ?<img src={images.cover.src} alt="Ảnh bìa tổ chức"/>
        :<span>COMMUNITY CONNECT</span>}
    </div>

    <div className="org-branding-identity">
      <div className="org-branding-logo">
        {images?.logo.src
          ?<img src={images.logo.src} alt="Logo tổ chức"/>
          :name.slice(0,1).toLocaleUpperCase('vi')}
      </div>
      <h3>{name}</h3>
    </div>

    {!branding.write&&<p role="status">Hiện chỉ có thể xem hình ảnh đã lưu.</p>}

    {slots.map(slot=><div key={slot}
      className="org-branding-actions">

      <div>
        <strong>
          {slot==='logo'?'Logo tổ chức':'Ảnh bìa'}
        </strong>
        <small>
          JPEG/PNG · Tối đa {slot==='logo'?2:5} MiB
        </small>
      </div>

      <label className="org-branding-upload">
        {busy===slot?'Đang xử lý...':'Chọn ảnh'}
        <input type="file"
          accept="image/jpeg,image/png"
          disabled={!branding.write||!!busy||uncertain||!images}
          onChange={event=>{
            const file=event.target.files?.[0];
            event.target.value='';
            if(file)void change(slot,file);
          }}
        />
      </label>

      {branding.write&&images?.[slot].mediaId&&
        <button type="button"
          disabled={!!busy||uncertain}
          className="ccw-button ccw-outline"
          onClick={()=>void change(slot,null)}>
          Gỡ ảnh
        </button>}
    </div>)}

    {error&&<p role="alert">{error}</p>}

    {error&&
      <button type="button"
        className="ccw-button ccw-outline"
        onClick={onChanged}>
        Tải lại hồ sơ
      </button>}

    <small>
      {localPublished
        ?'Ảnh của tổ chức thử nghiệm đã duyệt sẽ hiển thị công khai tại Local. Chỉ chọn ảnh bạn có quyền công khai.'
        :'Chỉ dùng logo hoặc ảnh bìa của tổ chức. Nộp giấy tờ qua form xác minh.'}
    </small>
  </section>;
}
