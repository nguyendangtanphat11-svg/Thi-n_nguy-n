import './aid-owner-v2.css';
import './aid-registration-v2.css';
import {retryDelayMs as retryDelayMsV82} from '../../features/community/background-read-gate';
import {approvedAreaPoint as approvedAreaPointV76} from './InteractiveAidMap';
import {useLocationDirectory,LocationDirectory,LocationMapSummary,type PublicLocation} from './LocationDirectory';
import './community-map-v5.1.css';
import './community-map-v5.css';
import './community-map-v4.css';
import './community-map-v3.css';
import './community-map-v2.css';
import './my-activities-v6.css';
import './my-activities-v5.css';
import './aid-feed-v8.css';
import {
  ActivityReceiptProgress,
  parseActivityProgress,
  activityProgressLabels
} from "./ActivityReceiptProgress";
import './aid-management-simple.css';
import './aid-messenger-v2.css';
import './aid-proposal-v2.css';
import './my-activities-v4.css';
import './aid-feed-v7.css';
import './aid-composer-v6.css';
import './my-activities-list.css';
import './my-activities-dashboard.css';
import {AidSocialActions} from './AidSocialActions';
import {VolunteerProgress} from './VolunteerCoordinator';
import {AccountAvatar} from '../../features/community/AccountAvatar';
import {useAccountName} from '../../features/community/AccountName';
import {FeedIcon} from '../../features/community/FeedIcon';
import '../../features/community/feed-refresh.css';
import './aid-social-feed.css';
import {Modal} from '../../components/ui/Modal';
import {NationalAidMap} from './InteractiveAidMap';
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {request,isId} from '../../features/community/workspace-api';
import {ApiError,isApiError,getApiErrorMessage} from '../../services/api-error';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {UnitField,QuantityField,ConditionField,DescriptionField,MutualAidMediaPicker} from './MutualAidFormFields';
import {uploadAttachment,OwnAttachments,PublishedAidAttachments,type AttachmentAvailability} from './MutualAidAttachments';
import './mutual-aid.css';
import './mutual-aid-v2.css';
import './my-activities-v3.css';
import './aid-editor-v2.css';
import {AidContactButton,openDirectAidChat} from './AidContactButton';
import {PublicAidMedia,AidCatalogCover} from './PublicAidMedia';
import './charity-marketplace-v2.css';
import './charity-map-first-v2.css';

type Kind='support'|'resource'|'volunteer'|'handover';
type Flags=Record<Kind,boolean>&{supportDirectPublish?:boolean;aidReports?:boolean;publicOrganizations?:boolean;publicLocationCategories?:boolean;locationCommunityWrite?:boolean;resourceMultiItem?:boolean;resourceWrite?:boolean;resourceDirectPublish?:boolean};
type Option={id:string;name:string};
type Item={id:string;name:string;unit:string;needed:string;reserved:string;received:string;remaining:string};
type ResourceLine={id:string;name:string;unit:string;quantity:string};
type PublicResourceProgressItem={itemId:string;name:string;unit:string;total:string;reserved:string;completed:string;available:string};
type Row={itemProgress?:PublicResourceProgressItem[]|null;workflowVersion?:number;aidProgress?:unknown;aidCoverage?:string;wholePackage?:boolean;isOwner?:boolean;packageStatus?:string;createdAt?:string;id:string;title?:string;name?:string;unit?:string;status:string;description?:string|null;categoryId?:string;areaId?:string|null;applicantDisplayName?:string;applicantUserId?:string;message?:string|null;canContact?:boolean;canPublish?:boolean;
 priority?:string;available?:string;updatedAt?:string;availableUntil?:string|null;items?:Item[];requestId?:string;
 resourceId?:string;taskId?:string;kind?:string;sourceId?:string;conditionNote?:string|null;images?:(string|{id:string})[];
 updates?:{id:string;content:string}[];quantity?:string;total?:string;reserved?:string;delivered?:string;assigneeId?:string};
type Page={items:Row[];nextCursor:string|null};
type Context={scope:string|null;flags:Flags;areas:Option[];permissions:readonly string[];roles:readonly string[]};
const base={support:'/support/requests',resource:'/resources',volunteer:'/volunteer/tasks',handover:'/me/handovers'};
const names={support:'Yêu cầu hỗ trợ',resource:'Vật phẩm cho tặng',volunteer:'Tình nguyện',handover:'Bàn giao'};
const statusLabels:Record<string,string>={
 CLOSED:'Đã ngừng tiếp nhận',
 WAITING_AGREEMENT:'Đang chờ thống nhất',
 PARTIALLY_SUPPORTED:'Đã có người hỗ trợ một phần',
 FULLY_SUPPORTED:'Đã có người hỗ trợ',
 UNKNOWN:'Chưa xác định tiến độ',PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',AVAILABLE:'Có thể đăng ký',REJECTED:'Từ chối',CANCELLED:'Đã hủy',OPEN:'Đang mở',RESERVED:'Đã giữ chỗ',PARTIAL_RECEIVED:'Đã nhận hoặc trao một phần',COMPLETED:'Hoàn thành',DISPUTED:'Cần xử lý vấn đề',IN_PROGRESS:'Đang xử lý'};
function registrationStatus(status:string,recipient=false){
 if(status==='PENDING')return recipient?'Đang chờ phản hồi':'Chờ quyết định';
 if(status==='APPROVED')return recipient?'Bạn đã được chọn':'Đã chọn';
 if(status==='REJECTED')return 'Không được chọn';
 return statusLabels[status]??'Chưa xác định';
}
function registrationHint(status:string,wholePackage:boolean|undefined,recipient=false){
 if(status==='PENDING')return recipient?'Chủ bài sẽ xem xét đăng ký của bạn.':wholePackage?'Chủ bài chỉ chọn một người cho toàn bộ gói.':'Đăng ký đang chờ xét duyệt.';
 if(status==='APPROVED')return recipient?'Bạn đã được chọn. Trao đổi qua Messenger khi cả hai bên đủ điều kiện.':'Đăng ký này đã được chấp nhận.';
 if(status==='REJECTED')return wholePackage?'Đề nghị này không được chọn.':'Đăng ký không được chấp nhận.';
 if(status==='CANCELLED')return recipient?'Bạn đã hủy đăng ký này.':'Người đăng ký đã hủy lượt này.';
 return '';
}
const categoryPath=(kind:'support'|'resource')=>kind==='support'?'/support/categories':'/resources/categories';
const quantityPattern='(?:0|[1-9][0-9]{0,8})(?:[.][0-9]{1,3})?';
function positive(value:string){return new RegExp('^'+quantityPattern+'$').test(value)&&/[1-9]/.test(value);}
function units(value:string){const [whole='0',fraction='']=value.split('.');return BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'));}
function resourceLines(row:Row):ResourceLine[]{
 const lines=(row.items??[]).flatMap((item,index)=>{
  const quantity=(item as Item&{quantity?:unknown}).quantity;
  return typeof item.name==='string'&&typeof item.unit==='string'&&typeof quantity==='string'
   ?[{id:isId(item.id)?item.id:String(index),name:item.name,unit:item.unit,quantity}]:[];
 });
 if(lines.length)return lines;
 const quantity=row.total??row.quantity;
 return row.name&&row.unit&&quantity?[{id:row.id,name:row.name,unit:row.unit,quantity}]:[];
}
function asPage(raw:unknown):Page{
 if(!raw||typeof raw!=='object'||!('items' in raw)||!Array.isArray(raw.items)||!('nextCursor' in raw)||
    !(raw.nextCursor===null||isId(raw.nextCursor))||!raw.items.every(x=>x&&isId(x.id)))throw new Error('Phản hồi danh sách không hợp lệ.');
 return {items:raw.items,nextCursor:raw.nextCursor};
}
async function readAid(path:string,scope:string|null,signal:AbortSignal){
 const controller=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined;
 const timeout=new Promise<never>((_,reject)=>{
  timer=setTimeout(()=>{
   reject(new ApiError({
    status:null,
    code:'AID_READ_TIMEOUT',
    message:'Tải dữ liệu quá thời gian chờ. Vui lòng thử lại.'
   }));
   controller.abort();
  },15000);
 });
 try{
  return await Promise.race([
   request(path,scope,'GET',undefined,
    AbortSignal.any([signal,controller.signal])),
   timeout
  ]);
 }finally{
  clearTimeout(timer);
 }
}

function useRead<T>(
 scope:string|null,
 path:string|null,
 revision=0
){

 const key=JSON.stringify([scope,path,revision]);

 const [state,set]=useState<{
  key:string;
  data?:T;
  error?:string;
 }>();

 useEffect(()=>{

  if(!path)return;

  const currentPath=path;
  const ctrl=new AbortController();

  let pending=false;
  let lastStarted=0;

  // QA-MA-005.8

  let v2RefreshTimer:
   ReturnType<typeof setTimeout>|undefined;


  async function load(){

   if(pending||ctrl.signal.aborted)return;

   pending=true;
   lastStarted=Date.now();

   try{

    const data=await readAid(currentPath,scope,ctrl.signal);

    if(!ctrl.signal.aborted){
     set({key,data:data as T});
    }

   }catch(error){

    if(!ctrl.signal.aborted){
     set({key,error:getApiErrorMessage(error)});
    }

   }finally{

    pending=false;

   }
  }

  const pathname=currentPath.split('?')[0]??'';

  const aidData=
   /^\/(?:me\/)?(?:support\/requests|support\/pledges|resources|resource-requests|volunteer\/tasks|volunteer\/registrations)(?:\/|$)/
    .test(pathname) &&
   !pathname.endsWith('/categories');

  function queueAidV2Refresh(){

   if(
    !scope||
    !pathname.includes('/v2/')||
    ctrl.signal.aborted||
    document.visibilityState!=='visible'||
    v2RefreshTimer!==undefined
   )return;

   const delay=Math.max(
    1000,
    10000-(Date.now()-lastStarted)
   );

   v2RefreshTimer=setTimeout(()=>{

    v2RefreshTimer=undefined;

    if(
     ctrl.signal.aborted||
     document.visibilityState!=='visible'
    )return;

    if(pending){

     queueAidV2Refresh();

     return;

    }

    void load();

   },delay);

  }

  function refreshWhenVisible(){

   if(
    !aidData ||
    document.visibilityState!=='visible' ||
    Date.now()-lastStarted<10000
   )return;

   void load();
  }

  void load();

  if(scope&&pathname.includes('/v2/')){

   window.addEventListener(
    'cc-notifications-realtime',
    queueAidV2Refresh
   );

  }

  if(aidData){

   window.addEventListener(
    'focus',
    refreshWhenVisible
   );

   document.addEventListener(
    'visibilitychange',
    refreshWhenVisible
   );

  }

  return ()=>{

   ctrl.abort();

   if(v2RefreshTimer!==undefined){

    clearTimeout(v2RefreshTimer);

   }

   window.removeEventListener(
    'cc-notifications-realtime',
    queueAidV2Refresh
   );


   window.removeEventListener(
    'focus',
    refreshWhenVisible
   );

   document.removeEventListener(
    'visibilitychange',
    refreshWhenVisible
   );

  };

 },[scope,path,key]);

 return state?.key===key?state:{key};

}
function Feedback({error,loading,children}:{error?:string|undefined;loading?:boolean;children?:ReactNode}){
 if(error)return <p role="alert" className="ccma-feedback">{error}</p>;
 if(loading)return <p role="status" className="ccma-skeleton">Đang tải…</p>;
 return <>{children}</>;
}
function Closed({kind}:{kind:Kind}){return <div className="ccw-panel"><h2>{names[kind]}</h2><p>Chức năng chưa khả dụng trong môi trường này.</p></div>;}
function Options({values}:{values:Option[]}){return <>{values.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</>;}
function Header({heading,children}:{heading:string;children?:ReactNode}){
 return <header className="ccma-heading ccw-panel"><a href="/mutual-aid">Trung tâm tương trợ</a><h1>{heading}</h1>{children}</header>;
}
function Card({row,href,categories,areas,support=false,resource=false}:{row:Row;href?:string|undefined;categories?:Option[]|undefined;areas?:Option[]|undefined;support?:boolean;resource?:boolean}){
 const title=row.title??row.name??('#'+row.id);
 return <article className="ccma-card ccw-panel">
 <span className="ccma-status">{statusLabels[aidDisplayState(row)??(support&&row.status==='APPROVED'?'OPEN':row.status)]??'Chưa xác định'}</span><h3>{href?<a href={href}>{title}</a>:title}</h3>
 <p>{[categories?.find(c=>c.id===row.categoryId)?.name,areas?.find(a=>a.id===row.areaId)?.name,row.priority].filter(Boolean).join(' · ')}</p>
 {!row.wholePackage&&row.available!==undefined&&<p>Còn {row.available} {row.unit}</p>}
 {resource&&row.wholePackage&&<p>Gói gồm {resourceLines(row).length} loại vật phẩm · đăng ký nhận toàn bộ</p>}
 {row.createdAt&&<p>Đăng lúc {new Date(row.createdAt).toLocaleString('vi-VN')}</p>}
 {row.updatedAt&&row.updatedAt!==row.createdAt&&<p>Cập nhật {new Date(row.updatedAt).toLocaleString('vi-VN')}</p>}{row.quantity&&!resource&&<p>Số lượng: {row.quantity}</p>}
 {row.availableUntil&&<p>Khả dụng đến {new Date(row.availableUntil).toLocaleString('vi-VN')}</p>}</article>;
}

type DiscoveryKind = 'support' | 'resource' | 'volunteer';

const discoveryHeadings: Record<DiscoveryKind, string> = {
 support: 'Khám phá yêu cầu hỗ trợ',
 resource: 'Khám phá vật phẩm',
 volunteer: 'Nhiệm vụ tình nguyện',
};
const priorityLabels: Record<string, string> = {
 NORMAL: 'Bình thường', HIGH: 'Ưu tiên cao', URGENT: 'Khẩn cấp',
};

function DiscoveryIcon({kind}:{kind:DiscoveryKind}) {
 // Inline decorative icons avoid depending on additional icon-font glyphs.
 return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  {kind==='support'?<><path d="M24 23 13 13a6 6 0 0 1 8-9l3 3 3-3a6 6 0 0 1 8 9Z"/><path d="M5 29h8l8-5h9a4 4 0 0 1 0 8h-8"/><path d="m34 29 5-4a4 4 0 0 1 5 6L31 42H16l-6-4H5Z"/></>:kind==='resource'?<><path d="m5 15 19-10 19 10v21L24 45 5 36Z"/><path d="m5 15 19 10 19-10M24 25v20M15 10l19 10"/></>:<><circle cx="24" cy="13" r="6"/><circle cx="9" cy="19" r="4"/><circle cx="39" cy="19" r="4"/><path d="M13 40v-7a11 11 0 0 1 22 0v7ZM3 38v-6a7 7 0 0 1 9-7M45 38v-6a7 7 0 0 0-9-7"/></>}
 </svg>;
}

function DiscoveryCard({row,kind,categories,areas,feedContext}:{row:Row;kind:DiscoveryKind;categories:Option[];areas:Option[];feedContext?:Context}) {
 const title=row.title??row.name??names[kind];
 const category=categories.find(c=>c.id===row.categoryId)?.name;
 const area=areas.find(a=>a.id===row.areaId)?.name;
 const href=kind==='volunteer'?'/mutual-aid/volunteers'+(feedContext?'?task='+row.id:''):base[kind]+'/'+row.id;
 const [shareStatus,setShareStatus]=useState(''),[expanded,expand]=useState(false);
 const descriptionId=useId(),long=(row.description?.length??0)>240;
 return <article className="ccw-panel ccma-discovery-card">
  <div className="ccma-card-link">

   <div className="ccma-card-body">
    <div className="ccma-card-meta">
     <span className="ccma-feed-symbol"><DiscoveryIcon kind={kind}/></span><small className="ccma-category">{category??names[kind]}</small>
     <span className="ccma-status">{kind==='support'&&row.status==='APPROVED'?'Đang mở':statusLabels[row.status]??row.status}</span>
    </div>
    <h3><a href={href}>{title}</a></h3>
    {row.createdAt&&<time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleDateString('vi-VN')}</time>}
    {row.description&&<p className="ccma-card-description" id={descriptionId}>{long&&!expanded?row.description.slice(0,240)+'…':row.description}</p>}
    {long&&<button type="button" className="ccw-button ccw-outline" aria-expanded={expanded} aria-controls={descriptionId} onClick={()=>expand(value=>!value)}>{expanded?'Thu gọn':'Xem thêm'}</button>}
    {area&&<p className="ccma-card-area"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>{area}</p>}
    {kind==='support'&&row.priority&&<small className="ccma-priority" data-priority={row.priority}>{priorityLabels[row.priority]??row.priority}</small>}
    {row.available!==undefined&&!(kind==='resource'&&row.wholePackage)&&<p className="ccma-available">{kind==='volunteer'?`Còn ${row.available} vị trí`:`Còn ${row.available} ${row.unit??''}`}</p>}
    {row.quantity&&<small className="ccma-item-summary">Số lượng: {row.quantity} {row.unit??''}</small>}
    {kind==='resource'&&row.wholePackage&&<><small className="ccma-item-summary">Gói gồm {resourceLines(row).length} loại vật phẩm · nhận toàn bộ</small>
     <ul className="ccma-resource-preview">{resourceLines(row).slice(0,3).map(item=><li key={item.id}>{item.name} · {displayAidQuantity(item.quantity,item.unit)}</li>)}</ul>
     {resourceLines(row).length>3&&<small className="ccw-muted">Và {resourceLines(row).length-3} loại khác</small>}</>}
    {kind==='support'&&Array.isArray(row.items)&&row.items.slice(0,2).map(item=><div className="ccma-need-preview" key={item.id}><strong>{item.name}</strong><small>Đã nhận {item.received} · Đã giữ {item.reserved} · Còn cần {item.remaining} / {item.needed} {item.unit}</small>
    {positive(item.needed)&&<progress max={Number(units(item.needed))} value={Number(units(item.received))} aria-label={'Tiến độ thực nhận: '+item.name}/>}</div>)}
    {row.availableUntil&&<small className="ccw-muted">Khả dụng đến {new Date(row.availableUntil).toLocaleDateString('vi-VN')}</small>}
   </div>
   <div className="ccma-card-footer">
    <small className="ccw-muted">{names[kind]}</small>
    <a className="ccma-card-cta" href={href}>{kind==='volunteer'?(feedContext?'Đăng ký tình nguyện':'Xem nhiệm vụ'):kind==='support'?'Đăng ký hỗ trợ':'Đăng ký nhận'} <span aria-hidden="true">→</span></a>
   </div>
  </div>
  {(kind!=='volunteer'||feedContext)&&<div className="ccma-feed-actions">
   <button className="ccw-button ccw-outline" type="button" onClick={async()=>{
    try{await navigator.clipboard.writeText(new URL(href,location.origin).href);setShareStatus('Đã sao chép liên kết.');}
    catch{setShareStatus('Không thể sao chép. Hãy mở bài đăng để lấy liên kết.');}
   }}>Chia sẻ</button>
   {shareStatus&&<small role="status">{shareStatus}</small>}
   {kind!=='volunteer'&&feedContext?.scope&&feedContext.flags.aidReports&&!feedContext.roles.includes('ADMIN')&&
    <AidReport scope={feedContext.scope} kind={kind} id={row.id}/>}
  </div>}
 </article>;
}

const aidQuantityFormat=new Intl.NumberFormat('vi-VN');
function displayAidQuantity(value:string|number,unit=''){
 const [whole,fraction]=String(value).split('.');
 const decimal=fraction?.replace(/0+$/,'');
 const amount=whole&&/^\d+$/.test(whole)?aidQuantityFormat.format(BigInt(whole))+(decimal?','+decimal:''):String(value);
 return unit?amount+' '+unit:amount;
}
function aidDisplayState(row:Row){
  if(row.status==='CLOSED')return 'CLOSED';
 const active=[
  'APPROVED',
  'AVAILABLE',
  'RESERVED',
  'IN_PROGRESS',
  'COMPLETED'
 ].includes(row.status);

 if(active&&row.aidCoverage&&[
  'OPEN',
  'WAITING_AGREEMENT',
  'PARTIALLY_SUPPORTED',
  'FULLY_SUPPORTED',
  'COMPLETED',
  'UNKNOWN'
 ].includes(row.aidCoverage)){
  return row.aidCoverage;
 }

 return packageState(row);
}

function canRequestWholeAidV11(
 row:Row,
 kind:'support'|'resource'
):boolean{

 if(!row.wholePackage)return false;

 if(kind==='resource'){
  return packageState(row)==='OPEN';
 }

 if(
  row.status!=='APPROVED' ||
  !['OPEN','PARTIALLY_SUPPORTED'].includes(
   row.aidCoverage??'UNKNOWN'
  ) ||
  !row.items?.length ||
  row.items.length>50
 )return false;

 try{

  return row.items.some(item=>positive(item.remaining))&&row.items.every(item=>{

   const values=[
    item.needed,
    item.reserved,
    item.received
   ];

   if(values.some(value=>
    typeof value!=='string' ||
    !/^(0|[1-9][0-9]{0,8})(?:\.[0-9]{1,3})?$/
      .test(value)
   ))return false;

   const total=units(item.needed);
   const held=units(item.reserved);
   const received=units(item.received);

   return total>0n &&
     held===0n &&
     received<=total;
  });

 }catch{

  return false;

 }
}

function packageState(row:Row){
 if(!row.wholePackage)return undefined;
 if(row.packageStatus)return row.packageStatus;
 if(row.delivered&&units(row.delivered)>0n)return 'COMPLETED';
 if(row.reserved&&units(row.reserved)>0n)return 'IN_PROGRESS';
 if(row.items?.some(item=>typeof item.reserved==='string'&&units(item.reserved)>0n))return 'IN_PROGRESS';
 if(row.items?.length&&row.items.every(item=>typeof item.received==='string'&&typeof item.needed==='string'&&units(item.received)===units(item.needed)))return 'COMPLETED';
 return row.status==='APPROVED'||row.status==='AVAILABLE'?'OPEN':row.status;
}
function AidShareAction({href}:{href:string}){
 const [status,setStatus]=useState(''),[manualUrl,setManualUrl]=useState('');
 async function share(){
  const url=new URL(href,window.location.origin).href;
  try{await navigator.clipboard.writeText(url);setManualUrl('');setStatus('Đã sao chép liên kết.');}
  catch{setManualUrl(url);setStatus('Chọn và sao chép liên kết bên dưới.');}
 }
 return <div className="ccma-share-action">
  <button type="button" className="ccw-button ccw-outline" onClick={()=>void share()}><FeedIcon name="link"/> Chia sẻ</button>
  {status&&<small role="status">{status}</small>}
  {manualUrl&&<input aria-label="Liên kết để chia sẻ" readOnly value={manualUrl} onFocus={event=>event.currentTarget.select()} onClick={event=>event.currentTarget.select()}/>}
 </div>;
}
function AidItemProgressV7({name,needed,reserved,received,unit,kind='support'}:{
 name:string;needed:string;reserved:string;received:string;unit:string;kind?:'support'|'resource';
}){
 const valid=(value:string)=>/^\d+(\.\d{1,3})?$/.test(value);
 if(![needed,reserved,received].every(valid))return null;
 const total=units(needed),held=units(reserved),actual=units(received);
 if(total<=0n||held<0n||actual<0n||held+actual>total)return null;
 const remaining=total-held-actual;
 const actualPercent=Number(actual)*100/Number(total);
 const heldPercent=Number(held)*100/Number(total);
 const remainingValue=(remaining/1000n).toString()+'.'+(remaining%1000n).toString().padStart(3,'0');
 const doneLabel=kind==='resource'?'Đã trao':'Đã nhận';
 const percent=actual>0n&&actualPercent<0.1?'< 0,1%':actualPercent<100&&actualPercent>=99.9?'> 99,9%':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1}).format(actualPercent)+'%';
 return <div className="aidv7-progress ccma-progress-r5">
  <div className="aidv7-progress-title"><strong>{name}</strong><span>{percent}</span></div>
  <div className="aidv7-progress-track" role="img" aria-label={name+': '+doneLabel+' '+displayAidQuantity(received,unit)+', giữ chỗ '+displayAidQuantity(reserved,unit)+', còn đăng ký '+displayAidQuantity(remainingValue,unit)}>
   <span className="aidv7-progress-received" style={{width:actualPercent+'%'}}/>
   <span className="aidv7-progress-reserved" style={{width:heldPercent+'%'}}/>
  </div>
  <div className="ccma-progress-legend"><span><i data-part="done"/>{doneLabel}: <b>{displayAidQuantity(received,unit)}</b></span><span><i data-part="held"/>Giữ chỗ: <b>{displayAidQuantity(reserved,unit)}</b></span><span><i data-part="left"/>Còn đăng ký: <b>{displayAidQuantity(remainingValue,unit)}</b></span><span>Tổng: <b>{displayAidQuantity(needed,unit)}</b></span></div>
 </div>;
}

// QA-MA-005.6C

type AidRegistrationItemV2={

 itemId:string;

 name:string;

 unit:string;

 total:string;

 reserved:string;

 completed:string;

 available:string;

};

type AidRegistrationSourceV2={
 canClose?:boolean;

 id:string;

 title:string;

 workflowVersion:2;

 status:string;

 isOwner:boolean;

 canRegister:boolean;
 canShareVerifiedEmail?:boolean;

 items:AidRegistrationItemV2[];

 activeRegistration:{
  id:string;
  status:string;
 }|null;

};

type AidRegistrationFormPropsV2={

 ctx:Context;

 kind:'support'|'resource';

 id:string;

 onClose:()=>void;

 workflowVersion?:number|undefined;

};

function AidMessengerProposalV2(
 props:AidRegistrationFormPropsV2
){

 if(props.workflowVersion===2){

  return <AidRegistrationFormV2
   key={JSON.stringify([
    props.ctx.scope,
    props.kind,
    props.id
   ])}
   {...props}
  />;

 }

 return <LegacyAidMessengerProposalV2
  ctx={props.ctx}
  kind={props.kind}
  id={props.id}
  onClose={props.onClose}
 />;

}

function AidRegistrationFormV2({

 ctx,kind,id,onClose

}:AidRegistrationFormPropsV2){

 const scope=ctx.scope;

 const path=base[kind]+'/'+id;

 const [revision,refresh]=useState(0);

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const [submittedId,setSubmittedId]=useState('');

 const [uncertain,setUncertain]=useState(false);

 const [quantities,setQuantities]=
  useState<Record<string,string>>({});

 const [intro,setIntro]=useState('');

 const [reason,setReason]=useState('');

 const [areaId,setAreaId]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [shareVerifiedEmail,setShareVerifiedEmail]=useState(false);

 const lock=useRef(false);

 const permitted=!!scope&&

  !ctx.roles.includes('ADMIN')&&

  (
   kind==='resource'||
   ctx.permissions.includes('support.pledge')
  );

 const source=useRead<AidRegistrationSourceV2>(

  scope,

  permitted?path+'/v2/items':null,

  revision

 );

 const row=source.data;

 const items=row?.items??[];

 const availableItems=items.filter(

  item=>positive(item.available)

 );

 const registrationId=submittedId||

  row?.activeRegistration?.id||'';

 const registrationPath=registrationId?

  (
   kind==='support'
    ?'/support/pledges/'
    :'/resource-requests/'
  )+registrationId+'/v2/detail'

  :null;

 const registration=useRead<{

  id:string;
  status:string;

 }>(

  scope,

  permitted?registrationPath:null,

  revision

 );

 const registrationStatusV2=

  registration.data?.status??

  row?.activeRegistration?.status??

  'PENDING';

 const activityUrl='/registrations?kind='+

  (kind==='support'?'pledges':'receiving')+

  (registrationId?'&id='+registrationId:'');

 const selected=items.filter(

  item=>Object.prototype.hasOwnProperty.call(
   quantities,item.itemId
  )

 );

 // Only use broad regional labels.
 // Do not request a home address or phone number.

 const areas=ctx.areas.filter(area=>

  /^(?:Tỉnh\s|Thành phố\s|TP\.?\s)/iu
   .test(area.name.trim())

 );

 function toggle(item:AidRegistrationItemV2){

  if(busy||uncertain)return;

  setQuantities(old=>{

   const next={...old};

   if(Object.prototype.hasOwnProperty.call(
    next,item.itemId
   )){

    delete next[item.itemId];

   }else if(positive(item.available)){

    next[item.itemId]=

     units(item.available)>=1000n

      ?'1'

      :item.available;

   }

   return next;

  });

 }

 function selectAll(){

  setQuantities(

   Object.fromEntries(

    availableItems.map(item=>[

     item.itemId,

     item.available

    ])

   )

  );

 }

 function checkProfileText(value:string){

  const text=value.trim();

  return text.length>=5&&

   text.length<=500&&

   !/[^\s@]+@[^\s@]+\.[^\s@]+/u.test(text)&&

   !/(?:\+?\d[\s().-]*){8,}/u.test(text);

 }

 async function submit(){

  if(

   !scope||

   !permitted||

   !row||

   row.workflowVersion!==2||

   !row.canRegister||

   row.isOwner||

   registrationId||

   lock.current||

   uncertain||

   !!source.error

  )return;

  setError('');

  if(!confirmed){setError('Vui lòng xác nhận thông tin trước khi gửi.');return;}

  if(!selected.length||selected.length>50){

   setError('Chọn ít nhất một vật phẩm.');

   return;

  }

  const invalid=selected.some(item=>{

   const quantity=quantities[item.itemId]??'';

   return !positive(quantity)||

    !positive(item.available)||

    units(quantity)>units(item.available);

  });

  if(invalid){

   setError(

    'Số lượng không hợp lệ hoặc vượt mức khả dụng.'

   );

   return;

  }

  if(

   !checkProfileText(intro)||

   !checkProfileText(reason)

  ){

   setError(

    'Nhập giới thiệu và lý do từ 5 đến 500 ký tự. '+

    'Không nhập thông tin liên hệ riêng tư.'

   );

   return;

  }

  if(!areas.some(area=>area.id===areaId)){

   setError('Vui lòng chọn tỉnh hoặc thành phố.');

   return;

  }

  lock.current=true;

  setBusy(true);

  try{

   const result=await request(

    path+'/v2/registrations',

    scope,

    'POST',

    {

     introduction:intro.trim(),

     reason:reason.trim(),

     areaId,

     confirmedInformation:confirmed,
     ...(row.canShareVerifiedEmail===true&&shareVerifiedEmail&&{shareVerifiedEmail:true}),

     items:selected.map(item=>({

      itemId:item.itemId,

      quantity:quantities[item.itemId]

     }))

    }

   ) as {

    id?:string;

    workflowVersion?:number;

   };

   if(

    !isId(result.id)||

    result.workflowVersion!==2

   ){

    setUncertain(true);

    setError(

     'Chưa xác định được kết quả gửi. '+

     'Hãy kiểm tra Hoạt động của tôi.'

    );

    return;

   }

   setSubmittedId(String(result.id));

   setIntro('');

   setReason('');

   setConfirmed(false);
   setShareVerifiedEmail(false);

   refresh(value=>value+1);

  }catch(e){

   setError(getApiErrorMessage(e));

   // Check for an existing registration before
   // allowing a retry after an uncertain response.

   setUncertain(true);

   refresh(value=>value+1);

  }finally{

   lock.current=false;

   setBusy(false);

  }

 }

 return <aside

  className="aidreg2-window"

  role="region"

  aria-label="Hồ sơ đăng ký tương trợ"

  aria-busy={busy}

 >

  <header className="aidreg2-header">

   <div>

    <strong>

     {kind==='support'

      ?'Đăng ký hỗ trợ'

      :'Đăng ký nhận vật phẩm'}

    </strong>

    <small>Community Connect</small>

   </div>

   <button

    type="button"

    disabled={busy}

    aria-label="Đóng hồ sơ"

    onClick={onClose}

   >×</button>

  </header>

  <div className="aidreg2-body">

   {!permitted?

    <p>Tài khoản chưa đủ quyền đăng ký.</p>

   :source.error?

    <>

     <p role="alert">{source.error}</p>

     <button

      type="button"

      onClick={()=>refresh(value=>value+1)}

     >Tải lại dữ liệu</button>

    </>

   :!row?

    <p role="status">Đang tải vật phẩm...</p>

   :row.workflowVersion!==2?

    <p>Phiên bản bài viết không hợp lệ.</p>

   :<>

    <div className="aidreg2-source">

     <small>Bài viết tương trợ</small>

     <strong>{row.title}</strong>

    </div>

    {registrationId?

     <div className="aidreg2-result">

      <strong>

       {registrationStatusV2==='APPROVED'

        ?'Hồ sơ đã được chấp nhận'

        :registrationStatusV2==='COMPLETED'

         ?'Chủ bài đã xác nhận hoàn thành'

         :registrationStatusV2==='REJECTED'

          ?'Hồ sơ đã bị từ chối'

          :registrationStatusV2==='CANCELLED'

           ?'Đăng ký đã được hủy'

           :'Hồ sơ đang chờ xét duyệt'}

      </strong>

      <p>

       Xem trạng thái và vật phẩm đã đăng ký

       trong Hoạt động của tôi.

      </p>

      <a href={activityUrl}>

       Xem hồ sơ đăng ký

      </a>

      {scope&&

       registrationStatusV2==='APPROVED'&&

       ctx.permissions.includes('message.use')&&

       <AidContactButton

        scope={scope}

        kind={kind}

        id={registrationId}

       />

      }

      {registration.error&&

       <p role="alert">{registration.error}</p>

      }

      <button

       type="button"

       onClick={()=>refresh(value=>value+1)}

      >Cập nhật trạng thái</button>

     </div>

    :!row.canRegister||row.isOwner?

     <p>Bài viết hiện không tiếp nhận đăng ký mới.</p>

    :<form

      className="aidreg2-form"
      onChange={event=>{if(!(event.target instanceof HTMLInputElement&&event.target.name==='ccmaConfirmR5'))setConfirmed(false);}}

      onSubmit={event=>{

       event.preventDefault();

       void submit();

      }}

     >

      <div className="aidreg3-columns"><section className="aidreg3-items">
      <div className="aidreg2-section-title">

       <strong>Vật phẩm đăng ký</strong>

       <small>Chọn từng phần hoặc toàn bộ</small>

      </div>

      <div className="aidreg2-selection">

       <button

        type="button"

        disabled={busy||uncertain||!availableItems.length}

        onClick={selectAll}

       >Chọn toàn bộ số lượng</button>

       <button

        type="button"

        disabled={busy||uncertain}

        onClick={()=>setQuantities({})}

       >Bỏ chọn</button>

      </div>

      <div className="aidreg2-items">

       {items.map(item=>{

        const checked=

         Object.prototype.hasOwnProperty.call(

          quantities,item.itemId

         );

        const available=positive(item.available);

        return <article

         key={item.itemId}

         className={

          'aidreg2-item'+

          (checked?' selected':'')

         }

        >

         <label className="aidreg2-item-label">

          <input

           type="checkbox"

           checked={checked}

           disabled={busy||uncertain||!available}

           onChange={()=>toggle(item)}

          />

          <strong>{item.name}</strong>

          <small>

           Còn {displayAidQuantity(item.available,item.unit)}

          </small>

         </label>

         {checked&&

          <div className="aidreg2-quantity">

           <input

            aria-label={'Số lượng '+item.name}

            type="text"

            inputMode="decimal"

            value={quantities[item.itemId]??''}

            disabled={busy||uncertain}

            required

            maxLength={13}

            onChange={event=>{

             const value=event.target.value

              .replace(',','.');

             setQuantities(old=>({

              ...old,

              [item.itemId]:value

             }));

            }}

           />

           <span>{item.unit}</span>

          </div>

         }

        </article>;

       })}

      </div>

      </section><section className="aidreg3-profile">
      <div className="aidreg2-section-title">

       <strong>Thông tin đăng ký</strong>

      </div>

      <label className="aidreg2-field">

       Giới thiệu bản thân *

       <textarea

        required

        minLength={5}

        maxLength={500}

        rows={3}

        disabled={busy||uncertain}

        value={intro}

        onChange={e=>setIntro(e.target.value)}

        placeholder="Giới thiệu ngắn gọn..."

       />

       <small>{intro.length}/500</small>

      </label>

      <label className="aidreg2-field">

       Lý do đăng ký *

       <textarea

        required

        minLength={5}

        maxLength={500}

        rows={4}

        disabled={busy||uncertain}

        value={reason}

        onChange={e=>setReason(e.target.value)}

        placeholder={kind==='support'

         ?'Lý do muốn tham gia hỗ trợ...'

         :'Lý do cần vật phẩm...'}

       />

       <small>{reason.length}/500</small>

      </label>

      <label className="aidreg2-field">

       Tỉnh / Thành phố *

       <select

        required

        disabled={busy||uncertain||!areas.length}

        value={areaId}

        onChange={e=>setAreaId(e.target.value)}

       >

        <option value="">Chọn khu vực</option>

        {areas.map(area=>

         <option key={area.id} value={area.id}>

          {area.name}

         </option>

        )}

       </select>

      </label>

      {!areas.length&&

       <p role="status">

        Chưa có danh mục tỉnh/thành phố phù hợp.

       </p>

      }

      <div className="aidreg2-privacy">

       Không nhập địa chỉ nhà, số điện thoại

       hoặc thông tin cá nhân nhạy cảm.

       Hồ sơ chỉ dành cho các bên có quyền xem.

       Messenger là chức năng giao tiếp tùy chọn.

      </div>

      {row?.canShareVerifiedEmail===true&&<label className="ccma-registration-confirm"><input type="checkbox" checked={shareVerifiedEmail} disabled={busy||uncertain} onChange={e=>setShareVerifiedEmail(e.target.checked)}/><span>Tùy chọn: đồng ý cho chủ bài xem email tài khoản đã xác minh sau khi đăng ký được chấp nhận, trong thời gian thực hiện. Có thể thu hồi trong Hoạt động của tôi. Không cần cung cấp email để đăng ký.</span></label>}
      <label className="ccma-registration-confirm"><input type="checkbox" name="ccmaConfirmR5" checked={confirmed} disabled={busy||uncertain} onChange={e=>setConfirmed(e.target.checked)} required/><span>Tôi xác nhận thông tin và số lượng đăng ký là chính xác. Tôi hiểu việc gửi đăng ký không đồng nghĩa với đã được chấp nhận hoặc xác minh danh tính.</span></label>
      </section></div>
      {error&&

       <p role="alert" className="aidreg2-error">

        {error}

       </p>

      }

      {uncertain&&

       <div className="aidreg2-result">

        <a href={activityUrl}>

         Kiểm tra Hoạt động của tôi

        </a>

        <button

         type="button"

         disabled={busy}

         onClick={onClose}

        >Đóng và kiểm tra lại bài viết</button>

       </div>

      }

      <footer className="aidreg2-footer">

       <span>

        Đã chọn {selected.length} loại vật phẩm
        {selected.length>0&&<ul className="ccma-registration-summary">{selected.map(item=><li key={item.itemId}>{item.name}: {positive(quantities[item.itemId]??'')?displayAidQuantity(quantities[item.itemId]??'',item.unit):'Chưa hợp lệ'}</li>)}</ul>}

       </span>

       <button

        className="aidreg2-submit"

        type="submit"

        disabled={

         busy||

         uncertain||

         !selected.length||

         !confirmed||

         !areas.length||

         !row.canRegister

        }

       >

        {busy

         ?'Đang gửi hồ sơ...'

         :'Gửi hồ sơ đăng ký'}

       </button>

      </footer>

     </form>

    }

   </>}

  </div>

 </aside>;

}

