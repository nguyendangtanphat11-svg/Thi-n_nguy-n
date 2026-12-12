import {useSyncExternalStore} from 'react';
import {sessionManager} from '../../features/auth/session-manager';

// FIX-ORG-017

function useCampaignMediaScope(){

  const {auth}=useSyncExternalStore(
    sessionManager.subscribe,
    sessionManager.getSnapshot
  );

  if(auth.status==='authenticated'){
    return auth.sessionId;
  }

  if(auth.status==='guest'){
    return null;
  }

  return undefined;

}

// ORG-SIMPLE.04.2.2B

import {useEffect,useState} from 'react';

import {request,isId}
  from '../../features/community/workspace-api';

import './campaign-gallery.css';

type ImageProps={
  campaignId:string;
  slot:number;
  thumbnail?:boolean;
};

// FIX-ORG-016-DIRECT

function useCampaignMediaRevision(campaignId:string){

  const [revision,refresh]=useState(0);

  useEffect(()=>{

    function changed(event:Event){

      const detail=(event as CustomEvent).detail;

      if(detail?.campaignId===campaignId){

        refresh(n=>n+1);

      }

    }

    // Avoid a burst of redundant reads on rapid window focus changes.
    let lastFocusRefresh=Date.now();
    const focus=()=>{
      const now=Date.now();
      if(now-lastFocusRefresh<15000)return;
      lastFocusRefresh=now;
      refresh(n=>n+1);
    };

    window.addEventListener(
      'cc-campaign-media-changed',
      changed
    );

    window.addEventListener('focus',focus);

    return()=>{

      window.removeEventListener(
        'cc-campaign-media-changed',
        changed
      );

      window.removeEventListener('focus',focus);

    };

  },[campaignId]);

  return revision;

}

// CHAT06 R12: share only in-flight reads, isolated by authentication scope
// and revision. No persistent image cache and no change to server authorization.
type PendingImage={controller:AbortController; users:number; promise:Promise<string>};
const pendingImages=new Map<string,PendingImage>();

function imageSource(value:unknown):string{
  const result=value as Record<string,unknown>;
  const data=result?.imageBase64;
  const mime=result?.mimeType;
  if(!result||!isId(result.mediaId)||
    (mime!=='image/jpeg'&&mime!=='image/png')||
    typeof data!=='string'||!data.length||
    data.length>4*Math.ceil(5*1024*1024/3)||data.length%4!==0||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)){
    throw new Error('Invalid campaign image response');
  }
  return `data:${mime};base64,${data}`;
}

function acquireCampaignImage(key:string,scope:string|null,campaignId:string,slot:number){
  let entry=pendingImages.get(key);
  if(!entry){
    const controller=new AbortController();
    const created:PendingImage={controller,users:0,promise:request(
      '/public/campaigns/'+campaignId+'/images/'+slot,
      scope,'GET',undefined,controller.signal
    ).then(imageSource)};
    pendingImages.set(key,created);
    const clear=()=>{if(pendingImages.get(key)===created)pendingImages.delete(key);};
    void created.promise.then(clear,clear);
    entry=created;
  }
  const shared=entry;
  shared.users++;
  let released=false;
  return {promise:shared.promise,release:()=>{
    if(released)return;
    released=true;
    shared.users--;
    if(shared.users===0&&pendingImages.get(key)===shared){
      pendingImages.delete(key);
      shared.controller.abort();
    }
  }};
}

