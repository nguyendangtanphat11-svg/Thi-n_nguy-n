import './campaign-media-display.css';
// ORG-UI.06.5
// ORG-UI.06.4 - Campaign Media Editor

import {useEffect,useRef,useState} from 'react';

import {
  request,
  isId
} from '../../features/community/workspace-api';

import {
  groupMediaApi
} from '../../features/groups/group-media-api';

import type {
  CampaignProfile
} from '../../features/organizations/organization-api.types';

import './campaign-media-editor.css';

type MediaItem={
  mediaId:string;
  sortOrder:number;
};

type ImageItem=MediaItem&{
  src:string;
};

function record(value:unknown):Record<string,unknown>{

  if(
    !value||
    typeof value!=='object'||
    Array.isArray(value)
  ){

    throw new Error('Invalid media response');

  }

  return value as Record<string,unknown>;

}

function parseManifest(
  raw:unknown,
  campaign:CampaignProfile
):MediaItem[]{

  const value=record(raw);

  if(
    value.campaignId!==campaign.id||
    value.updatedAt!==campaign.updatedAt||
    !Array.isArray(value.items)||
    value.items.length>9
  ){

    throw new Error('Campaign version changed');

  }

  const usedSlots=new Set<number>();
  const usedIds=new Set<string>();

  return value.items.map(rawItem=>{

    const item=record(rawItem);

    if(
      typeof item.mediaId!=='string'||
      !isId(item.mediaId)||
      typeof item.sortOrder!=='number'||
      !Number.isInteger(item.sortOrder)||
      item.sortOrder<0||
      item.sortOrder>8||
      usedSlots.has(item.sortOrder)||
      usedIds.has(item.mediaId)
    ){

      throw new Error('Invalid media item');

    }

    usedSlots.add(item.sortOrder);
    usedIds.add(item.mediaId);

    return {

      mediaId:item.mediaId,

      sortOrder:item.sortOrder

    };

  });

}

function parseImage(
  raw:unknown,
  expected:MediaItem
):ImageItem{

  const value=record(raw);

  const max=5*1024*1024;

  if(
    value.mediaId!==expected.mediaId||
    value.sortOrder!==expected.sortOrder||
    (
      value.mimeType!=='image/jpeg'&&
      value.mimeType!=='image/png'
    )||
    typeof value.imageBase64!=='string'||
    !value.imageBase64.length||
    value.imageBase64.length>
      4*Math.ceil(max/3)||
    value.imageBase64.length%4!==0||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(
      value.imageBase64
    )
  ){

    throw new Error('Invalid image response');

  }

  return {

    ...expected,

    src:`data:${value.mimeType};base64,${value.imageBase64}`

  };

}