function LegacyAidMessengerProposalV2({
 ctx,kind,id,onClose
}:{
 ctx:Context;
 kind:'support'|'resource';
 id:string;
 onClose:()=>void;
}){
 const scope=ctx.scope;
 const path=base[kind]+'/'+id;

 const [revision,refresh]=useState(0);
 const result=useRead<Row>(scope,path,revision);
 const row=result.data;

 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [submittedId,setSentId]=useState('');

 const lookup=useRead<{
  registrationId:string|null
 }>(
  scope,
  scope&&!ctx.roles.includes('ADMIN')
   ?'/me'+path+'/active-registration'
   :null,
  revision
 );

 const lookupId=lookup.data?.registrationId;

 const lookupReady=
  lookupId===null||isId(lookupId);

 const sentId=submittedId||
  (isId(lookupId)?lookupId:'');

 const [minimized,setMinimized]=useState(false);
 const lock=useRef(false);
 const [openingChat,setOpeningChat]=useState(false);
 const chatController=useRef<AbortController|null>(null);

 useEffect(()=>()=>{
  chatController.current?.abort();
 },[scope,kind,id]);


 const registrationPath=sentId
  ?(kind==='support'
    ?'/support/pledges/'
    :'/resource-requests/')+sentId
  :null;

 const registration=useRead<Row>(
  scope,registrationPath,revision
 );

 const permitted=!!scope&&
  !ctx.roles.includes('ADMIN')&&
  (kind==='resource'||
   ctx.permissions.includes('support.pledge'));

 async function submit(form:HTMLFormElement){
  if(!scope||!row||!permitted||
     row.isOwner||lock.current||sentId||!lookupReady||lookup.error)return;

  setError('');

  let body:object={};

  if(row.wholePackage){
   if(!canRequestWholeAidV11(row,kind)){
    setError('Bài viết hiện không nhận thêm đề nghị.');
    return;
   }
  }else if(kind==='support'){
   const data=new FormData(form);

   const items=(row.items??[]).flatMap(item=>{
    const quantity=String(
     data.get('i'+item.id)??''
    ).trim();

    return quantity?[{
     itemId:item.id,
     quantity,
     remaining:item.remaining
    }]:[];
   });

   if(!items.length||
    items.some(item=>
     !positive(item.quantity)||
     units(item.quantity)>units(item.remaining)
    )){
    setError('Nhập số lượng hợp lệ và không vượt mức còn cần.');
    return;
   }

   body={
    items:items.map(({itemId,quantity})=>({
     itemId,quantity
    }))
   };
  }else{
   const data=new FormData(form);
   const quantity=String(
    data.get('quantity')??''
   ).trim();

   if(!row.available||
      !positive(quantity)||
      units(quantity)>units(row.available)){
    setError('Số lượng không hợp lệ hoặc vượt mức khả dụng.');
    return;
   }

   body={quantity};
  }

  lock.current=true;
  setBusy(true);

  try{
   const response=await request(
    path+(kind==='support'?'/pledges':'/requests'),
    scope,
    'POST',
    body
   ) as {id?:string};

   if(!isId(response.id)){
    setError(
     'Không xác định được mã đăng ký. '+
     'Hãy kiểm tra Hoạt động của tôi trước khi gửi lại.'
    );
    return;
   }

   setSentId(response.id!);
   refresh(value=>value+1);
  }catch(error){
   setError(getApiErrorMessage(error));
   refresh(value=>value+1);
  }finally{
   lock.current=false;
   setBusy(false);
  }
 }

 const activityUrl='/registrations?kind='+
  (kind==='support'?'pledges':'receiving')+
  (sentId?'&id='+sentId:'');

 const status=registration.data?.status;
 async function openAcceptedAidChat(){
  if(
   !scope||
   !sentId||
   openingChat||
   chatController.current||
   ctx.roles.includes('ADMIN')||
   !ctx.permissions.includes('message.use')||
   registration.data?.id!==sentId||
   !['APPROVED','IN_PROGRESS'].includes(
    registration.data?.status??''
   )
  )return;

  const controller=new AbortController();

  chatController.current=controller;
  setOpeningChat(true);
  setError('');

  try{
   await openDirectAidChat(
    scope,
    kind,
    sentId,
    controller.signal
   );

   if(!controller.signal.aborted){
    onClose();
   }

  }catch(error){

   if(!controller.signal.aborted){
    setError(getApiErrorMessage(error));
    refresh(value=>value+1);
   }

  }finally{

   chatController.current=null;

   if(!controller.signal.aborted){
    setOpeningChat(false);
   }

  }
 }


 return <aside
  className={'aidm2-window'+
   (minimized?' aidm2-minimized':'')}
  role="region"
  aria-label="Đăng ký thiện nguyện"
  aria-busy={busy}>

  <header className="aidm2-header">
   <span className="aidm2-avatar">
    <DiscoveryIcon kind={kind}/>
   </span>

   <div className="aidm2-header-copy">
    <strong>{kind==='support'?'Đăng ký hỗ trợ':'Đăng ký nhận'}</strong>
    <small>Thông tin hoạt động</small>
   </div>

   <button type="button"
    aria-label={minimized?'Mở rộng':'Thu nhỏ'}
    onClick={()=>setMinimized(value=>!value)}>
    {minimized?'+':'−'}
   </button>

   <button type="button"
    aria-label="Đóng cửa sổ"
    disabled={busy||openingChat}
    onClick={onClose}>×</button>
  </header>

  {!minimized&&<>
   <div className="aidm2-body">

    {result.error&&
     <p role="alert" className="aidm2-error">
      {result.error}
     </p>}

    {!row&&!result.error&&
     <p role="status">Đang tải bài viết...</p>}

    {row&&<>
     <a href={path} className="aidm2-source">
      <small>Bài viết liên quan</small>
      <strong>
       {row.title??row.name??names[kind]}
      </strong>
      <span>Xem bài viết →</span>
     </a>

     {!scope?
      <div className="aidm2-message">
       Đăng nhập để gửi đề nghị tương trợ.
       <a href="/login">Đăng nhập</a>
      </div>
     :row.isOwner?
      <div className="aidm2-message">
       Đây là bài viết của bạn.
       <a href={'/registrations?kind='+kind+'&id='+id}>
        Quản lý đăng ký
       </a>
      </div>
     :!permitted?
      <p className="aidm2-message">
       Tài khoản hiện không có quyền gửi đề nghị.
      </p>
     :sentId?
      <div className="aidm2-success">
       <strong>
        {status
         ?registrationStatus(status,true)
         :'Đang kiểm tra phản hồi'}
       </strong>

       <p>
        {status==='APPROVED'
         ?'Đề nghị đã được chấp nhận.'
         :status
          ?registrationHint(status,row.wholePackage,true)
          :'Đang chờ cập nhật phản hồi.'}
       </p>

       {registration.error&&
        <p role="alert">{registration.error}</p>}

       <a href={activityUrl}>
        Xem trong Hoạt động của tôi
       </a>

       <button type="button"
        className="aidm2-secondary"
        onClick={()=>refresh(value=>value+1)}>
        Cập nhật phản hồi
       </button>


      </div>
     :!lookupReady||lookup.error?
      <div className="aidm2-message">

       <strong>
        {lookup.error
         ?'Không thể kiểm tra đăng ký'
         :'Đang kiểm tra đề nghị hiện tại...'}
       </strong>

       {lookup.error&&<>
        <p role="alert">{lookup.error}</p>

        <button
         type="button"
         className="aidm2-secondary"
         onClick={()=>refresh(value=>value+1)}
        >
         Thử lại
        </button>
       </>}

       <p>
        Hệ thống kiểm tra đăng ký trước khi
        cho phép gửi đề nghị mới.
       </p>

       <a href={activityUrl}>
        Xem đăng ký của tôi
       </a>

      </div>
     :<form className="aidm2-form"
       onSubmit={event=>{
        event.preventDefault();
        void submit(event.currentTarget);
       }}>

       <div className="aidm2-message">
        {kind==='support'
         ?'Bạn muốn hỗ trợ những vật phẩm nào?'
         :'Bạn muốn đăng ký nhận vật phẩm nào?'}
       </div>

       {kind==='support'?
        (row.items??[]).filter(item=>
         positive(item.remaining)
        ).map(item=>
         <div key={item.id} className="aidm2-item">
          <strong>{item.name}</strong>
          <small>
           {displayAidQuantity(
            item.remaining,
            item.unit
           )}
          </small>

          {!row.wholePackage&&
           <label>
            Số lượng hỗ trợ
            <input
             name={'i'+item.id}
             inputMode="decimal"
             pattern={quantityPattern}
             placeholder="Không chọn"
             disabled={busy||openingChat}
            />
           </label>}
         </div>)
       :row.wholePackage?
        resourceLines(row).map(item=>
         <div key={item.id} className="aidm2-item">
          <strong>{item.name}</strong>
          <small>
           {displayAidQuantity(item.quantity,item.unit)}
          </small>
         </div>)
       :<div className="aidm2-item">
         <strong>Số lượng khả dụng</strong>
         <small>
          {row.available
           ?displayAidQuantity(row.available,row.unit)
           :'Chưa xác định'}
         </small>

         <label>
          Số lượng muốn nhận
          <input
           name="quantity"
           inputMode="decimal"
           pattern={quantityPattern}
           required
           disabled={busy||openingChat}
          />
         </label>
        </div>}

       <p className="aidm2-note">
        Chủ bài cần chấp nhận đề nghị trước khi
        trao đổi tương trợ. Không gửi thông tin
        cá nhân nhạy cảm.
       </p>

       <button type="submit"
        className="aidm2-primary"
        disabled={
         busy||!lookupReady||!!lookup.error||
         (row.wholePackage&&!canRequestWholeAidV11(row,kind))||
         (!row.wholePackage&&kind==='support'&&
          !row.items?.some(item=>positive(item.remaining)))||
         (!row.wholePackage&&kind==='resource'&&
          (!row.available||!positive(row.available)))
        }>
        {busy?'Đang gửi...':
         kind==='support'
          ?'Gửi đề nghị hỗ trợ'
          :'Gửi đề nghị nhận vật phẩm'}
       </button>
      </form>}
    </>}


    {sentId&&!row&&
     <div className="aidm2-success">

      <strong>
       {status
        ?registrationStatus(status,true)
        :'Đang kiểm tra phản hồi'}
      </strong>

      <a href={activityUrl}>
       Xem trong Hoạt động của tôi
      </a>

      {registration.error&&
       <p role="alert">{registration.error}</p>}

      <button
       type="button"
       className="aidm2-secondary"
       disabled={openingChat}
       onClick={()=>refresh(value=>value+1)}
      >
       Cập nhật phản hồi
      </button>

     </div>}

    {sentId&&
     registration.data?.id===sentId&&
     ['APPROVED','IN_PROGRESS'].includes(status??'')&&
     scope&&
     ctx.permissions.includes('message.use')&&
     !ctx.roles.includes('ADMIN')&&

     <section className="aidm2-chat-ready">

      <div className="aidm2-chat-ready-heading">

       <span className="aidm2-ready-icon"
        aria-hidden="true">
        ✓
       </span>

       <div>
        <strong>
         Đề nghị đã được chấp nhận
        </strong>

        <small>
         Sẵn sàng kiểm tra quyền liên hệ
        </small>
       </div>

      </div>

      <p>
       Bạn có thể mở Messenger để trao đổi
       về nội dung tương trợ nếu hai bên
       đáp ứng điều kiện liên hệ.
      </p>

      <button
       type="button"
       className="aidm2-primary"
       disabled={openingChat}
       onClick={()=>void openAcceptedAidChat()}
      >
       {openingChat
        ?'Đang mở Messenger...'
        :'Mở cuộc trò chuyện'}
      </button>

     </section>}
{error&&
     <p role="alert" className="aidm2-error">
      {error}
     </p>}
   </div>

   <footer className="aidm2-footer">
    <input
     aria-label="Tin nhắn tương trợ"
     placeholder="Trao đổi khi được phép liên hệ..."
     disabled
    />
    <span aria-hidden="true">➤</span>
   </footer>
  </>}
 </aside>;
}
function aidFeedStatusV8(
 row:Row,
 kind:DiscoveryKind
):{state:string;label:string}{

 if(kind==='volunteer'){
  return {
   state:row.status,
   label:statusLabels[row.status]??'Chưa xác định'
  };
 }

 // Terminal listing status takes precedence.

 if(['CANCELLED','REJECTED','COMPLETED'].includes(row.status)){
  return {
   state:row.status,
   label:statusLabels[row.status]??'Chưa xác định'
  };
 }

 const active=[
  'APPROVED',
  'AVAILABLE',
  'RESERVED',
  'IN_PROGRESS'
 ].includes(row.status);

 if(!active){
  return {
   state:row.status,
   label:statusLabels[row.status]??'Chưa xác định'
  };
 }

 // Never infer an agreement from reserved quantity.

 const coverage=row.aidCoverage??'UNKNOWN';

 const supportLabels:Record<string,string>={
  OPEN:'Đang tìm người hỗ trợ',
  WAITING_AGREEMENT:'Đang chờ thống nhất',
  PARTIALLY_SUPPORTED:'Đã có người hỗ trợ một phần',
  FULLY_SUPPORTED:'Đã có người hỗ trợ',
  COMPLETED:'Hoàn thành',
  UNKNOWN:'Chưa xác định tiến độ'
 };

 const resourceLabels:Record<string,string>={
  OPEN:'Đang tìm người nhận',
  WAITING_AGREEMENT:'Đang chờ thống nhất',
  PARTIALLY_SUPPORTED:'Đã có người nhận một phần',
  FULLY_SUPPORTED:'Đã có người nhận',
  COMPLETED:'Hoàn thành',
  UNKNOWN:'Chưa xác định tiến độ'
 };

 const labels=kind==='support'
  ?supportLabels
  :resourceLabels;

 return {
  state:labels[coverage]?coverage:'UNKNOWN',
  label:labels[coverage]??labels.UNKNOWN!
 };
}

export function AidFeedCard({row,kind,categories,ctx}:{row:Row;kind:DiscoveryKind;categories:Option[];ctx:Context}){
 const [expanded,expand]=useState(false);
 const descriptionId=useId();
 const area=ctx.areas.find(value=>value.id===row.areaId)?.name;
 const category=categories.find(value=>value.id===row.categoryId)?.name;
 const title=row.title??row.name??names[kind];
 const href=kind==='volunteer'?'/mutual-aid/volunteers?task='+row.id:base[kind]+'/'+row.id;
 const long=(row.description?.length??0)>240;
 const feedState=aidFeedStatusV8(row,kind);

 const status=feedState.label;
 const canBegin=!!ctx.scope&&!ctx.roles.includes('ADMIN')&&(kind!=='support'||ctx.permissions.includes('support.pledge'));
 const actionLabel=
  kind==='volunteer'
   ?'Tham gia tình nguyện'
   :!canBegin
    ?'Xem chi tiết'
    :[
      'FULLY_SUPPORTED',
      'COMPLETED',
      'CANCELLED',
      'REJECTED'
     ].includes(feedState.state)
     ?'Xem kết quả'
     :feedState.state==='WAITING_AGREEMENT'
      ?'Xem đề nghị'
      :feedState.state==='UNKNOWN'
       ?'Xem chi tiết'
       :kind==='support'
        ?'Đề nghị hỗ trợ'
        :'Đề nghị nhận vật phẩm';
 const [menuOpen,setMenuOpen]=useState(false);
 const [contactOpen,setContactOpen]=useState(false);
 const [manageOpen,setManageOpen]=useState(false);
 const [deleting,setDeleting]=useState(false);
 const [menuError,setMenuError]=useState('');
 const deleteLock=useRef(false);

 const detail=useRead<Row>(
  ctx.scope,
  ctx.scope&&kind!=='volunteer'&&
  (menuOpen||contactOpen)
   ?base[kind]+'/'+row.id
   :null
 );

 const isOwner=detail.data?.isOwner===true;

 async function deletePost(){
  if(!ctx.scope||!isOwner||
     kind==='volunteer'||deleteLock.current)
   return;

  if(!window.confirm(
   'Xóa bài viết này khỏi bảng tin? Các cam kết liên quan sẽ được xử lý theo quy định.'
  ))return;

  deleteLock.current=true;
  setDeleting(true);
  setMenuError('');

  try{
   await request(
    base[kind]+'/'+row.id+
    (kind==='support'?'/withdraw':'/cancel'),
    ctx.scope,
    'POST'
   );

   window.location.reload();
  }catch(error){
   setMenuError(getApiErrorMessage(error));
  }finally{
   deleteLock.current=false;
   setDeleting(false);
  }
 }

 return <article className="ccw-panel ccw-post ccma-discovery-card ccma-social-post aidv7-feed-card" data-kind={kind}>
  <header className="ccw-post-head">
   <span className="ccma-social-avatar" aria-hidden="true"><DiscoveryIcon kind={kind}/></span>
   <div className="ccw-post-author">
    <strong>{names[kind]}</strong><span className="aidv7-community-label">Cộng đồng thiện nguyện</span>
    <small>{row.createdAt&&<time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleString('vi-VN',{dateStyle:'medium',timeStyle:'short'})}</time>}
     {row.createdAt&&area&&' · '}{area}</small>
   </div>
   {kind!=='volunteer'&&ctx.scope&&
 !ctx.roles.includes('ADMIN')&&

 <details
  className="ccma-social-menu aidv52-menu"
  onToggle={e=>setMenuOpen(e.currentTarget.open)}
 >
  <summary aria-label="Tùy chọn bài viết">
   <FeedIcon name="more"/>
  </summary>

  <div className="ccw-panel aidv52-menu-panel">

   {menuOpen&&!detail.data&&!detail.error&&
    <small>Đang tải tùy chọn...</small>
   }

   {detail.error&&
    <small role="alert">{detail.error}</small>
   }

   {isOwner&&
    <>
     <button
      type="button"
      onClick={()=>setManageOpen(true)}
     >
      Quản lý / chỉnh sửa bài viết
     </button>

     <a href={'/registrations?kind='+kind+'&id='+row.id}>
      Quản lý đăng ký
     </a>

     <hr/>

     {(kind==='resource'?ctx.flags.resourceWrite:
       ctx.flags.supportDirectPublish===true)&&

      <button
       type="button"
       className="aidv52-danger"
       disabled={deleting}
       onClick={()=>void deletePost()}
      >
       {deleting?'Đang xóa...':'Xóa bài viết'}
      </button>
     }
    </>
   }

   {detail.data&&!isOwner&&ctx.flags.aidReports&&
    <AidReport
     scope={ctx.scope}
     kind={kind}
     id={row.id}
    />
   }

   {menuError&&
    <p role="alert">{menuError}</p>
   }

  </div>
 </details>
}
  </header>
  <div className="ccma-social-copy">
   <div className="ccma-social-labels">
    {category&&<span>{category}</span>}
    {status&&<span
 className="ccma-social-state aidv8-state"
 data-state={feedState.state}
>
 {status}
</span>}
    {kind==='support'&&row.priority&&priorityLabels[row.priority]&&<span>{priorityLabels[row.priority]}</span>}
   </div>
   <h2><a href={href}>{title}</a></h2>
   {row.description&&<p id={descriptionId}>{long&&!expanded?row.description.slice(0,240)+'…':row.description}</p>}
   {long&&<button type="button" className="ccma-social-more" aria-expanded={expanded} aria-controls={descriptionId}
    onClick={()=>expand(value=>!value)}>{expanded?'Thu gọn':'Xem thêm'}</button>}

    {kind==='support'&&!!row.items?.length&&<><h3 className="ccma-list-title aidv7-list-title">Vật phẩm cần hỗ trợ</h3><ul className="ccma-social-items aidv7-support-items">{row.items.map(item=><li key={item.id}>
    <AidItemProgressV7
 name={item.name}
 needed={item.needed}
 reserved={item.reserved}
 received={item.received}
 unit={item.unit}
/>
   </li>)}</ul></>}
    {kind==='resource'&&
 row.total!==undefined&&
 row.reserved!==undefined&&
 row.delivered!==undefined&&
 <AidItemProgressV7
  name="Tiến độ cho tặng" kind="resource"
  needed={row.total}
  reserved={row.reserved}
  received={row.delivered}
  unit={row.unit??''}
 />
}

{kind==='resource'&&row.wholePackage&&<><h3 className="ccma-list-title">Vật phẩm trong gói</h3><p className="ccma-social-stock">Gói gồm {resourceLines(row).length} loại vật phẩm · đăng ký nhận toàn bộ</p>
     <ul className="ccma-social-items">{resourceLines(row).map(item=><li key={item.id}><div className="ccma-item-title"><strong>{item.name}</strong><span>{displayAidQuantity(item.quantity,item.unit)}</span></div></li>)}</ul></>}
    {row.available!==undefined&&!(kind==='resource'&&row.wholePackage)&&<p className="ccma-social-stock">Còn {displayAidQuantity(row.available,kind==='volunteer'?'vị trí':row.unit)}</p>}
   {kind!=='volunteer'&&<PublicAidMedia scope={ctx.scope} kind={kind} id={row.id} title={title} compact href={href}/>}
</div>
  {kind==='volunteer'?<footer className="aidv52-actions"><AidShareAction href={href}/><a className="aidv52-action" href={href}>{actionLabel}</a></footer>:
 <AidSocialActions key={(ctx.scope??'guest')+':'+kind+':'+row.id} scope={ctx.roles.includes('ADMIN')?null:ctx.scope} kind={kind} id={row.id}>
  <button
   type="button"
   className="aidv52-action"
   title={actionLabel}
   onClick={()=>setContactOpen(true)}
  >
   <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
   >
    <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-4A8.5 8.5 0 1 1 21 11.5Z"/>
   </svg>

    {actionLabel}
  </button>
 <AidShareAction href={href}/>
 </AidSocialActions>}

{kind!=='volunteer'&&contactOpen&&
 <AidMessengerProposalV2 workflowVersion={row.workflowVersion} ctx={ctx}
  kind={kind}
  id={row.id}
  onClose={()=>setContactOpen(false)}
 />}

{kind!=='volunteer'&&manageOpen&&

 <Modal
  open={manageOpen}
  title="Quản lý bài viết"
  onClose={()=>setManageOpen(false)}
 >
  <Detail
   ctx={ctx}
   kind={kind}
   id={row.id}
   own={true}
  />
 </Modal>
}
 </article>;
}

type SavedAidEntryV11={
 id:string;
 kind:'support'|'resource';
 title:string;
};

function SavedAidPostsV11({
 scope,onClose
}:{
 scope:string;
 onClose:()=>void;
}){

 const [cursor,setCursor]=useState('');
 const [revision,refresh]=useState(0);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const lock=useRef(false);

 const result=useRead<unknown>(
  scope,
  '/mutual-aid/saved'+
   (cursor?'?cursor='+encodeURIComponent(cursor):''),
  revision
 );

 let page:{
  items:SavedAidEntryV11[];
  nextCursor:string|null;
 }|undefined;

 let readError=result.error;

 try{

  if(result.data){

   const raw=result.data as {
    items?:unknown[];
    nextCursor?:unknown;
   };

   if(
    !Array.isArray(raw.items)||
    !(raw.nextCursor===null||isId(raw.nextCursor))
   ){
    throw new Error('Danh sách bài đã lưu không hợp lệ.');
   }

   const items=raw.items.map(value=>{

    if(!value||typeof value!=='object')
     throw new Error('Dữ liệu bài viết không hợp lệ.');

    const item=value as SavedAidEntryV11;

    if(
     !isId(item.id)||
     !['support','resource'].includes(item.kind)||
     typeof item.title!=='string'
    ){
     throw new Error('Dữ liệu bài viết không hợp lệ.');
    }

    return item;
   });

   page={
    items,
    nextCursor:raw.nextCursor as string|null
   };
  }

 }catch(e){

  readError=getApiErrorMessage(e);

 }

 async function remove(item:SavedAidEntryV11){

  if(lock.current)return;

  lock.current=true;
  setBusy(true);
  setError('');

  try{

   await request(
    '/mutual-aid/'+item.kind+'/'+item.id+'/interactions',
    scope,
    'POST',
    {action:'SAVE',active:false}
   );

   refresh(value=>value+1);

  }catch(e){

   setError(getApiErrorMessage(e));

  }finally{

   lock.current=false;
   setBusy(false);

  }
 }

 return <Modal
  open={true}
  title="Bài viết đã lưu"
  onClose={onClose}
 >

  <section style={{
   display:'grid',
   gap:12
  }}>

   <p className="ccw-muted">
    Xem lại các bài tương trợ đã lưu và còn
    được phép truy cập.
   </p>

   {error&&<p role="alert">{error}</p>}

   <Feedback
    error={readError}
    loading={!page&&!readError}
   >

    {page&&!page.items.length&&
     <p>
      Trang này không có bài đã lưu
      còn khả dụng.
     </p>}

    {page?.items.map(item=>
     <article
      key={item.kind+':'+item.id}
      className="ccw-panel"
      style={{
       padding:14,
       display:'flex',
       flexWrap:'wrap',
       alignItems:'center',
       gap:12,
       borderRadius:10
      }}
     >

      <div style={{
       flex:1,
       minWidth:160,
       display:'grid',
       gap:6
      }}>

       <small>{names[item.kind]}</small>

       <a href={base[item.kind]+'/'+item.id}>
        <strong>{item.title}</strong>
       </a>

      </div>

      <button
       type="button"
       className="ccw-button ccw-outline"
       disabled={busy}
       onClick={()=>void remove(item)}
      >
       Bỏ lưu
      </button>

     </article>
    )}

    <div className="ccma-actions">

     {cursor&&
      <button
       type="button"
       className="ccw-button ccw-outline"
       disabled={busy}
       onClick={()=>setCursor('')}
      >
       Trang đầu
      </button>}

     {page?.nextCursor&&
      <button
       type="button"
       className="ccw-button ccw-outline"
       disabled={busy}
       onClick={()=>setCursor(page?.nextCursor??'')}
      >
       Trang sau
      </button>}

     <button
      type="button"
      className="ccw-button ccw-outline"
      disabled={busy}
      onClick={()=>refresh(value=>value+1)}
     >
      Làm mới
     </button>

    </div>

   </Feedback>

  </section>

 </Modal>;
}



// QA-MA-003

function AidComposer({ctx}:{ctx:Context}){
 const [savedOpen,setSavedOpen]=useState(false);
 const personal=!!ctx.scope&&!ctx.roles.includes('ADMIN');
 return <section className="ccma-market-heading">
  <div><h1>Hoạt động thiện nguyện</h1></div>
  <div className="ccma-market-toolbar"><div className="ccma-market-tools"><a className="ccma-market-current" href="/mutual-aid" aria-current="page">Khám phá</a>
   {personal&&<><button type="button" className="ccw-button ccw-outline" onClick={()=>setSavedOpen(true)}><FeedIcon name="bookmark"/> Đã lưu</button></>}
   </div>
   {!ctx.roles.includes('ADMIN')&&<details className="ccma-market-create"><summary>+ Đăng hoạt động</summary><nav aria-label="Đăng hoạt động">
    {ctx.flags.support?<a href="/support/requests/new">Đăng yêu cầu hỗ trợ</a>:<span>Yêu cầu hỗ trợ chưa khả dụng</span>}
    {ctx.flags.resourceWrite?<a href="/resources/new">Đăng vật phẩm cho tặng</a>:<span>Cho tặng chưa khả dụng</span>}
    {ctx.flags.volunteer&&<a href="/mutual-aid/volunteers">Khám phá nhiệm vụ tình nguyện</a>}
   </nav></details>}
  </div>
  {savedOpen&&personal&&ctx.scope&&<SavedAidPostsV11 key={ctx.scope} scope={ctx.scope} onClose={()=>setSavedOpen(false)}/>}
 </section>;
}

function Listing({ctx,kind,areaId}:{ctx:Context;kind:DiscoveryKind;areaId?:string}) {
 const [filters,setFilters]=useState(''),[cursor,setCursor]=useState(''),[revision,refresh]=useState(0);
 const [expanded,setExpanded]=useState(false);
 const cats=useRead<Option[]>(ctx.scope,kind==='volunteer'?null:categoryPath(kind));
 const result=useRead<unknown>(ctx.scope,base[kind]+'?limit=12'+(areaId?'&areaId='+areaId:'')+(filters?'&'+filters:'')+(cursor?'&cursor='+cursor:''),revision);
 let page:Page|undefined,error=result.error;
 try{if(result.data)page=asPage(result.data);}catch(e){error=getApiErrorMessage(e);}
 const loading=!page&&!error;
 const filterCount=Array.from(new URLSearchParams(filters).keys()).filter(key=>key!=='q').length;
 return <section className="ccma-section ccma-discovery" aria-busy={loading}>
  <form className="ccw-form ccma-search" onSubmit={e=>{
   e.preventDefault();const params=new URLSearchParams();
   for(const [key,value] of new FormData(e.currentTarget))if(typeof value==='string'&&value.trim())params.set(key,value.trim());
   setCursor('');setFilters(params.toString());setExpanded(false);refresh(v=>v+1);
  }} onReset={()=>{setCursor('');setFilters('');setExpanded(false);refresh(v=>v+1);}}>
   <div className="ccma-search-row">
    <input type="search" name="q" maxLength={100} aria-label="Tìm kiếm" placeholder={`Tìm ${names[kind].toLowerCase()}…`}/>
    <button type="submit" className="ccw-button ccw-outline">Tìm</button>
    <button type="button" className="ccw-button ccw-outline" aria-expanded={expanded} aria-controls="ccma-filter-fields" onClick={()=>setExpanded(v=>!v)}>Bộ lọc{filterCount?` (${filterCount})`:''}</button>
   </div>
   <div id="ccma-filter-fields" hidden={!expanded}>
    <div className="ccma-filter-fields">
     {kind!=='volunteer'&&<label>Danh mục<select name="categoryId"><option value="">Tất cả danh mục</option><Options values={cats.data??[]}/></select></label>}
     {!areaId&&<label>Địa bàn<select name="areaId"><option value="">Tất cả địa bàn</option><Options values={ctx.areas}/></select></label>}
     {kind==='support'&&<label>Mức ưu tiên<select name="priority"><option value="">Tất cả</option><option value="NORMAL">Bình thường</option><option value="HIGH">Ưu tiên cao</option><option value="URGENT">Khẩn cấp</option></select></label>}
     <div className="ccma-actions"><button type="submit" className="ccw-button ccw-primary">Áp dụng</button><button type="reset" className="ccw-button ccw-outline">Đặt lại</button></div>
    </div>
   </div>
  </form>
  <div className="ccma-section-head"><h2>{discoveryHeadings[kind]}</h2><button type="button" className="ccma-refresh" disabled={loading} onClick={()=>{setCursor('');refresh(v=>v+1);}}>↻ Làm mới</button></div>
  {cats.error&&<p role="alert" className="ccma-feedback">Không tải được danh mục: {cats.error}</p>}
  <Feedback error={error} loading={loading}>
   {page?.items.length?<div className="ccma-discovery-grid">{page.items.map(row=><DiscoveryCard key={row.id} row={row} kind={kind} categories={cats.data??[]} areas={ctx.areas}/>)}</div>:<div className="ccw-panel ccma-empty"><DiscoveryIcon kind={kind}/><h3>Chưa có nội dung phù hợp</h3><p className="ccw-muted">{filters?'Hãy thử thay đổi từ khóa hoặc bộ lọc.':'Nội dung đủ điều kiện hiển thị sẽ xuất hiện tại đây.'}</p></div>}
  </Feedback>
  {page&&(cursor||page.nextCursor)&&<div className="ccma-actions ccma-pagination">{cursor&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setCursor('')}>Trang đầu</button>}{page.nextCursor&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setCursor(page.nextCursor??'')}>Trang sau</button>}</div>}
 </section>;
}

const discoveryKinds=['support','resource','volunteer'] as const;
const feedLabels={support:'Cần hỗ trợ',resource:'Cho tặng',volunteer:'Tình nguyện'};
type FeedFilter={q:string;areaId:string;category:string;progress:string};
const emptyFilter:FeedFilter={q:'',areaId:'',category:'',progress:''};

function useFeedSource(ctx:Context,kind:DiscoveryKind,selected:DiscoveryKind|'all',filter:FeedFilter,cursor:string,revision=0){
 const [categoryKind,categoryId]=filter.category.split(':');
 const enabled=ctx.flags[kind]&&(selected==='all'||selected===kind)&&(!categoryKind||categoryKind===kind)&&(!filter.progress||kind!=='volunteer');
 const params=new URLSearchParams({limit:selected==='all'?'6':'12',
  ...(filter.q&&{q:filter.q}),...(filter.areaId&&{areaId:filter.areaId}),
  ...(kind==='volunteer'&&{status:'OPEN'}),
  ...(kind!=='volunteer'&&filter.progress&&{progress:filter.progress}),
  ...(kind!=='volunteer'&&categoryKind===kind&&categoryId&&{categoryId}),
  ...(cursor&&{cursor})});
 const result=useRead<unknown>(ctx.scope,enabled?base[kind]+'?'+params:null,revision);
 try{return {kind,enabled,error:result.error,page:result.data?asPage(result.data):undefined};}
 catch(error){return {kind,enabled,error:getApiErrorMessage(error),page:undefined};}
}

// QA-MA-001

// Read-only public progress; never infer item balances from the parent quantity.
function ResourcePublicProgress({row,compact=false}:{row:Row;compact?:boolean}){
  const items=row.itemProgress;
  if(!Array.isArray(items)||!items.length)
    return <small>Chưa có dữ liệu tiến độ xác thực.</small>;
  const valid=items.every(i=>i&&typeof i.itemId==='string'&&typeof i.name==='string'&&typeof i.unit==='string'&&
    [i.total,i.reserved,i.completed,i.available].every(v=>typeof v==='string'&&/^\d+(\.\d{1,3})?$/.test(v))&&
    units(i.total)>0n&&units(i.reserved)+units(i.completed)+units(i.available)===units(i.total));
  if(!valid)return <small>Chưa có dữ liệu tiến độ xác thực.</small>;
  return <>
    {(compact?items.slice(0,1):items).map(i=><AidItemProgressV7 key={i.itemId} name={i.name}
      kind="resource" needed={i.total} reserved={i.reserved} received={i.completed} unit={i.unit}/>)}
    {compact&&items.length>1&&<small>Còn {items.length-1} loại vật phẩm khác · xem chi tiết</small>}
  </>;
}

