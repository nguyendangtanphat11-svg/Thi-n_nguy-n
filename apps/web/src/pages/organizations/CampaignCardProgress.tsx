import {useEffect,useRef,useState} from 'react';
import {request} from '../../features/community/workspace-api';
import {useCampaignRefresh} from '../../features/organizations/campaign-sync';
import {parseCardProgress,type CardProgressKind,type CardProgress} from '../../features/organizations/campaign-card-progress';

export default function CampaignCardProgress({campaignId,kind,scope,isTest,overlay=false,fallbackGoal}:{campaignId:string;kind:CardProgressKind|undefined;scope:string|null;isTest?:boolean;overlay?:boolean;fallbackGoal?:string|null}){
  const enabled=Boolean(import.meta.env.DEV&&scope&&isTest===true&&kind&&['localhost','127.0.0.1','[::1]'].includes(window.location.hostname));
  if(!enabled||!scope||!kind)return overlay?<div className="ccorg-r5-progress-unavailable"><strong>{fallbackGoal?'Mục tiêu: '+fallbackGoal:'Xem chi tiết'}</strong><small>Chưa có tiến độ công khai</small></div>:<small>Tiến độ: xem thông tin tại trang chi tiết</small>;
  return <LocalProgress key={JSON.stringify([scope,campaignId,kind])} campaignId={campaignId} scope={scope} kind={kind} overlay={overlay}/>;
}

function LocalProgress({campaignId,kind,scope,overlay}:{campaignId:string;kind:CardProgressKind;scope:string;overlay:boolean}){
  const anchor=useRef<HTMLDivElement>(null);
  const [visible,setVisible]=useState(false);
  const [revision,refresh]=useState(0);
  const [result,setResult]=useState<{revision:number;data:CardProgress|null}>();
  useEffect(()=>{
    if(typeof IntersectionObserver==='undefined'){setVisible(true);return;}
    const el=anchor.current;
    if(!el)return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect();}
    },{rootMargin:'160px'});
    observer.observe(el);
    return()=>observer.disconnect();
  },[]);
  useCampaignRefresh(campaignId,kind==='FUNDRAISING'?'donation':'volunteer',()=>refresh(n=>n+1),visible);
  useEffect(()=>{
    if(!visible)return;
    const controller=new AbortController();
    const path='/campaigns/'+campaignId+(kind==='FUNDRAISING'?'/demo-donations':'/demo-volunteers');
    void request(path,scope,'GET',undefined,controller.signal).then(value=>{
      if(!controller.signal.aborted)setResult({revision,data:parseCardProgress(value,campaignId,kind)});
    }).catch(()=>{if(!controller.signal.aborted)setResult({revision,data:null});});
    return()=>controller.abort();
  },[campaignId,kind,scope,visible,revision]);
  const current=result?.revision===revision?result:undefined;
  return <div className="ccorg-v2-card-progress" ref={anchor}>
    {!current?<small>{visible?'Đang tải tiến độ mô phỏng…':'Tiến độ mô phỏng'}</small>:!current.data?<small>Tiến độ chưa khả dụng</small>:<>
      <div>{overlay?<strong>{current.data.current}</strong>:<small>Tiến độ mô phỏng</small>}<strong>{current.data.percent.toLocaleString('vi-VN')}{current.data.overTarget?'+':''}%</strong></div>
      <progress value={current.data.percent} max={100} aria-label="Tiến độ mô phỏng"/>
      <small>{overlay?'Mô phỏng · Mục tiêu: '+current.data.target:current.data.current+' / '+current.data.target}</small>
    </>}
  </div>;
}
