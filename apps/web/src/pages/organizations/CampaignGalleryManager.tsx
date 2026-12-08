import {confirmDialog} from '../../shared/site-dialog';
// ORG-SIMPLE.04.2.2C

import {useEffect,useRef,useState} from 'react';

import {request,isId}
  from '../../features/community/workspace-api';

import {groupMediaApi}
  from '../../features/groups/group-media-api';

import {getApiErrorMessage}
  from '../../services/api-error';

import './campaign-gallery-manager.css';

type Gallery={
  campaignId:string;
  updatedAt:string;
  items:{slot:number}[];
};

function parseGallery(value:unknown):Gallery{

  const v=value as Gallery;

  if(!v||!isId(v.campaignId)||
     typeof v.updatedAt!=='string'||
     !Number.isFinite(Date.parse(v.updatedAt))||
     !Array.isArray(v.items)||
     v.items.length>9||
     v.items.some(x=>
       !Number.isInteger(x.slot)||
       x.slot<0||x.slot>8
     )||
     new Set(v.items.map(x=>x.slot)).size!==
       v.items.length){

    throw new Error('Invalid gallery');

  }

  return v;
}

export default function CampaignGalleryManager({
  scope,orgId,campaignId,onChanged
}:{
  scope:string;
  orgId:string;
  campaignId:string;
  onChanged:()=>void;
}){

  const [open,setOpen]=useState(false);
  const [gallery,setGallery]=useState<Gallery>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [revision,refresh]=useState(0);

  // FIX-ORG-016-DIRECT

  const [previews,setPreview]=useState<{
    key:string;
    images:Record<number,{
      src:string;
      mediaId:string;
      published:boolean;
    }|null>;
  }>();

  const previewKey=JSON.stringify([
    scope,orgId,campaignId,gallery?.updatedAt
  ]);

  const active=useRef<AbortController|null>(null);

  const path=
    '/me/organizations/'+orgId+
    '/campaigns/'+campaignId+'/gallery';

  useEffect(()=>{

    if(!open)return;

    const c=new AbortController();

    setGallery(undefined);
    setPreview(undefined);
    setError('');

    void request(
      path,scope,'GET',undefined,c.signal
    ).then(value=>{

      const data=parseGallery(value);

      if(data.campaignId!==campaignId)
        throw new Error('Invalid campaign');

      if(!c.signal.aborted)setGallery(data);

    }).catch(reason=>{

      if(!c.signal.aborted)
        setError(getApiErrorMessage(reason));

    });

    return()=>c.abort();

  },[open,path,scope,campaignId,revision]);

  useEffect(()=>()=>active.current?.abort(),[]);

  useEffect(()=>{

    if(!open||!gallery)return;

    const controller=new AbortController();

    setPreview({
      key:previewKey,
      images:{}
    });

    async function load(){

      // Sequential requests avoid a burst of
      // nine simultaneous full-image downloads.

      for(const item of gallery!.items){

        if(controller.signal.aborted)return;

        const slot=item.slot;

        try{

          const value=await request(
            path+'/'+slot,
            scope,
            'GET',
            undefined,
            controller.signal
          ) as Record<string,unknown>;

          const mime=value?.mimeType;
          const data=value?.imageBase64;

          if(
            !isId(value?.mediaId)||
            typeof value.mediaId!=='string'||
            (mime!=='image/png'&&mime!=='image/jpeg')||
            typeof data!=='string'||
            !data.length||
            data.length>4*Math.ceil(5*1024*1024/3)||
            data.length%4!==0||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
          ){

            throw new Error('Invalid image');

          }

          if(controller.signal.aborted)return;

          const image={
            src:`data:${mime};base64,${data}`,
            mediaId:value.mediaId,
            published:
              value.visibility==='PUBLIC'&&
              value.status==='APPROVED'
          };

          setPreview(previous=>{

            if(previous?.key!==previewKey)
              return previous;

            return {
              key:previewKey,
              images:{
                ...previous.images,
                [slot]:image
              }
            };

          });

        }catch{

          if(controller.signal.aborted)return;

          setPreview(previous=>{

            if(previous?.key!==previewKey)
              return previous;

            return {
              key:previewKey,
              images:{
                ...previous.images,
                [slot]:null
              }
            };

          });

        }

      }

    }

    void load();

    return()=>controller.abort();

  },[open,gallery,path,scope,previewKey]);

  async function change(slot:number,file:File|null,existingMediaId?:string){

    if(active.current||!gallery)return;

    if(file&&(
      !['image/jpeg','image/png'].includes(file.type)||
      file.size>5*1024*1024||
      file.size===0
    )){
      setError('Chỉ chọn ảnh JPG hoặc PNG tối đa 5 MiB.');
      return;
    }

    if(existingMediaId){

      if(!isId(existingMediaId))return;

      if(!(await confirmDialog(
        'Công khai ảnh này trên chiến dịch? '+
        'Chỉ đăng ảnh có quyền sử dụng và không chứa thông tin riêng tư.'
      )))return;

    }else if(!file&&!(await confirmDialog(
      'Gỡ ảnh khỏi chiến dịch?'
    )))return;

    if(active.current)return;

    const c=new AbortController();
    active.current=c;

    setBusy(true);
    setError('');
    setNotice('');

    try{

      let mediaId:string|null=existingMediaId??null;

      if(file){

        const prepared=await groupMediaApi.prepare(
          scope,'cover',file,undefined,c.signal
        );

        mediaId=await groupMediaApi.upload(
          scope,'cover',prepared,c.signal
        );
      }

      const result=await request(
        path+'/'+slot,
        scope,
        'PATCH',
        {
          mediaId,
          expectedUpdatedAt:gallery.updatedAt
        },
        c.signal
      ) as Record<string,unknown>;

      if(result?.campaignId!==campaignId||
         result.slot!==slot||
         result.mediaId!==mediaId){
        throw new Error('Invalid response');
      }

      if(!c.signal.aborted){

        setNotice(file||existingMediaId
          ?'Đã cập nhật ảnh chiến dịch.'
          :'Đã gỡ ảnh.');

        window.dispatchEvent(
          new CustomEvent(
            'cc-campaign-media-changed',
            {detail:{campaignId}}
          )
        );

        refresh(n=>n+1);

        onChanged();
      }

    }catch(reason){

      if(!c.signal.aborted){

        setError(
          getApiErrorMessage(reason)+
          ' Hãy tải lại trước khi thao tác tiếp.'
        );

        setGallery(undefined);
      }

    }finally{

      if(active.current===c){
        active.current=null;
        if(!c.signal.aborted)setBusy(false);
      }
    }
  }

  function renderSlot(slot:number){

    const occupied=gallery?.items.some(
      item=>item.slot===slot
    );

    const preview=previews?.key===previewKey
      ?previews.images[slot]
      :undefined;

    return <div
      key={slot}
      className="ccgm-slot">

      <strong>
        {slot===0?'Ảnh bìa':'Ảnh '+slot}
      </strong>

      <div className="ccgm-image">

        {preview?

          <img
            src={preview.src}
            alt={slot===0?'Ảnh bìa chiến dịch':'Ảnh '+slot}
            style={{
              width:'100%',
              height:'100%',
              objectFit:'cover',
              display:'block'
            }}
          />

          :occupied?

            preview===null?

              <button
                type="button"
                disabled={busy}
                onClick={()=>refresh(n=>n+1)}
              >
                Tải lại ảnh
              </button>

              :<span>Đang tải ảnh...</span>

          :<span>＋</span>

        }

      </div>

      {occupied&&preview&&!preview.published&&

        <button
          type="button"
          className="ccw-button ccw-primary"
          disabled={busy}
          onClick={()=>void change(
            slot,null,preview.mediaId
          )}
          style={{
            width:'100%',
            marginBlock:6
          }}
        >

          Công khai ảnh

        </button>

      }

      <label className="ccgm-upload">

        {occupied?'Thay ảnh':'Đăng ảnh'}

        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={busy||!gallery}
          onChange={event=>{

            const file=event.target.files?.[0];

            event.target.value='';

            if(file)void change(slot,file);

          }}
        />

      </label>

      {occupied&&
        <button
          type="button"
          className="ccgm-remove"
          disabled={busy}
          onClick={()=>void change(slot,null)}>
          Gỡ ảnh
        </button>
      }

    </div>;
  }

  return <section className="cco-panel ccgm">

    <header>

      <h2>Hình ảnh chiến dịch</h2>

      <button
        type="button"
        disabled={busy}
        className="ccw-button ccw-outline"
        onClick={()=>setOpen(v=>!v)}>

        {open?'Thu gọn':'Quản lý ảnh'}

      </button>

    </header>

    {open&&<>

      {error&&<p role="alert">{error}</p>}

      {notice&&<p role="status">{notice}</p>}

      {!gallery&&!error&&
        <p role="status">Đang tải...</p>
      }

      {error&&!gallery&&
        <button
          type="button"
          disabled={busy}
          onClick={()=>refresh(n=>n+1)}>
          Tải lại
        </button>
      }

      {gallery&&<>

        <div className="ccgm-cover">
          {renderSlot(0)}
        </div>

        <header>

          <strong>Album chiến dịch</strong>

          <small>
            {gallery.items.filter(i=>i.slot>0).length}/8 ảnh
          </small>

        </header>

        <div className="ccgm-grid">

          {Array.from(
            {length:8},
            (_,i)=>renderSlot(i+1)
          )}

        </div>

      </>}

      {busy&&<p role="status">Đang xử lý ảnh...</p>}

      <small>
        JPG/PNG, tối đa 5 MiB mỗi ảnh.
        Chỉ sử dụng hình ảnh có quyền đăng tải.
        Ảnh mới sẽ hiển thị khi chiến dịch được công khai. Không đăng thông tin riêng tư hoặc ảnh chưa được phép sử dụng.
      </small>

    </>}

  </section>;
}