function AidCatalogCard({
  row,kind,categories,ctx
}:{
  row:Row;
  kind:DiscoveryKind;
  categories:Option[];
  ctx:Context;
}){

  const title=row.title??row.name??names[kind];

  const area=ctx.areas.find(
    value=>value.id===row.areaId
  )?.name;

  const category=categories.find(
    value=>value.id===row.categoryId
  )?.name;

  const href=kind==='volunteer'
    ?'/mutual-aid/volunteers?task='+row.id
    :base[kind]+'/'+row.id;

  const state=aidFeedStatusV8(row,kind);

  const firstItem=kind==='support'
    ?row.items?.[0]
    :undefined;

  const closed=[
    'FULLY_SUPPORTED',
    'COMPLETED',
    'CANCELLED',
    'REJECTED'
  ].includes(state.state);

  return <article
    className="ccma-catalog-card"
    data-kind={kind}
    data-state={state.state}
  >

    <a
      href={href}
      className="ccma-catalog-link"
      aria-label={'Xem chi tiết: '+title}
    >

      <div className="ccma-catalog-media">

        {kind==='volunteer'?

          <div className="ccma-catalog-cover">
            <div className="ccma-catalog-placeholder">
              <DiscoveryIcon kind={kind}/>
              <small>Hoạt động tình nguyện</small>
            </div>
          </div>

        :

          <MarketCatalogCoverR5
            key={JSON.stringify([ctx.scope,kind,row.id])}
            scope={ctx.scope}
            kind={kind}
            id={row.id}
            title={title}
          />

        }

        <span
          className="ccma-catalog-type"
          data-kind={kind}
        >
          {kind==='support'
            ?'Cần hỗ trợ'
            :kind==='resource'
              ?'Cho tặng'
              :'Tình nguyện'}
        </span>

      </div>

      <div className="ccma-catalog-body">

        <div className="ccma-catalog-meta">

          {category&&<small>{category}</small>}

          <span
            className="ccma-catalog-state"
            data-state={state.state}
          >
            {state.label}
          </span>

        </div>

        <h2>{title}</h2>

        <div className="ccma-catalog-location">

          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/>
            <circle cx="12" cy="10" r="2.5"/>
          </svg>

          <span>{area??'Chưa xác định khu vực'}</span>

        </div>

        {kind==='support'&&
          row.priority&&
          priorityLabels[row.priority]&&
          <small className="ccma-catalog-priority">
            Mức độ: {priorityLabels[row.priority]}
          </small>
        }

        <div className="ccma-catalog-progress">

          {firstItem&&
            <>

              <AidItemProgressV7
                name={firstItem.name}
                needed={firstItem.needed}
                reserved={firstItem.reserved}
                received={firstItem.received}
                unit={firstItem.unit}
              />

              {(row.items?.length??0)>1&&
                <small>
                  Còn {(row.items?.length??1)-1}
                  {' '}loại vật phẩm khác
                </small>
              }

            </>
          }

          {kind==='resource'&&row.wholePackage&&
            <div className="ccma-catalog-package ccma-package-r5">
              {resourceLines(row).slice(0,2).map(item=><span key={item.id}><strong>{item.name}</strong><small>Tổng: {displayAidQuantity(item.quantity,item.unit)}</small></span>)}
              {resourceLines(row).length>2&&<small>+ {resourceLines(row).length-2} loại khác</small>}
              <small>Xem chi tiết để kiểm tra số lượng khả dụng.</small>
            </div>
          }

          {kind==='resource'&&<ResourcePublicProgress row={row} compact/>}

          {row.available!==undefined&&
            kind!=='resource'&&
            <small className="ccma-catalog-stock">
              Còn {displayAidQuantity(
                row.available,
                kind==='volunteer'
                  ?'vị trí'
                  :row.unit
              )}
            </small>
          }

        </div>

        <div className="ccma-catalog-footer">

          {row.createdAt&&
            <time dateTime={row.createdAt}>
              {new Date(row.createdAt)
                .toLocaleDateString('vi-VN')}
            </time>
          }

          <span
            className="ccma-catalog-cta"
            data-closed={closed}
          >
            Xem chi tiết
            <span aria-hidden="true">→</span>
          </span>

        </div>

      </div>

    </a>

  </article>;

}

function Center({ctx}:{ctx:Context}){
 const [kind,setKind]=useState<DiscoveryKind|'all'>('all');
 const [filter,setFilter]=useState(emptyFilter);
 const [draft,setDraft]=useState(emptyFilter);
 const [sort,setSort]=useState<'newest'|'oldest'>('newest');
 const [revision,refresh]=useState(0);
 const [cursor,setCursor]=useState({support:'',resource:'',volunteer:''});
 const [trail,setTrail]=useState<Record<DiscoveryKind,string[]>>({support:[],resource:[],volunteer:[]});
 const supportCategories=useRead<Option[]>(ctx.scope,ctx.flags.support?categoryPath('support'):null,revision);
 const resourceCategories=useRead<Option[]>(ctx.scope,ctx.flags.resource?categoryPath('resource'):null,revision);
 const sources=[
  useFeedSource(ctx,'support',kind,filter,cursor.support,revision),
  useFeedSource(ctx,'resource',kind,filter,cursor.resource,revision),
  useFeedSource(ctx,'volunteer',kind,filter,cursor.volunteer,revision)
 ].filter(source=>source.enabled);
 const categories={support:supportCategories.data??[],resource:resourceCategories.data??[],volunteer:[]};
 const hiddenStates=new Set(['COMPLETED','FULLY_SUPPORTED','CANCELLED','REJECTED','EXPIRED','HIDDEN','CLOSED','ARCHIVED','DELETED','FULFILLED']);
 const rows=sources.flatMap(source=>(source.page?.items??[]).filter(row=>{
  const state=aidFeedStatusV8(row,source.kind).state;
  if(hiddenStates.has(row.status)||hiddenStates.has(state))return false;
  if(source.kind==='volunteer')return row.status==='OPEN';
  if(source.kind==='resource'&&row.availableUntil){const expires=Date.parse(row.availableUntil);if(Number.isFinite(expires)&&expires<=Date.now())return false;}
  return true;
 }).map(row=>({row,kind:source.kind})));
 rows.sort((a,b)=>{const x=Date.parse(a.row.createdAt??''),y=Date.parse(b.row.createdAt??'');if(!Number.isFinite(x))return Number.isFinite(y)?1:0;if(!Number.isFinite(y))return -1;return sort==='newest'?y-x:x-y;});
 const loading=sources.some(source=>!source.page&&!source.error);
 function apply(value:FeedFilter){setFilter(value);setDraft(value);setCursor({support:'',resource:'',volunteer:''});setTrail({support:[],resource:[],volunteer:[]});}
 function next(source:DiscoveryKind,value:string){setTrail(old=>({...old,[source]:[...old[source],cursor[source]]}));setCursor(old=>({...old,[source]:value}));}
 function previous(source:DiscoveryKind){const history=trail[source];if(!history.length)return;setCursor(old=>({...old,[source]:history[history.length-1]??''}));setTrail(old=>({...old,[source]:history.slice(0,-1)}));}
 return <div className="ccma-center ccma-newsfeed ccma-catalog ccma-market-v2">
  <AidComposer ctx={ctx}/>
  <section className="ccma-market-controls" aria-label="Khám phá và lọc hoạt động">
   <nav aria-label="Loại hoạt động" className="ccma-market-tabs">
    {(['all',...discoveryKinds] as const).map(value=><button key={value} type="button" aria-pressed={kind===value} onClick={()=>{setKind(value);apply({...filter,category:'',progress:''});}}>{value==='all'?'Tất cả':feedLabels[value]}</button>)}
   </nav>
   <form className="ccma-market-filters" onSubmit={event=>{event.preventDefault();apply({...draft,q:draft.q.trim()});}}>
    <label className="ccma-market-search"><span className="ccma-market-field-label">Tìm kiếm</span><input name="q" type="search" value={draft.q} onChange={e=>setDraft(old=>({...old,q:e.target.value}))} maxLength={100} placeholder="Tên hoạt động, vật phẩm…"/></label>
    <button className="ccw-button ccw-primary ccma-market-search-submit" type="submit">Tìm kiếm</button>
    <details className="ccma-market-advanced"><summary><span aria-hidden="true">☷</span> Bộ lọc{(draft.areaId||draft.category||draft.progress||sort!=='newest')&&<span className="ccma-filter-dot" aria-label="Đang lọc"/>}</summary><div className="ccma-market-advanced-panel">
    {kind!=='volunteer'&&<label><span className="ccma-market-field-label">Danh mục</span><select name="category" value={draft.category} onChange={e=>apply({...draft,category:e.target.value})}><option value="">Tất cả danh mục</option>{(['support','resource'] as const).filter(value=>kind==='all'||value===kind).map(value=>categories[value].length>0&&<optgroup key={value} label={feedLabels[value]}>{categories[value].map(category=><option key={category.id} value={value+':'+category.id}>{category.name}</option>)}</optgroup>)}</select></label>}
    <label><span className="ccma-market-field-label">Địa bàn</span><select name="areaId" value={draft.areaId} onChange={e=>apply({...draft,areaId:e.target.value})}><option value="">Tất cả địa bàn</option><Options values={ctx.areas}/></select></label>
    {kind!=='volunteer'&&<label><span className="ccma-market-field-label">Trạng thái</span><select name="progress" value={draft.progress} onChange={e=>apply({...draft,progress:e.target.value})}><option value="">Tất cả đang mở</option><option value="OPEN">Chưa có cam kết giữ chỗ</option><option value="RESERVED">Đang có cam kết giữ chỗ</option><option value="RECEIVED">Đã nhận hoặc trao một phần</option></select></label>}
    <label><span className="ccma-market-field-label">Sắp xếp trang hiện tại</span><select aria-label="Sắp xếp trang hiện tại" value={sort} onChange={e=>setSort(e.target.value==='oldest'?'oldest':'newest')}><option value="newest">Mới nhất (trang này)</option><option value="oldest">Cũ nhất (trang này)</option></select></label>
    </div></details>
    {(draft.q||draft.areaId||draft.category||draft.progress||filter.q||filter.areaId||filter.category||filter.progress)&&<button className="ccw-button ccw-outline" type="button" onClick={()=>apply(emptyFilter)}>Xóa lọc</button>}
   </form>
   {kind==='all'&&(filter.progress||filter.category)&&<p className="ccma-market-note">Bộ lọc danh mục / tiến độ chỉ áp dụng cho loại hoạt động được API hỗ trợ.</p>}
   {(supportCategories.error||resourceCategories.error)&&<p role="alert" className="ccma-market-note">Không tải được một số danh mục. <button type="button" onClick={()=>refresh(n=>n+1)}>Thử lại</button></p>}
  </section>
  <div className="ccma-market-results"><h2>Hoạt động</h2><span>{loading?'Đang tải…':`${rows.length} hoạt động trên trang này`}</span></div>
  {kind!=='all'&&!ctx.flags[kind]&&<Closed kind={kind}/>}
  {!sources.length&&kind==='all'&&<p className="ccw-panel">Không có nguồn hoạt động khả dụng với bộ lọc hiện tại.</p>}
  {sources.map(source=>source.error&&<div role="alert" className="ccma-market-error" key={source.kind}><span>{feedLabels[source.kind]} · {source.error}</span><button type="button" className="ccw-button ccw-outline" onClick={()=>refresh(n=>n+1)}>Thử lại</button></div>)}
  {loading&&<p role="status" className="ccma-market-note">Đang tải hoạt động…</p>}
  {!loading&&sources.length>0&&!rows.length&&!sources.some(source=>source.error)&&<div className="ccma-market-empty"><DiscoveryIcon kind={kind==='all'?'support':kind}/><h3>Chưa có hoạt động phù hợp</h3><p>Thử thay đổi bộ lọc hoặc xem trang tiếp theo nếu có.</p><button type="button" className="ccw-button ccw-outline" onClick={()=>apply(emptyFilter)}>Xóa bộ lọc</button></div>}
  <div className="ccma-discovery-grid">{rows.map(item=><AidCatalogCard key={item.kind+':'+item.row.id} row={item.row} kind={item.kind} categories={categories[item.kind]} ctx={ctx}/>)}</div>
  {sources.some(source=>source.page?.nextCursor||trail[source.kind].length>0)&&<nav className="ccma-market-pager" aria-label="Phân trang theo loại hoạt động">{sources.map(source=>(source.page?.nextCursor||trail[source.kind].length>0)&&<div key={source.kind}><span>{feedLabels[source.kind]} · Trang {trail[source.kind].length+1}</span><button type="button" className="ccw-button ccw-outline" disabled={!trail[source.kind].length||!source.page&& !source.error} onClick={()=>previous(source.kind)}>Trước</button><button type="button" className="ccw-button ccw-outline" disabled={!source.page?.nextCursor} onClick={()=>{if(source.page?.nextCursor)next(source.kind,source.page.nextCursor);}}>Sau</button></div>)}</nav>}
 </div>;
}

function AreaPicker({areas,initialValue=''}:{
 areas:Option[];
 initialValue?:string
}){
 const [query,setQuery]=useState<string>();
 const listId=useId();

 const label=(area:Option)=>
  areas.filter(a=>a.name===area.name).length>1
   ?area.name+' (#'+area.id+')'
   :area.name;

 const initial=areas.find(a=>a.id===initialValue);
 const value=query??(initial?label(initial):'');
 const selected=areas.find(a=>label(a)===value);

 return <div className="aidv5-area">
  <label>
   Tỉnh / Thành phố và khu vực
   <input
    required
    list={listId}
    value={value}
    autoComplete="off"
    placeholder="Nhập hoặc chọn khu vực"
    onChange={e=>setQuery(e.target.value)}
   />
  </label>

  <datalist id={listId}>
   {areas.map(area=>
    <option key={area.id} value={label(area)}/>
   )}
  </datalist>

  <input
   type="hidden"
   name="areaId"
   value={selected?.id??''}
  />

  {value&&!selected&&
   <small role="status">
    Chọn một khu vực trong danh sách.
   </small>
  }
 </div>;
}

type DraftItem={key:number;name:string;unit:string;quantity:string};
function Editor({ctx,kind,existing}:{ctx:Context;kind:'support'|'resource';existing?:Row|undefined}){
 const scope=ctx.scope;
 const composerName=useAccountName();
 const multiResource=kind==='resource'&&ctx.flags.resourceMultiItem===true;
 const categories=useRead<Option[]>(scope,categoryPath(kind));
 const media=useRead<AttachmentAvailability>(scope,scope?'/mutual-aid/attachments/availability':null);
 const resourceDirect=kind==='resource'&&!existing&&ctx.flags.resourceDirectPublish===true;
 const [items,setItems]=useState<DraftItem[]>(()=>{
  const previous=kind==='resource'&&existing?resourceLines(existing):[];
  return previous.length?previous.map((item,key)=>({key,name:item.name,unit:item.unit,quantity:item.quantity})):[{key:0,name:'',unit:'',quantity:'1'}];
 });const nextKey=useRef(items.length);
 const [publicMedia,setPublicMedia]=useState(true); const [files,setFiles]=useState<File[]>([]),[mediaStep,setMediaStep]=useState(0),[progress,setProgress]=useState('');
 const [recordId,setRecordId]=useState<string|null>(existing?.id??null),[saved,setSaved]=useState(false),[published,setPublished]=useState(false),[uncertain,setUncertain]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 function changeItem(key:number,field:'name'|'unit'|'quantity',value:string){setItems(list=>list.map(row=>row.key===key?{...row,[field]:value}:row));}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!scope||lock.current||uncertain)return;
  const data=new FormData(e.currentTarget), val=(k:string)=>String(data.get(k)??'').trim();
  const title=val('title'),description=val('description'),categoryId=val('categoryId'),areaId=val('areaId');
  const until=val('availableUntil'),ends=until?new Date(until):null;
  if(!saved){
   if(!title||!isId(categoryId)||!isId(areaId)||!categories.data?.some(x=>x.id===categoryId)||!ctx.areas.some(x=>x.id===areaId)||(kind==='support'&&!description)){setError('Vui lòng điền đủ thông tin bắt buộc.');return;}
   if(kind==='resource'&&(ends&&(!Number.isFinite(ends.getTime())||ends<=new Date()))){setError('Kiểm tra thời hạn khả dụng.');return;}
   if(multiResource&&(items.length<1||items.length>50||items.some(i=>!i.name.trim()||!i.unit.trim()||!positive(i.quantity)))){setError('Kiểm tra tên, số lượng và đơn vị của từng vật phẩm.');return;}
   if(kind==='resource'&&!multiResource&&(!positive(val('quantity'))||!val('unit'))){setError('Kiểm tra số lượng và đơn vị vật phẩm.');return;}
   if(kind==='support'&&!existing&&items.some(i=>!i.name.trim()||!i.unit.trim()||!positive(i.quantity))){setError('Điền đầy đủ dòng nhu cầu và số lượng dương.');return;}
  }
  if(files.length>mediaStep&&publicMedia&&media.data?.enabled&&media.data.directPublish!==true){setError('Công khai ảnh/video chưa được bật trên máy chủ. Vui lòng thử lại khi chức năng khả dụng; chưa lưu bài ở bước này.');return;}
  if(files.length>mediaStep&&!media.data?.enabled){setError('Upload chưa khả dụng. Có thể gỡ tệp trước khi lưu hồ sơ hoặc kiểm tra hồ sơ đã lưu.');return;}
  lock.current=true;setBusy(true);setError('');setNotice('');let id=recordId,done=published;let stage='Lưu thông tin hồ sơ';
  try{
   if(!saved){
    setProgress('Đang lưu thông tin hồ sơ…');
    const complete=kind==='support'&&!existing;
    const publishNow=complete&&ctx.flags.supportDirectPublish===true&&files.length===0;
     const payload=kind==='support'?{title,description,categoryId,areaId,priority:val('priority'),...(complete&&{items:items.map(({name,unit,quantity})=>({name:name.trim(),unit:unit.trim(),quantity})),publish:publishNow})}:
      {name:title,...(description&&{description}),...(val('conditionNote')&&{conditionNote:val('conditionNote')}),
       ...(multiResource?{items:items.map(({name,unit,quantity})=>({name:name.trim(),unit:unit.trim(),quantity}))}:{unit:val('unit'),quantity:val('quantity')}),
       categoryId,areaId,...(ends&&{availableUntil:ends.toISOString()})};
     stage=complete?'Lưu yêu cầu và toàn bộ vật phẩm':kind==='resource'?'Lưu gói vật phẩm cho tặng':'Lưu thay đổi';
    setProgress(stage+'…');
    const row=await request(complete?base.support+'/complete':id?base[kind]+'/'+id:base[kind],scope,id?'PATCH':'POST',payload) as Row;
    if(!isId(row.id)||(complete&&row.status!==(publishNow?'APPROVED':'PENDING')))throw new Error('Không xác nhận được phản hồi lưu hồ sơ.');
    id=row.id;setRecordId(id);setSaved(true);done=complete&&row.status==='APPROVED';setPublished(done);
   }
   if(!id)throw new Error('Không xác nhận được hồ sơ.');
   for(let index=mediaStep;index<files.length;index++){
    if(!live.current)return;const file=files[index];if(!file)break;stage=`Tải tệp ${index+1}/${files.length}`;setProgress(stage+'…');await uploadAttachment(scope,kind,id,file,publicMedia);setMediaStep(index+1);
   }
   if(kind==='support'&&!existing&&ctx.flags.supportDirectPublish===true&&!done){if(!live.current)return;stage='Đăng yêu cầu';setProgress(stage+'…');await request(base.support+'/'+id+'/publish',scope,'POST');done=true;setPublished(true);}
   if(resourceDirect&&!done){
     if(!live.current)return;
     stage='Đăng vật phẩm';
     setProgress(stage+'…');
     const result=await request(base.resource+'/'+id+'/publish',scope,'POST') as Row;
     if(result?.id!==id||result.status!=='AVAILABLE')throw new Error('Không xác nhận được việc đăng vật phẩm.');
     done=true;
     setPublished(true);
   }
   if(live.current)setNotice((existing?'Đã lưu thay đổi.':done?(kind==='support'?'Đã đăng yêu cầu hỗ trợ.':'Đã đăng vật phẩm cho tặng.'):'Đã lưu hồ sơ chờ duyệt.')+(files.length?(publicMedia?' Ảnh và video sẽ hiển thị khi bài được xuất bản.':' Tệp đính kèm đã lưu riêng tư.'):''));
  }catch(e){
   if(!live.current)return;const ambiguous=!isApiError(e)||!e.status||e.status>=500;
   if(ambiguous)setUncertain(true);
   setError(stage+': '+getApiErrorMessage(e)+(isApiError(e)?' (HTTP '+(e.status??'—')+' · '+e.code+')':'')+(!ambiguous&&isApiError(e)&&e.status===409&&kind==='support'&&ctx.flags.supportDirectPublish===true?' Kiểm tra giới hạn 3 yêu cầu đang mở và các dòng nhu cầu.':'')+(ambiguous?' Chưa xác nhận được kết quả bước đang lưu. Kiểm tra Hoạt động của tôi trước khi gửi lại.':id?' Hồ sơ #'+id+' có thể đã lưu một phần. Kiểm tra hồ sơ chính chủ.':''));
  }finally{lock.current=false;if(live.current){setBusy(false);setProgress('');}}
 }
  return <div className="aidv5-composer aidv6-composer">
  {existing&&<h2>Chỉnh sửa bài viết</h2>}

  <form
   className="aidv5-form ccw-form"
   onSubmit={submit}
   aria-busy={busy}
  >

   <div className="aidv5-author">
    <AccountAvatar
     own={!!scope}
     name={composerName||'Tài khoản của bạn'}
    />

    <div>
     <strong>{composerName||'Tài khoản của bạn'}</strong>
     <small>{existing?"Chỉnh sửa bài viết":"Bài viết thiện nguyện"}</small>
    </div>
   </div>

   {!existing&&!saved&&!busy&&
    <nav className="aidv5-tabs">
     {ctx.flags.support&&
      <a
       href="/support/requests/new"
       aria-current={kind==='support'?'page':undefined}
      >Cần hỗ trợ</a>
     }

     {ctx.flags.resourceWrite&&
      <a
       href="/resources/new"
       aria-current={kind==='resource'?'page':undefined}
      >Cho tặng</a>
     }
    </nav>
   }

   <Feedback
    error={categories.error}
    loading={!categories.data&&!categories.error}
   />

   <fieldset disabled={busy||saved||uncertain}>



    <label>Tiêu đề
     <input
      name="title" className="aidv6-title-input"
      required
      maxLength={200}
      defaultValue={existing?.title??existing?.name}
      placeholder={kind==='support'
       ?'Bạn cần hỗ trợ gì?'
       :'Bạn muốn cho tặng gì?'}
     />
    </label>

    <DescriptionField
     kind={kind}
     required={kind==='support'}
     initial={existing?.description??''}
    />

    <div className="aidv6-meta-grid">
<label>Danh mục
     <select
      name="categoryId"
      required
      key={categories.data?.length??0}
      defaultValue={existing?.categoryId??''}
     >
      <option value="">Chọn danh mục</option>
      <Options values={categories.data??[]}/>
     </select>
    </label>
<AreaPicker
     areas={ctx.areas}
     initialValue={existing?.areaId??''}
    />
</div>

   </fieldset>

   {(kind==='support'&&!existing||
     kind==='resource'&&multiResource)&&

    <fieldset disabled={busy||saved||uncertain}>
     <legend>
      {kind==='support'
       ?'Vật phẩm cần hỗ trợ'
       :'Vật phẩm cho tặng'}
     </legend>

     {items.map((item,index)=>
      <div key={item.key} className="aidv5-item aidv6-item">
 <div className="aidv6-item-heading">
  <span>Vật phẩm {index+1}</span>
  {items.length>1&&
   <button
    type="button"
    className="aidv6-remove"
    aria-label={'Xóa vật phẩm '+(index+1)}
    onClick={()=>setItems(
     list=>list.filter(x=>x.key!==item.key)
    )}>
    <svg aria-hidden="true" viewBox="0 0 24 24"
     width="18" height="18"
     fill="none" stroke="currentColor"
     strokeWidth="1.7">
     <path d="M4 7h16M10 11v6M14 11v6"/>
     <path d="M6 7l1 14h10l1-14M9 7V4h6v3"/>
    </svg>
   </button>}
 </div>
       <label>
        Tên vật phẩm
        <input
         required
         maxLength={200}
         placeholder="Tên vật phẩm"
         value={item.name}
         onChange={e=>changeItem(
          item.key,'name',e.target.value
         )}
        />
       </label>

       <div className="aidv6-quantity-grid"><QuantityField
        value={item.quantity}
        onChange={x=>changeItem(item.key,'quantity',x)}
       />

       <UnitField
        initial={item.unit}
        onChange={x=>changeItem(item.key,'unit',x)}
       /></div>


      </div>
     )}

     <button
      type="button"
      className="aidv5-add"
      disabled={items.length>=50}
      onClick={()=>setItems(list=>[
       ...list,
       {
        key:nextKey.current++,
        name:'',
        quantity:'1',
        unit:''
       }
      ])}
     >+ Thêm vật phẩm</button>

    </fieldset>
   }

   {kind==='resource'&&!multiResource&&
    <fieldset
     className="aidv5-legacy-quantity"
     disabled={busy||saved||uncertain}
    >
     <QuantityField
      name="quantity"
      initial={existing?.total??''}
     />
     <UnitField name="unit" initial={existing?.unit??''}/>
    </fieldset>
   }

   <details className="aidv5-advanced">
    <summary><span aria-hidden="true">⚙</span> Tùy chọn bổ sung</summary>

    <fieldset disabled={busy||saved||uncertain}>

     {kind==='support'?
      <label>Mức ưu tiên
       <select
        name="priority"
        defaultValue={existing?.priority??'NORMAL'}
       >
        <option value="NORMAL">Bình thường</option>
        <option value="HIGH">Cao</option>
        <option value="URGENT">Khẩn cấp</option>
       </select>
      </label>
     :
      <>
       <ConditionField initial={existing?.conditionNote??''}/>
       <label>Khả dụng đến
        <input
         name="availableUntil"
         type="datetime-local"
         defaultValue={existing?.availableUntil
          ?localDate(existing.availableUntil)
          :undefined}
        />
       </label>
      </>
     }

    </fieldset>
   </details>

   <div className="aidv5-media aidv6-media">

    <label className="aidv5-public-media">
        <input
            type="checkbox"
            checked={publicMedia}
            disabled={busy||saved||uncertain||!media.data?.enabled}
            onChange={e=>setPublicMedia(e.currentTarget.checked)}
        />
        <span>Công khai ảnh và video trong bài viết (mặc định)</span>
    </label>

    <p className="ccw-muted">Ảnh và video mới được chọn sẽ công khai khi đăng bài. Chỉ tải nội dung bạn đồng ý chia sẻ; bỏ chọn nếu muốn lưu riêng tư.</p>
    {!existing&&(kind==='support'?ctx.flags.supportDirectPublish!==true:ctx.flags.resourceDirectPublish!==true)&&<p role="status" className="ccw-muted">Máy chủ chưa bật đăng trực tiếp cho loại bài này. Bài có thể được lưu ở trạng thái chờ.</p>}
    <MutualAidMediaPicker
     files={files}
     onChange={setFiles}
     disabled={busy||saved||uncertain}
     enabled={!!media.data?.enabled}
     video={!!media.data?.video}
     progress={mediaStep}
    />
   </div>

   {media.error&&
    <p role="status">{media.error}</p>
   }

   {progress&&<p role="status">{progress}</p>}

   {error&&
    <p role="alert" className="ccma-feedback">{error}</p>
   }

   {notice&&
    <div className="aidv5-success" role="status">
     <p>{notice}</p>
     <a href="/mutual-aid">Về bảng tin thiện nguyện</a>
    </div>
   }

   {recordId&&(error||notice)&&
    <a href={'/registrations?kind='+kind+'&id='+recordId}>
     Xem bài viết của tôi
    </a>
   }

   {!notice&&
    <button
     type="submit"
     className="aidv5-submit ccw-button ccw-primary"
     disabled={
      uncertain||busy||
      (!saved&&(!ctx.areas.length||!categories.data?.length))
     }
    >
     {busy
      ?'Đang đăng bài...'
      :saved
       ?'Tiếp tục lưu'
       :existing
        ?'Lưu thay đổi'
        :'Đăng bài'}
    </button>
   }

  </form>
 </div>;
}

function localDate(v:string){const d=new Date(v);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}

function AidReport({scope,kind,id}:{scope:string;kind:'support'|'resource';id:string}){
 const lock=useRef(false),[state,setState]=useState<'ready'|'sending'|'sent'>('ready'),[error,setError]=useState('');
 return <details><summary>Báo cáo nội dung</summary>
 {state==='sent'?<p role="status">Báo cáo đã được tiếp nhận. Quản trị viên có thẩm quyền sẽ xem xét nội dung.</p>:<form className="ccw-form" onSubmit={async e=>{
  e.preventDefault();if(lock.current)return;
  const reason=new FormData(e.currentTarget).get('reason');
  lock.current=true;setState('sending');setError('');
  try{
   await request('/mutual-aid/reports',scope,'POST',{kind:kind==='support'?'SUPPORT':'RESOURCE',id,reason});
   setState('sent');
  }catch(error){setError(getApiErrorMessage(error));setState('ready');}
  finally{lock.current=false;}
 }}>
 <label>Lý do<select name="reason" required defaultValue=""><option value="" disabled>Chọn lý do</option>
 <option value="FRAUD">Lừa đảo</option><option value="SPAM">Spam</option><option value="UNSAFE_CONTENT">Nội dung không an toàn</option>
 <option value="MISLEADING">Thông tin sai lệch</option><option value="OTHER">Vi phạm khác</option></select></label>
 {error&&<p role="alert">{error}</p>}
 <button className="ccw-button ccw-outline" disabled={state==='sending'}>Gửi báo cáo</button>
 </form>}</details>;
}


// QA-MA-002


