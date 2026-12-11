import {useEffect,useRef,useState} from 'react';
import {request,isId} from '../../features/community/workspace-api';
import {groupMediaApi} from '../../features/groups/group-media-api';
import {organizationOwnerBrandingAvailable,organizationOwnerBrandingUnavailable} from '../../features/organizations/organization-branding-capability';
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
  scope,id,name,updatedAt,onChanged
}:{
  scope:string;
  id:string;
  name:string;
  updatedAt:string;
  onChanged:()=>void;
}){
  const [images,setImages]=useState<Record<Slot,ImageData>>();
  const [busy,setBusy]=useState<Slot|null>(null);
  const [error,setError]=useState('');
  const [uncertain,setUncertain]=useState(false);
  const active=useRef<AbortController|null>(null);

  const path=(slot:Slot)=>
    '/me/organizations/'+id+'/branding/'+slot;

  useEffect(()=>{
    if(!organizationOwnerBrandingAvailable)return;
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

      if(!controller.signal.aborted)setImages({logo,cover});
    }

    void load().catch(()=>{
      if(!controller.signal.aborted){
        setError('Không thể tải hình ảnh tổ chức.');
      }
    });

    return()=>controller.abort();
  },[scope,id,updatedAt]);

  useEffect(()=>()=>active.current?.abort(),[]);

  async function change(slot:Slot,file:File|null){
    if(!organizationOwnerBrandingAvailable||active.current||uncertain||!images)return;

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

  if(!organizationOwnerBrandingAvailable){
    return <section className="cco-panel org-branding">
      <h2>Hình ảnh tổ chức</h2>
      <p>{organizationOwnerBrandingUnavailable}</p>
    </section>;
  }

  return <section className="cco-panel org-branding">
    <div className="org-branding-heading">
      <h2>Hình ảnh tổ chức</h2>
      <small>Hình ảnh tổ chức · Có thể hiển thị công khai</small>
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
          disabled={!!busy||uncertain||!images}
          onChange={event=>{
            const file=event.target.files?.[0];
            event.target.value='';
            if(file)void change(slot,file);
          }}
        />
      </label>

      {images?.[slot].mediaId&&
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
      Ảnh của tổ chức thử nghiệm đã duyệt sẽ được công khai ngay khi chọn. Chỉ đăng ảnh bạn có quyền công khai.
      Không sử dụng giấy tờ hoặc hình ảnh riêng tư.
    </small>
  </section>;
}