export default function CampaignMediaEditor({

  scope,

  campaign,

  onChanged

}:{

  scope:string;

  campaign:CampaignProfile;

  onChanged:()=>void;

}){

  const [items,setItems]=useState<MediaItem[]>([]);

  const [images,setImages]=useState<ImageItem[]>([]);

  const [loading,setLoading]=useState(true);

  const [busy,setBusy]=useState<number|null>(null);

  const [error,setError]=useState('');

  const [uncertain,setUncertain]=useState(false);

  const [expanded,setExpanded]=useState(false);

  const [selected,setSelected]=useState(0);

  const mainImage=
    images.find(i=>i.sortOrder===selected)??
    images.find(i=>i.sortOrder===0)??
    images[0];

  const active=useRef<AbortController|null>(null);

  const base=

    '/me/organizations/'+campaign.organizationId+

    '/campaigns/'+campaign.id+'/media';

  useEffect(()=>{

    const controller=new AbortController();

    async function load(){

      const manifest=parseManifest(

        await request(

          base,

          scope,

          'GET',

          undefined,

          controller.signal

        ),

        campaign

      );

      if(controller.signal.aborted)return;

      setItems(manifest);

      // Load images sequentially, not in parallel.

      for(const item of manifest){

        const raw=await request(

          base+'/'+item.sortOrder,

          scope,

          'GET',

          undefined,

          controller.signal

        );

        const image=parseImage(raw,item);

        if(controller.signal.aborted)return;

        setImages(old=>[...old,image]);

      }

      if(!controller.signal.aborted){

        setLoading(false);

      }

    }

    void load().catch(()=>{

      if(!controller.signal.aborted){

        setError('Không thể tải đầy đủ hình ảnh. Hãy tải lại chiến dịch.');

        setLoading(false);

        setUncertain(true);

      }

    });

    return()=>controller.abort();

  },[base,scope,campaign.id,campaign.updatedAt]);

  useEffect(()=>()=>{

    active.current?.abort();

    active.current=null;

  },[]);

  async function change(
    slot:number,
    file:File|null
  ){

    if(
      active.current||
      loading||
      uncertain||
      busy!==null
    )return;

    if(
      !file&&
      !window.confirm('Gỡ hình ảnh này khỏi chiến dịch?')
    )return;

    if(
      file&&
      !['image/jpeg','image/png'].includes(file.type)
    ){

      setError('Chỉ hỗ trợ ảnh JPEG hoặc PNG.');

      return;

    }

    const controller=new AbortController();

    active.current=controller;

    setBusy(slot);

    setError('');

    try{

      let mediaId:string|null=null;

      if(file){

        const prepared=await groupMediaApi.prepare(

          scope,

          'cover',

          file,

          undefined,

          controller.signal

        );

        mediaId=await groupMediaApi.upload(

          scope,

          'cover',

          prepared,

          controller.signal

        );

      }

      const result=record(await request(

        base+'/'+slot,

        scope,

        'PATCH',

        {

          mediaId,

          expectedUpdatedAt:campaign.updatedAt

        },

        controller.signal

      ));

      if(
        result.campaignId!==campaign.id||
        result.mediaId!==mediaId||
        result.sortOrder!==slot||
        typeof result.updatedAt!=='string'||
        !Number.isFinite(Date.parse(result.updatedAt))||
        Date.parse(result.updatedAt)<=
          Date.parse(campaign.updatedAt)
      ){

        throw new Error('Unexpected update response');

      }

      if(!controller.signal.aborted){

        onChanged();

      }

    }catch{

      if(!controller.signal.aborted){

        setError(
          'Chưa xác nhận được thay đổi. Hãy tải lại chiến dịch trước khi thử lại.'
        );

        setUncertain(true);

      }

    }finally{

      if(active.current===controller){

        active.current=null;

        if(!controller.signal.aborted){

          setBusy(null);

        }

      }

    }

  }

  const disabled=

    loading||

    uncertain||

    busy!==null;

  function renderSlot(slot:number){

    const item=items.find(

      image=>image.sortOrder===slot

    );

    const image=images.find(

      image=>image.sortOrder===slot

    );

    const label=slot===0

      ?'Ảnh bìa'

      :'Ảnh '+slot;

    return <div

      key={slot}

      className={
        slot===0
          ?'cc-cmedia-cover'
          :'cc-cmedia-album-item'
      }>

      <div className="cc-cmedia-picture">

        {image?

          <img

            src={image.src}

            alt={label+' chiến dịch'}

          />

          :<div className="cc-cmedia-placeholder">

            <span aria-hidden="true">＋</span>

            <strong>{label}</strong>

            <small>

              {item?'Chưa tải được ảnh':'Chọn hình ảnh'}

            </small>

          </div>

        }

      </div>

      <div className="cc-cmedia-actions">

        <label className="cc-cmedia-upload">

          {busy===slot

            ?'Đang xử lý...'

            :item?'Thay ảnh':'Thêm ảnh'}

          <input

            type="file"

            accept="image/jpeg,image/png"

            disabled={disabled}

            aria-label={'Chọn '+label}

            onChange={event=>{

              const file=event.target.files?.[0];

              event.target.value='';

              if(file)void change(slot,file);

            }}

          />

        </label>

        {item&&

          <button

            type="button"

            disabled={disabled}

            className="cc-cmedia-remove"

            onClick={()=>void change(slot,null)}>

            Gỡ ảnh

          </button>

        }

      </div>

    </div>;

  }

  return <section className="cc-cmedia">

    <header className="cc-cmedia-header">

      <div>

        <h2>Hình ảnh chiến dịch</h2>

        <small>Ảnh bìa và album riêng tư</small>

      </div>

      <button

        type="button"

        className="ccw-button ccw-outline"

        aria-expanded={expanded}

        disabled={busy!==null}

        onClick={()=>setExpanded(v=>!v)}>

        {expanded?'Đóng chỉnh sửa':'Chỉnh sửa ảnh'}

      </button>

    </header>

    {loading&&

      <p role="status">Đang tải hình ảnh...</p>

    }

    {error&&

      <div className="cc-cmedia-error" role="alert">

        <p>{error}</p>

        {uncertain&&

          <button

            type="button"

            className="ccw-button ccw-outline"

            onClick={onChanged}>

            Tải lại chiến dịch

          </button>

        }

      </div>

    }

        {!loading&&images.length>0&&

      <div className="cc-cgallery">

        <div className="cc-cgallery-main">

          {mainImage&&

            <img
              src={mainImage.src}
              alt={
                mainImage.sortOrder===0
                  ?'Ảnh bìa chiến dịch'
                  :'Ảnh album '+mainImage.sortOrder
              }
            />

          }

        </div>

        <div
          className="cc-cgallery-thumbnails"
          aria-label="Album chiến dịch">

          {[...images]
            .sort((a,b)=>a.sortOrder-b.sortOrder)
            .map(image=>

              <button
                key={image.mediaId}
                type="button"
                aria-label={
                  'Xem ảnh '+image.sortOrder
                }
                aria-pressed={
                  mainImage?.mediaId===image.mediaId
                }
                onClick={()=>
                  setSelected(image.sortOrder)
                }>

                <img
                  src={image.src}
                  alt=""
                  loading="lazy"
                />

              </button>

            )}

        </div>

      </div>

    }

    {!loading&&!error&&!images.length&&

      <div className="cc-cgallery-empty">

        <span aria-hidden="true">▧</span>

        <p>Chưa có hình ảnh chiến dịch</p>

        <button
          type="button"
          className="ccw-button ccw-outline"
          onClick={()=>setExpanded(true)}>

          Thêm hình ảnh

        </button>

      </div>

    }

    {expanded&&<>

      {renderSlot(0)}

      <div className="cc-cmedia-album-heading">

        <strong>Album chiến dịch</strong>

        <small>

          {items.filter(i=>i.sortOrder>0).length}/8 ảnh

        </small>

      </div>

      <div className="cc-cmedia-album">

        {Array.from(

          {length:8},

          (_,index)=>renderSlot(index+1)

        )}

      </div>

      <small className="cc-cmedia-note">

        JPEG/PNG. Mỗi ảnh được lưu sau khi tải lên
        và liên kết thành công. Chưa công khai.

      </small>

    </>}

  </section>;

}