function AidPublicDetailV2({
  ctx,kind,id,row,categories,onChanged
}:{
  ctx:Context;
  kind:'support'|'resource';
  id:string;
  row:Row;
  categories:Option[];
  onChanged:()=>void;
}){


  const [proposal,setProposal]=useState(false);
  // CHAT04_C0405C: owner edit panel stays on the public detail route.
  const [inlineEditLoaded,setInlineEditLoaded]=useState(false);
  const [inlineGalleryRevision,refreshInlineGallery]=useState(0);
  const [cancelBusy,setCancelBusy]=useState(false);
  const [cancelError,setCancelError]=useState('');
  const [cancelled,setCancelled]=useState(false);
  const cancelLock=useRef(false);

  const scope=ctx.scope;

  const path=base[kind]+'/'+id;

  const title=row.title??row.name??names[kind];

  const state=aidFeedStatusV8(row,kind);

  const category=categories.find(
    value=>value.id===row.categoryId
  )?.name;

  const area=ctx.areas.find(
    value=>value.id===row.areaId
  )?.name??'Chưa xác định khu vực';

  const owner=row.isOwner===true;
  const canInlineEdit=!!scope&&owner&&row.workflowVersion===2&&
    !ctx.roles.includes('ADMIN')&&row.status===(kind==='support'?'APPROVED':'AVAILABLE')&&
    (kind==='support'?ctx.flags.supportDirectPublish===true:ctx.flags.resourceWrite===true);

  const permitted=!!scope&&
    !ctx.roles.includes('ADMIN')&&
    (kind==='resource'||
     ctx.permissions.includes('support.pledge'));

  const terminal=[
    'FULLY_SUPPORTED',
    'COMPLETED',
    'CANCELLED',
    'REJECTED',
    'EXPIRED',
    'HIDDEN'
  ].includes(state.state);

  const active=[
    'APPROVED',
    'AVAILABLE',
    'RESERVED',
    'IN_PROGRESS'
  ].includes(row.status);

  const hasRemaining=kind==='support'
    ?(row.items??[]).some(
      item=>positive(item.remaining)
    )
    :!!row.available&&positive(row.available);

  const canRegister=

    row.workflowVersion===2

     ?!owner&&active

     :!owner&&!terminal&&active&&(

       row.wholePackage

        ?canRequestWholeAidV11(row,kind)

        :hasRemaining

     );


  // Reuse the existing cancellation endpoints. Server remains authoritative.
  const canCancel=!!scope&&owner&&!ctx.roles.includes('ADMIN')&&
    (kind==='support'?ctx.flags.supportDirectPublish===true:ctx.flags.resourceWrite===true)&&
    (kind==='support'?['PENDING','APPROVED'].includes(row.status):['PENDING','AVAILABLE'].includes(row.status))&&
    !['COMPLETED','CANCELLED'].includes(state.state)&&
    !(kind==='support'&&(row.items??[]).some(item=>positive(item.received)))&&
    !(kind==='resource'&&row.delivered&&positive(row.delivered));
  async function cancelPost(){
    if(!scope||!canCancel||cancelLock.current||cancelled)return;
    if(!window.confirm('Hủy bài đăng này? Nếu đủ điều kiện, bài sẽ không nhận đăng ký mới và các đăng ký đang chờ có thể bị từ chối. Lịch sử vẫn được giữ.'))return;
    cancelLock.current=true;setCancelBusy(true);setCancelError('');
    try{
      await request(path+(kind==='support'&&row.status!=='PENDING'?'/withdraw':'/cancel'),scope,'POST');
      setCancelled(true);
    }catch(e){setCancelError(isApiError(e)&&e.status===409?'Hệ thống chưa cho phép hủy bài ở trạng thái hiện tại (409). Chưa có thay đổi được xác nhận. Nếu đã có người nhận/hỗ trợ, cần xử lý theo quy định kết thúc hoạt động; lịch sử đã hoàn thành phải được giữ.':getApiErrorMessage(e));}
    finally{cancelLock.current=false;setCancelBusy(false);}
  }
  function closeProposal(){

    setProposal(false);
    onChanged();

  }

  if(cancelled)return <section className="ccma-market-cancel-success"><h1>Đã hủy bài đăng</h1><p role="status">Bài đăng đã được hủy. Bạn vẫn có thể kiểm tra lịch sử trong Hoạt động của tôi.</p><a className="ccw-button ccw-primary" href="/mutual-aid">Về thiện nguyện</a><a className="ccw-button ccw-outline" href="/registrations">Hoạt động của tôi</a></section>;
  return <section className="ccma-detail-v2 ccma-market-detail-r2 ccma-market-detail-r3">

    <div className="ccma-detail-topbar">

      <a href="/mutual-aid"
        className="ccma-detail-back">

        <span aria-hidden="true">←</span>
        Thiện nguyện

      </a>

      <AidShareAction href={path}/>

    </div>

    <header className="ccma-detail-title">

      <h1>{title}</h1>
      <p className="ccma-market-detail-meta">{area}{row.createdAt&&<> · {new Date(row.createdAt).toLocaleDateString('vi-VN')}</>}</p>

      <div className="ccma-detail-tags">

        <span data-kind={kind}>
          {kind==='support'
            ?'Cần hỗ trợ'
            :'Cho tặng'}
        </span>

        {category&&<span>{category}</span>}

      </div>

    </header>

    {canInlineEdit&&scope&&<details className="ccma-detail-panel" onToggle={event=>{
      if(event.currentTarget.open)setInlineEditLoaded(true);
      else refreshInlineGallery(v=>v+1);
    }}>
      <summary className="ccw-button ccw-outline">Chỉnh sửa bài đăng</summary>
      {inlineEditLoaded&&<div className="ccma-section">
        <PublishedAidContentEditor key={'inline-content:'+scope+':'+kind+':'+id} ctx={ctx} kind={kind} id={id} onSaved={onChanged}/>
        <PublishedAidAttachments key={'inline-media:'+scope+':'+kind+':'+id} scope={scope} kind={kind} id={id} revision={0} onMediaChanged={()=>refreshInlineGallery(v=>v+1)}/>
      </div>}
    </details>}
    <div className="ccma-detail-layout">

      <div className="ccma-detail-left">
        <section className="ccma-detail-gallery" aria-label="Hình ảnh và video">
          <MarketImageGallery key={(scope??'guest')+':'+kind+':'+id+':'+inlineGalleryRevision} scope={scope} kind={kind} id={id} title={title}/>
        </section>
        <section className="ccma-detail-panel">


          <div className="ccma-detail-content">

            <section className="ccma-detail-inline-section">

              <h2>
                {kind==='support'
                  ?'Câu chuyện và nhu cầu hỗ trợ'
                  :'Thông tin cho tặng'}
              </h2>

              <p className="ccma-detail-description">

                {row.description?.trim()||
                  'Chủ bài chưa bổ sung mô tả.'}

              </p>

              {row.conditionNote&&<>

                <h3>Điều kiện vật phẩm</h3>

                <p className="ccma-detail-description">
                  {row.conditionNote}
                </p>

              </>}

              {row.wholePackage&&
                <div className="ccma-detail-note">

                  {kind==='support'
                    ?'Đề nghị áp dụng cho toàn bộ phần vật phẩm còn thiếu.'
                    :'Đăng ký nhận theo toàn bộ gói vật phẩm.'}

                </div>
              }

            </section>

            <section className="ccma-detail-inline-section">

              <h2>
                {kind==='support'
                  ?'Vật phẩm cần hỗ trợ'
                  :'Vật phẩm cho tặng'}
              </h2>

              {kind==='support'?

                row.items?.length?

                  <div className="ccma-detail-items">

                    {row.items.map(item=>

                      <article key={item.id}>

                        <strong>{item.name}</strong>

                        <dl>

                          <div>
                            <dt>Nhu cầu</dt>
                            <dd>
                              {displayAidQuantity(
                                item.needed,item.unit
                              )}
                            </dd>
                          </div>

                          <div>
                            <dt>Đã nhận</dt>
                            <dd>
                              {displayAidQuantity(
                                item.received,item.unit
                              )}
                            </dd>
                          </div>

                          <div>
                            <dt>Đang giữ chỗ</dt>
                            <dd>
                              {displayAidQuantity(
                                item.reserved,item.unit
                              )}
                            </dd>
                          </div>

                          <div>
                            <dt>Còn cần</dt>
                            <dd>
                              {displayAidQuantity(
                                item.remaining,item.unit
                              )}
                            </dd>
                          </div>

                        </dl>

                      </article>

                    )}

                  </div>

                :

                  <p>Chưa có danh sách vật phẩm.</p>

              :

                <div className="ccma-detail-items">

                  {resourceLines(row).length?

                    resourceLines(row).map(item=>

                      <article key={item.id}>

                        <strong>{item.name}</strong>

                        <span>
                          {displayAidQuantity(
                            item.quantity,item.unit
                          )}
                        </span>

                      </article>

                    )

                  :

                    <p>Chưa có danh sách vật phẩm.</p>

                  }

                </div>

              }

            </section>

          </div>

        </section>
      </div>
      <aside className="ccma-detail-right">
        <section className="ccma-detail-panel
                            ccma-detail-action-panel">

          <div className="ccma-detail-progress-header">

            <small>Trạng thái tương trợ</small>

            <strong
              className="ccma-detail-status"
              data-state={state.state}
            >
              {state.label}
            </strong>

          </div>


          <div className="ccma-detail-progress-list">

            {kind==='support'&&
              (row.items??[]).map(item=>

                <AidItemProgressV7
                  key={item.id}
                  name={item.name}
                  needed={item.needed}
                  reserved={item.reserved}
                  received={item.received}
                  unit={item.unit}
                />

              )
            }

            {kind==='resource'&&row.wholePackage&&
              <div className="ccma-detail-package">

                <strong>
                  {resourceLines(row).length}
                  {' '}loại vật phẩm
                </strong>

                <small>Gói vật phẩm cho tặng</small>

              </div>
            }

            {kind==='resource'&&<ResourcePublicProgress row={row}/>}

            {kind==='resource'&&
              row.workflowVersion!==2&&
              !row.wholePackage&&
              row.available!==undefined&&

              <p className="ccma-detail-available">

                Còn khả dụng:
                {' '}

                <strong>
                  {displayAidQuantity(
                    row.available,row.unit
                  )}
                </strong>

              </p>
            }

          </div>

          <div className="ccma-detail-primary-actions">

            {owner?

              <>
              <a className="ccma-detail-primary" href={'/registrations?kind='+kind+'&id='+id}>Xem người đăng ký</a>
              {canCancel&&<button type="button" className="ccma-market-danger" disabled={cancelBusy} onClick={()=>void cancelPost()}>{cancelBusy?'Đang hủy…':'Hủy bài đăng'}</button>}
              {cancelError&&<p role="alert" className="ccma-market-note">{cancelError}</p>}
              </>

            :!canRegister?

              <>

                <div className="ccma-detail-note">
                  Bài viết hiện không tiếp nhận
                  đề nghị mới.
                </div>

                {scope&&
                  <a
                    className="ccma-detail-secondary"
                    href={
                      '/registrations?kind='+
                      (kind==='support'
                        ?'pledges'
                        :'receiving')
                    }
                  >
                    Xem đăng ký của tôi
                  </a>
                }

              </>

            :!scope?

              <a
                className="ccma-detail-primary"
                href="/login"
              >
                Đăng nhập để đăng ký
              </a>

            :permitted?

              <button
                type="button"
                className="ccma-detail-primary"
                onClick={()=>setProposal(true)}
              >

                {kind==='support'
                  ?'Đăng ký hỗ trợ'
                  :'Đăng ký nhận vật phẩm'}

              </button>

            :

              <p className="ccma-detail-note">
                Tài khoản hiện không có quyền đăng ký.
              </p>

            }

          </div>

          <div className="ccma-detail-social"><MarketSaveAction key={(scope??'guest')+':'+kind+':'+id} ctx={ctx} kind={kind} id={id}/></div>

        </section>
        <section className="ccma-detail-panel
                            ccma-detail-information">

          <h2>Thông tin tương trợ</h2>

          <div>
            <small>Khu vực</small>
            <strong>{area}</strong>
          </div>

          {category&&
            <div>
              <small>Danh mục</small>
              <strong>{category}</strong>
            </div>
          }

          {kind==='support'&&row.priority&&
            priorityLabels[row.priority]&&
            <div>
              <small>Mức độ ưu tiên</small>
              <strong>
                {priorityLabels[row.priority]}
              </strong>
            </div>
          }

          {row.createdAt&&
            <div>
              <small>Ngày đăng</small>
              <strong>
                {new Date(row.createdAt)
                  .toLocaleDateString('vi-VN')}
              </strong>
            </div>
          }

          {row.availableUntil&&
            <div>
              <small>Khả dụng đến</small>
              <strong>
                {new Date(row.availableUntil)
                  .toLocaleDateString('vi-VN')}
              </strong>
            </div>
          }

          {!owner&&scope&&
            ctx.flags.aidReports&&
            !ctx.roles.includes('ADMIN')&&

            <div className="ccma-detail-report">

              <AidReport
                scope={scope}
                kind={kind}
                id={id}
              />

            </div>

          }

        </section>
      </aside>

    </div>

    <MarketRelatedActivities key={kind+":"+id} ctx={ctx} kind={kind} id={id} categoryId={row.categoryId}/>

    {proposal&&canRegister&&permitted&&

      <MarketRegistrationDialog title={kind==='support'?'Đăng ký hỗ trợ':'Đăng ký nhận'} onClose={closeProposal}>
        <AidMessengerProposalV2 workflowVersion={row.workflowVersion} ctx={ctx} kind={kind} id={id} onClose={closeProposal}/>
      </MarketRegistrationDialog>

    }

  </section>;

}
function MarketRegistrationDialog({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const node=dialog.current;
  if(!node)return;
  if(!node.open)node.showModal();
  return()=>{if(node.open)node.close();};
 },[]);
 return <dialog ref={dialog} className="ccma-market-register-dialog" aria-label={title} onCancel={e=>{e.preventDefault();if(!dialog.current?.querySelector('[aria-busy="true"]'))onClose();}}>{children}</dialog>;
}
type MarketGalleryImage = {id:string;mimeType:'image/jpeg'|'image/png'};
type MarketMediaRowR5 = {id:string;mimeType:string};
type MarketMediaResultR5 = {src:string}|{error:string};
// One shared read lane, no persisted cache or permission bypass.
let marketMediaLaneR5:Promise<void>=Promise.resolve();
function marketMediaReadR5(scope:string|null,path:string,signal:AbortSignal):Promise<unknown>{
 const job=marketMediaLaneR5.then(async()=>{
  if(signal.aborted)throw new DOMException('Aborted','AbortError');
  return readAid(path,scope,signal);
 });
 marketMediaLaneR5=job.then(()=>undefined,()=>undefined).then(()=>new Promise<void>(resolve=>setTimeout(resolve,250)));
 return job;
}
function marketMediaListR5(data:unknown):MarketMediaRowR5[]{
 if(!data||typeof data!=='object'||!('items' in data)||!Array.isArray(data.items)||data.items.length>10||!data.items.every((m:unknown)=>!!m&&typeof m==='object'&&'id' in m&&isId(m.id)&&'mimeType' in m&&['image/jpeg','image/png','video/mp4'].includes(String(m.mimeType))))throw new Error('Danh sách ảnh không hợp lệ.');
 return data.items as MarketMediaRowR5[];
}
function marketMediaErrorR5(error:unknown):string{
 return (isApiError(error)?'HTTP '+(error.status??'—')+' · '+error.code+' · ':'')+getApiErrorMessage(error);
}
function marketGalleryImageSrc(data:unknown,mime:string):string|null{
 if(!data||typeof data!=='object'||!('mimeType' in data)||data.mimeType!==mime||!('imageBase64' in data)||typeof data.imageBase64!=='string'||!data.imageBase64.length||data.imageBase64.length>12000000||!(/^[A-Za-z0-9+/]+={0,2}$/.test(data.imageBase64)))return null;
 return 'data:'+mime+';base64,'+data.imageBase64;
}
async function marketImageR5(scope:string|null,path:string,item:MarketGalleryImage,signal:AbortSignal):Promise<string>{
 const data=await marketMediaReadR5(scope,path+'/'+item.id+'/image',signal);
 const src=marketGalleryImageSrc(data,item.mimeType);
 if(!src)throw new Error('Phản hồi ảnh không hợp lệ.');
 return src;
}
function MarketCatalogCoverR5({scope,kind,id,title}:{scope:string|null;kind:'support'|'resource';id:string;title:string}){
 const marker=useRef<HTMLDivElement>(null);
 const [near,setNear]=useState(false),[state,setState]=useState<{src?:string;empty?:boolean;video?:boolean;error?:string}>({});
 useEffect(()=>{
  const el=marker.current;if(!el||near)return;
  if(typeof IntersectionObserver==='undefined'){setNear(true);return;}
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:'100px'});
  observer.observe(el);return()=>observer.disconnect();
 },[near]);
 useEffect(()=>{
  if(!near)return;
  const ctrl=new AbortController(),path='/mutual-aid/'+kind+'/'+id+'/public-media';
  setState({});
  void (async()=>{
   try{
    const list=marketMediaListR5(await marketMediaReadR5(scope,path,ctrl.signal));
    const images=list.filter((m):m is MarketGalleryImage=>m.mimeType==='image/jpeg'||m.mimeType==='image/png');
    if(!images.length){if(!ctrl.signal.aborted)setState(list.some(m=>m.mimeType==='video/mp4')?{video:true}:{empty:true});return;}
    let last='Không tải được ảnh.';
    for(const item of images){
     if(ctrl.signal.aborted)return;
     try{const src=await marketImageR5(scope,path,item,ctrl.signal);if(!ctrl.signal.aborted)setState({src});return;}
     catch(e){last=marketMediaErrorR5(e);if(isApiError(e)&&(e.status===429||e.status===401||e.status===403))break;}
    }
    if(!ctrl.signal.aborted)setState({error:last});
   }catch(e){if(!ctrl.signal.aborted)setState({error:marketMediaErrorR5(e)});}
  })();
  return()=>ctrl.abort();
 },[scope,kind,id,near]);
 return <div ref={marker} className="ccma-catalog-cover ccma-media-cover-r5">
  {state.video?<AidCatalogCover scope={scope} kind={kind} id={id} title={title}/>:state.src?<img src={state.src} alt={title} decoding="async" onError={()=>setState({error:'Trình duyệt không giải mã được ảnh.'})}/>:<div className="ccma-catalog-placeholder" title={state.error??undefined}><DiscoveryIcon kind={kind}/><small>{state.error?'Không tải được ảnh':state.empty?'Chưa có ảnh công khai':'Đang tải ảnh…'}</small></div>}
 </div>;
}
function MarketImageGallery({scope,kind,id,title}:{scope:string|null;kind:'support'|'resource';id:string;title:string}){
 const path='/mutual-aid/'+kind+'/'+id+'/public-media';
 const [chosen,choose]=useState(0),[revision,retry]=useState(0),[expanded,expand]=useState(false);
 const [list,setList]=useState<MarketMediaRowR5[]>(),[listError,setListError]=useState('');
 const [results,setResults]=useState<Record<string,MarketMediaResultR5>>({});
 useEffect(()=>{
  const ctrl=new AbortController();setList(undefined);setListError('');setResults({});
  void marketMediaReadR5(scope,path,ctrl.signal).then(data=>{if(!ctrl.signal.aborted)setList(marketMediaListR5(data));}).catch(e=>{if(!ctrl.signal.aborted)setListError(marketMediaErrorR5(e));});
  return()=>ctrl.abort();
 },[scope,path,revision]);
 const hasVideo=list?.some(m=>m.mimeType==='video/mp4')??false;
 const images=(list??[]).filter((m):m is MarketGalleryImage=>m.mimeType==='image/jpeg'||m.mimeType==='image/png');
 useEffect(()=>{
  if(!list||list.some(m=>m.mimeType==='video/mp4'))return;
  const ctrl=new AbortController();
  void (async()=>{
   for(const item of list.filter((m):m is MarketGalleryImage=>m.mimeType==='image/jpeg'||m.mimeType==='image/png')){
    if(ctrl.signal.aborted)return;
    try{const src=await marketImageR5(scope,path,item,ctrl.signal);if(!ctrl.signal.aborted)setResults(old=>({...old,[item.id]:{src}}));}
    catch(e){if(!ctrl.signal.aborted)setResults(old=>({...old,[item.id]:{error:marketMediaErrorR5(e)}}));}
   }
  })();
  return()=>ctrl.abort();
 },[scope,path,list]);
 const index=Math.min(chosen,Math.max(0,images.length-1)),current=images[index];
 const result=current?results[current.id]:undefined;
 const src=result&&'src' in result?result.src:null;
 const move=(delta:number)=>choose(n=>(n+delta+images.length)%images.length);
 const decodeError=(mediaId:string)=>setResults(old=>({...old,[mediaId]:{error:'Trình duyệt không giải mã được ảnh.'}}));
 if(listError)return <div className="ccma-gallery-empty-r4" role="alert"><p>Không tải được danh sách ảnh.</p><small>{listError}</small><button type="button" onClick={()=>retry(n=>n+1)}>Thử lại</button></div>;
 if(!list)return <div className="ccma-gallery-empty-r4" role="status">Đang tải ảnh…</div>;
 if(hasVideo)return <PublicAidMedia scope={scope} kind={kind} id={id} title={title}/>;
 if(!images.length)return <div className="ccma-gallery-empty-r4"><DiscoveryIcon kind={kind}/><p>Chưa có ảnh công khai</p></div>;
 return <div className="ccma-gallery-r4">
  <div className="ccma-gallery-stage-r4">
   {src&&current?<button type="button" className="ccma-gallery-open-r4" aria-label="Phóng to ảnh" onClick={()=>expand(true)}><img key={current.id} src={src} alt={title+' — ảnh '+(index+1)} onError={()=>decodeError(current.id)}/></button>:<div role={result&&'error' in result?'alert':'status'} className="ccma-gallery-empty-r4">{result&&'error' in result?<><p>Không tải được ảnh này.</p><small>{result.error}</small><button type="button" onClick={()=>retry(n=>n+1)}>Thử lại</button></>:'Đang tải ảnh…'}</div>}
   {images.length>1&&<><button className="ccma-gallery-prev-r4" type="button" aria-label="Ảnh trước" onClick={()=>move(-1)}>‹</button><button className="ccma-gallery-next-r4" type="button" aria-label="Ảnh sau" onClick={()=>move(1)}>›</button><span className="ccma-gallery-count-r4">{index+1} / {images.length}</span></>}
  </div>
  {images.length>1&&<div className="ccma-gallery-thumbs-r4" aria-label="Chọn ảnh">{images.map((item,i)=>{const entry=results[item.id];return <button key={item.id} type="button" className="ccma-gallery-thumb-r4" aria-pressed={i===index} aria-label={'Xem ảnh '+(i+1)} onClick={()=>choose(i)}>{entry&&'src' in entry?<img src={entry.src} alt="" onError={()=>decodeError(item.id)}/>:<span>{entry?'Lỗi':'…'}</span>}</button>;})}</div>}
  {expanded&&src&&<MarketRegistrationDialog title="Xem ảnh hoạt động" onClose={()=>expand(false)}><div className="ccma-gallery-expanded-r4"><button type="button" aria-label="Đóng ảnh" onClick={()=>expand(false)}>×</button><img src={src} alt={title}/></div></MarketRegistrationDialog>}
 </div>;
}
function MarketSaveAction({ctx,kind,id}:{ctx:Context;kind:'support'|'resource';id:string}){
 const scope=ctx.scope;
 const path='/mutual-aid/'+kind+'/'+id+'/interactions';
 const enabled=!!scope&&!ctx.roles.includes('ADMIN');
 const [revision,refresh]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const result=useRead<{saved:boolean}>(scope,enabled?path:null,revision);
 const saved=result.data?.saved;
 async function toggle(){
  if(!scope||!enabled||typeof saved!=='boolean'||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{const response=await request(path,scope,'POST',{action:'SAVE',active:!saved});if(!response||typeof response!=='object'||!('saved' in response)||response.saved!==!saved)throw new Error('Chưa xác nhận được trạng thái lưu.');}
  catch(e){setError(getApiErrorMessage(e));}finally{refresh(n=>n+1);lock.current=false;setBusy(false);}
 }
 if(!enabled)return null;
 return <div className="ccma-market-save"><button type="button" className="ccw-button ccw-outline" aria-pressed={saved===true} disabled={busy||typeof saved!=='boolean'||!!result.error} onClick={()=>void toggle()}><FeedIcon name="bookmark"/>{busy?'Đang lưu…':saved===true?'Đã lưu':'Lưu hoạt động'}</button>{(error||result.error)&&<p role="status">{error||result.error} <button type="button" onClick={()=>refresh(n=>n+1)}>Thử lại</button></p>}</div>;
}
function MarketRelatedActivities({ctx,kind,id,categoryId}:{ctx:Context;kind:'support'|'resource';id:string;categoryId?:string|undefined}){
 const [revision,refresh]=useState(0);
 const sources=[useFeedSource(ctx,'support','all',emptyFilter,'',revision),useFeedSource(ctx,'resource','all',emptyFilter,'',revision),useFeedSource(ctx,'volunteer','all',emptyFilter,'',revision)].filter(source=>source.enabled);
 const supportCategories=useRead<Option[]>(ctx.scope,ctx.flags.support?categoryPath('support'):null,revision);
 const resourceCategories=useRead<Option[]>(ctx.scope,ctx.flags.resource?categoryPath('resource'):null,revision);
 const categories={support:supportCategories.data??[],resource:resourceCategories.data??[],volunteer:[]};
 const closed=new Set(['COMPLETED','FULLY_SUPPORTED','CANCELLED','REJECTED','EXPIRED','HIDDEN','CLOSED','ARCHIVED','DELETED','FULFILLED']);
 const rows=sources.flatMap(source=>(source.page?.items??[]).filter(row=>!(source.kind===kind&&row.id===id)&&!closed.has(row.status)&&!closed.has(aidFeedStatusV8(row,source.kind).state)&&(source.kind!=='volunteer'||row.status==='OPEN')&&(source.kind!=='resource'||!row.availableUntil||Date.parse(row.availableUntil)>Date.now())).map(row=>({row,kind:source.kind})));
 const score=(item:typeof rows[number])=>item.kind===kind?(item.row.categoryId===categoryId&&categoryId?2:1):0;
 rows.sort((a,b)=>score(b)-score(a));
 const loading=sources.some(source=>!source.page&&!source.error);
 return <section className="ccma-center ccma-market-v2 ccma-related-r3" aria-label="Hoạt động khác"><div className="ccma-related-head"><h2>Hoạt động thiện nguyện khác</h2><a href="/mutual-aid">Xem tất cả →</a></div>{sources.some(s=>s.error)&&<p role="alert">Không tải được một số hoạt động. <button type="button" onClick={()=>refresh(n=>n+1)}>Thử lại</button></p>}{loading&&<p role="status">Đang tải hoạt động…</p>}{!loading&&!rows.length&&!sources.some(s=>s.error)&&<p>Chưa có hoạt động khác phù hợp.</p>}<div className="ccma-discovery-grid">{rows.slice(0,3).map(item=><AidCatalogCard key={item.kind+':'+item.row.id} ctx={ctx} row={item.row} kind={item.kind} categories={categories[item.kind]}/>)}</div></section>;
}


// QA-MA-005.7

type AidOwnerListRowV2={

 id:string;

 status:string;

 createdAt:string;

 applicantDisplayName:string|null;
 applicantUserId?:string|null;

 canContact:boolean;

};

type AidOwnerPageV2={

 items:AidOwnerListRowV2[];

 nextCursor:string|null;

};

type AidOwnerDetailV2={

 id:string;

 sourceId:string;

 title:string;

 role:'OWNER'|'APPLICANT';
 sharedContactEmail?:string|null;
 canRevokeContact?:boolean;

 status:string;

 profile:{

  introduction:string;

  reason:string;

  areaId:string;

  confirmedAt?:string;

 }|null;

 items:{

  itemId:string;

  name:string;

  unit:string;

  requested:string;

  completed:string;

 }[];

};


// QA-MA-006

function OwnAidThumbnailV2({

 scope,kind,id,title

}:{

 scope:string;

 kind:'support'|'resource';

 id:string;

 title:string;

}){

 const marker=useRef<HTMLDivElement>(null);

 const [near,setNear]=useState(false);

 const [src,setSrc]=useState('');

 const [loaded,setLoaded]=useState(false);

 useEffect(()=>{

  const element=marker.current;

  if(!element||near)return;

  if(typeof IntersectionObserver==='undefined'){

   setNear(true);

   return;

  }

  const observer=new IntersectionObserver(entries=>{

   if(entries.some(entry=>entry.isIntersecting)){

    setNear(true);

    observer.disconnect();

   }

  },{rootMargin:'100px'});

  observer.observe(element);

  return ()=>observer.disconnect();

 },[near]);

 useEffect(()=>{

  if(!near)return;

  const controller=new AbortController();

  setSrc('');

  setLoaded(false);

  const path='/mutual-aid/'+kind+'/'+id+'/attachments';

  async function load(){

   const rows=await request(

    path,

    scope,

    'GET',

    undefined,

    controller.signal

   );

   if(!Array.isArray(rows))return;

   const item=rows.find(value=>

    value&&

    typeof value==='object'&&

    isId(value.id)&&

    value.status==='APPROVED'&&

    ['image/jpeg','image/png'].includes(
     value.mimeType
    )

   );

   if(!item||controller.signal.aborted)return;

   const result=await request(

    path+'/'+item.id+'/image',

    scope,

    'GET',

    undefined,

    controller.signal

   );

   if(

    !result||

    typeof result!=='object'||

    !('mimeType' in result)||

    result.mimeType!==item.mimeType||

    !('imageBase64' in result)||

    typeof result.imageBase64!=='string'||

    result.imageBase64.length>12_000_000||

    !/^[A-Za-z0-9+/]+={0,2}$/.test(
     result.imageBase64
    )

   )return;

   if(!controller.signal.aborted){

    setSrc(

     'data:'+result.mimeType+

     ';base64,'+result.imageBase64

    );

   }

  }

  void load()

   .catch(()=>{

    if(!controller.signal.aborted){

     setSrc('');

    }

   })

   .finally(()=>{

    if(!controller.signal.aborted){

     setLoaded(true);

    }

   });

  return ()=>controller.abort();

 },[scope,kind,id,near]);

 return <div

  ref={marker}

  className="aidui6-owner-image"

 >

  {src?

   <img

    src={src}

    alt={'Ảnh của '+title}

    loading="lazy"

    decoding="async"

    onError={()=>setSrc('')}

   />

   :

   loaded?

    <AidCatalogCover

     scope={scope}

     kind={kind}

     id={id}

     title={title}

    />

   :

    <div className="aidui6-placeholder">

     <DiscoveryIcon kind={kind}/>

     <small>Đang tải ảnh...</small>

    </div>

  }

 </div>;

}

// CHAT04_C0405A: metadata only, independent from the draft editor.
type PublishedAidContent={id:string;canEdit:boolean;title:string;description:string|null;conditionNote?:string|null;expectedUpdatedAt:string};
function PublishedAidContentEditor({ctx,kind,id,onSaved}:{ctx:Context;kind:'support'|'resource';id:string;onSaved:()=>void}){
 const scope=ctx.scope;
 const path=base[kind]+'/'+id+'/v2/content';
 const [revision,reload]=useState(0),[draft,setDraft]=useState<PublishedAidContent|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const lock=useRef(false);
 const data=useRead<PublishedAidContent>(scope,scope?path:null,revision);
 const row=data.data;
 async function save(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!scope||!row?.canEdit||!draft||lock.current)return;
  const form=new FormData(e.currentTarget),val=(key:string)=>String(form.get(key)??'').trim();
  const payload=kind==='support'?{expectedUpdatedAt:draft.expectedUpdatedAt,title:val('title'),description:val('description')}:{expectedUpdatedAt:draft.expectedUpdatedAt,description:val('description')||null,conditionNote:val('conditionNote')||null};
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   const result=await request(path,scope,'PATCH',payload) as PublishedAidContent;
   if(result?.id!==id||typeof result.expectedUpdatedAt!=='string')throw new Error('Không xác nhận được phản hồi lưu.');
   setDraft(null);setNotice('Đã lưu nội dung bài đăng.');reload(v=>v+1);onSaved();
  }catch(e){setError(isApiError(e)&&e.status===409?'Bài đăng đã thay đổi hoặc đã có đăng ký. Vui lòng tải lại trước khi chỉnh sửa.':getApiErrorMessage(e));}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="ccma-form-section">
  <h3>Chỉnh sửa bài đăng</h3>
  {data.error?<p role="alert">{data.error}</p>:!row?<p role="status">Đang kiểm tra quyền chỉnh sửa…</p>:!row.canEdit?<p className="ccw-muted">Bài đã có đăng ký hoặc trạng thái không cho phép sửa nội dung. Lịch sử và số lượng được bảo toàn.</p>:!draft?<button type="button" className="ccw-button ccw-outline" onClick={()=>{setError('');setNotice('');setDraft(row);}}>Chỉnh sửa nội dung</button>:
   <form key={draft.expectedUpdatedAt} onSubmit={save} aria-busy={busy}>
    <fieldset disabled={busy}>
     {kind==='support'?<label>Tiêu đề<input name="title" required maxLength={200} defaultValue={draft.title}/></label>:<p><strong>{row.title}</strong> · Tên vật phẩm không thay đổi ở chức năng này.</p>}
     <label>Mô tả<textarea name="description" required={kind==='support'} maxLength={4000} defaultValue={draft.description??''}/></label>
     {kind==='resource'&&<label>Tình trạng vật phẩm<textarea name="conditionNote" maxLength={255} defaultValue={draft.conditionNote??''}/></label>}
     <p className="ccw-muted">Không thay đổi vật phẩm, số lượng, đơn vị, địa bàn hoặc trạng thái tiếp nhận. Không nhập thông tin liên hệ riêng tư vào nội dung công khai.</p>
     <div className="ccma-actions"><button type="submit" className="ccw-button ccw-primary" disabled={busy}>Lưu thay đổi</button><button type="button" className="ccw-button ccw-outline" onClick={()=>{setDraft(null);setError('');reload(v=>v+1);}}>Hủy chỉnh sửa / tải lại</button></div>
    </fieldset>
   </form>}
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}

function AidOwnerManagementV2({

 ctx,kind,id

}:{

 ctx:Context;

 kind:'support'|'resource';

 id:string;

}){

 const scope=ctx.scope;

 const path=base[kind]+'/'+id;

 const [filter,setFilter]=useState('');

 const [cursor,setCursor]=useState('');

 const [selected,setSelected]=useState('');

 const [revision,refresh]=useState(0);

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const [notice,setNotice]=useState('');

 const [completing,setCompleting]=useState(false);

 const lock=useRef(false);

 const query=new URLSearchParams({limit:'20'});

 if(filter)query.set('status',filter);

 if(cursor)query.set('cursor',cursor);

 const source=useRead<AidRegistrationSourceV2>(

  scope,

  scope?path+'/v2/items':null,

  revision

 );

 const list=useRead<AidOwnerPageV2>(

  scope,

  scope?path+'/v2/registrations?'+query.toString():null,

  revision

 );

 const registrationPath=selected

  ?(

    kind==='support'

     ?'/support/pledges/'

     :'/resource-requests/'

   )+selected+'/v2'

  :null;

 const detail=useRead<AidOwnerDetailV2>(

  scope,

  registrationPath?registrationPath+'/detail':null,

  revision

 );

 const current=detail.data;

 const selectedRow=list.data?.items.find(

  row=>row.id===selected

 );

  async function closeIntake(){
   if(!scope||!source.data?.canClose||lock.current||busy)return;
   if(!window.confirm('Ngừng tiếp nhận đăng ký mới? Các đăng ký đã gửi vẫn có thể được xử lý; số lượng và lịch sử được giữ nguyên.'))return;
   lock.current=true;setBusy(true);setError('');setNotice('');
   try{
    const result=await request(path+'/v2/close',scope,'POST') as {id?:string;status?:string;workflowVersion?:number};
    if(result.id!==id||result.status!=='CLOSED'||result.workflowVersion!==2)throw new Error('Chưa xác nhận được trạng thái. Vui lòng làm mới.');
    setNotice('Đã ngừng tiếp nhận đăng ký mới.');
   }catch(e){setError(getApiErrorMessage(e));}
   finally{lock.current=false;setBusy(false);refresh(v=>v+1);}
  }


 function changeFilter(value:string){

  setFilter(value);

  setCursor('');

  setSelected('');

  setCompleting(false);

  setError('');

  setNotice('');

 }

 function selectRegistration(value:string){

  setSelected(value);

  setCompleting(false);

  setError('');

  setNotice('');

 }

 async function mutate(

  action:'review'|'complete',

  body:object,

  confirmation:string

 ){

  if(

   !scope||

   !current||

   current.role!=='OWNER'||

   current.sourceId!==id||

   !registrationPath||

   lock.current

  )return;

  if(!window.confirm(confirmation))return;

  lock.current=true;

  setBusy(true);

  setError('');

  setNotice('');

  try{

   const result=await request(

    registrationPath+'/'+action,

    scope,

    'POST',

    body

   ) as {

    id?:string;

    workflowVersion?:number;

    status?:string;

   };

   if(

    result.id!==selected||

    result.workflowVersion!==2||

    typeof result.status!=='string'

   ){

    throw new Error(

     'Chưa xác định được kết quả. Kiểm tra lại hồ sơ.'

    );

   }

   setNotice(

    action==='complete'

     ?'Đã ghi nhận kết quả do chủ bài xác nhận.'

     :'Đã cập nhật trạng thái đăng ký.'

   );

   setCompleting(false);

  }catch(e){

   setError(getApiErrorMessage(e));

  }finally{

   lock.current=false;

   setBusy(false);

   refresh(value=>value+1);

  }

 }

 async function finish(form:HTMLFormElement){

  if(!current||current.status!=='APPROVED')return;

  const data=new FormData(form);

  const items=current.items.map(item=>({

   itemId:item.itemId,

   quantity:String(

    data.get('actual-'+item.itemId)??''

   ).trim().replace(',','.')

  }));

  const pattern=new RegExp('^'+quantityPattern+'$');

  if(

   items.some(item=>!pattern.test(item.quantity))||

   current.items.some((item,index)=>

    units(items[index]!.quantity)>units(item.requested)

   )

  ){

   setError('Số lượng thực tế không hợp lệ.');

   return;

  }

  if(!items.some(item=>units(item.quantity)>0n)){

   setError(

    'Chưa có vật phẩm hoàn thành. Hãy sử dụng chức năng hủy nếu cần.'

   );

   return;

  }

  if(data.get('confirmed')!=='yes'){

   setError('Vui lòng xác nhận kết quả thực tế.');

   return;

  }

  await mutate(

   'complete',

   {confirmed:true,items},

   'Kết thúc lượt đăng ký và giải phóng phần số lượng chưa hoàn thành?'

  );

 }

 const statuses=[

  ['','Tất cả hồ sơ'],

  ['PENDING','Chờ duyệt'],

  ['APPROVED','Đã chấp nhận'],

  ['COMPLETED','Hoàn thành'],

  ['REJECTED','Đã từ chối'],

  ['CANCELLED','Đã hủy']

 ];

 if(!scope)return <p>Vui lòng đăng nhập.</p>;

 return <section className="aidown2">
   {/* CHAT04_C0405B: owner-only V2 gallery management; no item or registration changes. */}
   {scope&&source.data&&source.data.status===(kind==='support'?'APPROVED':'AVAILABLE')&&!ctx.roles.includes('ADMIN')&&<PublishedAidAttachments key={scope+':'+kind+':'+id} scope={scope} kind={kind} id={id} revision={revision}/>}
   {source.data&&['APPROVED','AVAILABLE'].includes(source.data.status)&&!ctx.roles.includes('ADMIN')&&(kind==='support'?ctx.flags.supportDirectPublish===true:ctx.flags.resourceWrite===true)&&
    <PublishedAidContentEditor key={scope+':'+kind+':'+id} ctx={ctx} kind={kind} id={id} onSaved={()=>refresh(v=>v+1)}/>}

  <header className="aidown2-heading">

   <div>

    <small>

     {kind==='support'

      ?'Quản lý yêu cầu hỗ trợ'

      :'Quản lý vật phẩm cho tặng'}

    </small>

    <h2>

     {source.data?.title??'Quản lý tương trợ'}

    </h2>

   </div>

   <button

    type="button"

    className="ccw-button ccw-outline"

    disabled={busy}

    onClick={()=>refresh(v=>v+1)}

   >Làm mới</button>

  </header>

  <Feedback

   error={source.error}

   loading={!source.data&&!source.error}

  >

   {source.data&&

    <div className="aidown2-panel">

     <div className="aidui6-source">

      <OwnAidThumbnailV2

       key={JSON.stringify([scope,kind,id])}

       scope={scope}

       kind={kind}

       id={id}

       title={source.data.title}

      />

      <div className="aidui6-source-info">

       <small>Bài viết của bạn</small>

       <h3>{source.data.title}</h3>

       <span>

        {kind==='support'

         ?'Yêu cầu hỗ trợ'

         :'Vật phẩm cho tặng'}

       </span>

      </div>

     </div>

     {source.data.canClose===true&&<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>void closeIntake()}>Ngừng tiếp nhận</button>}
     {source.data.status==='CLOSED'&&<p role="status" className="aidown2-success">Đã ngừng tiếp nhận đăng ký mới. Các hồ sơ hiện có vẫn được xử lý.</p>}
     <h3>Tiến độ vật phẩm</h3>

     {source.data.status==='COMPLETED'&&

      <p className="aidown2-success">

       Bài viết đã hoàn thành toàn bộ.

      </p>

     }

     {source.data.items.map(item=>

      <div

       key={item.itemId}

       className="aidown2-inventory"

      >

       <strong>{item.name}</strong>

       <span>

        Còn {item.available} {item.unit}

       </span>

       <progress

        max={Number(item.total)}

        value={Number(item.completed)}

        aria-label={'Tiến độ '+item.name}

       />

       <small>

        Hoàn thành: {item.completed}

        {' · '}Giữ chỗ: {item.reserved}

        {' · '}Tổng: {item.total} {item.unit}

       </small>

      </div>

     )}

    </div>

   }

  </Feedback>

  <div className="aidown2-panel">

   <h3>Hồ sơ đăng ký</h3>

   <label className="aidown2-filter">

    Trạng thái

    <select

     value={filter}

     disabled={busy}

     onChange={event=>changeFilter(event.target.value)}

    >

     {statuses.map(([value,label])=>

      <option key={value} value={value}>

       {label}

      </option>

     )}

    </select>

   </label>

   {notice&&

    <p role="status" className="aidown2-success">

     {notice}

    </p>

   }

   {error&&

    <p role="alert" className="aidown2-error">

     {error}

    </p>

   }

   <Feedback

    error={list.error}

    loading={!list.data&&!list.error}

   >

    {list.data?.items.length===0&&

     <p>Không có hồ sơ phù hợp.</p>

    }

    <div className="aidown2-list">

     {list.data?.items.map(row=>

      <article key={row.id} className="aidown2-entry">

       <div className="aidown2-entry-head aidui6-person">

        <AccountAvatar

         userId={row.applicantUserId??undefined}

         name={row.applicantDisplayName??'Người đăng ký'}

         size="lg"

        />

        <div>

         <strong>

          {row.applicantDisplayName||

           'Hồ sơ #'+row.id}

         </strong>

         <small>

          {new Date(row.createdAt)

           .toLocaleString('vi-VN')}

         </small>

        </div>

        {isId(row.applicantUserId)&&

         <a

          className="aidui6-profile-link"

          href={'/profile/'+row.applicantUserId}

         >

          Xem trang cá nhân

         </a>

        }

        <span className="aidown2-status">

         {registrationStatus(row.status)}

        </span>

       </div>

       <button

        type="button"

        className="ccw-button ccw-outline"

        disabled={busy}

        onClick={()=>selectRegistration(

         selected===row.id?'':row.id

        )}

       >

        {selected===row.id

         ?'Ẩn hồ sơ'

         :'Xem hồ sơ đăng ký'}

       </button>

       {selected===row.id&&

        <Feedback

         error={detail.error}

         loading={!current&&!detail.error}

        >

         {current?.id===row.id&&

          current.role==='OWNER'&&

          current.sourceId===id&&

          <div className="aidown2-detail">

            {current.sharedContactEmail&&current.role==='OWNER'&&['APPROVED','IN_PROGRESS'].includes(current.status)&&<div className="aidown2-profile"><strong>Email liên hệ được chia sẻ</strong><p>{current.sharedContactEmail}</p><small>Chỉ sử dụng cho hoạt động này; không công khai hoặc chuyển tiếp.</small></div>}
            {current.profile?

            <div className="aidown2-profile">

              <small>{current.profile.confirmedAt?'Người đăng ký đã tự xác nhận thông tin.':'Hồ sơ cũ: chưa có bản ghi xác nhận.'}</small>

             <strong>Giới thiệu bản thân</strong>

             <p>{current.profile.introduction}</p>

             <strong>Lý do đăng ký</strong>

             <p>{current.profile.reason}</p>

             <strong>Khu vực</strong>

             <p>

              {ctx.areas.find(area=>

               area.id===current.profile?.areaId&&

               /^(?:Tỉnh\s|Thành phố\s|TP\.?\s)/iu

                .test(area.name.trim())

              )?.name??'Không hiển thị'}

             </p>

            </div>

           :

            <p>Hồ sơ riêng tư không khả dụng.</p>

           }

           <div className="aidui6-registration-product">

            <OwnAidThumbnailV2

             key={JSON.stringify([scope,kind,id])}

             scope={scope}

             kind={kind}

             id={id}

             title={current.title}

            />

            <div>

             <small>Vật phẩm thuộc bài đăng</small>

             <strong>{current.title}</strong>

             <span>

              {current.items.length} loại vật phẩm

             </span>

            </div>

           </div>

           <strong>Vật phẩm đăng ký</strong>

           {current.items.map(item=>

            <div

             key={item.itemId}

             className="aidown2-item"

            >

             <span>{item.name}</span>

             <strong>

              {item.requested} {item.unit}

             </strong>

             {current.status==='COMPLETED'&&

              <small>

               Đã ghi nhận: {item.completed}

               {' '}{item.unit}

              </small>

             }

            </div>

           )}

           {current.status==='PENDING'&&

            <div className="aidown2-actions">

             <button

              type="button"

              className="ccw-button ccw-outline"

              disabled={busy}

              onClick={()=>void mutate(

               'review',

               {decision:'REJECTED'},

               'Từ chối hồ sơ đăng ký này?'

              )}

             >Từ chối</button>

             <button

              type="button"

              className="ccw-button ccw-primary"

              disabled={busy||!current.profile}

              onClick={()=>void mutate(

               'review',

               {decision:'APPROVED'},

               'Chấp nhận và giữ chỗ các vật phẩm đã đăng ký?'

              )}

             >Chấp nhận</button>

            </div>

           }

           {current.status==='APPROVED'&&<>

            {selectedRow?.canContact&&

             ctx.permissions.includes('message.use')&&

             <AidContactButton

              scope={scope}

              kind={kind}

              id={current.id}

             />

            }

            <div className="aidown2-actions">

             <button

              type="button"

              className="ccw-button ccw-outline"

              disabled={busy}

              onClick={()=>void mutate(

               'review',

               {decision:'CANCELLED'},

               'Hủy lựa chọn và giải phóng số lượng giữ chỗ?'

              )}

             >Hủy lựa chọn</button>

             <button

              type="button"

              className="ccw-button ccw-primary"

              disabled={busy}

              onClick={()=>setCompleting(v=>!v)}

             >

              {completing?'Đóng xác nhận':'Hoàn thành'}

             </button>

            </div>

            {completing&&

             <form

              key={current.id+':'+revision}

              className="aidown2-completion"

              onSubmit={event=>{

               event.preventDefault();

               void finish(event.currentTarget);

              }}

             >

              <h4>Xác nhận số lượng thực tế</h4>

              {current.items.map(item=>

               <label key={item.itemId}>

                {item.name}

                {' · Tối đa '}

                {item.requested} {item.unit}

                <input

                 name={'actual-'+item.itemId}

                 type="text"

                 inputMode="decimal"

                 required

                 maxLength={13}

                 defaultValue="0"

                 disabled={busy}

                />

               </label>

              )}

              <label className="aidown2-check">

               <input

                type="checkbox"

                name="confirmed"

                value="yes"

                required

                disabled={busy}

               />

               Tôi xác nhận số lượng thực tế đã ghi nhận.

              </label>

              <small>

               Phần chưa hoàn thành sẽ được giải phóng.

               Kết quả này do chủ bài xác nhận.

              </small>

              <button

               type="submit"

               className="ccw-button ccw-primary"

               disabled={busy}

              >

               {busy?'Đang xử lý...':'Xác nhận hoàn thành'}

              </button>

             </form>

            }

           </>}

           {current.status==='COMPLETED'&&

            <p className="aidown2-success">

             Chủ bài đã xác nhận kết quả tương trợ.

            </p>

           }

          </div>

         }

        </Feedback>

       }

      </article>

     )}

    </div>

    <div className="aidown2-actions">

     {cursor&&

      <button

       className="ccw-button ccw-outline"

       disabled={busy}

       onClick={()=>{

        setCursor('');

        selectRegistration('');

       }}

      >Trang đầu</button>

     }

     {list.data?.nextCursor&&

      <button

       className="ccw-button ccw-outline"

       disabled={busy}

       onClick={()=>{

        setCursor(list.data?.nextCursor??'');

        selectRegistration('');

       }}

      >Trang sau</button>

     }

    </div>

   </Feedback>

  </div>

 </section>;

}

