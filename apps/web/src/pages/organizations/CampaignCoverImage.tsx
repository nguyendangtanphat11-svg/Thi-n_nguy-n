// ORG-UI.06.5 - Private draft cover

import {useEffect,useRef,useState} from 'react';

import {
  request,isId
} from '../../features/community/workspace-api';

import type {
  CampaignProfile
} from '../../features/organizations/organization-api.types';

import './campaign-media-display.css';

export default function CampaignCoverImage({

  scope,

  campaign,

  fallback

}:{

  scope:string|undefined;

  campaign:CampaignProfile;

  fallback:string;

}){

  const host=useRef<HTMLDivElement|null>(null);

  const [src,setSrc]=useState('');

  useEffect(()=>{

    if(
      !scope||
      !import.meta.env.DEV||
      campaign.status!=='PENDING'
    )return;

    const controller=new AbortController();

    let started=false;

    const element=host.current;

    async function load(){

      if(started||controller.signal.aborted)return;

      started=true;

      try{

        const raw=await request(

          '/me/organizations/'+
          campaign.organizationId+
          '/campaigns/'+campaign.id+'/media/0',

          scope!,

          'GET',

          undefined,

          controller.signal

        );

        if(!raw||typeof raw!=='object')return;

        const value=raw as Record<string,unknown>;

        if(value.mediaId===null)return;

        if(

          !isId(value.mediaId)||

          value.sortOrder!==0||

          (
            value.mimeType!=='image/jpeg'&&
            value.mimeType!=='image/png'
          )||

          typeof value.imageBase64!=='string'||

          value.imageBase64.length<4||

          value.imageBase64.length>
            4*Math.ceil(5*1024*1024/3)||

          value.imageBase64.length%4!==0||

          !/^[A-Za-z0-9+/]+={0,2}$/.test(
            value.imageBase64
          )

        )return;

        if(!controller.signal.aborted){

          setSrc(
            `data:${value.mimeType};base64,${value.imageBase64}`
          );

        }

      }catch{

        // Keep the neutral fallback.
        // No automatic retry or permission bypass.

      }

    }

    if(!element)return;

    if(typeof IntersectionObserver==='undefined'){

      void load();

      return()=>controller.abort();

    }

    const observer=new IntersectionObserver(

      entries=>{

        if(entries.some(e=>e.isIntersecting)){

          observer.disconnect();

          void load();

        }

      },

      {rootMargin:'0px',threshold:0.1}

    );

    observer.observe(element);

    return()=>{

      observer.disconnect();

      controller.abort();

    };

  },[
    scope,
    campaign.id,
    campaign.organizationId,
    campaign.updatedAt,
    campaign.status
  ]);

  return <div
    ref={host}
    className="cc-cgallery-card-cover">

    {src&&scope&&
     campaign.status==='PENDING'&&
     import.meta.env.DEV

      ?<img
        src={src}
        alt={'Ảnh bìa '+campaign.title}
        loading="lazy"
        onError={()=>setSrc('')}
      />

      :<span aria-hidden="true">
        {fallback}
      </span>

    }

  </div>;

}