type ImageResult={key:string;status:'ready';src:string}|{key:string;status:'error'};
function CampaignImage({campaignId,slot,thumbnail=false}:ImageProps){
  const scope=useCampaignMediaScope();
  const [image,setImage]=useState<ImageResult>();
  const revision=useCampaignMediaRevision(campaignId);
  const key=JSON.stringify([scope,campaignId,slot,revision]);

  useEffect(()=>{
    if(scope===undefined)return;
    let active=true;
    const shared=acquireCampaignImage(key,scope,campaignId,slot);
    void shared.promise.then(src=>{
      if(active)setImage({key,status:'ready',src});
    }).catch((error:unknown)=>{
      if(!active)return;
      setImage({key,status:'error'});
      if(import.meta.env.DEV){
        const status=error&&typeof error==='object'&&'status' in error&&typeof error.status==='number'?error.status:undefined;
        console.warn('[CC campaign image] request or validation failed',{campaignId,slot,status});
      }
    });
    return()=>{active=false;shared.release();};
  },[key,campaignId,slot,scope]);

  if(image?.key===key&&image.status==='ready'){
    return <img className="cccg-image" src={image.src}
      alt={slot===0?'Ảnh bìa chiến dịch':'Ảnh chiến dịch '+slot}
      loading="lazy" decoding="async"
      onError={()=>setImage({key,status:'error'})}/>;
  }
  const failed=image?.key===key&&image.status==='error';
  return <div className="cccg-placeholder" aria-busy={!failed}>
    <svg viewBox="0 0 24 24" width={thumbnail?20:40} height={thumbnail?20:40}
      fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3"/>
      <circle cx="8" cy="8" r="2"/>
      <path d="m3 17 6-6 4 4 3-3 5 5"/>
    </svg>
    {!thumbnail&&<small>{failed?'Chưa có ảnh khả dụng':'Đang tải ảnh…'}</small>}
  </div>;
}

export function CampaignCoverImage({
  campaignId
}:{
  campaignId:string;
}){

  return <div className="cccg-cover">

    <CampaignImage
      campaignId={campaignId}
      slot={0}
    />

  </div>;

}

export function CampaignGallery({
  campaignId
}:{
  campaignId:string;
}){

  const scope=useCampaignMediaScope();


  const [slots,setSlots]=useState<number[]>([]);

  const [active,setActive]=useState(0);

  const [loading,setLoading]=useState(true);

  const revision=useCampaignMediaRevision(campaignId);

  useEffect(()=>{

    if(scope===undefined)return;

    const controller=new AbortController();

    setLoading(true);
    setSlots([]);
    setActive(0);

    void request(

      '/public/campaigns/'+campaignId+'/images',

      scope,

      'GET',

      undefined,

      controller.signal

    ).then(value=>{

      const data=value as {
        items?:{slot?:unknown}[]
      };

      if(!Array.isArray(data?.items))
        throw new Error('Invalid gallery');

      const list=[...new Set(

        data.items.flatMap(item=>

          typeof item.slot==='number'&&

          Number.isInteger(item.slot)&&

          item.slot>=0&&item.slot<=8

            ?[item.slot]

            :[]

        )

      )].sort((a,b)=>a-b);

      if(!controller.signal.aborted){

        setSlots(list);

        setActive(list[0]??0);

      }

    }).catch(()=>{

      if(!controller.signal.aborted)
        setSlots([]);

    }).finally(()=>{

      if(!controller.signal.aborted)
        setLoading(false);

    });

    return()=>controller.abort();

  },[campaignId,revision,scope]);

  return <section

    className="cccg-gallery"

    aria-label="Album chiến dịch">

    <div className="cccg-main">

      <CampaignImage

        key={campaignId+':'+active}

        campaignId={campaignId}

        slot={active}

      />

      {slots.length>1&&

        <span className="cccg-counter">

          {slots.indexOf(active)+1}/{slots.length}

        </span>

      }

    </div>

    {loading&&
      <small role="status">Đang tải album...</small>
    }

    {slots.length>1&&

      <div className="cccg-thumbnails">

        {slots.map(slot=>

          <button

            key={slot}

            type="button"

            aria-pressed={active===slot}

            aria-label={slot===0
              ?'Xem ảnh bìa'
              :'Xem ảnh '+slot}

            onClick={()=>setActive(slot)}>

            <CampaignImage
              campaignId={campaignId}
              slot={slot}
              thumbnail
            />

          </button>

        )}

      </div>

    }

  </section>;

}