function Detail({ctx,kind,id,own=false,review=false}:{ctx:Context;kind:'support'|'resource';id:string;own?:boolean;review?:boolean}){
 const path=base[kind]+'/'+id,scope=ctx.scope;
 const [revision,refresh]=useState(0),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [registrationLink,setRegistrationLink]=useState('');
 const [ownerFilter,setOwnerFilter]=useState('all');
 const chatOpening=useRef<AbortController|null>(null);
 useEffect(()=>()=>{chatOpening.current?.abort();},[scope,kind,id]);
 const [editing,edit]=useState(false),[image,setImage]=useState<{src:string;id:string}>(),lock=useRef(false);
 const actual=review?(kind==='support'?'/support/coordinator/requests/':'/resources/review/')+id:own?'/me'+path:path;
 const data=useRead<Row>(scope,actual,revision);
 const categories=useRead<Option[]>(scope,categoryPath(kind));
 const pledgeList=useRead<Page>(scope,!data.data||(own&&data.data.workflowVersion===2)?null:kind==='support'&&(own||(review&&ctx.permissions.includes('coordination.review_pledge')))?path+'/pledges':kind==='resource'&&own?path+'/requests':null,revision);
 const history=useRead<{items:{id:string;action:string;createdAt:string}[]}>(scope,own&&kind==='resource'?path+'/history':null,revision);
 const assignments=useRead<Page>(scope,review&&kind==='support'&&ctx.permissions.includes('coordination.assign')&&data.data?.status==='APPROVED'?path+'/assignments':null,revision);

const row=data.data;

 const cancellationFinished=!!row&&(

  ['COMPLETED','CANCELLED','REJECTED',
   'EXPIRED','HIDDEN'].includes(row.status)||

  row.aidCoverage==='COMPLETED'||

  packageState(row)==='COMPLETED'||

  (kind==='support'&&

   !!row.items?.some(
    item=>typeof item.received==='string'&&
          positive(item.received)
   )

  )||

  (kind==='resource'&&

   typeof row.delivered==='string'&&
   positive(row.delivered)

  )

 );

 const existingRegistrations=
  pledgeList.data?.items??[];

 const cancellationLocked=!!row&&(

  existingRegistrations.some(
   item=>['COMPLETED','IN_PROGRESS']
    .includes(item.status)
  )||

  (
   kind==='support'&&
   row.status==='APPROVED'&&
   !row.wholePackage&&
   existingRegistrations.length>0
  )

 );

 const cancellationUnavailable=
  cancellationFinished||
  cancellationLocked;


 const visiblePledges=(pledgeList.data?.items??[])
  .filter(p=>
   !own||ownerFilter==='all'||
   (ownerFilter==='pending'&&p.status==='PENDING')||
   (ownerFilter==='accepted'&&
    ['APPROVED','IN_PROGRESS'].includes(p.status))||
   (ownerFilter==='closed'&&
    ['CANCELLED','REJECTED','COMPLETED'].includes(p.status))
  );
 const attachmentAvailability=useRead<AttachmentAvailability>(scope,own&&scope?'/mutual-aid/attachments/availability':null);
 async function run(url:string,method:'POST'|'PUT'|'PATCH',body?:object,confirm?:string,success?:string){
  if(!scope||lock.current||(confirm&&!window.confirm(confirm)))return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{const result=await request(url,scope,method,body);setNotice(success??'Đã lưu thay đổi.');
   if(method==='POST'&&(url===path+'/pledges'||url===path+'/requests')&&result&&typeof result==='object'&&'id' in result&&isId(result.id)){setRegistrationLink('/registrations?kind='+(kind==='support'?'pledges':'receiving')+'&id='+result.id);setNotice('Đã gửi đề nghị thành công. Vui lòng theo dõi phản hồi trong Hoạt động của tôi.');
    }
   refresh(x=>x+1);}

catch(e){

 const conflict=isApiError(e)&&e.status===409;

 const cancelling=
  url===path+'/withdraw'||
  url===path+'/cancel';

 if(conflict&&cancelling){

  setError(
   'Không thể hủy bài viết vì trạng thái hiện tại '+
   'hoặc các đăng ký liên quan không còn đủ điều kiện hủy.'
  );

 }else{

  setError(getApiErrorMessage(e));

 }

 if(conflict)refresh(x=>x+1);

}

  finally{lock.current=false;setBusy(false);}
 }
 async function showImage(imgId:string){
  if(!scope||!isId(imgId)||lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const value=await request('/me'+path+'/images/'+imgId,scope);
   if(!value||typeof value!=='object'||!('mimeType' in value)||!('imageBase64' in value)||
      !['image/jpeg','image/png'].includes(String(value.mimeType))||typeof value.imageBase64!=='string'||
      value.imageBase64.length>17000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(value.imageBase64))throw new Error('Ảnh không hợp lệ.');
   setImage({id:imgId,src:'data:'+value.mimeType+';base64,'+value.imageBase64});
  }catch(e){setError(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}
 }
 if(own&&!review&&row?.workflowVersion===2&&row.status==='PENDING'&&scope&&!ctx.roles.includes('ADMIN')&&(kind==='support'||ctx.flags.resourceWrite)){
  return <section className="ccma-section">
   {editing?<><button type="button" className="ccw-button ccw-outline" onClick={()=>{if(document.querySelector('.aidv5-form[aria-busy="true"]'))return;edit(false);refresh(x=>x+1);}}>Quay lại chi tiết</button><Editor key={kind+':'+id} ctx={ctx} kind={kind} existing={row}/></>:<>
    <div className="ccma-actions"><button type="button" className="ccw-button ccw-outline" onClick={()=>edit(true)}>Chỉnh sửa bài viết</button></div>
    <AidOwnerManagementV2 key={JSON.stringify([scope,kind,id])} ctx={ctx} kind={kind} id={id}/>
   </>}
  </section>;
 }
 if(own&&!review&&row?.workflowVersion===2){

  return <AidOwnerManagementV2

   key={JSON.stringify([scope,kind,id])}

   ctx={ctx}

   kind={kind}

   id={id}

  />;

 }

 if(editing&&row)return <><button className="ccw-button ccw-outline" onClick={()=>{edit(false);refresh(x=>x+1);}}>Quay lại chi tiết</button><Editor ctx={ctx} kind={kind} existing={row}/></>;

 if(!own&&!review){

   return <Feedback
     error={data.error}
     loading={!row&&!data.error}
   >

     {row&&

       <AidPublicDetailV2
         key={(scope??'guest')+':'+kind+':'+id}
         ctx={ctx}
         kind={kind}
         id={id}
         row={row}
         categories={categories.data??[]}
         onChanged={()=>refresh(value=>value+1)}
       />

     }

   </Feedback>;

 }

 return <>{!own&&<Header heading={row?.title??row?.name??names[kind]}/>}
 <Feedback error={data.error} loading={!row&&!data.error}>{row&&<section className={own?"ccw-panel ccma-section aid-simple-detail":"ccw-panel ccma-section"}>
  {own?
 <div className="aid-simple-summary">

  <div className="aid-simple-top">
   <div>
    <small>
     {kind==='support'
      ?'Quản lý hỗ trợ'
      :'Quản lý cho tặng'}
    </small>

    <h2>{row.title??row.name??names[kind]}</h2>
   </div>

   <span
    className="aid-simple-state"
    data-status={row.status}>
    {row.status==='CANCELLED'
     ?'Đã hủy'
     :row.status==='APPROVED'
      ?statusLabels[aidDisplayState(row)??'OPEN']??'Đã duyệt'
      :statusLabels[row.status]??'Chưa xác định'}
   </span>
  </div>

  <p className="aid-simple-location">
   {ctx.areas.find(a=>a.id===row.areaId)?.name
    ??'Chưa xác định khu vực'}
  </p>

  {row.status==='CANCELLED'&&
   <p className="aid-simple-closed">
    Bài viết đã hủy và không tiếp nhận
    đề nghị mới.
   </p>}

 </div>
 :
 <Card
  row={row}
  categories={categories.data}
  areas={ctx.areas}
  support={kind==='support'}
  resource={kind==='resource'}
 />
}
 {!own&&!review&&
  <div className="ccma-catalog-detail-actions">

    <AidSocialActions
      key={(scope??'guest')+':'+kind+':'+id}
      scope={ctx.roles.includes('ADMIN')?null:scope}
      kind={kind}
      id={id}
    >
      <AidShareAction href={path}/>
    </AidSocialActions>

  </div>
}
 {scope&&ctx.flags.aidReports&&!own&&!review&&!ctx.roles.includes('ADMIN')&&<AidReport scope={scope} kind={kind} id={id}/>}
 {!own&&<p className="ccma-v3-location">
  <strong>Khu vực:</strong>{' '}
  {ctx.areas.find(a=>a.id===row.areaId)?.name??'Chưa xác định'}
</p>}
 {row.description&&<p className="ccma-text">{row.description}</p>}{row.conditionNote&&<p className="ccma-text">{row.conditionNote}</p>}
  {kind==='resource'&&<div><h2 className="aid-simple-item-title">Vật phẩm cho tặng</h2>{row.wholePackage&&<p>Đăng ký nhận toàn bộ gói vật phẩm bên dưới.</p>}
   {resourceLines(row).length?<ul className="ccma-resource-detail">{resourceLines(row).map(i=><li key={i.id}><strong>{i.name}</strong><span>{displayAidQuantity(i.quantity,i.unit)}</span></li>)}</ul>:<p>Chưa có danh sách vật phẩm.</p>}</div>}
  {kind==='support'&&row.items&&<div><h2 className="aid-simple-item-title">Vật phẩm cần hỗ trợ</h2>{row.items.length?<ul>{row.items.map(i=><li key={i.id}>{i.name} · {row.wholePackage?displayAidQuantity(i.needed,i.unit):'Cần '+i.needed+', giữ '+i.reserved+', nhận '+i.received+', còn '+i.remaining+' '+i.unit}</li>)}</ul>:<p>Chưa có dòng nhu cầu.</p>}</div>}

 {own&&cancellationUnavailable&&

  row.status!=='CANCELLED'&&

  <div className="ccma-cancellation-note">

   <strong>Không thể hủy bài viết</strong>

   <small>

    {cancellationFinished

     ?'Bài viết đã kết thúc hoặc đã ghi nhận vật phẩm thực nhận. Lịch sử tương trợ được giữ lại.'

     :'Bài viết có đăng ký đang thực hiện hoặc dữ liệu liên quan chưa đủ điều kiện hủy.'}

   </small>

  </div>

 }
{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{registrationLink&&<a className="ccw-button ccw-primary" href={registrationLink}>Mở đăng ký và trao đổi</a>}
 {own&&row.status==='PENDING'&&(kind==='support'||ctx.flags.resourceWrite)&&<div className="ccma-actions"><button className="ccw-button ccw-outline" onClick={()=>edit(true)}>Chỉnh sửa</button>
 <button className="ccw-button ccw-outline" disabled={busy} onClick={()=>void run(path+'/cancel','POST',undefined,'Hủy hồ sơ này?')}>Hủy bài viết</button>
 {kind==='resource'&&row.canPublish&&<button type="button" className="ccw-button ccw-primary" disabled={busy} onClick={()=>void run(path+'/publish','POST',undefined,'Đăng vật phẩm cho tặng trực tiếp?','Đã đăng vật phẩm cho tặng.')}>Đăng vật phẩm</button>}</div>}
 {own&&kind==='support'&&ctx.flags.supportDirectPublish===true&&row.status==='PENDING'&&<button type="button" disabled={busy} className="ccw-button ccw-primary" onClick={()=>void run(path+'/publish','POST',undefined,'Đăng yêu cầu hỗ trợ trực tiếp?')}>Đăng yêu cầu</button>}
 {own&&kind==='support'&&ctx.flags.supportDirectPublish===true&&row.status==='APPROVED'&&!cancellationUnavailable&&!!pledgeList.data&&!pledgeList.error&&<button type="button" disabled={busy} className="ccw-button ccw-outline" onClick={()=>void run(path+'/withdraw','POST',undefined,'Hủy bài viết và xử lý các đăng ký liên quan nếu đủ điều kiện? Lịch sử vẫn được lưu.')}>Hủy bài viết</button>}
 {own&&kind==='resource'&&ctx.flags.resourceWrite&&row.status==='AVAILABLE'&&!cancellationUnavailable&&!!pledgeList.data&&!pledgeList.error&&<button className="ccw-button ccw-outline" disabled={busy} onClick={()=>void run(path+'/cancel','POST',undefined,'Hủy bài cho tặng? Nếu đủ điều kiện, các đăng ký đang chờ có thể bị từ chối. Lịch sử vẫn được giữ.')}>Hủy vật phẩm</button>}
 {review&&row.status==='PENDING'&&<div className="ccma-actions">{['APPROVED','REJECTED'].map(decision=><button key={decision} className="ccw-button ccw-outline" disabled={busy}
 onClick={()=>void run(path+'/reviews','POST',{decision,...(kind==='resource'&&{expectedUpdatedAt:row.updatedAt})},'Xác nhận quyết định xét duyệt?')}>{decision==='APPROVED'?'Phê duyệt':'Từ chối'}</button>)}</div>}
 {!own&&!review&&row.isOwner&&<a className="ccw-button ccw-primary" href={'/registrations?kind='+kind+'&id='+id}>Quản lý bài viết &amp; đăng ký</a>}
 {!own&&!review&&!row.isOwner&&row.wholePackage&&!canRequestWholeAidV11(row,kind)&&<p role="status">{statusLabels[aidDisplayState(row)??'']??'Đăng ký đã đóng.'}</p>}
 {!own&&!review&&!row.isOwner&&
 kind==='support'&&
 row.wholePackage&&
 canRequestWholeAidV11(row,kind)&&
 row.items?.some(item=>units(item.received)>0n)&&(
  <section className="ccw-panel"
   style={{
    padding:14,
    display:'grid',
    gap:8,
    borderRadius:10
   }}>

   <strong>Nhu cầu còn thiếu</strong>

   <small>
    Phần đã nhận trước đó vẫn được giữ nguyên.
    Đăng ký mới chỉ áp dụng cho số lượng còn thiếu.
   </small>

   {row.items.filter(item=>positive(item.remaining)).map(item=>(
    <div key={item.id}
     style={{
      display:'flex',
      justifyContent:'space-between',
      gap:8
     }}>
     <span>{item.name}</span>
     <strong>
      {displayAidQuantity(item.remaining,item.unit)}
     </strong>
    </div>
   ))}

  </section>
 )}
{!own&&!review&&!row.isOwner&&row.wholePackage&&canRequestWholeAidV11(row,kind)&&!registrationLink&&scope&&
  (kind==='resource'||ctx.permissions.includes('support.pledge'))&&<button type="button" className="ccw-button ccw-primary" disabled={busy}
  onClick={()=>void run(path+(kind==='support'?'/pledges':'/requests'),'POST',{},'Gửi đề nghị cho toàn bộ phần vật phẩm còn thiếu? Đề nghị chưa phải xác nhận đã trao hoặc nhận.') }>
  {kind==='support'?'Gửi đề nghị hỗ trợ phần còn thiếu':'Gửi đề nghị nhận toàn bộ'}
 </button>}
 {!own&&!review&&!row.isOwner&&!row.wholePackage&&!registrationLink&&!!scope&&!ctx.roles.includes('ADMIN')&&(kind==='support'?ctx.permissions.includes('support.pledge'):!!scope)&&<form className="ccw-form aidv8-proposal" aria-busy={busy} onSubmit={e=>{
  e.preventDefault();if(busy||registrationLink)return;const f=new FormData(e.currentTarget);
  if(kind==='support'){
   const items=(row.items??[]).flatMap(i=>{const quantity=String(f.get('i'+i.id)??'').trim();return quantity?[{itemId:i.id,quantity,remaining:i.remaining}]:[];});
   if(!items.length||items.some(i=>!positive(i.quantity)||units(i.quantity)>units(i.remaining))){setError('Chọn ít nhất một dòng với số lượng không vượt mức còn cần.');return;}
   void run(path+'/pledges','POST',{items:items.map(({itemId,quantity})=>({itemId,quantity}))});
  }else{
   const quantity=String(f.get('quantity')??''),message=String(f.get('message')??'').trim();
   if(!positive(quantity)||!row.available||units(quantity)>units(row.available)){setError('Số lượng phải dương và không vượt mức khả dụng.');return;}
   void run(path+'/requests','POST',{quantity,...(message&&{message})});
  }
 }}><div className="aidv8-heading">
 <h2>{kind==='support'?'Đề nghị hỗ trợ':'Đề nghị nhận vật phẩm'}</h2>
 <p>
  {kind==='support'
   ?'Chọn vật phẩm và số lượng bạn có thể hỗ trợ.'
   :'Nhập số lượng vật phẩm bạn muốn đăng ký nhận.'}
 </p>
</div>
 {kind==='support'?(row.items??[]).filter(i=>positive(i.remaining)).map(i=>
 <div key={i.id} className="aidv8-item">
  <div className="aidv8-item-info">
   <strong>{i.name}</strong>
   <small>
    Còn cần {displayAidQuantity(i.remaining,i.unit)}
   </small>
  </div>
  <label>
   Số lượng hỗ trợ
   <input
    name={'i'+i.id}
    inputMode="decimal"
    pattern={quantityPattern}
    placeholder="Không chọn"
    disabled={busy}
   />
  </label>
 </div>):<>
 <div className="aidv8-item">
 <div className="aidv8-item-info">
  <strong>Số lượng khả dụng</strong>
  <small>
   {row.available
    ?displayAidQuantity(row.available,row.unit)
    :'Chưa xác định'}
  </small>
 </div>
 <label>
  Số lượng muốn nhận
  <input
   required
   name="quantity"
   inputMode="decimal"
   pattern={quantityPattern}
   placeholder="Nhập số lượng"
   disabled={busy}
  />
 </label>
</div><label>Lời nhắn (tùy chọn)<textarea name="message" maxLength={1000} rows={3} disabled={busy} placeholder="Nội dung muốn gửi tới chủ bài..."/></label></>}
 <div className="aidv8-notice">
 <strong>Sau khi gửi đề nghị</strong>
 <p>
  Theo dõi phản hồi trong Hoạt động của tôi.
  Đề nghị chưa xác nhận việc trao hoặc nhận vật phẩm.
 </p>
 <p>
  Không cung cấp địa chỉ nhà riêng,
  thông tin tài khoản hoặc dữ liệu nhạy cảm.
 </p>
</div><button className="ccw-button ccw-primary" disabled={busy||(kind==='support'&&!row.items?.some(i=>positive(i.remaining)))}>{busy?'Đang gửi...':'Gửi đề nghị'}</button></form>}
 {(own||review)&&<Feedback error={pledgeList.error}>{pledgeList.data&&<section className="ccma-registration-section" aria-label={kind==='support'?'Danh sách cam kết':'Danh sách đăng ký nhận'}>
 <div className="ccma-registration-heading"><h3>{own?'Đề nghị tương trợ':kind==='support'?'Cam kết hỗ trợ':'Đăng ký nhận vật phẩm'}</h3><span>{pledgeList.data.items.length} lượt trên trang này</span><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>refresh(value=>value+1)}>Làm mới danh sách</button></div>
 {own&&row.wholePackage&&<p className="ccw-muted">Mỗi thời điểm chỉ chọn một cam kết nguyên gói. Các lượt chờ khác sẽ kết thúc khi có người được chọn.</p>}

{own&&
 <div className="aid-simple-filters"
  aria-label="Lọc đề nghị tương trợ">

  {[
   ['all','Tất cả'],
   ['pending','Chờ xử lý'],
   ['accepted','Đã chọn'],
   ['closed','Đã kết thúc']
  ].map(([value,label])=>
   <button
    key={value}
    type="button"
    aria-pressed={ownerFilter===value}
    onClick={()=>setOwnerFilter(value??'all')}
   >
    {label}
   </button>
  )}

 </div>}
<div className="ccma-registration-list">{visiblePledges.map(p=><article key={p.id} className={own?"ccma-registration-entry aid-simple-person":"ccma-registration-entry"} data-status={p.status}>
  <div className="ccma-registration-entry-head"><div className="aid-applicant-profile"
 style={{display:'flex',alignItems:'center',gap:12,minWidth:0}}>

 {own&&p.applicantDisplayName?.trim()&&
  isId(p.applicantUserId)&&(
   <AccountAvatar
    userId={p.applicantUserId}
    name={p.applicantDisplayName}
    size="lg"
   />
 )}

 <div style={{display:'grid',gap:5,minWidth:0}}>

  <h4 style={{margin:0}}>
   {own&&p.applicantDisplayName?.trim()
    ?p.applicantDisplayName
    :'Đăng ký #'+p.id}
  </h4>

  {own&&p.applicantDisplayName?.trim()&&
   isId(p.applicantUserId)?(
    <a
     href={'/profile/'+p.applicantUserId}
     style={{fontSize:12,color:'inherit'}}
    >
     Xem trang cá nhân
    </a>
   ):own?(
    <small className="ccma-registration-privacy">
     Hồ sơ người đăng ký chưa khả dụng.
    </small>
   ):null}

  {p.createdAt&&(
   <small>
    Đăng ký lúc: {
     new Date(p.createdAt).toLocaleString('vi-VN')
    }
   </small>
  )}

 </div>
</div><span className="ccma-status" data-status={p.status}>{registrationStatus(p.status)}</span></div>

{own&&
 <div className="aid-simple-proposal-quantity">

  {kind==='resource'&&(p.wholePackage??row.wholePackage)?
   <span>
    Đề nghị nhận toàn bộ
   </span>
  :kind==='resource'&&p.quantity?
   <span>
    Số lượng đề nghị: {
     displayAidQuantity(p.quantity,row.unit)
    }
   </span>
  :kind==='support'&&p.items?.length?
   <ul>
    {(p.items as unknown as {
     itemId:string;
     quantity:string;
    }[]).map(item=>{
     const source=row.items?.find(
      i=>i.id===item.itemId
     );

     return <li key={item.itemId}>
      <span>{source?.name??'Vật phẩm'}</span>
      <strong>
       {displayAidQuantity(item.quantity,source?.unit)}
      </strong>
     </li>;
    })}
   </ul>
  :null}

 </div>}
{own&&typeof p.message==='string'&&
 p.message.trim()&&(
  <div className="aid-simple-proposal-quantity">
   <strong>Lời nhắn đăng ký</strong>
   <p style={{
     margin:'6px 0 0',
     whiteSpace:'pre-wrap',
     overflowWrap:'anywhere'
   }}>{p.message}</p>
  </div>
)}
{registrationHint(p.status,p.wholePackage??row.wholePackage)&&<p className="ccw-muted">{registrationHint(p.status,p.wholePackage??row.wholePackage)}</p>}
  {own&&scope&&p.canContact===true&&ctx.permissions.includes('message.use')&&['APPROVED','IN_PROGRESS'].includes(p.status)&&<AidContactButton scope={scope} kind={kind} id={p.id}/>}
  {p.status==='PENDING'&&(!own||!['CANCELLED','REJECTED','COMPLETED','EXPIRED'].includes(row.status))&&((own&&(kind==='resource'||row.wholePackage))||(review&&!row.wholePackage&&ctx.permissions.includes('coordination.review_pledge')))&&
   <div className="ccma-actions">{(['APPROVED','REJECTED'] as const).map(decision=><button type="button" key={decision} disabled={busy} className={own&&decision==="APPROVED"?"ccw-button ccw-primary":"ccw-button ccw-outline"} aria-label={(decision==='APPROVED'?'Chấp nhận':'Từ chối')+' đăng ký #'+p.id}
    onClick={()=>void run((kind==='support'?'/support/pledges/':'/resource-requests/')+p.id+'/reviews','POST',{decision},decision==='APPROVED'&&row.wholePackage?'Chọn người này cho toàn bộ gói? Các lượt đang chờ khác sẽ kết thúc.':'Xác nhận quyết định cho đăng ký này?',decision==='APPROVED'&&row.wholePackage?'Đã chọn một người cho toàn bộ gói. Các lượt đang chờ khác đã kết thúc.':decision==='APPROVED'?'Đã chấp nhận đăng ký.':'Đã từ chối đăng ký.')}>{decision==='APPROVED'?'Chấp nhận':'Từ chối'}</button>)}</div>}
 </article>)}</div>
 {!visiblePledges.length&&
 <div className="aid-simple-empty">
  {ownerFilter==='all'
   ?'Chưa có đề nghị tương trợ.'
   :'Không có đề nghị phù hợp trên trang này.'}
 </div>}</section>}</Feedback>}

{own&&
 <details className="aid-simple-advanced">
  <summary>
   Quản lý bài viết và thông tin bổ sung
  </summary>

  <div className="aid-simple-advanced-body">

   <AidShareAction href={path}/>

   <div className="aid-simple-extra">
    {row.createdAt&&
     <p>
      Ngày đăng: {
       new Date(row.createdAt)
        .toLocaleDateString('vi-VN')
      }
     </p>}
    {row.priority&&
     <p>
      Mức độ: {
       row.priority==='NORMAL'?'Bình thường':
       row.priority==='HIGH'?'Cao':
       row.priority==='URGENT'?'Khẩn cấp':
       'Chưa xác định'
      }
     </p>}
   </div>

   {own&&kind==='support'&&row.status==='PENDING'&&row.items?.map(item=><details key={item.id}>
 <summary>Sửa dòng nhu cầu: {item.name}</summary>
 <form className="ccw-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
 const quantity=String(f.get('quantity'));if(!positive(quantity)){setError('Số lượng phải lớn hơn 0.');return;}
 void run(path+'/items/'+item.id,'PATCH',{name:f.get('name'),unit:f.get('unit'),quantity});}}>
 <label>Tên<input required name="name" maxLength={200} defaultValue={item.name}/></label>
 <UnitField name="unit" initial={item.unit}/>
 <QuantityField name="quantity" initial={item.needed}/>
 <button disabled={busy} className="ccw-button ccw-outline">Lưu dòng nhu cầu</button></form></details>)}
 {own&&kind==='support'&&row.status==='PENDING'&&<form className="ccw-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
  const quantity=String(f.get('quantity'));if(!positive(quantity)){setError('Số lượng phải lớn hơn 0.');return;}
  void run(path+'/items','POST',{name:f.get('name'),unit:f.get('unit'),quantity});}}>
  <h3>Thêm dòng nhu cầu</h3><label>Tên<input required name="name" maxLength={200}/></label><UnitField name="unit"/>
  <QuantityField name="quantity"/><button disabled={busy} className="ccw-button ccw-outline">Thêm dòng</button></form>}
 {own&&kind==='support'&&['APPROVED','IN_PROGRESS'].includes(row.status)&&<form className="ccw-form" onSubmit={e=>{e.preventDefault();void run(path+'/updates','POST',{content:new FormData(e.currentTarget).get('content')});}}>
 <label>Cập nhật tiến độ riêng<textarea name="content" required maxLength={4000}/></label><button disabled={busy} className="ccw-button ccw-outline">Lưu cập nhật</button></form>}
 {own&&row.updates?.length? <ul>{row.updates.map(u=><li key={u.id} className="ccma-text">{u.content}</li>)}</ul>:null}
 {own&&row.status==='PENDING'&&<form className="ccw-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(path+'/media','PUT',{mediaId:f.get('mediaId'),...(kind==='support'&&{order:Number(f.get('order'))})});}}>
 <h3>Liên kết ảnh riêng đã duyệt</h3><label>ID ảnh<input name="mediaId" required pattern="[1-9][0-9]{0,19}" inputMode="numeric"/></label>
 {kind==='support'&&<label>Thứ tự<input type="number" name="order" min="0" max="19" defaultValue="0" required/></label>}
 <button disabled={busy} className="ccw-button ccw-outline">Liên kết ảnh</button></form>}
 {own&&scope&&attachmentAvailability.data?.readable&&<OwnAttachments key={scope+':'+id} scope={scope} kind={kind} id={id} revision={revision}/>}
 {own&&!attachmentAvailability.data?.readable&&row.images?.length?<div className="ccma-actions">{row.images.map(entry=>{const imgId=typeof entry==='string'?entry:entry.id;return <button type="button" className="ccw-button ccw-outline" key={imgId} disabled={busy} onClick={()=>void showImage(imgId)}>Xem ảnh #{imgId}</button>;})}</div>:null}
 {own&&image&&<div><img className="ccma-image" src={image.src} alt={'Ảnh riêng #'+image.id}/><button className="ccw-button ccw-outline" onClick={()=>setImage(undefined)}>Đóng ảnh</button></div>}


  </div>
 </details>
}
{own&&history.data&&<details className="aid-simple-advanced"><summary>Lịch sử hoạt động</summary><div className="aid-simple-advanced-body"><ul>{history.data.items.map(h=><li key={h.id}>{h.action} · {new Date(h.createdAt).toLocaleString('vi-VN')}</li>)}</ul></div></details>}
 {review&&kind==='support'&&row.status==='APPROVED'&&ctx.permissions.includes('coordination.assign')&&<form className="ccw-form" onSubmit={e=>{e.preventDefault();void run(path+'/assignments','POST',{assigneeId:new FormData(e.currentTarget).get('assigneeId')},'Tạo phân công?');}}>
 <label>ID tài khoản được phân công<input required name="assigneeId" pattern="[1-9][0-9]{0,19}" inputMode="numeric"/></label><button className="ccw-button ccw-outline" disabled={busy}>Phân công</button></form>}
 {assignments.data?.items.map(a=><div key={a.id} className="ccw-queue-row"><span>#{a.id} · {a.status}</span>{a.status==='PENDING'&&['cancel','complete'].map(verb=><button key={verb} className="ccw-button ccw-outline" disabled={busy} onClick={()=>void run(path+'/assignments/'+a.id+'/'+verb,'POST',undefined,'Thay đổi trạng thái phân công?')}>{verb==='cancel'?'Hủy':'Hoàn thành'}</button>)}</div>)}
 </section>}</Feedback></>;
}

const tabDefs=[
 {id:'support',label:'Bài cần hỗ trợ của tôi',kind:'support',path:'/me/support/requests'},
 {id:'resource',label:'Bài cho tặng của tôi',kind:'resource',path:'/me/resources'},
 {id:'pledges',label:'Đăng ký hỗ trợ',kind:'support',path:'/me/support/pledges'},
 {id:'receiving',label:'Đăng ký nhận vật phẩm',kind:'resource',path:'/me/resource-requests'},
 {id:'volunteer',label:'Đăng ký tình nguyện',kind:'volunteer',path:'/me/volunteer-registrations'},

 {id:'reviewSupport',label:'Xét duyệt yêu cầu',kind:'support',path:'/support/coordinator/requests',permission:'coordination.review_support'},
 {id:'reviewPledges',label:'Xét duyệt cam kết',kind:'support',path:'/support/coordinator/pledges',permission:'coordination.review_pledge'},
 {id:'reviewRegistrations',label:'Hàng đợi đăng ký vật phẩm',kind:'resource',path:'/resources/review/registrations',permission:'community.moderate'},
 {id:'reviewResource',label:'Xét duyệt vật phẩm',kind:'resource',path:'/resources/review/queue',permission:'community.moderate'},
] as const;

const personalActivityTabs=tabDefs.filter(tab=>!('permission' in tab));

type ActivitySummaryV6={
 total:number;
 pending:number;
 completed:number;
 cancelled:number;
 more:boolean;
 error?:string;
 disabled?:boolean;
};

// QA-MA-005.9
function activitySummaryStateV6(
 row:Row,
 registration:boolean
):string{

 if(row.workflowVersion===2)return row.status;

 if(['CANCELLED','REJECTED','EXPIRED','PENDING','COMPLETED']
   .includes(row.status)){
  return row.status;
 }

 if(registration){

  const progress=parseActivityProgress(
   row.aidProgress,row.status
  );

  if(progress&&progress.state!=='UNKNOWN'){
   return progress.state;
  }

  return 'UNKNOWN';
 }

 return row.aidCoverage??row.status;
}

function ActivitiesDashboard({
 ctx,revision,onSelect
}:{
 ctx:Context;
 revision:number;
 onSelect:(id:string)=>void;
}){

 const [refreshVersion,setRefreshVersion]=useState(0);

 const scope=ctx.scope;

 const supportEnabled=ctx.flags.support;
 const resourceEnabled=ctx.flags.resource;
 const volunteerEnabled=ctx.flags.volunteer;

 const key=JSON.stringify([
  scope,revision,refreshVersion,
  supportEnabled,resourceEnabled,volunteerEnabled
 ]);

 const [state,setState]=useState<{
  key:string;
  groups:Partial<Record<string,ActivitySummaryV6>>;
 }|null>(null);

 useEffect(()=>{

  if(!scope)return;

  const controller=new AbortController();

  async function load(tab:(typeof personalActivityTabs)[number]){

    const enabled=tab.kind==='support'
     ?supportEnabled
     :tab.kind==='resource'
      ?resourceEnabled
      :volunteerEnabled;

    const group:ActivitySummaryV6={
     total:0,
     pending:0,
     completed:0,
     cancelled:0,
     more:false
    };

    if(!enabled){

     group.disabled=true;
     return group;
    }

    const seen=new Set<string>();
    const cursors=new Set<string>();

    let cursor='';

    try{

     // Bounded reads: maximum 45 records per group.
     // Never present a partial scan as a full count.

     for(let index=0;index<3;index++){

      const query=new URLSearchParams({
       limit:'15',
       ...(cursor&&{cursor})
      });

      const response=await readAid(
       tab.path+'?'+query.toString(),
       scope,
       controller.signal
      );

      if(controller.signal.aborted)return;

      const page=asPage(response);

      for(const row of page.items){

       if(seen.has(row.id))continue;

       seen.add(row.id);

       const registration=
        tab.id==='pledges'||tab.id==='receiving';

       const status=activitySummaryStateV6(
        row,registration
       );

       group.total++;

       if(status==='PENDING')group.pending++;
       if(status==='COMPLETED')group.completed++;
       if(status==='CANCELLED')group.cancelled++;
      }

      group.more=page.nextCursor!==null;

      if(!page.nextCursor)break;

      if(cursors.has(page.nextCursor)){
       throw new Error('Phân trang không hợp lệ.');
      }

      cursors.add(page.nextCursor);

      cursor=page.nextCursor;
     }

    }catch(error){

     if(controller.signal.aborted)return;

     group.error=getApiErrorMessage(error);
    }

    return group;
  }

  for(const tab of personalActivityTabs){
   void load(tab).then(group=>{
    if(!group||controller.signal.aborted)return;
    setState(previous=>({
     key,
     groups:{...(previous?.key===key?previous.groups:{}),[tab.id]:group}
    }));
   });
  }

  return ()=>controller.abort();

 },[
  scope,key,
  supportEnabled,
  resourceEnabled,
  volunteerEnabled
 ]);

 const groups=state?.key===key?state.groups:{};
 const loaded=Object.values(groups).filter(group=>group!==undefined);
 const loading=scope!==null&&loaded.length<personalActivityTabs.length;
 const available=loaded.filter(
  group=>!group.disabled&&!group.error
 );

 const incomplete=loading||loaded.some(
  group=>group.more||!!group.error||group.disabled
 );

 const totals=available.reduce(
  (result,group)=>({
   total:result.total+group.total,
   pending:result.pending+group.pending,
   completed:result.completed+group.completed,
   cancelled:result.cancelled+group.cancelled
  }),
  {total:0,pending:0,completed:0,cancelled:0}
 );

 const number=(value:number)=>
  value.toLocaleString('vi-VN');

 const stats=[
  {label:'Tổng hoạt động',value:totals.total},
  {label:'Chờ xử lý',value:totals.pending},
  {label:'Hoàn thành',value:totals.completed},
  {label:'Đã hủy',value:totals.cancelled}
 ];

 return <div className="ccav5-overview">

  <section className="ccav5-welcome ccw-panel">

   <small>KHÔNG GIAN CÁ NHÂN</small>

   <h2>Tổng quan hoạt động</h2>

   <p>Theo dõi kết quả và quản lý hoạt động thiện nguyện.</p>

   <a href="/mutual-aid">
    Khám phá bảng tin tương trợ →
   </a>

  </section>

  <section className="ccw-panel ccav6-summary">

   <div className="ccav6-heading">

    <div>
     <h3>Thống kê hoạt động</h3>
     <small>Dữ liệu từ tài khoản của bạn</small>
    </div>

    <button
     type="button"
     className="ccw-button ccw-outline"
     disabled={!scope||loading}
     onClick={()=>setRefreshVersion(v=>v+1)}
    >
     Làm mới
    </button>

   </div>

   {!scope?
    <p>Đăng nhập để xem hoạt động cá nhân.</p>
   :loading&&!available.length?
    <p role="status">Đang tải thống kê...</p>
   :!available.length?
    <p role="status">
     Chưa có nguồn dữ liệu khả dụng.
    </p>
   :<>

    <div className="ccav6-stats">

     {stats.map(item=>
      <div key={item.label} className="ccav6-stat">

       <small>{item.label}</small>

       <strong>
        {incomplete?'≥ ':''}{number(item.value)}
       </strong>

      </div>
     )}

    </div>

    <small className="ccav6-note">
     {incomplete
      ?'Thống kê một phần: tối đa 45 hoạt động mỗi danh mục khả dụng. Không bao gồm danh mục chưa tải được.'
      :'Đã đọc hết các trang trong các danh mục khả dụng tại thời điểm tải.'}
    </small>

   </>}

  </section>

  <section className="ccw-panel ccav6-summary">

   <h3>Phân loại hoạt động</h3>

   {scope&&personalActivityTabs.map(tab=>{
    const group=groups[tab.id];
    return <div key={tab.id} className="ccav6-group">

     <button
      type="button"
      className="ccav6-group-button"
      disabled={group?.disabled}
      onClick={()=>onSelect(tab.id)}
     >

      <span>{tab.label}</span>

      <strong>
       {!group
        ?'Đang tải...'
        :group.disabled
        ?'Chưa khả dụng'
        :group.error
         ?'Chưa tải được'
         :(group.more?'≥ ':'')+
           number(group.total)}
      </strong>

     </button>

     {group?.error&&
      <small role="alert">{group.error}</small>}

     {group&&!group.error&&!group.disabled&&
      <div className="ccav6-group-track">

       <span style={{
        width:totals.total
         ?group.total/totals.total*100+'%'
         :'0%'
       }}/>

      </div>}

    </div>;
   })}

  </section>

  <section className="ccav6-shortcuts">

   {personalActivityTabs.map(tab=>
    <button
     key={tab.id}
     type="button"
     className="ccw-panel ccav5-quick-card"
     onClick={()=>onSelect(tab.id)}
    >

     <span className="ccav5-quick-icon">
      <DiscoveryIcon kind={tab.kind}/>
     </span>

     <strong>{tab.label}</strong>

     <span aria-hidden="true">›</span>

    </button>
   )}

  </section>

 </div>;
}

function activityQuantity(value:string){
 if(!/^\d+(\.\d+)?$/.test(value))return value;
 const [whole='0',fraction='']=value.split('.');
 const decimal=fraction.replace(/0+$/,'');
 return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+
  (decimal?','+decimal:'');
}

function PersonalActivityCard({
 row,kind,registration,area,scope
}:{
 row:Row;
 kind:DiscoveryKind;
 registration:boolean;
 area?:string|undefined;
 scope?:string|null;
}){
 const progress=registration&&row.workflowVersion!==2
  ?parseActivityProgress(row.aidProgress,row.status)
  :null;

 const verified=
  progress&&progress.state!=="UNKNOWN"
    ?progress
    :null;

 const title=verified?.title??row.title??row.name??
  (registration?
   kind==='resource'?'Đăng ký nhận vật phẩm':'Cam kết hỗ trợ':
   names[kind]);

 const state=registration
  ?verified?.state??row.status
  :["CANCELLED","REJECTED","COMPLETED"].includes(row.status)
    ?row.status
    :row.aidCoverage&&statusLabels[row.aidCoverage]
      ?row.aidCoverage
      :row.status;

 const status=registration?
  verified
    ?activityProgressLabels[verified.state]
    :registrationStatus(row.status,true):
  statusLabels[state]??'Chưa xác định';

 return <div className="ccal-card-content">
  <div className="ccal-card-head">
   <div className="aidui6-card-cover">

    {kind==='volunteer'?

     <div className="aidui6-placeholder">

      <DiscoveryIcon kind={kind}/>

     </div>

    :!registration&&scope?

     <OwnAidThumbnailV2

      key={JSON.stringify([scope,kind,row.id])}

      scope={scope}

      kind={kind}

      id={row.id}

      title={title}

     />

    :registration&&isId(

      kind==='resource'

       ?row.resourceId

       :row.requestId

     )?

     <AidCatalogCover

      key={JSON.stringify([
       scope,kind,row.resourceId,row.requestId
      ])}

      scope={scope??null}

      kind={kind}

      id={(kind==='resource'

       ?row.resourceId

       :row.requestId)!}

      title={title}

     />

    :

     <div className="aidui6-placeholder">

      <DiscoveryIcon kind={kind}/>

     </div>

    }

   </div>
   <div className="ccal-identity">
    <small>{names[kind]}</small>
    <h3>{title}</h3>
    {row.createdAt&&
     <time dateTime={row.createdAt}>
      {new Date(row.createdAt).toLocaleString('vi-VN')}
     </time>}
   </div>
   <span className="ccal-status" data-status={state}>
    {status}
   </span>
  </div>

  {registration&&row.workflowVersion!==2&&!verified&&<p className="ccal-description">
    {registrationHint(row.status,row.wholePackage,true)}
   </p>}

  {!registration&&row.description&&
   <p className="ccal-description">
    {row.description}
   </p>}

  {registration&&row.workflowVersion!==2&&(
   <ActivityReceiptProgress progress={progress} compact/>
  )}

  {registration&&row.workflowVersion===2&&
   <p className="ccal-description">
    {aidPersonalStatusV2(row.status)}
   </p>
  }

  <div className="ccal-metadata">
   {area&&<span>Khu vực: {area}</span>}
   {row.priority&&
    <span>
     Mức độ: {priorityLabels[row.priority]??'Chưa xác định'}
    </span>}
   {row.workflowVersion!==2&&row.wholePackage&&
    <span>Đăng ký toàn bộ gói</span>}
   {row.workflowVersion!==2&&!row.wholePackage&&row.quantity!==undefined&&
    <span>
     Số lượng: {activityQuantity(row.quantity)} {row.unit??''}
    </span>}
   {row.workflowVersion!==2&&!row.wholePackage&&row.available!==undefined&&
    <span>
     Còn lại: {activityQuantity(row.available)} {row.unit??''}
    </span>}
   {row.availableUntil&&
    <span>
     Hạn: {new Date(row.availableUntil).toLocaleDateString('vi-VN')}
    </span>}
  </div>
 </div>;
}
type ActivityTabV4=(typeof tabDefs)[number];


function ActivitiesNavigationV4({
 tabs,active,overview,onSelect,canManageVolunteer
}:{
 tabs:readonly ActivityTabV4[];
 active:ActivityTabV4;
 overview:boolean;
 onOverview:()=>void;
 onSelect:(tab:ActivityTabV4)=>void;
 canManageVolunteer:boolean;
}){
 const personal=tabs.filter(t=>!("permission" in t));
 const review=tabs.filter(t=>"permission" in t);
 const posts=personal.filter(t=>t.id==='support'||t.id==='resource');
 const registrations=personal.filter(t=>t.id==='pledges'||t.id==='receiving'||t.id==='volunteer');
 const isReview="permission" in active;
 const isRegistration=registrations.some(t=>t.id===active.id);
 const current=isRegistration?registrations:posts;
 const labels:Record<string,string>={support:'Cần hỗ trợ',resource:'Cho tặng',pledges:'Đăng ký hỗ trợ',receiving:'Đăng ký nhận',volunteer:'Đăng ký tình nguyện'};
 const selectFirst=(group:readonly ActivityTabV4[])=>{if(group[0])onSelect(group[0]);};
 return <nav aria-label="Hoạt động cá nhân" className="cc04-activities-navigation" style={{display:'grid',gap:12,minWidth:0}}>
   <div className="ccw-panel" style={{display:'flex',flexWrap:'wrap',gap:8,padding:12}}>
    <button type="button" aria-pressed={!overview&&!isReview&&!isRegistration} className={'ccw-button '+(!overview&&!isReview&&!isRegistration?'ccw-primary':'ccw-outline')} style={{flex:'1 1 180px'}} onClick={()=>selectFirst(posts)}>Bài đăng của tôi</button>
    <button type="button" aria-pressed={!overview&&!isReview&&isRegistration} className={'ccw-button '+(!overview&&!isReview&&isRegistration?'ccw-primary':'ccw-outline')} style={{flex:'1 1 180px'}} onClick={()=>selectFirst(registrations)}>Đăng ký của tôi</button>
   </div>
   {!isReview&&<div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8}}>
    {current.map(t=><button key={t.id} type="button" aria-pressed={!overview&&active.id===t.id} className={'ccw-button '+(!overview&&active.id===t.id?'ccw-primary':'ccw-outline')} onClick={()=>onSelect(t)}>{labels[t.id]??t.label}</button>)}
    {!isRegistration&&canManageVolunteer&&<a className="ccw-button ccw-outline" href="/mutual-aid/volunteers?mine=1#volunteer-management">Nhiệm vụ tình nguyện do tôi tạo</a>}
    {isRegistration&&<a className="ccw-button ccw-outline" href="/history">Lịch sử hoạt động</a>}
   </div>}
   {review.length>0&&<label style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8}}>
    <span>Quản lý xét duyệt</span>
    <select aria-label="Quản lý xét duyệt" value={isReview?active.id:''} onChange={event=>{const target=review.find(t=>t.id===event.target.value);if(target)onSelect(target);else selectFirst(posts);}}>
     <option value="">Hoạt động cá nhân</option>
     {review.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
    </select>
   </label>}
 </nav>;
}



