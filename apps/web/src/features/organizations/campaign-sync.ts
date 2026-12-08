// ORG-SIMPLE.04.2.14.4A-FIX.01

import {useEffect,useRef} from 'react';

import {
  request as baseRequest
} from '../community/workspace-api';

export * from '../community/workspace-api';

type Kind='donation'|'volunteer'|'activity';

type Change={
  campaignId:string;
  kind:Kind;
};

const eventName='cc:campaign-sync:v1';

function validChange(value:unknown):value is Change{

  if(!value||typeof value!=='object'){
    return false;
  }

  const v=value as Partial<Change>;

  return (
    typeof v.campaignId==='string'&&
    /^[1-9][0-9]{0,19}$/.test(v.campaignId)&&
    (
      v.kind==='donation'||
      v.kind==='volunteer'||
      v.kind==='activity'
    )
  );

}

function publish(change:Change){

  window.dispatchEvent(
    new CustomEvent(eventName,{
      detail:change
    })
  );

  try{

    if(typeof BroadcastChannel!=='undefined'){

      const channel=new BroadcastChannel(eventName);

      channel.postMessage(change);
      channel.close();

    }

  }catch{
    // Local synchronization remains available.
  }

}

// Use the existing API client without modifying it.

export async function request(
  ...args:Parameters<typeof baseRequest>
):Promise<unknown>{

  const result=await baseRequest(...args);

  const path=args[0];
  const method=args[2]??'GET';

  if(
    ['POST','PATCH','PUT','DELETE'].includes(method)
  ){

    const pathname=path.split('?')[0]??'';

    const match=pathname.match(
      /^\/campaigns\/([1-9][0-9]{0,19})\/(demo-donations|demo-volunteers)(?:\/(?:ledger|referral|participants))?$/
    );

    if(match?.[1]){

      publish({
        campaignId:match[1],
        kind:match[2]==='demo-donations'
          ?'donation'
          :'volunteer'
      });

    }

  }

  return result;

}

export function useCampaignRefresh(
  campaignId:string,
  kind:Kind,
  callback:()=>void,
  enabled=true
){

  const latest=useRef(callback);

  useEffect(()=>{
    latest.current=callback;
  },[callback]);

  useEffect(()=>{

    if(!enabled)return;

    let timer:number|undefined;
    let last=Date.now();

    function schedule(){

      if(timer!==undefined){
        window.clearTimeout(timer);
      }

      timer=window.setTimeout(()=>{

        timer=undefined;
        last=Date.now();

        latest.current();

      },600);

    }

    function receive(value:unknown){

      if(
        validChange(value)&&
        value.campaignId===campaignId&&
        value.kind===kind
      ){
        schedule();
      }

    }

    function onLocal(event:Event){
      receive(
        (event as CustomEvent<unknown>).detail
      );
    }

    function onMessage(event:MessageEvent){
      receive(event.data);
    }

    function onFocus(){

      if(
        document.visibilityState==='visible'&&
        Date.now()-last>=15000
      ){
        schedule();
      }

    }

    window.addEventListener(eventName,onLocal);
    window.addEventListener('focus',onFocus);

    document.addEventListener(
      'visibilitychange',onFocus
    );

    let channel:BroadcastChannel|null=null;

    try{

      if(typeof BroadcastChannel!=='undefined'){

        channel=new BroadcastChannel(eventName);

        channel.addEventListener(
          'message',onMessage
        );

      }

    }catch{
      channel=null;
    }

    return ()=>{

      window.removeEventListener(
        eventName,onLocal
      );

      window.removeEventListener(
        'focus',onFocus
      );

      document.removeEventListener(
        'visibilitychange',onFocus
      );

      channel?.close();

      if(timer!==undefined){
        window.clearTimeout(timer);
      }

    };

  },[campaignId,kind,enabled]);

}