// QA-MA-004

type CampaignVolunteerHistoryItem={

 campaignId:string;
 title:string|null;
 canView:boolean;
 status:'REGISTERED'|'CANCELLED';
 simulation:true;
 createdAt:string;
 updatedAt:string;

};

type CampaignVolunteerHistoryPage={

 page:number;
 hasMore:boolean;
 items:CampaignVolunteerHistoryItem[];

};

function parseCampaignVolunteerHistory(
 value:unknown
):CampaignVolunteerHistoryPage{

 if(!value||typeof value!=='object'){
  throw new Error(
   'Dữ liệu tình nguyện không hợp lệ.'
  );
 }

 const data=value as
  Partial<CampaignVolunteerHistoryPage>;

 if(

  typeof data.page!=='number'||

  !Number.isSafeInteger(data.page)||

  data.page<1||

  typeof data.hasMore!=='boolean'||

  !Array.isArray(data.items)||

  data.items.length>20

 ){
  throw new Error(
   'Danh sách tình nguyện không hợp lệ.'
  );
 }

 const valid=data.items.every(item=>

  item&&

  isId(item.campaignId)&&

  (
   item.title===null||

   (
    typeof item.title==='string'&&
    item.title.length<=200
   )
  )&&

  typeof item.canView==='boolean'&&

  item.canView===(typeof item.title==='string')&&

  ['REGISTERED','CANCELLED']
   .includes(item.status)&&

  item.simulation===true&&

  typeof item.createdAt==='string'&&

  Number.isFinite(Date.parse(item.createdAt))&&

  typeof item.updatedAt==='string'&&

  Number.isFinite(Date.parse(item.updatedAt))

 );

 if(!valid){
  throw new Error(
   'Thông tin đăng ký không hợp lệ.'
  );
 }

 return {

  page:data.page,
  hasMore:data.hasMore,
  items:data.items

 };

}

function PersonalCampaignVolunteerHistory({
 ctx
}:{
 ctx:Context;
}){

 const [status,setStatus]=useState<
  'ALL'|'REGISTERED'|'CANCELLED'
 >('ALL');

 const [page,setPage]=useState(1);

 const [revision,refresh]=useState(0);

 const enabled=!!ctx.scope&&
  !!ctx.flags.publicOrganizations&&
  !ctx.roles.includes('ADMIN');

 const result=useRead<unknown>(

  ctx.scope,

  enabled
   ?'/me/campaign-volunteer-registrations'
     +'?status='+status+'&page='+page
   :null,

  revision

 );

 let data:CampaignVolunteerHistoryPage
  |undefined;

 let error=result.error;

 try{

  if(result.data!==undefined){

   data=parseCampaignVolunteerHistory(
    result.data
   );

  }

 }catch(e){

  error=getApiErrorMessage(e);

 }

 if(!enabled)return null;

 return <section
  className="ccw-panel ccal-volunteer-history"
 >

  <header className="ccal-volunteer-header">

   <div>

    <h2>Chiến dịch tình nguyện</h2>

    <small>
     Lịch sử tham gia chiến dịch trực tuyến
    </small>

   </div>

   <button
    type="button"
    className="ccw-button ccw-outline"
    onClick={()=>refresh(n=>n+1)}
   >
    Làm mới
   </button>

  </header>

  <div className="ccal-volunteer-filter">

   {([
    ['ALL','Tất cả'],
    ['REGISTERED','Đã đăng ký'],
    ['CANCELLED','Đã hủy']
   ] as const).map(([value,label])=>

    <button
     key={value}
     type="button"
     aria-pressed={status===value}
     onClick={()=>{

      setStatus(value);
      setPage(1);

     }}
    >
     {label}
    </button>

   )}

  </div>

  <Feedback
   error={error}
   loading={!data&&!error}
  >

   {data&&

    <div className="ccal-volunteer-list">

     {!data.items.length&&

      <div className="ccal-volunteer-empty">

       <DiscoveryIcon kind="volunteer"/>

       <strong>
        Chưa có chiến dịch phù hợp
       </strong>

       <small>
        Các lượt đăng ký chiến dịch của bạn
        sẽ xuất hiện tại đây.
       </small>

       <a
        href="/campaigns"
        className="ccw-button ccw-outline"
       >
        Khám phá chiến dịch
       </a>

      </div>

     }

     {data.items.map(item=>

      <article
       className="ccal-volunteer-row"
       key={item.campaignId}
      >

       <div className="ccal-symbol">
        <DiscoveryIcon kind="volunteer"/>
       </div>

       <div className="ccal-volunteer-info">

        <strong>
         {item.title??
          'Chiến dịch không còn công khai'}
        </strong>

        <small>
         Tình nguyện trực tuyến mô phỏng
        </small>

        <time dateTime={item.updatedAt}>

         {new Date(item.updatedAt)
          .toLocaleString('vi-VN')}

        </time>

        <span
         className="ccal-status"
         data-status={item.status}
        >

         {item.status==='REGISTERED'
          ?'Đã đăng ký'
          :'Đã hủy'}

        </span>

       </div>

       {item.canView&&

        <a
         className="ccal-volunteer-open"
         href={'/campaigns/'+item.campaignId}
        >
         Chi tiết
         <span aria-hidden="true">›</span>
        </a>

       }

      </article>

     )}

     {(page>1||data.hasMore)&&

      <div className="ccal-volunteer-pages">

       <button
        type="button"
        className="ccw-button ccw-outline"
        disabled={page===1}
        onClick={()=>setPage(n=>n-1)}
       >
        Trang trước
       </button>

       <small>Trang {page}</small>

       <button
        type="button"
        className="ccw-button ccw-outline"
        disabled={!data.hasMore}
        onClick={()=>setPage(n=>n+1)}
       >
        Trang sau
       </button>

      </div>

     }

    </div>

   }

  </Feedback>

 </section>;

}


function aidPersonalStatusV2(status:string){

 switch(status){

  case 'PENDING':
   return 'Hồ sơ đang chờ chủ bài xét duyệt.';

  case 'APPROVED':
   return 'Hồ sơ đã được chấp nhận và giữ chỗ.';

  case 'COMPLETED':
   return 'Chủ bài đã xác nhận kết quả tương trợ.';

  case 'REJECTED':
   return 'Hồ sơ chưa được lựa chọn.';

  case 'CANCELLED':
   return 'Lượt đăng ký đã được hủy.';

  default:
   return 'Đang theo dõi trạng thái hồ sơ.';

 }

}

function AidPersonalRegistrationV2({

 ctx,kind,id,onChanged

}:{

 ctx:Context;

 kind:'support'|'resource';

 id:string;

 onChanged:()=>void;

}){

 const scope=ctx.scope;

 const path=(kind==='support'

  ?'/support/pledges/'

  :'/resource-requests/')+id+'/v2';

 const [revision,refresh]=useState(0);

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const lock=useRef(false);

 const detail=useRead<AidOwnerDetailV2>(

  scope,

  scope?path+'/detail':null,

  revision

 );

  const row=detail.data;

  async function revokeContact(){
   if(!scope||!row||row.role!=='APPLICANT'||row.canRevokeContact!==true||lock.current)return;
   lock.current=true;setBusy(true);setError('');
   try{
    const result=await request(path+'/contact/revoke',scope,'POST',{}) as {id?:string;revoked?:boolean};
    if(result.id!==id||result.revoked!==true)throw new Error('Chưa xác định được kết quả thu hồi.');
    onChanged();
   }catch(e){setError(getApiErrorMessage(e));}
   finally{lock.current=false;setBusy(false);refresh(v=>v+1);}
  }

  async function cancel(){

  if(

   !scope||

   !row||

   row.role!=='APPLICANT'||

   !['PENDING','APPROVED'].includes(row.status)||

   lock.current

  )return;

  if(!window.confirm(

   'Hủy hồ sơ đăng ký này? '+

   'Số lượng giữ chỗ sẽ được giải phóng nếu đã duyệt.'

  ))return;

  lock.current=true;

  setBusy(true);

  setError('');

  try{

   const result=await request(

    path+'/review',

    scope,

    'POST',

    {decision:'CANCELLED'}

   ) as {

    id?:string;

    status?:string;

    workflowVersion?:number;

   };

   if(

    result.id!==id||

    result.status!=='CANCELLED'||

    result.workflowVersion!==2

   ){

    throw new Error(

     'Chưa xác định được kết quả. Vui lòng kiểm tra lại.'

    );

   }

   onChanged();

  }catch(e){

   setError(getApiErrorMessage(e));

  }finally{

   lock.current=false;

   setBusy(false);

   refresh(value=>value+1);

  }

 }

 return <Feedback

  error={detail.error}

  loading={!row&&!detail.error}

 >

  {row&&row.role!=='APPLICANT'&&

   <p role="alert">

    Không có quyền xem hồ sơ này.

   </p>

  }

  {row&&row.role==='APPLICANT'&&

   <section className="aidown2-panel aidown2-detail">

    <header className="aidown2-entry-head">

     <div>

      <small>

       {kind==='support'

        ?'Đăng ký hỗ trợ'

        :'Đăng ký nhận vật phẩm'}

      </small>

      <h2>{row.title}</h2>

     </div>

     <span className="aidown2-status">

      {registrationStatus(row.status,true)}

     </span>

    </header>

    <p className="ccal-description">

     {aidPersonalStatusV2(row.status)}

    </p>

    <div className="aidui6-registration-cover">

     <AidCatalogCover

      key={JSON.stringify([scope,kind,row.sourceId])}

      scope={scope}

      kind={kind}

      id={row.sourceId}

      title={row.title}

     />

    </div>

    <h3>Vật phẩm đăng ký</h3>

    {row.items.map(item=>

     <div key={item.itemId} className="aidown2-item">

      <span>{item.name}</span>

      <strong>

       {item.requested} {item.unit}

      </strong>

      {row.status==='COMPLETED'&&

       <small>

        Số lượng chủ bài xác nhận:

        {' '}{item.completed} {item.unit}

       </small>

      }

     </div>

    )}

    {row.profile&&

     <div className="aidown2-profile">

       <small>{row.profile.confirmedAt?'Bạn đã tự xác nhận thông tin.':'Hồ sơ cũ: chưa có bản ghi xác nhận.'}</small>

      <strong>Hồ sơ đã gửi</strong>

      <p>{row.profile.introduction}</p>

      <strong>Lý do đăng ký</strong>

      <p>{row.profile.reason}</p>

      <strong>Khu vực</strong>

      <p>

       {ctx.areas.find(area=>

        area.id===row.profile?.areaId&&

        /^(?:Tỉnh\s|Thành phố\s|TP\.?\s)/iu
         .test(area.name.trim())

       )?.name??'Không hiển thị'}

      </p>

     </div>

    }

     {row.canRevokeContact===true&&<div className="aidown2-profile"><strong>Quyền chia sẻ email</strong><p>Bạn đã đồng ý chia sẻ email tài khoản cho hoạt động này khi đủ điều kiện. Thu hồi sẽ ngừng hiển thị email ở các lượt đọc tiếp theo; không thể xóa bản sao mà người khác đã lưu.</p><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>void revokeContact()}>Thu hồi chia sẻ email</button></div>}

     {row.status==='APPROVED'&&

      scope&&

      ctx.permissions.includes('message.use')&&

     <AidContactButton

      scope={scope}

      kind={kind}

      id={id}

     />

    }

    {error&&<p role="alert">{error}</p>}

    <div className="aidown2-actions">

     <button

      type="button"

      className="ccw-button ccw-outline"

      disabled={busy}

      onClick={()=>refresh(value=>value+1)}

     >Làm mới</button>

     {['PENDING','APPROVED'].includes(row.status)&&

      <button

       type="button"

       className="ccw-button ccw-outline"

       disabled={busy}

       onClick={()=>void cancel()}

      >

       {busy?'Đang xử lý...':'Hủy đăng ký'}

      </button>

     }

    </div>

    {row.status==='COMPLETED'&&

     <p className="aidown2-success">

      Đây là kết quả do chủ bài ghi nhận,

      không phải xác nhận đồng thuận của hai bên.

     </p>

    }

   </section>

  }

 </Feedback>;

}

// CHAT04_C0407_OWN_REPORTS: only the reporter's content-report history.
type OwnAidReportV2={id:string;kind:'SUPPORT'|'RESOURCE';targetId:string;reason:string;status:string;createdAt:string};
function OwnAidReportsV2({scope}:{scope:string}){
 const [open,setOpen]=useState(false);
 const [cursor,setCursor]=useState('');
 const [revision,refresh]=useState(0);
 const result=useRead<{items:OwnAidReportV2[];nextCursor:string|null}>(scope,open?'/me/mutual-aid/reports?limit=15'+(cursor?'&cursor='+encodeURIComponent(cursor):''):null,revision);
 const page=result.data;
 const reasonLabels:Record<string,string>={FRAUD:'Lừa đảo',SPAM:'Spam',UNSAFE_CONTENT:'Nội dung không an toàn',MISLEADING:'Thông tin sai lệch',OTHER:'Khác'};
 const statuses:Record<string,string>={PENDING:'Đang xem xét',UPHELD:'Báo cáo có căn cứ',DISMISSED:'Báo cáo bị bác bỏ'};
 const valid=!!page&&Array.isArray(page.items)&&(page.nextCursor===null||isId(page.nextCursor))&&page.items.every(r=>!!r&&isId(r.id)&&isId(r.targetId)&&['SUPPORT','RESOURCE'].includes(r.kind)&&typeof r.reason==='string'&&typeof r.status==='string'&&typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt)));
 return <section className="ccw-panel ccma-section">
  <button type="button" className="ccw-button ccw-outline" aria-expanded={open} onClick={()=>{setOpen(v=>!v);setCursor('');refresh(v=>v+1);}}>Báo cáo nội dung của tôi</button>
  {open&&<>
   <p>Báo cáo nội dung không tự thay đổi kết quả trao nhận hoặc số lượng đã ghi nhận.</p>
   <button type="button" className="ccw-button ccw-outline" onClick={()=>refresh(v=>v+1)}>Làm mới</button>
   <Feedback error={result.error} loading={!page&&!result.error}>
    {page&&!valid&&<p role="alert">Phản hồi danh sách báo cáo không hợp lệ.</p>}
    {valid&&page&&<>
     {!page.items.length&&<p>Không có báo cáo trên trang này.</p>}
     {page.items.map(r=><article className="ccw-panel ccma-section" key={r.id}>
      <strong>{r.kind==='SUPPORT'?'Bài cần hỗ trợ':'Bài cho tặng'} #{r.targetId}</strong>
      <p>{reasonLabels[r.reason]??'Khác'} · {statuses[r.status]??'Trạng thái khác'}</p>
      <small>{new Date(r.createdAt).toLocaleString('vi-VN')}</small>
     </article>)}
     {cursor&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setCursor('')}>Trang đầu</button>}
     {page.nextCursor&&<button type="button" className="ccw-button ccw-outline" onClick={()=>setCursor(page.nextCursor??'')}>Trang sau</button>}
    </>}
   </Feedback>
  </>}
 </section>;
}
function Activities({ctx}:{ctx:Context}){
 const params=new URLSearchParams(location.search);
 const tabs=tabDefs.filter(t=>!('permission' in t)||(ctx.permissions.includes(t.permission)&&ctx.roles.includes(t.kind==='support'?'COORDINATOR':'ADMIN')));
 const [tab,setTab]=useState(()=>tabs.find(t=>t.id===params.get('kind'))??tabs[0]!);
 const [overview,setOverview]=useState(false);
 const [id,setId]=useState<string|null>(()=>isId(params.get('id'))?params.get('id'):null);
 const [cursor,setCursor]=useState(''),[revision,refresh]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [activityStatus,setActivityStatus]=useState('');
 const [receiptFilter,setReceiptFilter]=useState('');
 const [volunteerProgressId,setVolunteerProgressId]=useState<string|null>(null);
 const statusOptions:Record<string,[string,string][]>={
  volunteer:[['PENDING','Chờ phản hồi'],['APPROVED','Đã chấp nhận'],['COMPLETED','Hoàn thành'],['REJECTED','Bị từ chối'],['CANCELLED','Đã hủy']],
  support:[
   ['PENDING','Chờ duyệt'],
   ['APPROVED','Đã duyệt'],
   ['CLOSED','Đã ngừng tiếp nhận'],
   ['IN_PROGRESS','Đang thực hiện'],
   ['COMPLETED','Hoàn thành'],
   ['REJECTED','Bị từ chối'],
   ['CANCELLED','Đã hủy']
  ],
  resource:[
   ['PENDING','Chờ duyệt'],
   ['AVAILABLE','Đang cho tặng'],
   ['CLOSED','Đã ngừng tiếp nhận'],
   ['RESERVED','Đã giữ chỗ'],
   ['IN_PROGRESS','Đang thực hiện'],
   ['COMPLETED','Hoàn thành'],
   ['REJECTED','Bị từ chối'],
   ['CANCELLED','Đã hủy']
  ],
  pledges:[
   ['PENDING','Chờ phản hồi'],
   ['APPROVED','Đã chấp nhận'],
   ['IN_PROGRESS','Đang thực hiện'],
   ['COMPLETED','Hoàn thành'],
   ['REJECTED','Bị từ chối'],
   ['CANCELLED','Đã hủy']
  ],
  receiving:[
   ['PENDING','Chờ phản hồi'],
   ['APPROVED','Đã chấp nhận'],
    ['COMPLETED','Hoàn thành'],
   ['REJECTED','Bị từ chối'],
   ['CANCELLED','Đã hủy']
  ]
 };
 const activityOptions=statusOptions[tab.id]??[];
 const activeStatus=activityOptions.some(
  ([value])=>value===activityStatus
 )?activityStatus:'';
 const activityQuery=new URLSearchParams({
  limit:'15',
  ...(activeStatus&&{status:activeStatus}),
  ...(cursor&&{cursor})
 });
 const tabId:string=tab.id;
 const openRecord=id&&(['support','resource','reviewSupport','reviewResource'].includes(tabId));
 const detailPath=id&&['pledges','receiving','reviewPledges'].includes(tabId)?
  (tabId==='receiving'?'/resource-requests/':'/support/pledges/')+id:null;
 const result=useRead<unknown>(
  ctx.scope,
  !overview&&!openRecord&&!detailPath&&ctx.flags[tab.kind]
   ?tab.path+'?'+activityQuery.toString()
   :null,
  revision
 );
 let page:Page|undefined,readError=result.error;
 try{if(result.data)page=asPage(result.data);}catch(e){readError=getApiErrorMessage(e);}
 const review=tab.id==='reviewSupport'||tab.id==='reviewResource'||tab.id==='reviewPledges';
 const extra=useRead<Row>(ctx.scope,!overview&&ctx.flags[tab.kind]?detailPath:null,revision);
 async function change(path:string,decision?:string){
  if(!ctx.scope||busy||!window.confirm('Xác nhận thao tác này?'))return;
  setBusy(true);setNotice('');setError('');
  try{await request(path,ctx.scope,'POST',decision?{decision}:undefined);setNotice(path.endsWith('/cancel')?'Đã hủy đăng ký. Kiểm tra bài đăng để xem trạng thái hiện tại.':'Đã cập nhật trạng thái.');refresh(x=>x+1);}
  catch(e){setError(getApiErrorMessage(e));if(isApiError(e)&&e.status===409)refresh(x=>x+1);}
  finally{setBusy(false);}
 }
 function resetActivityNavigation(){
  setVolunteerProgressId(null);
  setReceiptFilter('');
  setId(null);
  setCursor('');
  setError('');
  setNotice('');
  setActivityStatus('');
 }

 function selectActivityV4(next:ActivityTabV4){
  setTab(next);
  setOverview(false);
  resetActivityNavigation();
 }

 function openOverviewV4(){
  setOverview(true);
  resetActivityNavigation();
 }
 const ownRegistration=tabId==='pledges'||tabId==='receiving';

 const receiptOptions=[
  ['AGREED','Đã thống nhất'],
  ['WAITING_REPORT','Chờ xác nhận kết quả'],
  ['PARTIAL_RECEIVED','Đã nhận một phần'],
  ['COMPLETED','Hoàn thành'],
  ['DISPUTED','Kết quả chưa thống nhất'],
  ['CANCELLED','Đã hủy']
 ] as const;

 const visibleActivityRows=
  (page?.items??[]).filter(row=>{

   if(!ownRegistration||!receiptFilter)
    return true;

   if(row.workflowVersion===2)return false;

   return activitySummaryStateV6(row,true)
    ===receiptFilter;
  });

 const detailProgress=ownRegistration&&extra.data
  ?parseActivityProgress(
    extra.data.aidProgress,
    extra.data.status
   )
  :null;

 const verifiedDetail=
  detailProgress&&detailProgress.state!=="UNKNOWN"
   ?detailProgress
   :null;
 const sourceLink=(row:Row)=>tabId==='receiving'&&isId(row.resourceId)?'/resources/'+row.resourceId:
  tabId==='pledges'&&isId(row.requestId)?'/support/requests/'+row.requestId:null;
 return <div className="ccav5-page">

   <header className="ccav5-heading">
    <div>
     <small>THIỆN NGUYỆN</small>
     <h1>Hoạt động của tôi</h1>
     <p>Theo dõi và quản lý hoạt động thiện nguyện.</p>
    </div>

    <a href="/mutual-aid">
     Khám phá thiện nguyện
    </a>
   </header>

   <div className="ccav5-layout" style={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:16}}>
  <ActivitiesNavigationV4
 tabs={tabs}
 active={tab}
 overview={overview}
 onOverview={openOverviewV4}
 onSelect={selectActivityV4}
 canManageVolunteer={ctx.flags.volunteer&&ctx.roles.includes('ADMIN')&&ctx.permissions.includes('coordination.assign')}
   />


<section className="ccav5-content">
 {ctx.scope&&ctx.flags.aidReports&&!ctx.roles.includes('ADMIN')&&!id&&!('permission' in tab)&&<OwnAidReportsV2 key={ctx.scope} scope={ctx.scope}/>}


 {!overview&&tab.id==='volunteer'&&!id&&

  <PersonalCampaignVolunteerHistory
   key={ctx.scope??'guest'}
   ctx={ctx}
  />

 }


 {!overview&&tab.id==='volunteer'&&

  <div className="ccw-panel ccma-volunteer-shortcut">

   <div>
    <strong>Nhiệm vụ tình nguyện</strong>
    <small>Khám phá và quản lý nhiệm vụ trực tuyến.</small>
   </div>

   <a
    className="ccw-button ccw-primary"
    href="/mutual-aid/volunteers"
   >
    Khám phá nhiệm vụ
   </a>

  </div>

 }


 {overview?<ActivitiesDashboard ctx={ctx} revision={revision} onSelect={next=>{
 const selected=tabs.find(t=>t.id===next);
 if(selected)selectActivityV4(selected);
}}/>:!ctx.flags[tab.kind]?<Closed kind={tab.kind}/>:<>
 {!id&&<div className="ccal-list-heading">
 <div>
  <h2>{tab.label}</h2>
  <small>Quản lý và theo dõi hoạt động của bạn</small>
 </div>
 <span>{page?`${visibleActivityRows.length}/${page.items.length} mục trên trang`:''}</span>
</div>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {!id&&activityOptions.length>0&&
 <div className="ccw-panel ccma-actions ccav5-filter"
  style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:10,padding:12}}>
  <label style={{flex:1,minWidth:180}}>
   <span style={{display:'block',fontSize:12,marginBottom:5}}>
    Lọc theo trạng thái
   </span>
   <select
    aria-label="Lọc theo trạng thái"
    value={activeStatus}
    style={{width:'100%',padding:10,borderRadius:8,border:'1px solid #cbded2'}}
    onChange={event=>{
     setActivityStatus(event.target.value);
     setCursor('');
     setId(null);
     setError('');
     setNotice('');
    }}>
    <option value="">Tất cả trạng thái</option>
    {activityOptions.map(([value,label])=>
     <option key={value} value={value}>{label}</option>
    )}
   </select>
  </label>
  {activeStatus&&
   <button type="button"
    className="ccw-button ccw-outline"
    onClick={()=>{
     setActivityStatus('');
     setCursor('');
    }}>
    Xóa bộ lọc
   </button>}
 </div>}{!id&&ownRegistration&&
 <div className="ccw-panel ccav6-receipt-filter">

  <label>

   <span>Tiến độ thỏa thuận cũ (V1)</span>

   <select
    value={receiptFilter}
    onChange={event=>
     setReceiptFilter(event.target.value)
    }
   >

    <option value="">Tất cả tiến độ</option>

    {receiptOptions.map(([value,label])=>
     <option key={value} value={value}>
      {label}
     </option>
    )}

   </select>

  </label>

  {receiptFilter&&
   <button
    type="button"
    className="ccw-button ccw-outline"
    onClick={()=>setReceiptFilter('')}
   >
    Xóa lọc tiến độ
   </button>}

  <small>
   Bộ lọc này chỉ dành cho lịch sử V1 trên trang hiện tại.
   Bộ lọc trạng thái phía trên áp dụng qua API.
  </small>

 </div>}
{!id&&ownRegistration&&<button type="button" className="ccw-button ccw-outline" onClick={()=>refresh(value=>value+1)}>Làm mới danh sách</button>}
 {openRecord&&id?<><button className="ccw-button ccw-outline" onClick={()=>setId(null)}>Về danh sách</button><Detail key={tab.id+id} ctx={ctx} kind={tab.kind==='resource'?'resource':'support'} id={id} own={!review} review={review}/></>:
  detailPath?<button type="button" className="ccw-button ccw-outline" onClick={()=>{setId(null);setError('');setNotice('');}}>Về danh sách đăng ký</button>:
  <Feedback error={readError} loading={!page&&!readError}>{!visibleActivityRows.length?<section className="ccma-activities-empty"><span aria-hidden="true">♡</span><h3>{(activeStatus||receiptFilter)?'Không có hoạt động phù hợp':'Chưa có hoạt động'}</h3><p>{(activeStatus||receiptFilter)?'Hãy thử đổi bộ lọc hoặc chuyển trang.':'Các hoạt động thiện nguyện của bạn sẽ xuất hiện tại đây.'}</p><a href={tab.id==='volunteer'
 ?'/mutual-aid/volunteers'
 :'/mutual-aid'}>

 {tab.id==='volunteer'
  ?'Khám phá nhiệm vụ tình nguyện'
  :'Khám phá trung tâm tương trợ'}

</a></section>:<div className="ccma-grid ccal-list">{visibleActivityRows.map(row=><article className="ccw-panel ccma-section ccal-entry" key={row.id}>{('permission' in tab)?
 <Card row={row} resource={tab.id==='reviewResource'}/>:
 <PersonalActivityCard
  row={row}
  kind={tab.kind==='resource'?'resource':tab.kind==='volunteer'?'volunteer':'support'}
  registration={ownRegistration}
  scope={ctx.scope}
  area={ctx.areas.find(a=>a.id===row.areaId)?.name}
 />}
 {ownRegistration&&sourceLink(row)&&
  <a className="ccal-source-link" href={sourceLink(row)!}>
   Xem bài đăng gốc
  </a>}
 {tab.id==='reviewRegistrations'?(isId(row.resourceId)&&<a href={'/registrations?kind=reviewResource&id='+row.resourceId}>Mở vật phẩm nguồn</a>):tab.id==='volunteer'?<div className="ccma-actions">
 {isId(row.taskId)&&<a className="ccw-button ccw-outline" href={'/mutual-aid/volunteers?task='+row.taskId}>Xem nhiệm vụ</a>}
 <button type="button" className="ccw-button ccw-outline" onClick={()=>setVolunteerProgressId(current=>current===row.id?null:row.id)}>{volunteerProgressId===row.id?'Ẩn tiến độ':'Xem tiến độ'}</button>
 {['PENDING','APPROVED'].includes(row.status)&&<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>void change('/volunteer/registrations/'+row.id+'/cancel')}>Hủy đăng ký</button>}
 {ctx.scope&&volunteerProgressId===row.id&&<VolunteerProgress key={ctx.scope+':'+row.id} scope={ctx.scope} id={row.id} canUpdate={row.status==='APPROVED'}/>}
 </div>:
 <button type="button" disabled={busy} className="ccw-button ccw-outline" aria-label={'Xem chi tiết đăng ký #'+row.id} onClick={()=>setId(row.id)}>Xem chi tiết</button>}</article>)}</div>}
 {page?.nextCursor&&<button className="ccw-button ccw-outline" onClick={()=>{setId(null);setCursor(page.nextCursor??'');}}>Trang sau</button>}
 {cursor&&<button className="ccw-button ccw-outline" onClick={()=>{setId(null);setCursor('');}}>Trang đầu</button>}
 </Feedback>}
 {detailPath&&<Feedback error={extra.error} loading={!extra.data&&!extra.error}>{extra.data&&(

 ownRegistration&&extra.data.workflowVersion===2?

 <AidPersonalRegistrationV2

  key={JSON.stringify([ctx.scope,tabId,extra.data.id])}

  ctx={ctx}

  kind={tabId==='receiving'?'resource':'support'}

  id={extra.data.id}

  onChanged={()=>refresh(value=>value+1)}

 />

 :

 <section className="ccw-panel ccma-section">
 <div className="ccma-registration-heading"><h2>{verifiedDetail?.title??(tabId==='receiving'?'Chi tiết nhận vật phẩm':'Chi tiết cam kết hỗ trợ')}</h2><span className="ccma-status" data-status={verifiedDetail?.state??extra.data.status}>{verifiedDetail?activityProgressLabels[verifiedDetail.state]:registrationStatus(extra.data.status,!review)}</span></div>
 {!verifiedDetail&&<p className="ccw-muted">{registrationHint(extra.data.status,extra.data.wholePackage,!review)}</p>}

 {ownRegistration&&(
  <ActivityReceiptProgress progress={detailProgress}/>
 )}
 {!review&&ctx.scope&&ctx.permissions.includes('message.use')&&['pledges','receiving'].includes(tabId)&&['APPROVED','IN_PROGRESS'].includes(extra.data.status)&&<AidContactButton scope={ctx.scope} kind={tabId==='receiving'?'resource':'support'} id={extra.data.id}/>}
  {tab.id==='receiving'&&extra.data.wholePackage?<p>Đăng ký nhận toàn bộ gói vật phẩm.</p>:extra.data.quantity&&<p>Số lượng {activityQuantity(extra.data.quantity)}</p>}
  {tab.id==='receiving'&&isId(extra.data.resourceId)&&<a href={'/resources/'+extra.data.resourceId}>Xem gói vật phẩm</a>}
  {tab.id==='pledges'&&isId(extra.data.requestId)&&<a href={'/support/requests/'+extra.data.requestId}>Xem yêu cầu hỗ trợ</a>}
 {!verifiedDetail&&extra.data.items&&<ul>{extra.data.items.map((item,index)=><li key={index}>{String((item as unknown as {itemId:string}).itemId)} · {String((item as unknown as {quantity:string}).quantity)}</li>)}</ul>}
 {tab.id==='reviewPledges'&&extra.data.status==='PENDING'?['APPROVED','REJECTED'].map(d=><button key={d} className="ccw-button ccw-outline" disabled={busy} onClick={()=>void change(detailPath+'/reviews',d)}>{d==='APPROVED'?'Duyệt':'Từ chối'}</button>):
 !review&&['PENDING','APPROVED'].includes(extra.data.status)&&<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>void change(detailPath+'/cancel')}>Hủy đăng ký</button>}
 </section>)}</Feedback>}</>}</section></div></div>;
}
type MapDirectoryKindV75=
 'organization'|'campaign';

type MapPublicRowV75={
 id:string;
 areaId:string;
 areaName:string;
 name:string;
 description:string;
 status:string;
 startsAt:string;
 endsAt:string;
};

function mapPublicObjectV75(
 value:unknown
):value is Record<string,unknown>{

 return !!value&&
  typeof value==='object'&&
  !Array.isArray(value);

}

function mapPublicTextV75(
 value:unknown,
 max=800
):string{

 return typeof value==='string'
  ?value.trim().slice(0,max)
  :'';

}

function useMapPublicDirectoryV75(
 ctx:Context, kind:MapKindV2, areaId:string, revision:number, queryInput=''
){
 const directoryKind:MapDirectoryKindV75|null=kind==='organization'||kind==='campaign'?kind:null;
 const area=ctx.areas.find(entry=>entry.id===areaId);
 const enabled=Boolean(ctx.flags.publicOrganizations&&directoryKind&&ctx.areas.length&&(!areaId||area));
 const query=queryInput.trim().slice(0,100);
 const root=directoryKind==='organization'?'/organizations':'/campaigns';
 const params=new URLSearchParams({...(areaId&&{areaId}),...(query&&{q:query})});
 const path=enabled?'/public'+root+(params.size?'?'+params.toString():''):null;
 const data=useRead<unknown>(ctx.scope,path,revision);
 const rows:MapPublicRowV75[]=[];
 let invalid=false;
 // Existing public directory endpoints are bounded; no exact system total.
 let partial=true;
 if(enabled&&data.data!==undefined){
  const value=data.data;
  if(!mapPublicObjectV75(value)||!Array.isArray(value.items))invalid=true;
  else{
   const seen=new Set<string>();
   for(const item of value.items.slice(0,50)){
    if(!mapPublicObjectV75(item)||typeof item.id!=='string'||!isId(item.id)||typeof item.name!=='string'||!item.name.trim()){invalid=true;continue;}
    if(seen.has(item.id))continue;
    if(typeof item.areaId!=='string'||!isId(item.areaId))continue;
    const publicArea=ctx.areas.find(entry=>entry.id===item.areaId);
    if(!publicArea||(areaId&&publicArea.id!==areaId))continue;
    seen.add(item.id);
    rows.push({id:item.id,areaId:publicArea.id,areaName:publicArea.name,name:mapPublicTextV75(item.name,200),description:mapPublicTextV75(item.description),status:mapPublicTextV75(item.status,40),startsAt:mapPublicTextV75(item.startsAt,40),endsAt:mapPublicTextV75(item.endsAt,40)});
   }
  }
 }
 const error=data.error??(invalid?'Phản hồi danh bạ không hợp lệ.':undefined);
 return {kind:directoryKind,enabled,rows:error?[]:rows,error,loading:enabled&&data.data===undefined&&!data.error,partial,query,areaName:area?.name??'Toàn quốc',root};
}

type MapPublicDirectoryV75=
 ReturnType<typeof useMapPublicDirectoryV75>;

// ==========================================
// 02. ORGANIZATION / CAMPAIGN CARD
// ==========================================

function MapPublicCardV75({
 item,kind,areaName,root,compact=false
}:{
 item:MapPublicRowV75;
 kind:MapDirectoryKindV75;
 areaName:string;
 root:string;
 compact?:boolean;
}){

 const [expanded,setExpanded]=useState(false);

 const label=kind==='organization'
  ?'Tổ chức thiện nguyện'
  :'Chiến dịch thiện nguyện';

 const status=item.status
  ?statusLabels[item.status]
  :undefined;

 const limit=expanded?800:140;

 const time=(value:string)=>
  value&&Number.isFinite(Date.parse(value))
   ?new Date(value).toLocaleDateString('vi-VN')
   :'';

 const start=time(item.startsAt);
 const end=time(item.endsAt);

 return (

  <article

   className="ccmap72-card ccmap75-card"

   data-kind={kind}

   data-compact={compact}

  >

   <div className="ccmap72-heading">

    <span className="ccmap72-type">

     {label}

    </span>

   </div>

   <h3>

    <a href={root+'/'+item.id}>

     {item.name}

    </a>

   </h3>

   <div className="ccmap72-meta">

    {areaName}

   </div>

   {status&&(

    <div className="ccmap72-status">

     {status}

    </div>

   )}

   {item.description&&(

    <p className="ccmap72-description">

     {item.description.slice(0,limit)}

     {item.description.length>limit?'…':''}

    </p>

   )}

   {kind==='campaign'&&(start||end)&&(

    <dl className="ccmap74-time">

     {start&&(
      <>
       <dt>Bắt đầu</dt>
       <dd>{start}</dd>
      </>
     )}

     {end&&(
      <>
       <dt>Kết thúc</dt>
       <dd>{end}</dd>
      </>
     )}

    </dl>

   )}

   <footer className="ccmap72-actions">

    {item.description.length>140&&(

     <button

      type="button"

      aria-expanded={expanded}

      onClick={()=>setExpanded(v=>!v)}

     >

      {expanded?'Thu gọn':'Xem giới thiệu'}

     </button>

    )}

    <a href={root+'/'+item.id}>

     {kind==='organization'
      ?'Xem hồ sơ tổ chức'
      :'Xem chiến dịch'} →

    </a>

   </footer>

  </article>

 );

}

// ==========================================
// 03. DIRECTORY SIDEBAR
// ==========================================

function MapDirectory({
 directory,onRefresh
}:{
 directory:MapPublicDirectoryV75;
 onRefresh:()=>void;
}){

 const kind=directory.kind;

 if(!kind)return null;

 return (

  <section className="ccld-directory">

   <header>

    <div>

     <h2>

      {kind==='organization'
       ?'Danh bạ tổ chức'
       :'Chiến dịch thiện nguyện'}

     </h2>

     <small>{directory.areaName}</small>

    </div>

    <button

     type="button"

     className="ccld-button"

     disabled={directory.loading}

     onClick={onRefresh}

    >

     Làm mới

    </button>

   </header>

   {!directory.enabled&&(

    <p>Chưa có danh bạ tại địa bàn này.</p>

   )}

   <Feedback

    error={directory.error}

    loading={directory.loading}

   >

    {directory.enabled&&(

     <small>

      {directory.rows.length} hồ sơ đã tải

     </small>

    )}

    {directory.enabled&&
     directory.rows.length===0&&(

      <p>

       Chưa có hồ sơ công khai phù hợp.

      </p>

    )}

    {directory.rows.map(item=>(

     <MapPublicCardV75

      key={kind+':'+item.id}

      item={item}

      kind={kind}

      areaName={item.areaName}

      root={directory.root}

     />

    ))}

    {directory.partial&&(

     <small>

      Đây là một phần danh bạ.
      Xem thêm tại trang danh sách.

     </small>

    )}

    <a href={directory.root}>

     Xem danh bạ đầy đủ →

    </a>

   </Feedback>

  </section>

 );

}

// ==========================================
// 04. SHARED MAP INFORMATION PANEL
// ==========================================

function MapPublicSummaryV75({
 directory
}:{
 directory:MapPublicDirectoryV75;
}){

 const kind=directory.kind;

 if(

  !kind||

  !directory.enabled||

  directory.error||

  !directory.rows.length

 )return null;

 return (

  <aside

   className="ccld-map-summary ccmap75-summary"

   aria-label="Hồ sơ công khai tại địa bàn"

  >

   <header>

    <strong>{directory.areaName}</strong>

    <small>

     {directory.rows.length}
     {' '}hồ sơ đã tải

    </small>

   </header>

   {directory.rows.slice(0,4).map(item=>(

    <MapPublicCardV75

     key={kind+':'+item.id}

     item={item}

     kind={kind}

     areaName={item.areaName}

     root={directory.root}

     compact

    />

   ))}

   {directory.rows.length>4&&(

    <small>

     Còn {directory.rows.length-4}
     {' '}hồ sơ ở danh sách bên trái.

    </small>

   )}

  </aside>

 );

}

type MapKindV2=
 DiscoveryKind|'all'|'organization'|'campaign'|'location';

type MapActivityFilterV5={
 q:string;
 categoryId:string;
 priority:string;
 progress:string;
};

const emptyMapFilterV5:MapActivityFilterV5={
 q:'',
 categoryId:'',
 priority:'',
 progress:''
};

function MapAllActivitiesV2({
 ctx,
 areaId,
 kind,
 groups
}:{
 ctx:Context;
 areaId:string;
 kind:MapKindV2;
 groups:MapActivityGroupV4[]|undefined;
}){

 // MAP083: render budget, not an API limit.

 const [visibleLimitV83,setVisibleLimitV83]=
  useState(12);



 const [expanded,setExpanded]=useState(false);

 const active=(groups??[]).filter(
  group=>kind==='all'||group.kind===kind
 );

 const rows=active.flatMap(group=>
  group.rows
   .filter(row=>!areaId||row.areaId===areaId)
   .map(row=>({row,kind:group.kind}))
 );

 rows.sort((a,b)=>
  (b.row.createdAt??'').localeCompare(
   a.row.createdAt??''
  )
 );

 const partial=active.some(group=>group.partial);

 return <section
  className="ccmap2-results ccmap5-results"
  aria-busy={!groups}
 >

  <div className="ccmap2-result-heading">

   <strong>

    {areaId
     ?ctx.areas.find(a=>a.id===areaId)?.name
      ??'Hoạt động theo khu vực'
     :'Hoạt động toàn quốc'}

   </strong>

   <small>

    {groups
     ?rows.length+' kết quả đã tải'
     :'Đang tải hoạt động...'}

   </small>

  </div>

  {!groups&&

   <p role="status">
    Đang đồng bộ danh sách và bản đồ...
   </p>

  }

  {active.map(group=>
   group.error&&
   <small role="alert" key={group.kind}>
    {feedLabels[group.kind]}: {group.error}
   </small>
  )}

  {groups&&!rows.length&&

   <div className="ccmap2-empty">

    <span aria-hidden="true">♡</span>

    <strong>Chưa có kết quả đã tải phù hợp</strong>

    <p>

     {partial
      ?'Dữ liệu chưa đầy đủ. Bạn có thể xem thêm tại bảng tin.'
      :'Hãy thử thay đổi khu vực hoặc bộ lọc.'}

    </p>

   </div>

  }

  {rows.slice(0,visibleLimitV83).map(({row,kind:rowKind})=>{

   if(rowKind==='support'){

    return (

     <MapSupportCardV72

      key={'support:'+row.id}

      row={row}

      ctx={ctx}

     />

    );

   }

   const resourceCardV73=renderMapResourceCardV73(
 rowKind,row,ctx,false
);

if(resourceCardV73)return resourceCardV73;
const volunteerCardV74=renderMapVolunteerCardV74(
 rowKind,row,ctx,false
);

if(volunteerCardV74)return volunteerCardV74;

const href=rowKind==='volunteer'
    ?'/mutual-aid/volunteers?task='+row.id
    :base[rowKind]+'/'+row.id;

   const area=ctx.areas.find(
    item=>item.id===row.areaId
   );

   const status=aidFeedStatusV8(
    row,rowKind
   );

   return <article
    key={rowKind+':'+row.id}
    className="ccmap2-result"
    data-kind={rowKind}
   >

    <div className="ccmap2-result-icon">
     <DiscoveryIcon kind={rowKind}/>
    </div>

    <div className="ccmap2-result-body">

     <small className="ccmap2-kind">
      {feedLabels[rowKind]}
     </small>

     <h3>

      <a href={href}>
       {row.title??row.name??names[rowKind]}
      </a>

     </h3>

     <small>{area?.name??'Chưa có địa bàn'}</small>

     <small>{status.label}</small>



     <a className="ccmap2-detail" href={href}>
      Xem chi tiết →
     </a>

    </div>

   </article>;

  })}

  {rows.length>visibleLimitV83&&(

   <button

    type="button"

    className="ccw-button ccw-outline"

    onClick={()=>setVisibleLimitV83(
     value=>value+12
    )}

   >

    {'Xem th\u00eam ho\u1ea1t \u0111\u1ed9ng'}

    {' ('+
     Math.min(visibleLimitV83,rows.length)+
     '/'+rows.length+')'}

   </button>

  )}

  {visibleLimitV83>12&&(

   <button

    type="button"

    className="ccw-button ccw-outline"

    onClick={()=>setVisibleLimitV83(12)}

   >

    {'Thu g\u1ecdn danh s\u00e1ch'}

   </button>

  )}



  {partial&&

   <small className="ccmap5-note">

    Danh sách và marker sử dụng cùng một
    tập dữ liệu giới hạn.

   </small>

  }

  <a href="/mutual-aid" className="ccmap2-detail">
   Khám phá bảng tin thiện nguyện →
  </a>

  {areaId&&
   (kind==='support'||
    kind==='resource'||
    kind==='volunteer')&&

   <>

    <button
     type="button"
     className="ccw-button ccw-outline"
     aria-expanded={expanded}
     onClick={()=>setExpanded(value=>!value)}
    >

     {expanded
      ?'Thu gọn danh sách riêng'
      :'Mở danh sách riêng có phân trang'}

    </button>

    {expanded&&

     <div className="ccmap5-independent-list">

      <small>

       Danh sách riêng này có bộ lọc độc lập,
       không dùng để tính marker.

      </small>

      <Listing
       ctx={ctx}
       areaId={areaId}
       kind={kind}
      />

     </div>

    }

   </>

  }

 </section>;
}

type MapActivityGroupV4={
 kind:DiscoveryKind;
 counts:Record<string,number>;
 rows:Row[];
 total:number;
 unassigned:number;
 partial:boolean;
 error?:string;
};

function useMapActivityCountsV4(
 ctx:Context,
 revision:number,
 selected:MapKindV2,
 filter:MapActivityFilterV5,
 overviewPages=1
){

 const scope=ctx.scope;

 // MAP082: component-local request cooldown.
 const rateLimitUntilV82=useRef(0);
 const areaKey=JSON.stringify(ctx.areas.map(area=>area.id).sort());

 const support=ctx.flags.support;
 const resource=ctx.flags.resource;
 const volunteer=ctx.flags.volunteer;

 const {q,categoryId,priority,progress}=filter;

 const pageLimitV81 =
   selected==='all'&&overviewPages!==3?1:3;

 const key=JSON.stringify([
  scope,revision,support,resource,volunteer,
  selected,q,categoryId,priority,progress,areaKey,pageLimitV81
 ]);

 const [state,setState]=useState<{
  key:string;
  groups:MapActivityGroupV4[];
 }>();

 useEffect(()=>{

  const ctrl=new AbortController();

  const enabled={
   support,resource,volunteer
  };

  async function load(){

   const groups:MapActivityGroupV4[]=[];

   const allowedAreaIds=new Set<string>(
    JSON.parse(areaKey) as string[]
   );

   if(!allowedAreaIds.size){

    if(!ctrl.signal.aborted){
     setState({key,groups});
    }

    return;

   }

   for(const kind of discoveryKinds){

    if(ctrl.signal.aborted)return;

    if(!enabled[kind])continue;

    if(selected!=='all'&&selected!==kind)
     continue;

    const group:MapActivityGroupV4={
     kind,
     counts:Object.create(null),
     rows:[],
     total:0,
     unassigned:0,
     partial:false
    };

    if(Date.now()<rateLimitUntilV82.current){

  group.error=
   'May chu dang gioi han yeu cau. '+
   'Vui long lam moi sau '+
   Math.max(
    1,
    Math.ceil(
     (rateLimitUntilV82.current-Date.now())/1000
    )
   )+' giay.';

  group.partial=true;
  groups.push(group);

  continue;
 }

 const seen=new Set<string>();

    const cursors=new Set<string>();

    let cursor='';

    try{

     for(let index=0;index<pageLimitV81;index++){

      const query=new URLSearchParams({
       limit:'12',
       ...(cursor&&{cursor}),
       ...(q&&{q}),
       ...(kind!=='volunteer'&&categoryId&&{categoryId}),
       ...(kind==='support'&&priority&&{priority}),
       ...(kind!=='volunteer'&&progress&&{progress}),
       ...(kind==='volunteer'&&{status:'OPEN'})
      });

      const raw=await request(

       base[kind]+'?'+query.toString(),

       scope,

       'GET',

       undefined,

       ctrl.signal

      );

      if(ctrl.signal.aborted)return;

      const page=asPage(raw);


for(const row of page.items){

 // MAP078-FIX: validate before counting.

 if(!row||!isId(row.id))continue;

 if(seen.has(row.id))continue;

 seen.add(row.id);

 const areaId=row.areaId;

 // Missing or malformed administrative area.
 if(
  typeof areaId!=='string'||
  !isId(areaId)
 ){
  group.unassigned++;
  continue;
 }

 // Exclude areas outside the public map.
 if(!allowedAreaIds.has(areaId)){
  continue;
 }

 // Only valid rows enter both datasets.
 group.rows.push(row);

 group.total++;

 group.counts[areaId]=
  (group.counts[areaId]??0)+1;

}


      group.partial=page.nextCursor!==null;

      if(!page.nextCursor)break;

      if(cursors.has(page.nextCursor)){

       throw new Error(
        'Phân trang không hợp lệ.'
       );

      }

      cursors.add(page.nextCursor);

      cursor=page.nextCursor;

     }

    }catch(error){

     if(ctrl.signal.aborted)return;

     if(isApiError(error)&&error.status===429){

  const delay=retryDelayMsV82(
   error.retryAfter
  );

  rateLimitUntilV82.current=Math.max(
   rateLimitUntilV82.current,
   Date.now()+Math.max(
    30000,
    Number.isFinite(delay)?delay:30000
   )
  );

  group.error=
   'May chu dang gioi han yeu cau. '+
   'Da tam dung tai hoat dong. '+
   'Vui long lam moi sau.';

 }else{

  group.error=getApiErrorMessage(error);

 }

     group.partial=true;

    }

    groups.push(group);

   }

   if(!ctrl.signal.aborted){

    setState({key,groups});

   }

  }

  void load();

  return ()=>ctrl.abort();

 },[
  scope,key,support,resource,volunteer,
  selected,q,categoryId,priority,progress,areaKey,pageLimitV81
 ]);

 return state?.key===key
  ?state.groups
  :undefined;

}

type PublicLocationCategoryV6={

 id:string;

 name:string;

 description:string|null;

};

type OwnLocationSuggestionV6={

 id:string;

 categoryId:string;

 areaId:string|null;

 name:string;

 status:string;

 createdAt:string;

};

function LocationSuggestionFormV6({
 ctx,categories
}:{
 ctx:Context;
 categories:PublicLocationCategoryV6[];
}){

 const [opened,setOpened]=useState(false);

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const [notice,setNotice]=useState('');

 const [revision,refresh]=useState(0);

 const [cursor,setCursor]=useState('');

 const lock=useRef(false);

 const allowed=!!ctx.scope&&
  !ctx.roles.includes('ADMIN');

 const areas=ctx.areas.filter(
  area=>!/\bDEV\b/i.test(area.name)
 );

 const result=useRead<{
  items:OwnLocationSuggestionV6[];
  nextCursor:string|null;
 }>(

  ctx.scope,

  allowed&&opened
   ?'/me/location-suggestions'+
    (cursor?'?cursor='+encodeURIComponent(cursor):'')
   :null,

  revision

 );

 const statusText:Record<string,string>={

  PENDING:'Đang chờ duyệt',

  APPROVED:'Đã được duyệt',

  REJECTED:'Không được duyệt'

 };

 if(!allowed){

  return !ctx.scope?

   <a
    href="/login"
    className="ccw-button ccw-outline"
   >

    Đăng nhập để đề xuất địa điểm

   </a>:null;

 }

 return <section
  className="ccw-panel ccma-section"
  style={{padding:12,minWidth:0}}
 >

  <button

   type="button"

   className="ccw-button ccw-primary"

   aria-expanded={opened}

   onClick={()=>setOpened(value=>!value)}

  >

   {opened?'Thu gọn':'＋ Đề xuất địa điểm'}

  </button>

  {opened&&<>

   <form

    className="ccw-form"

    aria-busy={busy}

    onSubmit={async event=>{

     event.preventDefault();

     if(lock.current||!ctx.scope)return;

     const form=event.currentTarget;

     const data=new FormData(form);

     const val=(key:string)=>
      String(data.get(key)??'').trim();

     setError('');
     setNotice('');

     const payload={

      name:val('name'),

      categoryId:val('categoryId'),

      areaId:val('areaId'),

      officialSource:val('officialSource'),

      publicInstitution:
       data.get('publicInstitution')==='on'

     };

     if(!categories.some(
      item=>item.id===payload.categoryId
     )||!areas.some(
      item=>item.id===payload.areaId
     )||!payload.publicInstitution){

      setError(
       'Vui lòng kiểm tra danh mục, địa bàn và xác nhận.'
      );

      return;

     }

     lock.current=true;

     setBusy(true);

     try{

      const response=await request(

       '/me/location-suggestions',

       ctx.scope,

       'POST',

       payload

      ) as {id:string;status:string};

      if(!isId(response.id)||
         response.status!=='PENDING'){

       throw new Error(
        'Chưa xác nhận được trạng thái hồ sơ.'
       );

      }

      setNotice(
       'Đã gửi đề xuất. Hồ sơ đang chờ kiểm duyệt.'
      );

      form.reset();

      setCursor('');

      refresh(value=>value+1);

     }catch(error){

      setError(getApiErrorMessage(error));

     }finally{

      lock.current=false;

      setBusy(false);

     }

    }}

   >

    <fieldset
     disabled={busy}
     style={{
      border:0,
      padding:0,
      margin:0,
      display:'grid',
      gap:10,
      minWidth:0
     }}
    >

     <label>

      Tên cơ sở

      <input
       name="name"
       required
       minLength={3}
       maxLength={200}
       placeholder="Tên cơ sở thiện nguyện"
      />

     </label>

     <label>

      Danh mục

      <select name="categoryId" required>

       <option value="">Chọn danh mục</option>

       <Options values={categories}/>

      </select>

     </label>

     <label>

      Tỉnh / Thành phố

      <select name="areaId" required>

       <option value="">Chọn địa bàn</option>

       <Options values={areas}/>

      </select>

     </label>

     <label>

      Nguồn thông tin chính thức

      <input
       type="url"
       name="officialSource"
       required
       maxLength={500}
       placeholder="https://..."
      />

     </label>

     <small>

      Chỉ nhập đường dẫn công khai HTTPS,
      không chứa tham số hoặc thông tin riêng tư.

     </small>

     <label style={{
      display:'flex',
      alignItems:'flex-start',
      gap:8
     }}>

      <input
       type="checkbox"
       name="publicInstitution"
       required
       style={{width:16,height:16,flex:'none'}}
      />

      <span>

       Tôi xác nhận đây là cơ sở công cộng,
       không phải nhà riêng của cá nhân.

      </span>

     </label>

     <button
      type="submit"
      className="ccw-button ccw-primary"
      disabled={
       busy||!categories.length||!areas.length
      }
     >

      {busy?'Đang gửi...':'Gửi đề xuất'}

     </button>

    </fieldset>

   </form>

   {error&&

    <p role="alert" className="ccma-feedback">
     {error}
    </p>

   }

   {notice&&

    <p role="status">
     {notice}
    </p>

   }

   <hr/>

   <div className="ccmap2-result-heading">

    <strong>Đề xuất của tôi</strong>

    <button

     type="button"

     className="ccw-button ccw-outline"

     onClick={()=>refresh(value=>value+1)}

    >

     Làm mới

    </button>

   </div>

   <Feedback
    error={result.error}
    loading={!result.data&&!result.error}
   >

    {result.data&&!result.data.items.length&&

     <small>Chưa có đề xuất nào.</small>

    }

    {result.data?.items.map(item=>

     <article
      className="ccmap2-result"
      key={item.id}
     >

      <div className="ccmap2-result-body">

       <h3>{item.name}</h3>

       <small>

        {areas.find(
         area=>area.id===item.areaId
        )?.name??'Địa bàn'}

       </small>

       <span className="ccma-status">

        {statusText[item.status]??
         'Đang xử lý'}

       </span>

       <small>

        {new Date(item.createdAt)
         .toLocaleDateString('vi-VN')}

       </small>

      </div>

     </article>

    )}

   </Feedback>

   <div className="ccma-actions">

    {cursor&&

     <button
      type="button"
      className="ccw-button ccw-outline"
      onClick={()=>setCursor('')}
     >

      Trang đầu

     </button>

    }

    {result.data?.nextCursor&&

     <button

      type="button"

      className="ccw-button ccw-outline"

      onClick={()=>setCursor(result.data?.nextCursor??'')}

     >

      Trang sau

     </button>

    }

   </div>

  </>}

 </section>;

}

function MapLocationCategoriesV6({
 ctx
}:{
 ctx:Context;
}){

 const [revision,refresh]=useState(0);

 const result=useRead<PublicLocationCategoryV6[]>(

  ctx.scope,

  ctx.flags.publicLocationCategories
   ?'/location-categories'
   :null,

  revision

 );

 const categories=Array.isArray(result.data)
  ?result.data
  :[];

 return <section className="ccmap2-results">

  <div className="ccmap2-result-heading">

   <strong>Địa điểm thiện nguyện</strong>

   <small>
    Danh mục cơ sở hỗ trợ cộng đồng
   </small>

  </div>

  <button
   type="button"
   className="ccw-button ccw-outline"
   onClick={()=>refresh(value=>value+1)}
  >
   Làm mới danh mục
  </button>

  {result.error&&
   <p role="alert">{result.error}</p>}

  {!result.data&&!result.error&&

   <p role="status">Đang tải danh mục...</p>

  }

  {result.data&&!categories.length&&

   <p>Chưa có danh mục địa điểm.</p>

  }

  {categories.map(category=>

   <article
    className="ccmap2-result"
    key={category.id}
   >

    <div className="ccmap2-result-icon">

     <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
     >

      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/>

      <circle cx="12" cy="10" r="2.5"/>

     </svg>

    </div>

    <div className="ccmap2-result-body">

     <h3>{category.name}</h3>

     {category.description&&
      <small>{category.description}</small>}

    </div>

   </article>

  )}

  {ctx.flags.locationCommunityWrite&&<LocationSuggestionFormV6
   ctx={ctx}
   categories={categories}
  />}

  <div className="ccmap2-empty">

   <strong>Danh bạ địa điểm đang được hoàn thiện</strong>

   <p>

    Địa điểm thực tế chỉ xuất hiện sau khi
    có quy trình xác minh và phê duyệt công bố.

   </p>

  </div>

 </section>;
}

function MapSupportCardV72({
 row,
 ctx,
 compact=false
}:{
 row:Row;
 ctx:Context;
 compact?:boolean;
}){

 const [expanded,setExpanded]=useState(false);

 const title=
  row.title??row.name??names.support;

 const href=base.support+'/'+row.id;

 const status=aidFeedStatusV8(
  row,'support'
 );

 const area=ctx.areas.find(
  value=>value.id===row.areaId
 );

 const description=
  typeof row.description==='string'
   ?row.description.trim()
   :'';

 const items=Array.isArray(row.items)
  ?row.items
  :[];

 const shownItems=expanded
  ?items.slice(0,10)
  :items.slice(0,2);

 return (

  <article

   className="ccmap72-card"

   data-compact={compact}

   data-state={status.state}

  >

   <div className="ccmap72-heading">

    <span className="ccmap72-type">

     Cần hỗ trợ

    </span>

    {row.priority&&
     priorityLabels[row.priority]&&(

      <span className="ccmap72-priority">

       {priorityLabels[row.priority]}

      </span>

    )}

   </div>

   <h3>

    <a href={href}>{title}</a>

   </h3>

   <div className="ccmap72-meta">

    {area&&<span>{area.name}</span>}

    {row.createdAt&&
     Number.isFinite(Date.parse(row.createdAt))&&(

      <time dateTime={row.createdAt}>

       {new Date(row.createdAt)
        .toLocaleDateString('vi-VN')}

      </time>

    )}

   </div>

   {description&&(

    <p className="ccmap72-description">

     {expanded

      ?description.slice(0,800)

      :description.slice(0,140)}

     {description.length>(expanded?800:140)
      ?'…':''}

    </p>

   )}

   <div

    className="ccmap72-status"

    data-state={status.state}

   >

    {status.label}

   </div>

   {row.wholePackage&&(

    <small>Hỗ trợ theo gói vật phẩm</small>

   )}

   {shownItems.length>0&&(

    <section className="ccmap72-progress">

     <strong>Vật phẩm cần hỗ trợ</strong>

     {shownItems.map(item=>{

      if(
       !item||
       !isId(item.id)||
       typeof item.name!=='string'||
       typeof item.unit!=='string'
      )return null;

      const valid=[
       item.needed,
       item.reserved,
       item.received
      ].every(value=>

       typeof value==='string'&&
       /^\d{1,9}(?:\.\d{1,3})?$/
        .test(value)

      );

      if(!valid){

       return (

        <div key={item.id}>

         <strong>{item.name}</strong>

         <small>
          Chưa có số liệu tiến độ hợp lệ.
         </small>

        </div>

       );

      }

      const total=units(item.needed);
      const reserved=units(item.reserved);
      const received=units(item.received);

      if(
       total<=0n||
       reserved+received>total
      ){

       return (

        <div key={item.id}>

         <strong>{item.name}</strong>

         <small>
          Số liệu cần được kiểm tra.
         </small>

        </div>

       );

      }

      return (

       <AidItemProgressV7

        key={item.id}

        name={item.name}

        needed={item.needed}

        reserved={item.reserved}

        received={item.received}

        unit={item.unit}

       />

      );

     })}

     {items.length>shownItems.length&&(

      <small>

       Còn {items.length-shownItems.length}
       {' '}loại vật phẩm trong bài viết.

      </small>

     )}

    </section>

   )}

   {items.length===0&&(

    <small className="ccmap72-note">

     Chưa có số liệu vật phẩm trong
     danh sách đã tải.

    </small>

   )}

   {expanded&&(

    <div className="ccmap72-media">

     <PublicAidMedia

      scope={ctx.scope}

      kind="support"

      id={row.id}

      title={title}

      compact

      href={href}

     />

    </div>

   )}

   <footer className="ccmap72-actions">

    <button

     type="button"

     aria-expanded={expanded}

     onClick={()=>setExpanded(value=>!value)}

    >

     {expanded
      ?'Thu gọn'
      :'Xem ảnh và nội dung'}

    </button>

    <a href={href}>

     Xem bài viết →

    </a>

   </footer>

  </article>

 );

}

function MapResourceCardV73({
 row,
 ctx,
 compact=false
}:{
 row:Row;
 ctx:Context;
 compact?:boolean;
}){

 const [expanded,setExpanded]=useState(false);

 const title=
  row.title??row.name??names.resource;

 const href=base.resource+'/'+row.id;

 const status=aidFeedStatusV8(
  row,'resource'
 );

 const area=ctx.areas.find(
  value=>value.id===row.areaId
 );

 const description=
  typeof row.description==='string'
   ?row.description.trim()
   :'';

 const condition=
  typeof row.conditionNote==='string'
   ?row.conditionNote.trim()
   :'';

 const validQuantity=(
  value:unknown
 ):value is string=>
  typeof value==='string'&&
  /^\d{1,9}(?:\.\d{1,3})?$/.test(value);

 const total=row.total;
 const reserved=row.reserved;
 const delivered=row.delivered;

 const unit=
  typeof row.unit==='string'
   ?row.unit
   :'';

 const progressValid=
  validQuantity(total)&&
  validQuantity(reserved)&&
  validQuantity(delivered)&&
  units(total)>0n&&
  units(reserved)+units(delivered)<=units(total);

 const packageItems=row.wholePackage

  ?resourceLines(row).filter(item=>

   validQuantity(item.quantity)&&
   units(item.quantity)>0n

  )

  :[];

 const visibleItems=packageItems.slice(
  0,expanded?10:3
 );

 const descriptionLimit=expanded?800:140;

 return (

  <article

   className="ccmap72-card ccmap73-card"

   data-compact={compact}

   data-state={status.state}

  >

   <div className="ccmap72-heading">

    <span className="ccmap72-type">

     Cho tặng

    </span>

    {row.wholePackage&&(

     <span className="ccmap73-package-label">

      Gói vật phẩm

     </span>

    )}

   </div>

   <h3>

    <a href={href}>{title}</a>

   </h3>

   <div className="ccmap72-meta">

    {area&&<span>{area.name}</span>}

    {row.createdAt&&
     Number.isFinite(Date.parse(row.createdAt))&&(

      <time dateTime={row.createdAt}>

       {new Date(row.createdAt)
        .toLocaleDateString('vi-VN')}

      </time>

    )}

   </div>

   {description&&(

    <p className="ccmap72-description">

     {description.slice(0,descriptionLimit)}

     {description.length>descriptionLimit
      ?'…':''}

    </p>

   )}

   {condition&&(

    <div className="ccmap73-condition">

     <small>Tình trạng vật phẩm</small>

     <span>

      {condition.slice(0,expanded?400:100)}

      {condition.length>(expanded?400:100)
       ?'…':''}

     </span>

    </div>

   )}

   <div

    className="ccmap72-status"

    data-state={status.state}

   >

    {status.label}

   </div>

   {row.wholePackage?(

    <section className="ccmap72-progress">

     <strong>Vật phẩm trong gói</strong>

     <small>

      Đăng ký nhận toàn bộ gói vật phẩm.

     </small>

     {visibleItems.map(item=>(

      <div

       key={item.id}

       className="ccmap73-item"

      >

       <strong>{item.name}</strong>

       <span>

        {displayAidQuantity(
         item.quantity,item.unit
        )}

       </span>

      </div>

     ))}

     {packageItems.length===0&&(

      <small>

       Chưa có danh sách vật phẩm hợp lệ
       trong dữ liệu đã tải.

      </small>

     )}

     {packageItems.length>visibleItems.length&&(

      <small>

       Còn {
        packageItems.length-visibleItems.length
       } loại vật phẩm trong bài viết.

      </small>

     )}

    </section>

   ):(

    <section className="ccmap72-progress">

     <strong>Số lượng cho tặng</strong>

     {progressValid?(

      <AidItemProgressV7

       name={row.name??'Tiến độ cho tặng'}

       needed={total}

       reserved={reserved}

       received={delivered}

       unit={unit}

      />

     ):(

      <small>

       Chưa có số liệu tiến độ đầy đủ.

      </small>

     )}

     {validQuantity(row.available)&&(

      <div className="ccmap73-available">

       <small>Còn có thể đăng ký</small>

       <strong>

        {displayAidQuantity(
         row.available,unit
        )}

       </strong>

      </div>

     )}

    </section>

   )}

   {row.availableUntil&&
    Number.isFinite(Date.parse(row.availableUntil))&&(

     <small>

      Hạn tiếp nhận: {
       new Date(row.availableUntil)
        .toLocaleDateString('vi-VN')
      }

     </small>

   )}

   {expanded&&(

    <div className="ccmap72-media">

     <PublicAidMedia

      scope={ctx.scope}

      kind="resource"

      id={row.id}

      title={title}

      compact

      href={href}

     />

    </div>

   )}

   <footer className="ccmap72-actions">

    <button

     type="button"

     aria-expanded={expanded}

     onClick={()=>setExpanded(value=>!value)}

    >

     {expanded
      ?'Thu gọn'
      :'Xem ảnh và nội dung'}

    </button>

    <a href={href}>

     Xem bài viết →

    </a>

   </footer>

  </article>

 );

}

// Rendering helper, not a React hook.
// Keeps the caller's discriminated union intact.

function renderMapResourceCardV73(
 kind:DiscoveryKind,
 row:Row,
 ctx:Context,
 compact=false
):ReactNode{

 if(kind!=='resource')return null;

 return (

  <MapResourceCardV73

   key={'resource:'+row.id}

   row={row}

   ctx={ctx}

   compact={compact}

  />

 );

}

type MapVolunteerRowV74=Row&{
 capacity?:unknown;
 startsAt?:unknown;
 endsAt?:unknown;
};

function mapVolunteerCountV74(
 value:unknown
):number|null{

 if(

  typeof value!=='number'&&

  (
   typeof value!=='string'||
   !/^\d{1,10}(?:\.0{1,3})?$/.test(value)
  )

 )return null;

 const count=Number(value);

 return Number.isSafeInteger(count)&&
  count>=0&&
  count<=4294967295
   ?count
   :null;

}

function mapVolunteerDateV74(
 value:unknown
):string|null{

 if(
  typeof value!=='string'||
  !Number.isFinite(Date.parse(value))
 )return null;

 return new Date(value).toLocaleString(
  'vi-VN',
  {
   dateStyle:'medium',
   timeStyle:'short'
  }
 );

}

function MapVolunteerCardV74({
 row,
 ctx,
 compact=false
}:{
 row:MapVolunteerRowV74;
 ctx:Context;
 compact?:boolean;
}){

 const [expanded,setExpanded]=useState(false);

 const title=
  row.title??row.name??names.volunteer;

 const href=
  '/mutual-aid/volunteers?task='+row.id;

 const area=ctx.areas.find(
  value=>value.id===row.areaId
 );

 const status=aidFeedStatusV8(
  row,'volunteer'
 );

 const capacity=mapVolunteerCountV74(
  row.capacity
 );

 const available=mapVolunteerCountV74(
  row.available
 );

 const validCapacity=

  capacity!==null&&

  capacity>0&&

  available!==null&&

  available<=capacity;

 const used=validCapacity
  ?capacity-available
  :null;

 const percent=

  validCapacity

   ?(capacity-available)*100/capacity

   :null;

 const startsAt=mapVolunteerDateV74(
  row.startsAt
 );

 const endsAt=mapVolunteerDateV74(
  row.endsAt
 );

 const createdAt=mapVolunteerDateV74(
  row.createdAt
 );

 const description=
  typeof row.description==='string'
   ?row.description.trim()
   :'';

 const limit=expanded?800:160;

 const format=(value:number)=>
  value.toLocaleString('vi-VN');

 return (

  <article

   className="ccmap72-card ccmap74-card"

   data-compact={compact}

   data-state={status.state}

  >

   <div className="ccmap72-heading">

    <span className="ccmap72-type">

     Tình nguyện

    </span>

    <small>

     {status.label}

    </small>

   </div>

   <h3>

    <a href={href}>{title}</a>

   </h3>

   <div className="ccmap72-meta">

    {area&&<span>{area.name}</span>}

    {createdAt&&(

     <time dateTime={row.createdAt}>

      {createdAt}

     </time>

    )}

   </div>

   {description&&(

    <p className="ccmap72-description">

     {description.slice(0,limit)}

     {description.length>limit?'…':''}

    </p>

   )}

   <section className="ccmap74-capacity">

    <strong>Thông tin vị trí</strong>

    <div className="ccmap74-grid">

     <div>

      <small>Tổng số vị trí</small>

      <strong>

       {capacity!==null
        ?format(capacity)
        :'Chưa có dữ liệu'}

      </strong>

     </div>

     <div>

      <small>Còn trống</small>

      <strong>

       {available!==null&&
        (capacity===null||available<=capacity)
         ?format(available)
         :'Chưa xác định'}

      </strong>

     </div>

    </div>

    {percent!==null&&(

     <>

      <progress

       className="ccmap74-progress"

       max={100}

       value={percent}

       aria-label="Tỷ lệ vị trí không còn trống"

      />

      <small>

       {used!==null?format(used):''}
       {' / '}
       {capacity!==null?format(capacity):''}
       {' '}vị trí không còn trống

      </small>

     </>

    )}

    {available===0&&(

     <small>Hiện không còn vị trí trống.</small>

    )}

   </section>

   {(startsAt||endsAt)&&(

    <dl className="ccmap74-time">

     {startsAt&&(

      <>

       <dt>Bắt đầu</dt>

       <dd>{startsAt}</dd>

      </>

     )}

     {endsAt&&(

      <>

       <dt>Kết thúc</dt>

       <dd>{endsAt}</dd>

      </>

     )}

    </dl>

   )}

   <footer className="ccmap72-actions">

    {description.length>160&&(

     <button

      type="button"

      aria-expanded={expanded}

      onClick={()=>setExpanded(value=>!value)}

     >

      {expanded?'Thu gọn':'Xem nội dung'}

     </button>

    )}

    <a href={href}>

     Xem nhiệm vụ chi tiết →

    </a>

   </footer>

  </article>

 );

}

function renderMapVolunteerCardV74(
 kind:DiscoveryKind,
 row:Row,
 ctx:Context,
 compact=false
):ReactNode{

 if(kind!=='volunteer')return null;

 return (

  <MapVolunteerCardV74

   key={'volunteer:'+row.id}

   row={row}

   ctx={ctx}

   compact={compact}

  />

 );

}

function MapActivitySummaryV7({
 ctx,
 areaId,
 kind,
 groups
}:{
 ctx:Context;
 areaId:string;
 kind:MapKindV2;
 groups:MapActivityGroupV4[]|undefined;
}){

 if(
  !areaId||
  kind==='location'||
  kind==='organization'||
  kind==='campaign'
 ){
  return null;
 }

 const area=ctx.areas.find(
  item=>item.id===areaId
 );

 if(!area)return null;

 const active=(groups??[]).filter(
  group=>kind==='all'||group.kind===kind
 );

 const rows=active.flatMap(group=>
  group.rows
   .filter(row=>row.areaId===areaId)
   .map(row=>({
    row,
    kind:group.kind
   }))
 );

 rows.sort((a,b)=>
  (b.row.createdAt??'').localeCompare(
   a.row.createdAt??''
  )
 );

 const partial=active.some(
  group=>group.partial
 );

 const failed=active.some(
  group=>Boolean(group.error)
 );

 return (

  <aside

   className="ccld-map-summary ccmap7-summary"

   aria-label="Hoạt động tại khu vực"

  >

   <header>

    <span className="ccmap7-eyebrow">
     HOẠT ĐỘNG CỘNG ĐỒNG
    </span>

    <h3>{area.name}</h3>

    <small>

     {groups
      ?rows.length+' hoạt động đã tải'
      :'Đang tải hoạt động...'}

    </small>

   </header>

   {groups&&rows.length>0&&(

    <div className="ccmap7-breakdown">

     {active.map(group=>{

      const count=group.rows.filter(
       row=>row.areaId===areaId
      ).length;

      if(!count)return null;

      return (

       <span

        key={group.kind}

        data-kind={group.kind}

       >

        {feedLabels[group.kind]}: {count}

       </span>

      );

     })}

    </div>

   )}

   {failed&&(

    <p className="ccmap7-note" role="alert">

     Một số dữ liệu chưa tải được.

    </p>

   )}

   {groups&&rows.length===0&&(

    <p className="ccmap7-note">

     Chưa có hoạt động phù hợp trong
     dữ liệu đã tải tại khu vực này.

    </p>

   )}

   <div className="ccmap7-items">

    {rows.slice(0,6).map(({row,kind:rowKind})=>{

     if(rowKind==='support'){

      return (

       <MapSupportCardV72

        key={'support:'+row.id}

        row={row}

        ctx={ctx}

        compact

       />

      );

     }

     const resourceCardV73=renderMapResourceCardV73(
 rowKind,row,ctx,true
);

if(resourceCardV73)return resourceCardV73;
const volunteerCardV74=renderMapVolunteerCardV74(
 rowKind,row,ctx,true
);

if(volunteerCardV74)return volunteerCardV74;

const href=rowKind==='volunteer'

      ?'/mutual-aid/volunteers?task='+row.id

      :base[rowKind]+'/'+row.id;

     const status=aidFeedStatusV8(
      row,rowKind
     );

     return (

      <a

       key={rowKind+':'+row.id}

       href={href}

       className="ccmap7-item"

       data-kind={rowKind}

      >

       <span className="ccmap7-icon">

        <DiscoveryIcon kind={rowKind}/>

       </span>

       <div className="ccmap7-content">

        <small className="ccmap7-kind">

         {feedLabels[rowKind]}

        </small>

        <strong>

         {row.title??row.name??names[rowKind]}

        </strong>

        <span className="ccmap7-status">

         {status.label}

        </span>



       </div>

       <span className="ccmap7-arrow">
        ›
       </span>

      </a>

     );

    })}

   </div>

   {rows.length>6&&(

    <small>

     Còn {rows.length-6} hoạt động
     trong danh sách bên cạnh.

    </small>

   )}

   {partial&&(

    <small className="ccmap7-note">

     Số lượng chỉ tính dữ liệu đã tải,
     không phải tổng số toàn hệ thống.

    </small>

   )}

   <footer>

    <a href="/mutual-aid">

     Khám phá bảng tin thiện nguyện →

    </a>

   </footer>

  </aside>

 );

}

function normalizeMapContextV76(
 context:Context
):Context{

 return {

  ...context,

  areas:context.areas.filter(area=>

   isId(area.id)&&

   !/\bDEV\b/i.test(area.name)

  )

 };

}

function normalizeMapGroupsV76(
 groups:MapActivityGroupV4[]|undefined,
 areas:Option[]
):MapActivityGroupV4[]|undefined{

 if(!groups)return undefined;

 const allowed=new Set(
  areas.map(area=>area.id)
 );

 return groups.map(group=>{

  const seen=new Set<string>();

  const counts:Record<string,number>=
   Object.create(null);

  const rows:Row[]=[];

  let unassigned=group.unassigned;

  for(const row of group.rows){

   if(
    !row||
    !isId(row.id)||
    seen.has(row.id)
   )continue;

   seen.add(row.id);

   const areaId=row.areaId;

   if(
    typeof areaId!=='string'||
    !allowed.has(areaId)
   ){

    unassigned++;

    continue;

   }

   rows.push(row);

   counts[areaId]=
    (counts[areaId]??0)+1;

  }

  return {

   ...group,

   rows,

   counts,

   total:rows.length,

   unassigned

  };

 });

}

function normalizeMapLocationsV76(
 directory:ReturnType<typeof useLocationDirectory>,
 areas:Option[]
):ReturnType<typeof useLocationDirectory>{

 const allowed=new Set(
  areas.map(area=>area.id)
 );

 const seen=new Set<string>();

 const items=directory.items.filter(item=>{

  if(
   !allowed.has(item.areaId)||
   seen.has(item.id)
  )return false;

  seen.add(item.id);

  return true;

 });

 return {

  ...directory,

  items,

  selectedId:items.some(
   item=>item.id===directory.selectedId
  )
   ?directory.selectedId
   :null

 };

}

function CommunityMap({
 ctx:sourceContext,loading
}:{
 ctx:Context;
 loading:boolean;
}){

 const ctx:Context=normalizeMapContextV76({

  ...sourceContext,

  areas:sourceContext.areas.filter(
   area=>!/\bDEV\b/i.test(area.name)
  )

 });

 const [panelOpenV2,setPanelOpenV2]=useState(false);
 const panelBodyV2=useRef<HTMLDivElement>(null);
 const [areaId,selectArea]=useState('');
 const [areaQuery,setAreaQuery]=useState('');
 const [kind,selectKind]=useState<MapKindV2>('all');
 useEffect(()=>{if(panelOpenV2&&panelBodyV2.current)panelBodyV2.current.scrollTop=0;},[areaId,kind,panelOpenV2]);

 const rawLocationDirectoryV76=useLocationDirectory(
  ctx.scope,
  Boolean(ctx.flags.publicLocationCategories&&(kind==='location'||kind==='all'))
 );

 const locationDirectory=normalizeMapLocationsV76(
  rawLocationDirectoryV76,
  ctx.areas
 );

 function selectMapAreaV76(value:string){

  if(
   value&&
   !ctx.areas.some(area=>area.id===value)
  )return;

  if(value!==areaId){

   locationDirectory.selectLocation(null);

  }

  selectArea(value);
  if(value)setPanelOpenV2(true);

  setAreaQuery('');

 }

 const validAreaKeyV76=ctx.areas
  .map(area=>area.id)
  .join(',');

 useEffect(()=>{

  if(
   areaId&&
   !ctx.areas.some(area=>area.id===areaId)
  ){

   selectArea('');

   setAreaQuery('');

   rawLocationDirectoryV76.selectLocation(null);

  }

 },[areaId,validAreaKeyV76]);



 function choosePublicLocation(item:PublicLocation){

  selectMapAreaV76(item.areaId);

  locationDirectory.selectLocation(item.id);

 }

 const [mapRevision,refreshMap]=useState(0);

 const [mapFilter,setMapFilter]=
  useState<MapActivityFilterV5>(emptyMapFilterV5);

 const supportCategories=useRead<Option[]>(
  ctx.scope,
  kind==='support'&&ctx.flags.support
   ?categoryPath('support'):null
 );

 const resourceCategories=useRead<Option[]>(
  ctx.scope,
  kind==='resource'&&ctx.flags.resource
   ?categoryPath('resource'):null
 );

 const categories=kind==='support'
  ?supportCategories
  :resourceCategories;

 const [overviewPagesV81,setOverviewPagesV81]=useState(1);

 const rawActivityGroupsV76=
  useMapActivityCountsV4(
   ctx,mapRevision,kind,mapFilter,overviewPagesV81
  );

 const activityGroups=normalizeMapGroupsV76(
  rawActivityGroupsV76,
  ctx.areas
 );



 const countedGroups=(activityGroups??[])
  .filter(group=>
   kind==='all'||group.kind===kind
  );

 const markerCounts:Record<string,{
  count:number;
  kind:string;
 }>=Object.create(null);

 for(const group of countedGroups){

  for(const [id,count] of Object.entries(group.counts)){

   markerCounts[id]={
    count:(markerCounts[id]?.count??0)+count,
    kind
   };

  }

 }

 const locationLabels:Record<string,string>=
  Object.create(null);

 if(ctx.flags.publicLocationCategories&&(kind==='location'||kind==='all')){

  const allowed=new Set(
   ctx.areas.map(area=>area.id)
  );

  for(const item of locationDirectory.items){

   if(!allowed.has(item.areaId))continue;

   markerCounts[item.areaId]={

    count:
     (markerCounts[item.areaId]?.count??0)+1,

    kind

   };

   if(!locationLabels[item.areaId]){

    locationLabels[item.areaId] =
      ctx.areas.find(
        entry => entry.id === item.areaId
      )?.name ?? "Địa điểm cộng đồng";

   }

  }

 }

 // MAP071: reuse the same loaded activity rows
 // for marker labels and information cards.

 if(kind!=='location'){

  const allowedAreas=new Set(
   ctx.areas.map(area=>area.id)
  );

  for(const group of countedGroups){

   for(const row of group.rows){

    const areaId=row.areaId;

    if(

     typeof areaId!=='string'||

     !allowedAreas.has(areaId)||

     locationLabels[areaId]

    )continue;

    // PROD-02.11A
    // Use public administrative-area names for map markers.
    // Do not copy individual aid post titles into markers.
    const title =
      ctx.areas.find(
        entry => entry.id === areaId
      )?.name ?? names[group.kind];

    if(typeof title!=='string')continue;

    const label=title

     .replace(/\s+/g,' ')

     .trim()

     .slice(0,90);

    locationLabels[areaId]=
     label||feedLabels[group.kind];

   }

  }

 }

 // CCV2-MAP-DATA-09.4: two bounded public directory reads, no per-area fan-out.
 const orgDirectoryV94=useMapPublicDirectoryV75(ctx,kind==='all'||kind==='organization'?'organization':kind==='campaign'?'all':kind,kind==='all'?'':areaId,mapRevision,mapFilter.q);
 const campaignDirectoryV94=useMapPublicDirectoryV75(ctx,kind==='all'||kind==='campaign'?'campaign':kind==='organization'?'all':kind,kind==='all'?'':areaId,mapRevision,mapFilter.q);
 const publicDirectoryV75=kind==='campaign'?campaignDirectoryV94:orgDirectoryV94;
 const publicDirectoriesV94=[orgDirectoryV94,campaignDirectoryV94].filter(directory=>directory.enabled);
 for(const directory of publicDirectoriesV94){
  for(const row of directory.rows){
   markerCounts[row.areaId]={count:(markerCounts[row.areaId]?.count??0)+1,kind};
   locationLabels[row.areaId]=row.areaName;
  }
 }
 const approvedMapAreasV94=ctx.areas.filter(entry=>approvedAreaPointV76(import.meta.env.VITE_GOOGLE_MAPS_PUBLIC_AREA_POINTS,entry.id)!==null);
 const pointIdsV94=new Set(approvedMapAreasV94.map(entry=>entry.id));
 const unplottedV94=Object.entries(markerCounts).reduce((sum,[id,value])=>sum+(pointIdsV94.has(id)?0:value.count),0);
 const shownDirectoriesV94=publicDirectoriesV94.map(directory=>({...directory,rows:directory.rows.filter(row=>!areaId||row.areaId===areaId),areaName:ctx.areas.find(entry=>entry.id===areaId)?.name??'Toàn quốc'}));
 const selectedPublicDirectoryV94=shownDirectoriesV94.find(directory=>directory.kind===kind)??publicDirectoryV75;

 const statisticsPartial=
  countedGroups.some(group=>group.partial);

 const countsAvailable=
  kind!=='organization'&&kind!=='campaign'&&kind!=='location';

 const loadedTotal=
  countedGroups.reduce(
   (sum,group)=>sum+group.total,0
  );

 const missingAreaTotal=
  countedGroups.reduce(
   (sum,group)=>sum+group.unassigned,0
  );

 const selectedCount=markerCounts[areaId]?.count;


 const area=ctx.areas.find(
  entry=>entry.id===areaId
 );

 const normalize=(value:string)=>
  value.toLocaleLowerCase('vi-VN')
   .normalize('NFD')
   .replace(/[\u0300-\u036f]/g,'')
   .replace(/đ/g,'d');

 const filteredAreas=ctx.areas.filter(entry=>
  entry.id===areaId||
  normalize(entry.name).includes(
   normalize(areaQuery.trim())
  )
 );

 const tabs:{id:MapKindV2;label:string}[]=[
  {id:'all',label:'Tất cả'},

  ...(ctx.flags.support
   ?[{id:'support' as const,label:'Cần hỗ trợ'}]
   :[]),

  ...(ctx.flags.resource
   ?[{id:'resource' as const,label:'Cho tặng'}]
   :[]),

  ...(ctx.flags.volunteer
   ?[{id:'volunteer' as const,label:'Tình nguyện'}]
   :[]),

  ...(ctx.flags.publicLocationCategories
   ?[{id:'location' as const,label:'Địa điểm'}]
   :[]),

  ...(ctx.flags.publicOrganizations
   ?[
    {id:'organization' as const,label:'Tổ chức'},
    {id:'campaign' as const,label:'Chiến dịch'}
   ]
   :[])
 ];

 // CCV2-MAP-FIRST-09.3: presentation only; existing data adapters retained.
 function submitMapSearchV2(value:string){
  const q=value.trim().slice(0,100);
  const exact=q?ctx.areas.find(entry=>normalize(entry.name)===normalize(q)):undefined;
  const match=exact??(q&&filteredAreas.filter(entry=>normalize(entry.name).includes(normalize(q))).length===1?filteredAreas.find(entry=>normalize(entry.name).includes(normalize(q))):undefined);
  setPanelOpenV2(true);
  if(match){
   selectMapAreaV76(match.id);
   setMapFilter(previous=>({...previous,q:''}));
   if(ctx.flags.publicLocationCategories&&(kind==='all'||kind==='location'))locationDirectory.search('', '');
   return;
  }
  if(ctx.flags.publicLocationCategories&&(kind==='all'||kind==='location'))locationDirectory.search(q,'');
  setMapFilter(previous=>({...previous,q}));
 }
 return <main className="ccmap2 ccmap-v2-first ccmap-v2-rebuild">
  <div className="ccmap-rebuild-heading"><div><h1>Bản đồ thiện nguyện</h1><p>Khám phá hoạt động theo địa bàn Việt Nam</p></div><a href="/mutual-aid">Khám phá thiện nguyện →</a></div>
  <div className="ccmap-v2-toolbar">
   <form className="ccmap-v2-search" onSubmit={event=>{event.preventDefault();submitMapSearchV2(areaQuery);}}>
    <input type="search" value={areaQuery} onChange={event=>{setAreaQuery(event.target.value);if(event.target.value.trim())setPanelOpenV2(true);}} placeholder="Tìm địa bàn hoặc hoạt động" aria-label="Tìm địa bàn hoặc hoạt động" maxLength={100}/>
    <button type="submit" aria-label="Tìm kiếm">Tìm</button>
   </form>
   <button type="button" className="ccmap-v2-toggle" aria-expanded={panelOpenV2} aria-controls="ccmap-v2-panel" onClick={()=>setPanelOpenV2(value=>!value)}>{panelOpenV2?'Thu gọn':'Danh sách'}</button>
   <button type="button" className="ccmap-v2-toggle" onClick={()=>{selectMapAreaV76('');setMapFilter(emptyMapFilterV5);if(ctx.flags.publicLocationCategories&&(kind==='all'||kind==='location'))locationDirectory.search('','');}}>Xóa bộ lọc</button>
   <div className="ccmap-v2-tabs-wrap">
  <nav
   className="ccmap2-tabs"
   aria-label="Loại hoạt động"
  >

   {tabs.map(tab=>
    <button
     key={tab.id}
     type="button"
     aria-pressed={kind===tab.id}
     onClick={()=>{locationDirectory.selectLocation(null);selectKind(tab.id);setPanelOpenV2(true);setMapFilter(previous=>({...emptyMapFilterV5,q:previous.q}));if(ctx.flags.publicLocationCategories&&(tab.id==='all'||tab.id==='location')&&locationDirectory.query!==mapFilter.q)locationDirectory.search(mapFilter.q,'');}}
    >
     {tab.label}
    </button>
   )}

  </nav>
   </div>
  </div>
  <div className="ccmap-v2-stage" data-panel-open={panelOpenV2}>
   <section className="ccmap2-map" aria-label="Bản đồ thiện nguyện">
    <div className="ccmap2-map-canvas">
 <NationalAidMap
  areas={approvedMapAreasV94}
  selectedId={areaId}
  onSelect={selectMapAreaV76}
  activityCounts={markerCounts}

  areaLabels={locationLabels}
 />
    </div>
    <div className="ccmap-v2-foot">
<div className="ccmap2-legend">

     {tabs.filter(tab=>tab.id!=='all').map(tab=>
      <span key={tab.id} data-kind={tab.id}>
       <i aria-hidden="true"/>
       {tab.label}
      </span>
     )}

    </div>
<p className="ccmap2-privacy">

     Bản đồ chỉ sử dụng tọa độ đại diện
     của khu vực hành chính, không hiển thị
     vị trí nhà riêng của người dùng.

    </p>
    </div>
   </section>
   <aside id="ccmap-v2-panel" className="ccmap-v2-panel" hidden={!panelOpenV2} aria-label="Kết quả bản đồ">
    <header className="ccmap-v2-panel-head">
     <div><strong>{area?.name??'Khám phá thiện nguyện'}</strong><small>{kind==='all'?'Hoạt động và danh bạ đã tải':tabs.find(tab=>tab.id===kind)?.label}</small></div>
     <button type="button" onClick={()=>setPanelOpenV2(false)} aria-label="Thu gọn danh sách">×</button>
    </header>
    <div ref={panelBodyV2} className="ccmap-v2-panel-body" tabIndex={0} aria-label="Danh sách hoạt động có thể cuộn">
     <label className="ccmap-v2-area">Địa bàn
      <select value={areaId} disabled={loading||!ctx.areas.length} onChange={event=>selectMapAreaV76(event.target.value)}>
       <option value="">{loading?'Đang tải địa bàn...':'Toàn quốc'}</option>
       <Options values={ctx.areas}/>
      </select>
     </label>
     {areaQuery.trim()&&filteredAreas.some(entry=>normalize(entry.name).includes(normalize(areaQuery.trim())))&&<div className="ccmap-v2-suggestions">
      {filteredAreas.filter(entry=>normalize(entry.name).includes(normalize(areaQuery.trim()))).slice(0,6).map(entry=><button type="button" key={entry.id} onClick={()=>{selectMapAreaV76(entry.id);setMapFilter(previous=>({...previous,q:''}));if(ctx.flags.publicLocationCategories&&(kind==='all'||kind==='location'))locationDirectory.search('','');}}>{entry.name}</button>)}
     </div>}
     {mapFilter.q&&<small>Đang tìm: {mapFilter.q} <button type="button" onClick={()=>{setAreaQuery('');setMapFilter(previous=>({...previous,q:''}));if(ctx.flags.publicLocationCategories&&(kind==='all'||kind==='location'))locationDirectory.search('','');}}>Xóa</button></small>}
     {unplottedV94>0&&<p role="status">{unplottedV94} kết quả đã tải chưa có tọa độ đại diện, chỉ hiển thị trong danh sách.</p>}
     {countsAvailable&&<details className="ccmap-v2-extra"><summary>Bộ lọc nâng cao</summary>
    {countsAvailable&&

     <section className="ccmap2-area-picker ccmap5-filters">

      <h2>Bộ lọc hoạt động</h2>

      <form
       key={JSON.stringify([kind,mapFilter])}
       onSubmit={event=>{

        event.preventDefault();

        const data=new FormData(
         event.currentTarget
        );

        const val=(key:string)=>
         String(data.get(key)??'').trim();

        const categoryId=val('categoryId');
        const priority=val('priority');
        const progress=val('progress');

        setMapFilter({

         q:mapFilter.q,

         categoryId:
          (kind==='support'||kind==='resource')&&
          categories.data?.some(
           category=>category.id===categoryId
          )
           ?categoryId:'',

         priority:
          kind==='support'&&
          ['NORMAL','HIGH','URGENT'].includes(priority)
           ?priority:'',

         progress:
          (kind==='support'||kind==='resource')&&
          ['OPEN','RESERVED','RECEIVED'].includes(progress)
           ?progress:''

        });



       }}
      >

       {(kind==='support'||kind==='resource')&&

        <>

         <label>

          Danh mục

          <select
           name="categoryId"
           defaultValue={mapFilter.categoryId}
          >

           <option value="">Tất cả danh mục</option>

           <Options values={categories.data??[]}/>

          </select>

         </label>

         {categories.error&&

          <small role="alert">
           Không tải được danh mục.
          </small>

         }

         <label>

          Tiến độ tương trợ

          <select
           name="progress"
           defaultValue={mapFilter.progress}
          >

           <option value="">Tất cả tiến độ</option>

           <option value="OPEN">
            Chưa có cam kết giữ chỗ
           </option>

           <option value="RESERVED">
            Đang có cam kết giữ chỗ
           </option>

           <option value="RECEIVED">
            Đã nhận hoặc trao một phần
           </option>

          </select>

         </label>

        </>

       }

       {kind==='support'&&

        <label>

         Mức độ ưu tiên

         <select
          name="priority"
          defaultValue={mapFilter.priority}
         >

          <option value="">Tất cả</option>

          <option value="NORMAL">Bình thường</option>

          <option value="HIGH">Ưu tiên cao</option>

          <option value="URGENT">Khẩn cấp</option>

         </select>

        </label>

       }

       <div className="ccmap5-filter-actions">

        <button
         type="submit"
         className="ccw-button ccw-primary"
        >
         Áp dụng
        </button>

        <button
         type="button"
         className="ccw-button ccw-outline"
         onClick={()=>{

          setMapFilter(previous=>({...emptyMapFilterV5,q:previous.q}));



         }}
        >
         Xóa bộ lọc
        </button>

       </div>

      </form>

     </section>

    }
     </details>}
     {countsAvailable&&<details className="ccmap-v2-extra"><summary>Dữ liệu tương trợ đã tải</summary>
  {countsAvailable&&

   <section
    className="ccmap4-statistics"
    aria-label="Thống kê hoạt động đã tải"
   >

    <div className="ccmap4-statistics-top">

     <div>

      <strong>
       {activityGroups
        ?loadedTotal+' hoạt động đã tải'
        :'Đang tải thống kê...'}
      </strong>

      <small>

       {areaId&&selectedCount!==undefined
        ?selectedCount+' hoạt động tại địa bàn đã chọn'
        :'Thống kê theo loại hoạt động công khai'}

      </small>

     </div>

     <button
      type="button"
      className="ccmap4-refresh"
      disabled={!activityGroups}
      onClick={()=>refreshMap(v=>v+1)}
     >

      ↻ Làm mới

     </button>

 {kind==='all'&&(
  overviewPagesV81===3||
  countedGroups.some(group=>group.partial&&!group.error)
 )&&(

  <button
   type="button"
   className="ccmap4-refresh"
   disabled={!activityGroups}
   onClick={()=>setOverviewPagesV81(
    value=>value===1?3:1
   )}
  >
   {overviewPagesV81===1
    ?'Tải thêm hoạt động'
    :'Về chế độ tải gọn'}
  </button>

 )}


    </div>

    <div className="ccmap4-statistics-grid">

     {countedGroups.map(group=>

      <div
       key={group.kind}
       className="ccmap4-statistic"
       data-kind={group.kind}
      >

       <span>{feedLabels[group.kind]}</span>

       <strong>

        {group.error&&group.total===0
         ?'—'
         :String(group.total)}

       </strong>

       <small>

        {group.error
         ?'Chưa tải đầy đủ'
         :group.partial
          ?'Còn trang tiếp theo'
          :'Đã đọc hết trang trả về'}

       </small>

      </div>

     )}

    </div>

    {statisticsPartial&&

     <small className="ccmap4-statistics-note">

      Dữ liệu một phần. Marker chỉ đếm các
      hoạt động đã tải, không phải tổng số
      trong hệ thống.

     </small>

    }

    {missingAreaTotal>0&&

     <small className="ccmap4-statistics-note">

      {missingAreaTotal} hoạt động không có
      địa bàn hợp lệ trong phản hồi API,
      không được gắn marker.

     </small>

    }

    {countedGroups.map(group=>
     group.error&&
     <small key={group.kind} role="alert">
      {feedLabels[group.kind]}: {group.error}
     </small>
    )}

    <small className="ccmap4-statistics-note">

     Thống kê tối đa {kind==='all'?overviewPagesV81*12:36} bản ghi mỗi loại.
     Đã áp dụng bộ lọc chung của bản đồ.

    </small>

   </section>

  }
     </details>}
    {countsAvailable?

     <MapAllActivitiesV2
      key={areaId+':'+kind}
      ctx={ctx}
      areaId={areaId}
      kind={kind}
      groups={activityGroups}
     />

    :kind==='location'?

     <MapLocationCategoriesV6 ctx={ctx}/>

    :(kind==='organization'||kind==='campaign')?

     <MapDirectory

      key={areaId+':'+kind}

      directory={selectedPublicDirectoryV94}

      onRefresh={()=>refreshMap(v=>v+1)}

     />

    :<div className="ccmap2-empty">

     <p>Chọn khu vực để khám phá danh mục này.</p>

    </div>}

    {kind==='all'&&shownDirectoriesV94.map(directory=><details key={directory.kind+':'+areaId} className="ccmap-v2-extra" open={Boolean(directory.rows.length)||undefined}><summary>{directory.kind==='organization'?'Tổ chức':'Chiến dịch'} · {directory.rows.length} hồ sơ đã tải</summary><MapDirectory directory={directory} onRefresh={()=>refreshMap(v=>v+1)}/></details>)}
    {ctx.flags.publicLocationCategories&&(kind==='location'||kind==='all')&&(
  <details className="ccmap-v2-extra" open={kind==='location'||undefined}><summary>Địa điểm · {locationDirectory.items.filter(item=>!areaId||item.areaId===areaId).length} hồ sơ đã tải</summary>
  <LocationDirectory

   scope={ctx.scope}

   directory={locationDirectory}

   areaId={areaId}

   canReport={ctx.flags.locationCommunityWrite===true&&!ctx.roles.includes('ADMIN')}

   onChoose={choosePublicLocation}

  />
  </details>
 )}


     {areaId&&<details className="ccmap-v2-extra"><summary>Xem nhanh tại địa bàn</summary>
  <MapActivitySummaryV7

  ctx={ctx}

  areaId={areaId}

  kind={kind}

  groups={activityGroups}

 />
 {(kind==='organization'||kind==='campaign')&&<MapPublicSummaryV75 directory={selectedPublicDirectoryV94}/>}

{kind==='location'&&(

  <LocationMapSummary

   directory={locationDirectory}

   areaId={areaId}

   onChoose={choosePublicLocation}

  />

 )}
     </details>}
    </div>
   </aside>
  </div>
  <section className="ccmap-rebuild-help" aria-label="Hướng dẫn sử dụng bản đồ">
   <h2>Khám phá theo địa bàn</h2>
   <p>Chọn vòng tròn trên bản đồ để xem hoạt động. Số trên marker là kết quả đã tải, không phải tổng số trong hệ thống.</p>
   <p>Lăn chuột để cuộn trang; giữ Ctrl và lăn chuột hoặc dùng nút + / − để zoom. Trên điện thoại, dùng hai ngón tay để thu phóng bản đồ.</p>
   <a href="/mutual-aid">Xem toàn bộ hoạt động thiện nguyện →</a>
  </section>
 </main>;
}

function Body({match,auth}:{match:RouteMatch;auth:AuthState}){
 const scope=auth.status==='authenticated'?auth.sessionId:null;
 const flags=useRead<Flags>(scope,'/mutual-aid/availability'),areas=useRead<Option[]>(scope,flags.data?'/mutual-aid/areas':null);
 if(!flags.data)return <Feedback error={flags.error} loading={!flags.error}/>;
 const ctx={scope,flags:flags.data,areas:areas.data??[],permissions:auth.status==='authenticated'?auth.permissions:[],roles:auth.status==='authenticated'?auth.roles:[]};
 const kind=match.id==='resource'||match.id==='newResource'?'resource':'support';
 let content:ReactNode;
 if(match.id==='mutualAid')content=<Center ctx={ctx}/>;
 else if(match.id==='map')content=<CommunityMap ctx={ctx} loading={!areas.data&&!areas.error}/>;
 else if(match.id==='registrations')content=<Activities ctx={ctx}/>;
 else if(!ctx.flags[kind]||(match.id==='newResource'&&!ctx.flags.resourceWrite))content=<Closed kind={kind}/>;
 else if(match.id==='newRequest'||match.id==='newResource')
 content=<>
  <Center ctx={ctx}/>
  <MarketRegistrationDialog title="Đăng hoạt động thiện nguyện" onClose={()=>{if(!document.querySelector('.aidv5-form[aria-busy="true"]'))window.location.assign('/mutual-aid');}}>
   <div className="ccma-create-r3"><header><h2>Đăng hoạt động thiện nguyện</h2><button type="button" aria-label="Đóng" onClick={()=>{if(!document.querySelector('.aidv5-form[aria-busy="true"]'))window.location.assign('/mutual-aid');}}>×</button></header><Editor ctx={ctx} kind={kind}/></div>
  </MarketRegistrationDialog>
 </>;
 else{
  const id=match.params.requestId??match.params.resourceId;
  content=isId(id)?<Detail ctx={ctx} kind={kind} id={id}/>:<p role="alert">ID hồ sơ không hợp lệ.</p>;
 }
 return <div className={match.id==='map'?'ccma-shell ccma-map-shell':'ccma-shell'}>{areas.error&&<p role="alert">{areas.error}</p>}{content}</div>;
}
export default function MutualAidWorkspace({match,auth}:{match:RouteMatch;auth:AuthState}){
 return <WorkspaceFrame match={match} auth={auth} fullWidth={match.id==='map'||match.id==='mutualAid'||match.id==='request'||match.id==='resource'||match.id==='newRequest'||match.id==='newResource'} rightSidebar={match.id==='mutualAid'?<aside className="ccma-v2-rail ccma-social-rail"><h2>Hoạt động của tôi</h2>
 {auth.status==='authenticated'&&<>
  <a href="/registrations?kind=support">Bài đăng của tôi</a>
  <a href="/registrations?kind=pledges">Đăng ký của tôi</a>
  {(auth.permissions.includes('handover.participate')||auth.permissions.includes('coordination.manage_handover'))&&<>

  </>}
 </>}
 {! (auth.status==='authenticated')&&<a href="/login">Đăng nhập để xem hoạt động</a>}
 </aside>:<aside className="ccma-v2-rail"><h2>Tương trợ</h2><a href="/mutual-aid">Khám phá tương trợ</a>{auth.status==='authenticated'&&<><a href="/registrations">Hoạt động của tôi</a><a href="/messages">Tin nhắn</a></>}<hr/><h3>Trao đổi an toàn</h3><p>Không công khai địa chỉ nhà, số điện thoại hoặc thông tin cá nhân. Trao đổi qua Messenger khi hai bên đồng ý.</p></aside>}><Body key={match.pathname+':'+(auth.status==='authenticated'?auth.sessionId:auth.status)} match={match} auth={auth}/></WorkspaceFrame>;
}
