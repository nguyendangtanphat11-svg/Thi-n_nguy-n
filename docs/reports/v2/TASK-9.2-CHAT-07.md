# CHAT 07 - TASK 9.2 - MAP ARCHITECTURE / INITIAL PATCH
- Date: 2026-12-11T22:11:17.014Z
- Commit: 484cef9
- Branch: main
- Dirty entries: 53
- Mode: apply
- Schema, database, shared Header/Router and environment: unchanged by this script.

## Foundation status
- Found SOURCE-AUDIT.md; compatibility requires review, not inferred from presence.

## Initial patch
- APPLIED: only NationalAidMap opened initializer changed false -> true.
- Area detail InteractiveAidMap unchanged. Browser behavior NOT VERIFIED.
- Patch state: APPLIED

## Source snapshot for Map First implementation

### apps/web/src/pages/community/InteractiveAidMap.tsx
~~~~tsx
import {useEffect,useRef,useState} from 'react';
import {AidAreaMap} from './AidAreaMap';

type Point={lat:number;lng:number};
type Maps={
 Map:new(element:HTMLElement,options:{center:Point;zoom:number;mapId:string})=>object;
 marker:{AdvancedMarkerElement:new(options:{map:object;position:Point;title:string})=>{map:object|null}};
};
type Host=Window&{google?:{maps?:Maps};ccMapsReady?:()=>void};
let loading:Promise<Maps>|undefined;

export function approvedAreaPoint(input:unknown,areaId:string):Point|null{
 if(typeof input!=='string'||input.length>30000||!/^\d+$/.test(areaId))return null;
 try{
  const areas=JSON.parse(input) as Record<string,unknown>;
  if(!areas||typeof areas!=='object'||!Object.hasOwn(areas,areaId))return null;
  const value=areas[areaId];
  if(!Array.isArray(value)||value.length!==2)return null;
  const [lat,lng]=value;
  return typeof lat==='number'&&typeof lng==='number'&&Number.isFinite(lat)&&Number.isFinite(lng)&&
   lat>=-90&&lat<=90&&lng>=-180&&lng<=180?{lat,lng}:null;
 }catch{return null;}
}


let mapLoadAttemptV86=0;

function loadMaps(key:string):Promise<Maps>{

 if(loading)return loading;

 const host=window as unknown as Host&Record<string,unknown>;

 if(host.google?.maps?.marker?.AdvancedMarkerElement){

  return Promise.resolve(host.google.maps);

 }

 const callback='ccMapsReadyV86_'+
  String(++mapLoadAttemptV86);

 const attempt=new Promise<Maps>((resolve,reject)=>{

  const script=document.createElement('script');

  let settled=false;

  let timer:number|undefined;

  function cleanup(){

   if(timer!==undefined){
    clearTimeout(timer);
   }

   script.onerror=null;

   if(host[callback]===ready){

    delete host[callback];

   }

  }

  function fail(){

   if(settled)return;

   settled=true;

   cleanup();

   script.remove();

   reject(new Error('Maps unavailable'));

  }

  function ready(){

   if(settled)return;

   const maps=host.google?.maps;

   if(!maps?.marker?.AdvancedMarkerElement){

    fail();

    return;

   }

   settled=true;

   cleanup();

   resolve(maps);

  }

  host[callback]=ready;

  const url=new URL(
   'https://maps.googleapis.com/maps/api/js'
  );

  url.search=new URLSearchParams({

   key,

   loading:'async',

   libraries:'marker',

   callback,

   language:'vi',

   v:'quarterly'

  }).toString();

  script.async=true;

  script.src=url.href;

  script.onerror=fail;

  script.referrerPolicy=
   'strict-origin-when-cross-origin';

  timer=window.setTimeout(fail,12000);

  try{

   document.head.append(script);

  }catch{

   fail();

  }

 });

 loading=attempt;

 // MAP086: failed promises must not poison
 // subsequent manual loading attempts.

 void attempt.catch(()=>{

  if(loading===attempt){

   loading=undefined;

  }

 });

 return attempt;

}


export function InteractiveAidMap({area}:{area:{id:string;name:string}}){
 const [opened,open]=useState(false),[failed,setFailed]=useState(false);
 const ref=useRef<HTMLDivElement>(null);
 const mapId:unknown=import.meta.env.VITE_GOOGLE_MAPS_MAP_ID;
 const key:unknown=import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
 const point=approvedAreaPoint(import.meta.env.VITE_GOOGLE_MAPS_PUBLIC_AREA_POINTS,area.id);
 const lat=point?.lat,lng=point?.lng;
 const enabled=import.meta.env.VITE_GOOGLE_MAPS_JS_ENABLED==='true'&&typeof mapId==='string'&&
  /^[\w-]{1,100}$/.test(mapId)&&typeof key==='string'&&/^[\w-]{20,100}$/.test(key);
 useEffect(()=>{
  if(failed)return;

  if(!opened||!enabled||lat===undefined||lng===undefined)return;
  let active=true,marker:{map:object|null}|undefined;
  const node=ref.current;
  void loadMaps(key).then(maps=>{
   if(!active||!node)return;
   const position={lat,lng};
   const map=new maps.Map(node,{center:position,zoom:10,mapId});
   marker=new maps.marker.AdvancedMarkerElement({map,position,title:area.name});
  }).catch(()=>{if(active)setFailed(true);});
  return()=>{active=false;if(marker)marker.map=null;node?.replaceChildren();};
 },[opened,enabled,key,mapId,lat,lng,area.name,failed]);
 if(!enabled||!point||failed)return (

    <div className="ccma-area-map">

     <AidAreaMap area={area.name}/>

     {enabled&&point&&failed&&(

      <button
       type="button"
       className="ccw-button ccw-outline"
       onClick={()=>setFailed(false)}
      >
       Thử tải lại bản đồ
      </button>

     )}

    </div>

   );
 return <div className="ccma-area-map">
  {!opened?<button className="ccw-button ccw-outline" onClick={()=>open(true)}>Mở bản đồ tương tác cho {area.name}</button>:
   <div ref={ref} style={{minHeight:'24rem'}} aria-label={'Bản đồ địa bàn '+area.name}/>}
  <small>Marker dùng tọa độ đại diện của địa bàn hành chính.</small>
 </div>;
}


type NationalMapArea={
 id:string;
 name:string;
};

type NationalMapInstance={
 setCenter(point:Point):void;
 setZoom(value:number):void;
 fitBounds(bounds:{
  north:number;
  south:number;
  east:number;
  west:number;
 },padding:number):void;
};

type NationalMarker=HTMLElement&{
 map:NationalMapInstance|null;
 zIndex:number|null;
};

type NationalMaps={
 Map:new(
  element:HTMLElement,
  options:object
 )=>NationalMapInstance;

 marker:{
  AdvancedMarkerElement:new(
   options:object
  )=>NationalMarker;
 };
};

export function NationalAidMap({
 areas,
 selectedId,
 onSelect,
 activityCounts,
 areaLabels
}:{
 areas:NationalMapArea[];
 selectedId:string;
 onSelect:(id:string)=>void;
 areaLabels?:Record<string,string>;

 activityCounts?:Record<string,{
  count:number;
  kind:string;
 }>;
}){

 const [opened,open]=useState(true);
 const [failed,setFailed]=useState(false);
 const [ready,setReady]=useState(false);

 const [showOnlyMatches,setShowOnlyMatches]=
  useState(false);

 const ref=useRef<HTMLDivElement>(null);

 const [locating,setLocating]=useState(false);

 const [locationVisible,setLocationVisible]=
  useState(false);

 const [locationNotice,setLocationNotice]=
  useState('');

 const locationSequence=useRef(0);

 const myLocationMarker=
  useRef<NationalMarker|null>(null);

 const instance=
  useRef<NationalMapInstance|null>(null);

 const markers=useRef<{
  id:string;
  point:Point;
  marker:NationalMarker;
  element:HTMLElement;
 }[]>([]);

 const mapId=import.meta.env.VITE_GOOGLE_MAPS_MAP_ID;
 const key=import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

 const enabled=
  import.meta.env.VITE_GOOGLE_MAPS_JS_ENABLED==='true'&&
  typeof key==='string'&&
  /^[\w-]{20,100}$/.test(key)&&
  typeof mapId==='string'&&
  /^[\w-]{1,100}$/.test(mapId);

 const points=areas.flatMap(area=>{

  const point=approvedAreaPoint(
   import.meta.env.VITE_GOOGLE_MAPS_PUBLIC_AREA_POINTS,
   area.id
  );

  return point?[{
   id:area.id,
   name:area.name,
   point
  }]:[];

 });

 const pointKey=JSON.stringify(points);

 const selectionRef=useRef(selectedId);

 useEffect(()=>{
  selectionRef.current=selectedId;
 },[selectedId]);

 const selectRef=useRef(onSelect);

 useEffect(()=>{
  selectRef.current=onSelect;
 },[onSelect]);

 useEffect(()=>{
  if(failed)return;


  if(!opened||!enabled||!ref.current)return;

  const node=ref.current;

  const entries=JSON.parse(pointKey) as {
   id:string;
   name:string;
   point:Point;
  }[];

  if(!entries.length)return;

  let active=true;

  const cleanups:(()=>void)[]=[];

  setReady(false);
  setFailed(false);

  setLocating(false);
  setLocationVisible(false);
  setLocationNotice('');

  void loadMaps(key).then(value=>{

   if(!active)return;

   const maps=value as unknown as NationalMaps;

   const map=new maps.Map(node,{

    center:{

     lat:16,
     lng:106

    },

    zoom:5,

    mapId,

    mapTypeId:'roadmap',

    streetViewControl:false,

    fullscreenControl:true,

    mapTypeControl:true,

    zoomControl:true,

    clickableIcons:false

   });

   instance.current=map;

   for(const entry of entries){

    const element=document.createElement('span');

    element.className='ccmap3-pin';

    element.textContent=
     entry.name
      .split(' ')
      .slice(-2)
      .join(' ')
      .split(' ')
      .map(word=>word.charAt(0))
      .join('')
      .toUpperCase();

    const marker=
     new maps.marker.AdvancedMarkerElement({

      map,

      position:entry.point,

      title:entry.name,

      gmpClickable:true

     });

    element.dataset.areaLabel=
     element.textContent??entry.name;

    element.dataset.areaName=entry.name;

    marker.append(element);

    const handle=()=>{

     selectRef.current(entry.id);

    };

    marker.addEventListener(
     'gmp-click',
     handle
    );

    markers.current.push({
     id:entry.id,
     point:entry.point,
     marker,
     element
    });

    cleanups.push(()=>{

     marker.removeEventListener(
      'gmp-click',
      handle
     );

     marker.map=null;

    });

   }

   setReady(true);

  }).catch(()=>{

   if(active)setFailed(true);

  });

  return ()=>{

   active=false;

   locationSequence.current++;

   if(myLocationMarker.current){

    myLocationMarker.current.map=null;

    myLocationMarker.current=null;

   }

   cleanups.forEach(clean=>clean());

   markers.current=[];

   instance.current=null;

   node.replaceChildren();

  };

 },[
  opened,
  enabled,
  key,
  mapId,
  pointKey,failed
 ]);

 useEffect(()=>{

  if(!ready||!instance.current)return;

  const map=instance.current;

  const selected=markers.current.find(
   entry=>entry.id===selectedId
  );

  for(const entry of markers.current){

   const active=entry.id===selectedId;

   entry.element.dataset.selected=String(active);

   entry.marker.zIndex=active?1000:1;

  }

  if(selected){

   map.setCenter(selected.point);

   map.setZoom(9);

  }else if(markers.current.length){

   const lat=markers.current.map(
    entry=>entry.point.lat
   );

   const lng=markers.current.map(
    entry=>entry.point.lng
   );

   map.fitBounds({

    north:Math.max(...lat),
    south:Math.min(...lat),
    east:Math.max(...lng),
    west:Math.min(...lng)

   },35);

  }

 },[selectedId,ready,pointKey]);

 useEffect(()=>{

  if(!ready)return;

  for(const entry of markers.current){

   const value=activityCounts?.[entry.id];

   const count=value?.count;

   const valid=
    typeof count==='number'&&
    Number.isSafeInteger(count)&&
    count>0;

   entry.marker.map=
    showOnlyMatches&&!valid&&entry.id!==selectedId
     ?null
     :instance.current;

   const areaName=
    entry.element.dataset.areaName??'';

   const placeName=areaLabels?.[entry.id];

   

  {
   const nextMarkerValueV83=placeName

    ?areaName+' · '+placeName+
      (valid&&count>1?' +'+(count-1):'')

    :areaName;

   if(entry.element.dataset.mapLabel!==nextMarkerValueV83){

    entry.element.dataset.mapLabel=nextMarkerValueV83;

   }
  }

  

   if(valid&&value){

    

  {
   const nextMarkerValueV83=String(count);

   if(entry.element.textContent!==nextMarkerValueV83){

    entry.element.textContent=nextMarkerValueV83;

   }
  }

  

    

  {
   const nextMarkerValueV83=value.kind;

   if(entry.element.dataset.countKind!==nextMarkerValueV83){

    entry.element.dataset.countKind=nextMarkerValueV83;

   }
  }

  

    

  {
   const nextMarkerValueV83=(entry.element.dataset.areaName??'')+
     ': '+count+' hoạt động đã tải';

   if(entry.element.title!==nextMarkerValueV83){

    entry.element.title=nextMarkerValueV83;

   }
  }

  

   }else{

    

  {
   const nextMarkerValueV83=entry.element.dataset.areaLabel??'';

   if(entry.element.textContent!==nextMarkerValueV83){

    entry.element.textContent=nextMarkerValueV83;

   }
  }

  

    delete entry.element.dataset.countKind;

    

  {
   const nextMarkerValueV83=entry.element.dataset.areaName??'';

   if(entry.element.title!==nextMarkerValueV83){

    entry.element.title=nextMarkerValueV83;

   }
  }

  

   }

  }

 },[
  activityCounts,
  areaLabels,
  ready,
  pointKey,
  selectedId,
  showOnlyMatches
 ]);

 function clearMyAreaV1(){

  locationSequence.current++;

  setLocating(false);

  setLocationVisible(false);

  setLocationNotice('');

  if(myLocationMarker.current){

   myLocationMarker.current.map=null;

   myLocationMarker.current=null;

  }

  const map=instance.current;

  if(!map)return;

  const selected=markers.current.find(
   entry=>entry.id===selectedId
  );

  if(selected){

   map.setCenter(selected.point);

   map.setZoom(9);

  }else if(markers.current.length){

   const lat=markers.current.map(
    entry=>entry.point.lat
   );

   const lng=markers.current.map(
    entry=>entry.point.lng
   );

   map.fitBounds({

    north:Math.max(...lat),

    south:Math.min(...lat),

    east:Math.max(...lng),

    west:Math.min(...lng)

   },35);

  }

 }

 function locateMyAreaV1(){

  if(!ready||!instance.current||locating)return;

  if(!window.isSecureContext){

   setLocationNotice(
    'Định vị cần HTTPS hoặc localhost.'
   );

   return;

  }

  if(!navigator.geolocation){

   setLocationNotice(
    'Trình duyệt không hỗ trợ định vị.'
   );

   return;

  }

  const sequence=++locationSequence.current;

  const map=instance.current;

  setLocating(true);

  setLocationNotice(
   'Đang xin quyền và xác định khu vực...'
  );

  function isCurrent(){

   return sequence===locationSequence.current&&
    instance.current===map;

  }

  navigator.geolocation.getCurrentPosition(

   async position=>{

    if(!isCurrent())return;

    try{

     const latitude=position.coords.latitude;

     const longitude=position.coords.longitude;

     if(
      !Number.isFinite(latitude)||
      !Number.isFinite(longitude)||
      latitude< -90||latitude>90||
      longitude< -180||longitude>180
     ){

      throw new Error('INVALID_LOCATION');

     }

     // Use only approximate coordinates.
     // Never store or send raw location to Backend.

     const point:Point={

      lat:Math.round(latitude*10)/10,

      lng:Math.round(longitude*10)/10

     };

     const value=await loadMaps(key);

     if(!isCurrent())return;

     const maps=value as unknown as NationalMaps;

     const element=document.createElement('span');

     element.className='ccmap3-my-location-pin';

     element.setAttribute(
      'aria-label',
      'Khu vực gần đúng của bạn'
     );

     if(myLocationMarker.current){

      myLocationMarker.current.map=null;

      myLocationMarker.current=null;

     }

     const marker=
      new maps.marker.AdvancedMarkerElement({

       map,

       position:point,

       title:'Khu vực gần đúng của bạn',

       gmpClickable:false,

       zIndex:2000

      });

     marker.append(element);

     myLocationMarker.current=marker;

     map.setCenter(point);

     map.setZoom(11);

     setLocationVisible(true);

     setLocationNotice(
      'Đang xem khu vực gần đúng của bạn. Bộ lọc địa bàn không thay đổi.'
     );

    }catch{

     if(isCurrent()){

      setLocationNotice(
       'Không thể hiển thị vị trí. Hãy thử lại.'
      );

     }

    }finally{

     if(isCurrent())setLocating(false);

    }

   },

   error=>{

    if(!isCurrent())return;

    setLocating(false);

    if(error.code===1){

     setLocationNotice(
      'Bạn chưa cấp quyền định vị. Có thể chọn địa bàn thủ công.'
     );

    }else if(error.code===2){

     setLocationNotice(
      'Thiết bị chưa xác định được khu vực hiện tại.'
     );

    }else{

     setLocationNotice(
      'Định vị quá thời gian. Vui lòng thử lại.'
     );

    }

   },

   {

    enableHighAccuracy:false,

    timeout:12000,

    maximumAge:60000

   }

  );

 }

 return <div className="ccmap3-national">

  <div className="ccmap3-toolbar">

   <div>

    <strong>
     {selectedId
      ?areas.find(a=>a.id===selectedId)?.name
      ??'Khu vực đã chọn'
      :'Tổng quan địa bàn'}
    </strong>

    <small>
     {points.length} địa bàn có tọa độ đại diện
    </small>

   </div>

   {selectedId&&
    <button
     type="button"
     onClick={()=>onSelect('')}
    >
     Toàn quốc
    </button>}

  </div>

  {locationNotice&&

   <p
    className="ccmap4-location-notice"
    role="status"
   >

    {locationNotice}

   </p>

  }

  {!enabled||!points.length||failed?

   <div className="ccmap3-placeholder">

    <strong>Bản đồ chưa khả dụng</strong>

    <p>
     Bạn vẫn có thể chọn địa bàn và
     xem danh sách hoạt động.
    </p>

   

    {enabled&&points.length>0&&failed&&(

     <button
      type="button"
      className="ccw-button ccw-outline"
      onClick={()=>{

       setReady(false);

       setFailed(false);

      }}
     >
      Thử tải lại bản đồ
     </button>

    )}

   </div>

  :!opened?

   <div className="ccmap3-placeholder">

    <strong>Khám phá bản đồ cộng đồng</strong>

    <p>
     Xem các địa bàn hoạt động trên
     bản đồ tương tác.
    </p>

    <button
     type="button"
     className="ccw-button ccw-primary"
     onClick={()=>open(true)}
    >
     Mở bản đồ toàn quốc
    </button>

   </div>

  :<>

   {!ready&&
    <p role="status">
     Đang tải bản đồ...
    </p>}

   <div className="ccmap51-map-stage">

    <div
     ref={ref}
     className="ccmap3-canvas"
     aria-label="Bản đồ địa bàn cộng đồng"
    />

{ready&&!failed&&

   <div className="ccmap4-location-toolbar">

    <button

     type="button"

     className="ccmap4-locate"

     disabled={locating}

     onClick={locateMyAreaV1}

     aria-label="Định vị khu vực của tôi"

    >

     <svg

      width="19"

      height="19"

      viewBox="0 0 24 24"

      fill="none"

      stroke="currentColor"

      strokeWidth="1.8"

      strokeLinecap="round"

      aria-hidden="true"

     >

      <circle cx="12" cy="12" r="8"/>

      <circle cx="12" cy="12" r="3"/>

      <path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>

     </svg>

     <span>
      {locating?'Đang định vị...':'Vị trí của tôi'}
     </span>

    </button>

    {(locating||locationVisible)&&

     <button

      type="button"

      className="ccmap4-clear-location"

      onClick={clearMyAreaV1}

     >

      {locating?'Hủy định vị':'Xóa vị trí'}

     </button>

    }

   </div>

  }

   </div>

   <label className="ccmap51-marker-option">

    <input
     type="checkbox"
     checked={showOnlyMatches}
     onChange={event=>
      setShowOnlyMatches(event.target.checked)
     }
    />

    Chỉ hiện địa bàn có kết quả đã tải

   </label>

   <small className="ccmap51-marker-note">

    Marker màu xám là địa bàn chưa có kết quả
    trong tập dữ liệu hiện tại.

   </small>


  </>}

  <small className="ccmap3-attribution">

   Tọa độ đại diện: Open Admin Data (CC BY 4.0).

   <a
    href="https://github.com/open-admin-data/vietnam-administrative-divisions"
    target="_blank"
    rel="noopener noreferrer"
   >
    Nguồn dữ liệu
   </a>

   {' · '}Tọa độ đã được làm tròn.

  </small>

 </div>;
}

~~~~
- Workspace parse diagnostics: 0

### apps/web/src/pages/community/MutualAidWorkspace.tsx (imports)
~~~~tsx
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
~~~~

### MapDirectoryKindV75
~~~~tsx
type MapDirectoryKindV75=
 'organization'|'campaign';
~~~~

### MapPublicRowV75
~~~~tsx
type MapPublicRowV75={
 id:string;
 name:string;
 description:string;
 status:string;
 startsAt:string;
 endsAt:string;
};
~~~~

### mapPublicObjectV75
~~~~tsx
function mapPublicObjectV75(
 value:unknown
):value is Record<string,unknown>{

 return !!value&&
  typeof value==='object'&&
  !Array.isArray(value);

}
~~~~

### mapPublicTextV75
~~~~tsx
function mapPublicTextV75(
 value:unknown,
 max=800
):string{

 return typeof value==='string'
  ?value.trim().slice(0,max)
  :'';

}
~~~~

### useMapPublicDirectoryV75
~~~~tsx
function useMapPublicDirectoryV75(
 ctx:Context,
 kind:MapKindV2,
 areaId:string,
 revision:number
){

 const directoryKind:MapDirectoryKindV75|null=

  kind==='organization'||kind==='campaign'

   ?kind

   :null;

 const area=ctx.areas.find(
  entry=>entry.id===areaId
 );

 const enabled=Boolean(

  ctx.flags.publicOrganizations&&

  directoryKind&&

  area&&

  isId(areaId)&&

  !/\bDEV\b/i.test(area.name)

 );

 const searchKey=JSON.stringify([
  ctx.scope,directoryKind,areaId
 ]);

 const [searchState,setSearchState]=useState({
  key:'',
  query:''
 });

 const query=searchState.key===searchKey
  ?searchState.query
  :'';

 const root=directoryKind==='organization'
  ?'/organizations'
  :'/campaigns';

 const params=new URLSearchParams({
  areaId,
  ...(query&&{q:query})
 });

 const path=enabled
  ?'/public'+root+'?'+params.toString()
  :null;

 const data=useRead<unknown>(
  ctx.scope,path,revision
 );

 const rows:MapPublicRowV75[]=[];

 let invalid=false;
 let partial=false;

 if(enabled&&data.data!==undefined){

  const value=data.data;

  if(
   !mapPublicObjectV75(value)||
   !Array.isArray(value.items)
  ){

   invalid=true;

  }else{

   const seen=new Set<string>();

   partial=

    value.items.length>50||

    isId(value.nextCursor);

   for(const item of value.items.slice(0,50)){

    if(
     !mapPublicObjectV75(item)||
     typeof item.id!=='string'||
     !isId(item.id)||
     typeof item.name!=='string'||
     !item.name.trim()
    ){

     invalid=true;

     continue;

    }

    if(seen.has(item.id))continue;

    // If the API includes an explicit area,
    // it must match the selected area.

    if(
     item.areaId!==undefined&&
     item.areaId!==areaId
    ){

     invalid=true;

     continue;

    }

    seen.add(item.id);

    rows.push({

     id:item.id,

     name:mapPublicTextV75(item.name,200),

     description:mapPublicTextV75(
      item.description
     ),

     status:mapPublicTextV75(item.status,40),

     startsAt:mapPublicTextV75(
      item.startsAt,40
     ),

     endsAt:mapPublicTextV75(
      item.endsAt,40
     )

    });

   }

  }

 }

 const error=data.error??

  (invalid?'Phản hồi danh bạ không hợp lệ.':undefined);

 function search(value:string){

  setSearchState({

   key:searchKey,

   query:value.trim().slice(0,100)

  });

 }

 return {

  kind:directoryKind,

  enabled,

  rows:error?[]:rows,

  error,

  loading:enabled&&
   data.data===undefined&&!data.error,

  partial,

  query,

  search,

  areaName:area?.name??'',

  root

 };

}
~~~~

### MapPublicDirectoryV75
~~~~tsx
type MapPublicDirectoryV75=
 ReturnType<typeof useMapPublicDirectoryV75>;
~~~~

### MapPublicCardV75
~~~~tsx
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
~~~~

### MapDirectory
~~~~tsx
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

   <form onSubmit={event=>{

    event.preventDefault();

    const form=new FormData(
     event.currentTarget
    );

    directory.search(
     String(form.get('query')??'')
    );

   }}>

    <label>

     Tìm theo tên

     <input

      name="query"

      type="search"

      defaultValue={directory.query}

      maxLength={100}

      placeholder="Nhập tên hồ sơ..."

     />

    </label>

    <button

     className="ccld-button ccld-primary"

     type="submit"

    >

     Tìm kiếm

    </button>

   </form>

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

      areaName={directory.areaName}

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
~~~~

### MapPublicSummaryV75
~~~~tsx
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

     areaName={directory.areaName}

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
~~~~

### MapKindV2
~~~~tsx
type MapKindV2=
 DiscoveryKind|'all'|'organization'|'campaign'|'location';
~~~~

### MapActivityFilterV5
~~~~tsx
type MapActivityFilterV5={
 q:string;
 categoryId:string;
 priority:string;
 progress:string;
};
~~~~

### emptyMapFilterV5
~~~~tsx
const emptyMapFilterV5:MapActivityFilterV5={
 q:'',
 categoryId:'',
 priority:'',
 progress:''
};
~~~~

### MapAllActivitiesV2
~~~~tsx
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
~~~~

### MapActivityGroupV4
~~~~tsx
type MapActivityGroupV4={
 kind:DiscoveryKind;
 counts:Record<string,number>;
 rows:Row[];
 total:number;
 unassigned:number;
 partial:boolean;
 error?:string;
};
~~~~

### useMapActivityCountsV4
~~~~tsx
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
~~~~

### MapLocationCategoriesV6
~~~~tsx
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
~~~~

### MapSupportCardV72
~~~~tsx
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
~~~~

### MapResourceCardV73
~~~~tsx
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
~~~~

### MapVolunteerRowV74
~~~~tsx
type MapVolunteerRowV74=Row&{
 capacity?:unknown;
 startsAt?:unknown;
 endsAt?:unknown;
};
~~~~

### mapVolunteerCountV74
~~~~tsx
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
~~~~

### mapVolunteerDateV74
~~~~tsx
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
~~~~

### MapVolunteerCardV74
~~~~tsx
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
~~~~

### MapActivitySummaryV7
~~~~tsx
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
~~~~

### normalizeMapContextV76
~~~~tsx
function normalizeMapContextV76(
 context:Context
):Context{

 return {

  ...context,

  areas:context.areas.filter(area=>

   isId(area.id)&&

   !/\bDEV\b/i.test(area.name)&&

   approvedAreaPointV76(
    import.meta.env.VITE_GOOGLE_MAPS_PUBLIC_AREA_POINTS,
    area.id
   )!==null

  )

 };

}
~~~~

### normalizeMapGroupsV76
~~~~tsx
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

  let unassigned=0;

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
~~~~

### normalizeMapLocationsV76
~~~~tsx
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
~~~~

### CommunityMap
~~~~tsx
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

 const [areaId,selectArea]=useState('');
 const [areaQuery,setAreaQuery]=useState('');
 const [kind,selectKind]=useState<MapKindV2>('all');

 const rawLocationDirectoryV76=useLocationDirectory(
  ctx.scope,
  kind==='location'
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

 if(kind==='location'){

  const allowed=new Set(
   ctx.areas.map(area=>area.id)
  );

  for(const item of locationDirectory.items){

   if(!allowed.has(item.areaId))continue;

   markerCounts[item.areaId]={

    count:
     (markerCounts[item.areaId]?.count??0)+1,

    kind:'location'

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

 const publicDirectoryV75=useMapPublicDirectoryV75(
  ctx,kind,areaId,mapRevision
 );

 if(
  publicDirectoryV75.enabled&&
  publicDirectoryV75.kind&&
  publicDirectoryV75.rows.length>0
 ){

  markerCounts[areaId]={

   count:publicDirectoryV75.rows.length,

   kind:publicDirectoryV75.kind

  };

  locationLabels[areaId] =
    ctx.areas.find(
      entry => entry.id === areaId
    )?.name ?? "Khu vực hoạt động";

 }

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

 return <main className="ccmap2">

  <header className="ccmap2-header">

   <div>

    <small>KHÁM PHÁ CỘNG ĐỒNG</small>

    <h1>Bản đồ cộng đồng</h1>

    <p>
     Kết nối những hoạt động thiện nguyện
     theo khu vực.
    </p>

   </div>

   <a href="/mutual-aid">
    Bảng tin thiện nguyện →
   </a>

  </header>

  <nav
   className="ccmap2-tabs"
   aria-label="Loại hoạt động"
  >

   {tabs.map(tab=>
    <button
     key={tab.id}
     type="button"
     aria-pressed={kind===tab.id}
     onClick={()=>{(locationDirectory.selectLocation(null),selectKind(tab.id));setMapFilter(previous=>({...emptyMapFilterV5,q:previous.q}));}}
    >
     {tab.label}
    </button>
   )}

  </nav>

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

  <div className="ccmap2-layout">

   <aside className="ccmap2-sidebar">

    <section className="ccmap2-area-picker">

     <h2>Khám phá khu vực</h2>

     <label>

      Tìm địa bàn

      <input
       type="search"
       value={areaQuery}
       onChange={e=>setAreaQuery(e.target.value)}
       placeholder="Nhập tên tỉnh, thành phố..."
       maxLength={100}
      />

     </label>

     <label>

      Khu vực hoạt động

      <select
       value={areaId}
       disabled={loading||!ctx.areas.length}
       onChange={event=>
        selectMapAreaV76(event.target.value)
       }
      >

       <option value="">
        {loading?'Đang tải địa bàn...':'Toàn quốc'}
       </option>

       <Options values={filteredAreas}/>

      </select>

     </label>

     {!loading&&!ctx.areas.length&&
      <p>Chưa có địa bàn hoạt động.</p>}

     {areaQuery&&!filteredAreas.length&&
      <p>Không tìm thấy địa bàn phù hợp.</p>}

    </section>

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

         q:val('q').slice(0,100),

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

       <label>

        Tìm kiếm hoạt động

        <input
         type="search"
         name="q"
         maxLength={100}
         defaultValue={mapFilter.q}
         placeholder="Tên bài viết, vật phẩm..."
        />

       </label>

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

          setMapFilter(emptyMapFilterV5);



         }}
        >
         Xóa bộ lọc
        </button>

       </div>

      </form>

     </section>

    }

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

    :area&&
     (kind==='organization'||kind==='campaign')?

     <MapDirectory

      key={areaId+':'+kind}

      directory={publicDirectoryV75}

      onRefresh={()=>refreshMap(v=>v+1)}

     />

    :<div className="ccmap2-empty">

     <p>Chọn khu vực để khám phá danh mục này.</p>

    </div>}

    {kind==='location'&&(

  <LocationDirectory

   scope={ctx.scope}

   directory={locationDirectory}

   areaId={areaId}

   canReport={ctx.flags.locationCommunityWrite===true&&!ctx.roles.includes('ADMIN')}

   onChoose={choosePublicLocation}

  />

 )}

 </aside>

   <section
    className="ccmap2-map"
    aria-label="Bản đồ khu vực"
   >

    <div className="ccmap2-map-heading">

     <div>

      <small>BẢN ĐỒ THIỆN NGUYỆN</small>

      <h2>
       {area?.name??'Khám phá theo địa bàn'}
      </h2>

     </div>

     {area&&
      <button
       type="button"
       onClick={()=>{
        selectMapAreaV76('');
        setAreaQuery('');
       }}
      >
       Đổi khu vực
      </button>}

    </div>

    <div className="ccmap2-map-canvas">

 <NationalAidMap
  areas={ctx.areas}
  selectedId={areaId}
  onSelect={selectMapAreaV76}
  activityCounts={markerCounts}

  areaLabels={locationLabels}
 />
  <MapActivitySummaryV7

  ctx={ctx}

  areaId={areaId}

  kind={kind}

  groups={activityGroups}

 />
 <MapPublicSummaryV75

  directory={publicDirectoryV75}

 />

{kind==='location'&&(

  <LocationMapSummary

   directory={locationDirectory}

   areaId={areaId}

   onChoose={choosePublicLocation}

  />

 )}


</div>
<div className="ccmap2-legend">

     {tabs.filter(tab=>tab.id!=='all'&&tab.id!=='location').map(tab=>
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

   </section>

  </div>

 </main>;
}
~~~~

### Body (map routing context)
~~~~tsx
1: function Body({match,auth}:{match:RouteMatch;auth:AuthState}){
2:  const scope=auth.status==='authenticated'?auth.sessionId:null;
3:  const flags=useRead<Flags>(scope,'/mutual-aid/availability'),areas=useRead<Option[]>(scope,flags.data?'/mutual-aid/areas':null);
4:  if(!flags.data)return <Feedback error={flags.error} loading={!flags.error}/>;
5:  const ctx={scope,flags:flags.data,areas:areas.data??[],permissions:auth.status==='authenticated'?auth.permissions:[],roles:auth.status==='authenticated'?auth.roles:[]};
6:  const kind=match.id==='resource'||match.id==='newResource'?'resource':'support';
7:  let content:ReactNode;
8:  if(match.id==='mutualAid')content=<Center ctx={ctx}/>;
9:  else if(match.id==='map')content=<CommunityMap ctx={ctx} loading={!areas.data&&!areas.error}/>;
10:  else if(match.id==='registrations')content=<Activities ctx={ctx}/>;
11:  else if(!ctx.flags[kind]||(match.id==='newResource'&&!ctx.flags.resourceWrite))content=<Closed kind={kind}/>;
12:  else if(match.id==='newRequest'||match.id==='newResource')
20:   const id=match.params.requestId??match.params.resourceId;
21:   content=isId(id)?<Detail ctx={ctx} kind={kind} id={id}/>:<p role="alert">ID hồ sơ không hợp lệ.</p>;
22:  }
23:  return <div className={match.id==='map'?'ccma-shell ccma-map-shell':'ccma-shell'}>{areas.error&&<p role="alert">{areas.error}</p>}{content}</div>;
24: }
~~~~

### apps/web/src/pages/community/community-map-v2.css
~~~~css
.ccmap2 {
 display:grid;
 gap:14px;
 min-width:0;
}

.ccmap2-header {
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:14px;
 padding:6px 2px;
}

.ccmap2-header h1 {
 margin:5px 0;
 font-size:26px;
 line-height:1.3;
}

.ccmap2-header small,
.ccmap2-map-heading small {
 color:#16805b;
 font-size:11px;
 font-weight:700;
 letter-spacing:1px;
}

.ccmap2-header p {
 margin:0;
 font-size:13px;
 opacity:.75;
}

.ccmap2-header a {
 color:#16654c;
 font-size:13px;
 font-weight:600;
}

.ccmap2-tabs {
 display:flex;
 flex-wrap:wrap;
 gap:8px;
}

.ccmap2-tabs button,
.ccmap2-map-heading button,
.ccmap2-search button {
 background:var(--color-surface,#fff);
 color:inherit;
 border:1px solid #d9e3dc;
 border-radius:8px;
 min-height:36px;
 padding:8px 14px;
 font:inherit;
 font-size:13px;
 cursor:pointer;
}

.ccmap2-tabs button[aria-pressed=true] {
 background:#166c50;
 color:#fff;
 border-color:#166c50;
}

.ccmap2-layout {
 display:grid;
 grid-template-columns:minmax(270px,32%) minmax(0,1fr);
 gap:14px;
 align-items:start;
}

.ccmap2-sidebar {
 display:grid;
 align-content:start;
 gap:12px;
 min-width:0;
 max-height:calc(100dvh - 180px);
 overflow:auto;
 padding-right:4px;
}

.ccmap2-area-picker,
.ccmap2-results,
.ccmap2-map,
.ccmap2-empty {
 background:var(--color-surface,#fff);
 border:1px solid #dce5df;
 border-radius:12px;
 padding:14px;
}

.ccmap2-area-picker {
 display:grid;
 gap:12px;
}

.ccmap2-area-picker h2 {
 margin:0;
 font-size:16px;
}

.ccmap2-area-picker label {
 display:grid;
 gap:6px;
 font-size:12px;
 font-weight:600;
}

.ccmap2-area-picker input,
.ccmap2-area-picker select,
.ccmap2-search input {
 box-sizing:border-box;
 width:100%;
 min-width:0;
 min-height:40px;
 border:1px solid #d2dfd6;
 background:inherit;
 color:inherit;
 border-radius:8px;
 padding:9px;
 font:inherit;
 font-size:13px;
}

.ccmap2-results {
 display:grid;
 gap:12px;
}

.ccmap2-search {
 display:grid;
 grid-template-columns:minmax(0,1fr) auto;
 gap:6px;
}

.ccmap2-search button {
 background:#166c50;
 color:#fff;
}

.ccmap2-result-heading {
 display:grid;
 gap:4px;
}

.ccmap2-result-heading small {
 opacity:.7;
}

.ccmap2-result {
 display:flex;
 align-items:flex-start;
 gap:10px;
 padding:13px 0;
 border-top:1px solid #e0e7e2;
 min-width:0;
}

.ccmap2-result-icon {
 flex:0 0 38px;
 height:38px;
 display:grid;
 place-items:center;
 background:#edf5ef;
 color:#16805b;
 border-radius:10px;
}

.ccmap2-result-icon svg {
 width:25px;
 height:25px;
}

.ccmap2-result-body {
 display:grid;
 gap:5px;
 min-width:0;
 flex:1;
}

.ccmap2-result-body h3 {
 margin:0;
 font-size:14px;
 line-height:1.5;
 overflow-wrap:anywhere;
}

.ccmap2-result-body h3 a {
 color:inherit;
}

.ccmap2-result-body time,
.ccmap2-result-body small {
 font-size:11px;
}

.ccmap2-detail {
 color:#166c50;
 font-size:12px;
 font-weight:600;
}

.ccmap2-map {
 display:grid;
 gap:12px;
 position:sticky;
 top:12px;
 min-width:0;
}

.ccmap2-map-heading {
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:10px;
}

.ccmap2-map-heading h2 {
 margin:5px 0 0;
 font-size:18px;
}

.ccmap2-map-canvas {
 border:1px solid #dbe5de;
 border-radius:10px;
 overflow:hidden;
 min-height:420px;
 display:grid;
 background:#f0f5ef;
}

.ccmap2-map .ccma-area-map {
 min-width:0;
}

.ccmap2-map .ccma-area-map > div[aria-label] {
 min-height:clamp(420px,64vh,760px)!important;
}

.ccmap2-map-empty {
 display:grid;
 align-content:center;
 justify-items:center;
 text-align:center;
 padding:24px;
 color:#587362;
}

.ccmap2-map-empty h3 {
 margin:18px 0 4px;
 font-size:16px;
}

.ccmap2-legend {
 display:flex;
 flex-wrap:wrap;
 gap:12px;
 padding:2px;
}

.ccmap2-legend span {
 display:flex;
 align-items:center;
 gap:6px;
 font-size:12px;
}

.ccmap2-legend i {
 width:9px;
 height:9px;
 border-radius:50%;
 background:#16865e;
}

.ccmap2 [data-kind=support] .ccmap2-result-icon {
 background:#fff2e4;
 color:#bd681b;
}

.ccmap2 [data-kind=volunteer] .ccmap2-result-icon {
 background:#e7efff;
 color:#3972c6;
}

.ccmap2-legend [data-kind=support] i {
 background:#e98232;
}

.ccmap2-legend [data-kind=volunteer] i {
 background:#3972c6;
}

.ccmap2-legend [data-kind=organization] i {
 background:#8b5cf6;
}

.ccmap2-legend [data-kind=campaign] i {
 background:#0891b2;
}

.ccmap2-privacy {
 margin:0;
 font-size:11px;
 line-height:1.6;
 opacity:.75;
}

.ccmap2-empty {
 text-align:center;
 padding:24px 14px;
 font-size:13px;
}

.ccmap2 :is(button,input,select,a):focus-visible {
 outline:2px solid #16805b;
 outline-offset:2px;
}

@media(max-width:900px) {

 .ccmap2-layout {
  grid-template-columns:1fr;
 }

 .ccmap2-sidebar {
  max-height:none;
  overflow:visible;
  padding-right:0;
 }

 .ccmap2-map {
  position:static;
  grid-row:1;
 }

 .ccmap2-map-canvas {
  min-height:320px;
 }

 .ccmap2-map .ccma-area-map > div[aria-label] {
  min-height:360px!important;
 }

}
~~~~

### apps/web/src/pages/community/community-map-v3.css
~~~~css
.ccmap2 .ccmap2-layout {
 grid-template-columns:
  minmax(250px,29%) minmax(0,1fr);
 gap:12px;
}

.ccmap2 .ccmap2-map {
 padding:10px;
}

.ccmap2 .ccmap2-map-canvas {
 min-height:0;
}

.ccmap2 .ccmap2-map-heading h2 {
 font-size:16px;
}

.ccmap2 .ccma-discovery {
 display:grid;
 gap:10px;
 min-width:0;
}

.ccmap2 .ccma-search-row {
 display:flex;
 flex-wrap:wrap;
 gap:6px;
}

.ccmap2 .ccma-search-row input {
 width:100%;
 min-width:0;
}

.ccmap2 .ccma-section-head {
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:6px;
 flex-wrap:wrap;
}

.ccmap2 .ccma-section-head h2 {
 font-size:15px;
 line-height:1.4;
 margin:0;
}

.ccmap2 .ccma-refresh {
 font-size:12px;
}

.ccmap2 .ccma-empty {
 display:grid;
 justify-items:center;
 text-align:center;
 gap:8px;
 padding:22px 12px;
}

.ccmap2 .ccma-empty svg {
 width:42px!important;
 height:42px!important;
 color:#779c87;
}

.ccmap2 .ccma-empty h3 {
 font-size:14px;
 margin:0;
}

.ccmap2 .ccma-empty p {
 font-size:12px;
 line-height:1.5;
 margin:0;
}

.ccmap2 .ccma-discovery-grid {
 display:grid;
 grid-template-columns:minmax(0,1fr);
 gap:8px;
}

.ccmap2 .ccma-discovery-card {
 min-width:0;
 overflow-wrap:anywhere;
}

.ccmap3-national {
 display:grid;
 gap:8px;
 min-width:0;
 padding:8px;
}

.ccmap3-toolbar {
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 padding:4px;
}

.ccmap3-toolbar > div {
 display:grid;
 gap:4px;
}

.ccmap3-toolbar strong {
 font-size:13px;
}

.ccmap3-toolbar small {
 font-size:11px;
 opacity:.75;
}

.ccmap3-toolbar button {
 background:#fff;
 color:#16654c;
 border:1px solid #ccded3;
 border-radius:8px;
 padding:8px 12px;
 font:inherit;
 font-size:12px;
 cursor:pointer;
}

.ccmap3-canvas {
 width:100%;
 min-width:0;
 height:clamp(420px,68vh,800px);
 border-radius:9px;
 overflow:hidden;
}

.ccmap3-placeholder {
 display:grid;
 align-content:center;
 justify-items:center;
 text-align:center;
 gap:12px;
 min-height:360px;
 padding:16px;
 background:#edf4ee;
 border-radius:9px;
 color:#254f3a;
}

.ccmap3-placeholder p {
 margin:0;
 font-size:13px;
}

.ccmap3-pin {
 display:grid;
 place-items:center;
 width:32px;
 height:32px;
 box-sizing:border-box;
 border-radius:50%;
 background:#166c50;
 color:#fff;
 border:2px solid #fff;
 box-shadow:0 2px 6px #0003;
 font-size:10px;
 font-weight:750;
 cursor:pointer;
}

.ccmap3-pin[data-selected=true] {
 background:#de762a;
 width:38px;
 height:38px;
}

.ccmap3-attribution {
 padding:2px 4px;
 font-size:10px;
 line-height:1.5;
}

.ccmap3-attribution a {
 margin-left:5px;
}

@media(max-width:900px){

 .ccmap2 .ccmap2-layout {
  grid-template-columns:minmax(0,1fr);
 }

 .ccmap3-canvas {
  height:420px;
 }

}
/* MAP04A1 - My Location */

.ccmap4-location-toolbar {
 display:flex;
 align-items:center;
 justify-content:flex-end;
 flex-wrap:wrap;
 gap:8px;
 padding:2px 4px;
}

.ccmap4-locate,
.ccmap4-clear-location {
 display:inline-flex;
 align-items:center;
 justify-content:center;
 gap:7px;
 min-height:36px;
 padding:8px 12px;
 background:#fff;
 color:#166c50;
 border:1px solid #d0dfd6;
 border-radius:8px;
 font:inherit;
 font-size:12px;
 font-weight:600;
 cursor:pointer;
}

.ccmap4-locate:hover,
.ccmap4-clear-location:hover {
 background:#edf5ef;
 border-color:#16805b;
}

.ccmap4-locate:disabled {
 cursor:wait;
 opacity:.6;
}

.ccmap4-location-notice {
 margin:0;
 padding:8px 10px;
 background:#edf5ff;
 color:#245391;
 border-radius:7px;
 font-size:12px;
 line-height:1.5;
}

.ccmap3-my-location-pin {
 display:block;
 width:20px;
 height:20px;
 box-sizing:border-box;
 background:#4285f4;
 border:3px solid #fff;
 border-radius:50%;
 box-shadow:
  0 0 0 9px #4285f433,
  0 2px 7px #0003;
}

~~~~

### apps/web/src/pages/community/community-map-v4.css
~~~~css
.ccmap4-statistics {
 display:grid;
 gap:10px;
 background:var(--color-surface,#fff);
 border:1px solid #dce5df;
 border-radius:12px;
 padding:12px 14px;
 min-width:0;
}

.ccmap4-statistics-top {
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 justify-content:space-between;
 gap:10px;
}

.ccmap4-statistics-top > div {
 display:grid;
 gap:4px;
}

.ccmap4-statistics-top strong {
 font-size:15px;
}

.ccmap4-statistics-top small,
.ccmap4-statistics-note {
 font-size:11px;
 opacity:.75;
 line-height:1.5;
}

.ccmap4-refresh {
 border:1px solid #d5e2d9;
 background:transparent;
 color:#166c50;
 border-radius:7px;
 padding:8px 12px;
 cursor:pointer;
 font:inherit;
 font-size:12px;
}

.ccmap4-refresh:disabled {
 cursor:wait;
 opacity:.5;
}

.ccmap4-statistics-grid {
 display:grid;
 grid-template-columns:
  repeat(auto-fit,minmax(min(100%,135px),1fr));
 gap:8px;
}

.ccmap4-statistic {
 display:grid;
 gap:4px;
 padding:10px 12px;
 border:1px solid #e0e9e3;
 border-radius:9px;
 border-left:3px solid #16865e;
 min-width:0;
}

.ccmap4-statistic span {
 font-size:12px;
}

.ccmap4-statistic strong {
 font-size:23px;
 line-height:1.2;
}

.ccmap4-statistic small {
 font-size:10px;
 opacity:.7;
}

.ccmap4-statistic[data-kind=support] {
 border-left-color:#e98232;
}

.ccmap4-statistic[data-kind=volunteer] {
 border-left-color:#3972c6;
}

.ccmap3-pin[data-count-kind] {
 width:40px;
 height:40px;
 font-size:13px;
 font-weight:750;
}

.ccmap3-pin[data-count-kind=all] {
 background:#166c50;
}

.ccmap3-pin[data-count-kind=support] {
 background:#c76c23;
}

.ccmap3-pin[data-count-kind=resource] {
 background:#16865e;
}

.ccmap3-pin[data-count-kind=volunteer] {
 background:#3972c6;
}

.ccmap3-pin[data-count-kind][data-selected=true] {
 width:46px;
 height:46px;
 outline:3px solid #1f293755;
 outline-offset:2px;
}
~~~~

### apps/web/src/pages/community/community-map-v5.1.css
~~~~css
/* COMMUNITY CONNECT V1.2 - MAP05.1 */

/* Only the map workspace uses the expanded layout. */

.ccma-shell.ccma-map-shell {
 width:100%;
 max-width:none!important;
 margin-inline:0;
 padding:0 8px 18px;
 box-sizing:border-box;
}

div:has(> .ccma-map-shell),
section:has(> .ccma-map-shell),
main:has(> .ccma-map-shell) {
 width:100%;
 max-width:none!important;
 min-width:0;
 box-sizing:border-box;
}

.ccma-map-shell .ccmap2 {
 width:100%;
 max-width:none!important;
 display:grid;
 gap:12px;
 min-width:0;
}

.ccma-map-shell .ccmap2-header {
 padding:8px 2px;
 gap:12px;
}

.ccma-map-shell .ccmap2-header h1 {
 font-size:clamp(22px,2vw,28px);
 margin:3px 0;
 letter-spacing:-.025em;
}

.ccma-map-shell .ccmap2-header p {
 font-size:13px;
 margin:5px 0;
}

.ccma-map-shell .ccmap2-tabs {
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 gap:7px;
}

.ccma-map-shell .ccmap2-tabs button {
 min-height:36px;
 padding:8px 15px;
 border-radius:999px;
 font-size:12px;
}

/* Main two-column workspace. */

.ccma-map-shell .ccmap2-layout {
 display:grid;
 grid-template-columns:
  minmax(250px,26%) minmax(0,1fr);
 gap:12px;
 align-items:start;
 min-width:0;
}

.ccma-map-shell .ccmap2-sidebar {
 display:grid;
 gap:10px;
 min-width:0;
}

.ccma-map-shell .ccmap2-area-picker {
 padding:12px;
 border-radius:11px;
 gap:9px;
}

.ccma-map-shell .ccmap2-area-picker h2 {
 font-size:14px;
 margin:0 0 4px;
}

.ccma-map-shell .ccmap2-area-picker label {
 font-size:12px;
}

.ccma-map-shell .ccmap2-area-picker input,
.ccma-map-shell .ccmap2-area-picker select {
 min-height:36px;
 font-size:12px;
}

.ccma-map-shell .ccmap5-filters form {
 gap:9px;
}

/* Compact statistics. */

.ccma-map-shell .ccmap4-statistics {
 padding:10px 12px;
 gap:8px;
}

.ccma-map-shell .ccmap4-statistics-top {
 gap:6px;
}

.ccma-map-shell .ccmap4-statistics-top strong {
 font-size:13px;
}

.ccma-map-shell .ccmap4-statistics-grid {
 grid-template-columns:
  repeat(auto-fit,minmax(min(100%,120px),1fr));
 gap:6px;
}

.ccma-map-shell .ccmap4-statistic {
 display:grid;
 grid-template-columns:minmax(0,1fr) auto;
 align-items:center;
 padding:8px 10px;
 gap:3px 8px;
}

.ccma-map-shell .ccmap4-statistic strong {
 font-size:20px;
}

.ccma-map-shell .ccmap4-statistic small {
 grid-column:1/-1;
 font-size:10px;
}

.ccma-map-shell .ccmap4-statistics-note {
 font-size:10px;
}

/* Compact result cards. */

.ccma-map-shell .ccmap2-results {
 padding:12px;
 min-width:0;
 max-height:58vh;
 overflow:auto;
 scrollbar-width:thin;
 overscroll-behavior:contain;
}

.ccma-map-shell .ccmap2-result-heading {
 display:grid;
 gap:4px;
 padding-bottom:8px;
}

.ccma-map-shell .ccmap2-result {
 display:flex;
 align-items:flex-start;
 gap:10px;
 padding:12px 0;
 border-bottom:1px solid #e3eae5;
 min-width:0;
}

.ccma-map-shell .ccmap2-result-body {
 display:grid;
 flex:1;
 gap:5px;
 min-width:0;
 overflow-wrap:anywhere;
}

.ccma-map-shell .ccmap2-result-body h3 {
 font-size:14px;
 line-height:1.4;
 margin:0;
}

.ccma-map-shell .ccmap2-result-body small {
 font-size:11px;
}

.ccma-map-shell .ccmap2-result-icon {
 width:36px;
 height:36px;
 flex:0 0 36px;
 border-radius:9px;
 display:grid;
 place-items:center;
}

.ccma-map-shell .ccmap2-result-icon svg {
 width:21px;
 height:21px;
}

.ccma-map-shell .ccmap2-detail {
 font-size:12px;
}

/* Larger map canvas. */

.ccma-map-shell .ccmap2-map {
 padding:10px;
 min-width:0;
 border-radius:12px;
}

.ccma-map-shell .ccmap2-map-heading {
 padding:2px 4px 10px;
}

.ccma-map-shell .ccmap2-map-heading h2 {
 font-size:16px;
 margin:3px 0;
}

.ccma-map-shell .ccmap3-national {
 padding:5px;
 gap:7px;
}

.ccma-map-shell .ccmap3-canvas {
 height:clamp(480px,74vh,1050px);
 width:100%;
 border-radius:9px;
}

.ccmap51-map-stage {
 position:relative;
 min-width:0;
 isolation:isolate;
}

/* Location button overlays the canvas. */

.ccmap51-map-stage .ccmap4-location-toolbar {
 position:absolute;
 z-index:2;
 top:52px;
 right:10px;
 display:flex;
 align-items:flex-end;
 flex-direction:column;
 gap:5px;
 padding:0;
 max-width:calc(100% - 20px);
}

.ccmap51-map-stage .ccmap4-locate,
.ccmap51-map-stage .ccmap4-clear-location {
 background:#fff;
 color:#166c50;
 border:1px solid #dbe5de;
 box-shadow:0 2px 8px #0002;
 min-height:38px;
 border-radius:8px;
}

/* Inactive markers remain selectable. */

.ccma-map-shell .ccmap3-pin:not([data-count-kind]) {
 background:#889b91;
 color:#fff;
 width:23px;
 height:23px;
 font-size:8px;
 font-weight:650;
 border-width:1.5px;
 box-shadow:0 1px 3px #0002;
}

.ccma-map-shell .ccmap3-pin:not([data-count-kind])[data-selected=true] {
 background:#de762a;
 width:32px;
 height:32px;
 font-size:10px;
}

.ccma-map-shell .ccmap3-pin[data-count-kind] {
 width:38px;
 height:38px;
 font-size:13px;
 font-weight:750;
}

.ccma-map-shell .ccmap3-pin[data-count-kind][data-selected=true] {
 width:44px;
 height:44px;
}

/* Marker display options. */

.ccmap51-marker-option {
 display:flex;
 align-items:center;
 gap:7px;
 font-size:12px;
 cursor:pointer;
 padding:3px 4px;
}

.ccmap51-marker-option input {
 accent-color:#166c50;
 width:15px;
 height:15px;
 flex:none;
}

.ccmap51-marker-note {
 font-size:10px;
 opacity:.75;
 padding:0 4px;
 line-height:1.5;
}

.ccma-map-shell .ccmap3-attribution {
 font-size:10px;
 line-height:1.4;
}

/* Medium screens. */

@media(min-width:1000px) {

 .ccma-map-shell .ccmap2-layout {
  grid-template-columns:
   minmax(280px,25%) minmax(0,1fr);
 }

}

/* Small screens: map first, filters below. */

@media(max-width:760px) {

 .ccma-shell.ccma-map-shell {
  padding-inline:0;
 }

 .ccma-map-shell .ccmap2-layout {
  grid-template-columns:minmax(0,1fr);
 }

 .ccma-map-shell .ccmap2-map {
  grid-row:1;
 }

 .ccma-map-shell .ccmap3-canvas {
  height:clamp(380px,60vh,540px);
 }

 .ccma-map-shell .ccmap2-results {
  max-height:none;
  overflow:visible;
 }

 .ccma-map-shell .ccmap4-statistic {
  padding:7px;
 }

 .ccmap51-map-stage .ccmap4-location-toolbar {
  right:8px;
  top:48px;
 }

 .ccma-map-shell .ccmap2-header {
  flex-wrap:wrap;
 }

}
~~~~

### apps/web/src/pages/community/community-map-v5.css
~~~~css
.ccmap5-filters form {
 display:grid;
 gap:11px;
}

.ccmap5-filters select,
.ccmap5-filters input {
 width:100%;
 min-width:0;
}

.ccmap5-filter-actions {
 display:flex;
 flex-wrap:wrap;
 gap:7px;
}

.ccmap5-filter-actions button {
 flex:1;
 min-height:36px;
 font-size:12px;
}

.ccmap5-results .ccmap2-empty {
 display:grid;
 justify-items:center;
 gap:8px;
 padding:18px 10px;
 border:0;
}

.ccmap5-results .ccmap2-empty > span {
 font-size:38px;
 line-height:1.2;
 color:#799d88;
}

.ccmap5-results .ccmap2-empty p {
 font-size:12px;
 line-height:1.5;
 margin:0;
}

.ccmap5-note {
 font-size:11px;
 color:inherit;
 opacity:.75;
 line-height:1.6;
}

.ccmap5-independent-list {
 display:grid;
 gap:10px;
 border-top:1px solid #dce5df;
 padding-top:12px;
}

.ccmap5-independent-list > small {
 font-size:11px;
 opacity:.75;
}

.ccmap5-results .ccmap2-result {
 padding:12px 0;
}

.ccmap5-results .ccmap2-result-body h3 {
 font-size:14px;
}

.ccmap5-results .ccmap2-result-heading {
 padding-bottom:3px;
}
~~~~

### apps/web/src/pages/community/location-directory.css
~~~~css
.ccld-directory,
.ccld-detail,
.ccld-map-summary {
 display:grid;
 gap:12px;
 background:#fff;
 color:#233b30;
 border:1px solid #dce7df;
 border-radius:12px;
 padding:12px;
 min-width:0;
}

.ccld-directory header,
.ccld-detail header,
.ccld-directory footer {
 display:flex;
 justify-content:space-between;
 align-items:center;
 flex-wrap:wrap;
 gap:8px;
}

.ccld-directory h2 {
 margin:0;
 font-size:16px;
}

.ccld-card h3,
.ccld-detail h3,
.ccld-map-summary h3 {
 margin:3px 0;
 font-size:15px;
 line-height:1.45;
 overflow-wrap:anywhere;
}

.ccld-directory form,
.ccld-directory label,
.ccld-report form {
 display:grid;
 gap:7px;
}

.ccld-directory label {
 font-size:12px;
 font-weight:600;
}

.ccld-directory input,
.ccld-directory select {
 width:100%;
 box-sizing:border-box;
 min-height:37px;
 padding:8px 10px;
 border:1px solid #ceddd3;
 border-radius:7px;
 background:#fff;
 color:#233b30;
 font:inherit;
}

.ccld-list {
 display:grid;
 gap:8px;
 max-height:55vh;
 overflow:auto;
 overscroll-behavior:contain;
}

.ccld-card {
 display:grid;
 gap:7px;
 border:1px solid #e1e9e3;
 border-radius:10px;
 padding:12px;
 background:#fff;
 min-width:0;
}

.ccld-card[data-selected=true] {
 border-color:#16805b;
 box-shadow:0 0 0 1px #16805b;
 background:#f7fbf8;
}

.ccld-category {
 font-size:11px;
 font-weight:600;
 color:#52695b;
}

.ccld-verified {
 color:#16805b;
 font-size:11px;
 font-weight:700;
}

.ccld-card p,
.ccld-directory p,
.ccld-detail p {
 margin:0;
 font-size:13px;
 line-height:1.5;
}

.ccld-directory small,
.ccld-card small,
.ccld-map-summary small {
 color:#667970;
 font-size:11px;
 line-height:1.5;
}

.ccld-button {
 display:inline-flex;
 justify-content:center;
 align-items:center;
 border:1px solid #d1dfd5;
 border-radius:7px;
 padding:8px 11px;
 min-height:34px;
 font:inherit;
 font-size:12px;
 font-weight:600;
 background:#fff;
 color:#166c50;
 cursor:pointer;
}

.ccld-button:hover {
 background:#eef7f1;
}

.ccld-button:disabled {
 opacity:.5;
 cursor:not-allowed;
}

.ccld-primary {
 background:#166c50;
 border-color:#166c50;
 color:#fff;
}

.ccld-primary:hover {
 background:#11583f;
}

.ccld-close {
 border:0;
 background:transparent;
 cursor:pointer;
 font-size:23px;
 color:#53695d;
}

.ccld-detail {
 background:#f4faf6;
 border-color:#9ac8b0;
}

.ccld-information {
 margin:0;
 display:grid;
 gap:4px;
}

.ccld-information dt {
 font-size:11px;
 color:#64796d;
}

.ccld-information dd {
 margin:0 0 5px;
 font-size:12px;
 font-weight:600;
 overflow-wrap:anywhere;
}

.ccld-report {
 border-top:1px solid #dce7df;
 padding-top:9px;
}

.ccld-report summary {
 cursor:pointer;
 font-size:12px;
 color:#a63e3e;
}

.ccld-report form {
 margin-top:8px;
}

.ccld-note {
 font-size:11px;
 color:#64796d;
 line-height:1.5;
}

.ccld-empty {
 padding:14px 8px;
 text-align:center;
 background:#f4f7f5;
 border-radius:8px;
 font-size:13px;
}

.ccld-success {
 color:#166c50;
 background:#eaf6ee;
 padding:8px;
 border-radius:7px;
}

/* Map information card. */

.ccmap2-map-canvas {
 position:relative;
}

.ccld-map-summary {
 position:absolute;
 z-index:3;
 left:18px;
 bottom:85px;
 width:min(290px,calc(100% - 85px));
 max-height:48%;
 box-sizing:border-box;
 overflow:auto;
 box-shadow:0 5px 22px #183b292b;
}

.ccld-map-summary header {
 display:grid;
 gap:4px;
 padding-bottom:6px;
 border-bottom:1px solid #e3eae5;
}

.ccld-map-summary header strong {
 font-size:14px;
}

.ccld-map-results {
 display:grid;
 gap:6px;
}

.ccld-map-results button {
 text-align:left;
 display:grid;
 gap:4px;
 padding:9px;
 background:#f5f8f6;
 border:1px solid #e0e9e3;
 border-radius:8px;
 cursor:pointer;
 color:#233b30;
}

.ccld-map-results button:hover {
 border-color:#16805b;
}

.ccld-map-results strong {
 font-size:13px;
}

.ccld-map-results span {
 font-size:10px;
 color:#16805b;
}

/* Labels on active area markers. */

.ccmap3-pin[data-count-kind],
.ccmap3-pin[data-selected=true] {
 position:relative;
 overflow:visible!important;
}

.ccmap3-pin[data-count-kind]::after,
.ccmap3-pin[data-selected=true]::after {
 content:attr(data-map-label);
 position:absolute;
 top:50%;
 left:calc(100% + 5px);
 transform:translateY(-50%);
 max-width:180px;
 width:max-content;
 padding:6px 8px;
 border:1px solid #cfded3;
 border-radius:6px;
 background:#fff;
 color:#254e39;
 font:600 11px/1.3 Arial,sans-serif;
 text-align:left;
 white-space:nowrap;
 overflow:hidden;
 text-overflow:ellipsis;
 box-shadow:0 2px 6px #0002;
 pointer-events:none;
}

@media(max-width:760px){

 .ccld-map-summary {
  position:relative;
  left:auto;
  bottom:auto;
  width:auto;
  max-height:300px;
  margin:8px;
  box-shadow:none;
 }

 .ccld-list {
  max-height:none;
 }

 .ccmap3-pin[data-count-kind]::after {
  max-width:100px;
  font-size:9px;
 }

}

/* MAP071 - Community activity information */

.ccmap7-summary {
 width:min(340px,calc(100% - 85px));
 gap:9px;
 max-height:65%;
 padding:12px;
 border-radius:12px;
 background:#fff;
}

.ccmap7-summary header {
 display:grid;
 gap:4px;
}

.ccmap7-summary header h3 {
 font-size:18px;
 margin:2px 0;
}

.ccmap7-eyebrow {
 color:#166c50;
 font-size:10px;
 font-weight:700;
 letter-spacing:.07em;
}

.ccmap7-breakdown {
 display:flex;
 flex-wrap:wrap;
 gap:5px;
}

.ccmap7-breakdown span {
 background:#f0f5f2;
 color:#355747;
 padding:5px 8px;
 font-size:10px;
 font-weight:600;
 border-radius:6px;
}

.ccmap7-breakdown [data-kind=support] {
 background:#fff3e4;
 color:#a96b21;
}

.ccmap7-breakdown [data-kind=resource] {
 background:#e8f5ed;
 color:#166c50;
}

.ccmap7-breakdown [data-kind=volunteer] {
 background:#eaf2fc;
 color:#356eae;
}

.ccmap7-items {
 display:grid;
 gap:7px;
}

.ccmap7-item {
 display:flex;
 align-items:center;
 gap:9px;
 padding:9px;
 border:1px solid #e0e8e2;
 border-radius:9px;
 color:#20382b;
 text-decoration:none;
 background:#fff;
 transition:border-color .15s;
}

.ccmap7-item:hover {
 border-color:#16805b;
 background:#f6faf7;
}

.ccmap7-icon {
 width:38px;
 height:38px;
 flex:0 0 38px;
 display:grid;
 place-items:center;
 border-radius:8px;
 color:#166c50;
 background:#eaf5ee;
}

.ccmap7-icon svg {
 width:21px;
 height:21px;
}

.ccmap7-item[data-kind=support] .ccmap7-icon {
 background:#fff0de;
 color:#c0802c;
}

.ccmap7-item[data-kind=volunteer] .ccmap7-icon {
 background:#eaf2fc;
 color:#3677bc;
}

.ccmap7-content {
 min-width:0;
 flex:1;
 display:grid;
 gap:4px;
}

.ccmap7-content strong {
 font-size:12px;
 line-height:1.45;
 overflow-wrap:anywhere;
}

.ccmap7-content .ccmap7-kind {
 color:#64796d;
 font-size:10px;
}

.ccmap7-status {
 color:#166c50;
 font-size:10px;
 font-weight:600;
}

.ccmap7-arrow {
 color:#687d70;
 font-size:20px;
}

.ccmap7-note {
 font-size:11px;
 color:#63766c;
 line-height:1.5;
 margin:0;
}

.ccmap7-summary footer {
 padding-top:8px;
 border-top:1px solid #e1e9e3;
}

.ccmap7-summary footer a {
 color:#166c50;
 font-size:12px;
 font-weight:600;
 text-decoration:none;
}

@media(max-width:760px){

 .ccmap7-summary {
  position:relative;
  width:auto;
  max-height:340px;
  left:auto;
  bottom:auto;
  margin:8px;
 }

}


/* MAP072 - Support cards */

.ccmap72-card {
 display:grid;
 gap:10px;
 min-width:0;
 background:#fff;
 color:#233b30;
 border:1px solid #dce7df;
 border-radius:12px;
 padding:13px;
 margin-bottom:6px;
}

.ccmap72-heading,
.ccmap72-meta,
.ccmap72-actions {
 display:flex;
 align-items:center;
 flex-wrap:wrap;
 gap:8px;
}

.ccmap72-heading {
 justify-content:space-between;
}

.ccmap72-type {
 color:#a96b21;
 background:#fff2df;
 font-size:11px;
 font-weight:700;
 padding:4px 8px;
 border-radius:6px;
}

.ccmap72-priority {
 font-size:11px;
 color:#a96b21;
}

.ccmap72-card h3 {
 margin:0;
 font-size:15px;
 line-height:1.45;
 overflow-wrap:anywhere;
}

.ccmap72-card h3 a {
 color:inherit;
 text-decoration:none;
}

.ccmap72-card h3 a:hover {
 color:#166c50;
}

.ccmap72-meta {
 font-size:11px;
 color:#667970;
}

.ccmap72-description {
 margin:0;
 font-size:12px;
 line-height:1.65;
 overflow-wrap:anywhere;
 white-space:pre-wrap;
}

.ccmap72-status {
 padding:7px 9px;
 border-radius:7px;
 font-size:11px;
 font-weight:600;
 background:#eaf5ee;
 color:#166c50;
}

.ccmap72-status[data-state=OPEN] {
 color:#a96b21;
 background:#fff3e4;
}

.ccmap72-status[data-state=UNKNOWN],
.ccmap72-status[data-state=CANCELLED],
.ccmap72-status[data-state=REJECTED] {
 color:#64748b;
 background:#f1f3f5;
}

.ccmap72-progress {
 display:grid;
 gap:8px;
 min-width:0;
 padding:9px;
 background:#f6f9f7;
 border:1px solid #e1e9e3;
 border-radius:8px;
}

.ccmap72-progress > strong {
 font-size:12px;
}

.ccmap72-progress .aidv7-progress {
 margin:0;
 min-width:0;
}

.ccmap72-progress .aidv7-progress-values {
 flex-wrap:wrap;
 font-size:10px;
}

.ccmap72-media {
 min-width:0;
 max-width:100%;
 overflow:hidden;
 border-radius:8px;
}

.ccmap72-media img,
.ccmap72-media video {
 max-width:100%;
 max-height:220px;
 object-fit:contain;
}

.ccmap72-card small {
 color:#667970;
 font-size:11px;
 line-height:1.5;
}

.ccmap72-actions {
 padding-top:8px;
 border-top:1px solid #e4ece6;
}

.ccmap72-actions button,
.ccmap72-actions a {
 flex:1 1 105px;
 text-align:center;
 padding:8px;
 border:1px solid #d1dfd5;
 border-radius:7px;
 font:inherit;
 font-size:11px;
 font-weight:600;
 text-decoration:none;
 cursor:pointer;
}

.ccmap72-actions button {
 color:#166c50;
 background:#fff;
}

.ccmap72-actions a {
 color:#fff;
 background:#166c50;
 border-color:#166c50;
}

.ccmap72-card[data-compact=true] {
 padding:10px;
 gap:8px;
}

.ccmap72-card[data-compact=true] h3 {
 font-size:13px;
}

.ccmap72-card[data-compact=true] .ccmap72-description {
 font-size:11px;
}

@media(max-width:760px) {

 .ccmap72-actions button,
 .ccmap72-actions a {
  min-height:34px;
 }

}


/* MAP073 - Resource map card */

.ccmap73-card .ccmap72-type {
 background:#e8f5ed;
 color:#166c50;
}

.ccmap73-card .ccmap72-status[data-state=OPEN] {
 background:#e8f5ed;
 color:#166c50;
}

.ccmap73-package-label {
 color:#52695b;
 background:#f0f4f1;
 border-radius:5px;
 padding:4px 7px;
 font-size:10px;
 font-weight:600;
}

.ccmap73-condition {
 display:grid;
 gap:4px;
 background:#f4f7f5;
 padding:8px 10px;
 border-radius:7px;
}

.ccmap73-condition span {
 font-size:12px;
 line-height:1.5;
 overflow-wrap:anywhere;
}

.ccmap73-item {
 display:flex;
 align-items:flex-start;
 justify-content:space-between;
 gap:10px;
 padding:7px 0;
 border-bottom:1px solid #e0e9e3;
 font-size:11px;
}

.ccmap73-item:last-child {
 border-bottom:0;
}

.ccmap73-item strong {
 min-width:0;
 overflow-wrap:anywhere;
}

.ccmap73-item span {
 text-align:right;
 color:#166c50;
 font-weight:600;
}

.ccmap73-available {
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 justify-content:space-between;
 gap:6px;
 background:#eaf5ee;
 border-radius:7px;
 padding:8px;
}

.ccmap73-available strong {
 font-size:13px;
 color:#166c50;
}


/* MAP074 - Volunteer information card */

.ccmap74-card .ccmap72-type {
 background:#eaf2fc;
 color:#3677bc;
}

.ccmap74-capacity {
 display:grid;
 gap:9px;
 border:1px solid #dbe6f0;
 background:#f5f8fc;
 border-radius:9px;
 padding:10px;
 min-width:0;
}

.ccmap74-capacity > strong {
 font-size:12px;
}

.ccmap74-grid {
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:8px;
}

.ccmap74-grid > div {
 display:grid;
 gap:4px;
 padding:9px;
 border:1px solid #dce6ef;
 border-radius:8px;
 background:#fff;
 min-width:0;
}

.ccmap74-grid strong {
 font-size:18px;
 color:#3677bc;
 overflow-wrap:anywhere;
}

.ccmap74-grid > div:last-child strong {
 color:#166c50;
}

.ccmap74-progress {
 width:100%;
 height:8px;
 appearance:none;
 border:0;
 border-radius:20px;
 overflow:hidden;
 background:#dce5ee;
 accent-color:#3677bc;
}

.ccmap74-progress::-webkit-progress-bar {
 background:#dce5ee;
 border-radius:20px;
}

.ccmap74-progress::-webkit-progress-value {
 background:#3677bc;
 border-radius:20px;
}

.ccmap74-progress::-moz-progress-bar {
 background:#3677bc;
}

.ccmap74-time {
 display:grid;
 grid-template-columns:1fr 2fr;
 align-items:center;
 gap:8px;
 font-size:11px;
 margin:0;
 padding:9px;
 background:#f5f7f6;
 border-radius:8px;
}

.ccmap74-time dt {
 color:#667970;
}

.ccmap74-time dd {
 margin:0;
 font-weight:600;
 overflow-wrap:anywhere;
}

.ccmap74-card[data-compact=true] .ccmap74-grid strong {
 font-size:15px;
}


/* MAP075 - Organization and campaign cards */

.ccmap75-card[data-kind=organization]
.ccmap72-type {
 background:#f1eafa;
 color:#7855ad;
}

.ccmap75-card[data-kind=campaign]
.ccmap72-type {
 background:#fff3df;
 color:#a47529;
}

.ccmap75-card[data-kind=organization] {
 border-left:3px solid #8260ba;
}

.ccmap75-card[data-kind=campaign] {
 border-left:3px solid #b88235;
}

.ccmap75-card h3 {
 font-size:15px;
 line-height:1.45;
}

.ccmap75-summary {
 width:min(340px,calc(100% - 85px));
 max-height:65%;
 gap:8px;
}

.ccmap75-summary .ccmap75-card {
 margin:0;
 box-shadow:none;
}

.ccmap75-summary .ccmap72-description {
 font-size:11px;
}

.ccmap3-pin[data-count-kind=organization] {
 background:#8260ba!important;
 color:#fff;
}

.ccmap3-pin[data-count-kind=campaign] {
 background:#b88235!important;
 color:#fff;
}

.ccmap3-pin[data-count-kind=organization]::after {
 color:#7855ad;
}

.ccmap3-pin[data-count-kind=campaign]::after {
 color:#a47529;
}

@media(max-width:760px){

 .ccmap75-summary {
  position:relative;
  width:auto;
  max-height:340px;
  left:auto;
  bottom:auto;
  margin:8px;
 }

}


/* ========================================
   MAP077 - MAP UI
   Content-first community map
   ======================================== */

main.ccmap2 {
 --map-green:#146c50;
 --map-border:#dce6df;
 --map-muted:#65786d;

 width:100%;
 max-width:none;
 min-width:0;
}

/* 01. Desktop workspace */

main.ccmap2 .ccmap2-layout {
 display:grid;
 grid-template-columns:
  minmax(290px,350px) minmax(0,1fr);
 gap:14px;
 align-items:start;
 min-width:0;
}

main.ccmap2 .ccmap2-sidebar {
 display:flex;
 flex-direction:column;
 gap:10px;
 min-width:0;
 min-height:0;
 height:auto!important;
 max-height:calc(100dvh - 100px)!important;
 overflow-x:hidden!important;
 overflow-y:auto!important;
 padding-bottom:16px;
 padding-right:5px;
 overscroll-behavior:contain;
 scrollbar-width:thin;
 scrollbar-color:#b9c9bf transparent;
 align-self:start;
}

main.ccmap2 .ccmap2-sidebar > * {
 flex-shrink:0;
 min-width:0;
}

main.ccmap2 .ccmap2-results,
main.ccmap2 .ccmap5-results {
 height:auto!important;
 max-height:none!important;
 overflow:visible!important;
 min-width:0;
}

main.ccmap2 .ccmap2-sidebar .ccld-list {
 max-height:none;
 overflow:visible;
}

/* 02. Map workspace */

main.ccmap2 .ccmap2-map {
 position:sticky;
 top:76px;
 align-self:start;
 min-width:0;
 width:100%;
 box-sizing:border-box;
}

main.ccmap2 .ccmap2-map-canvas {
 position:relative;
 min-width:0;
 border-radius:12px;
}

main.ccmap2 .ccmap3-canvas {
 width:100%!important;
 height:clamp(360px,62dvh,720px)!important;
 min-height:0!important;
 border-radius:10px;
}

/* 03. Header and categories */

main.ccmap2 .ccmap2-header {
 padding:14px 16px;
 margin-bottom:10px;
}

main.ccmap2 .ccmap2-header h1 {
 font-size:24px;
 line-height:1.25;
 margin:4px 0;
}

main.ccmap2 .ccmap2-header p {
 font-size:13px;
 color:var(--map-muted);
}

main.ccmap2 .ccmap2-tabs {
 display:flex;
 flex-wrap:wrap;
 gap:7px;
 padding:8px;
}

main.ccmap2 .ccmap2-tabs button {
 border-radius:20px;
 padding:8px 14px;
 font-size:12px;
 font-weight:600;
 min-height:36px;
}

main.ccmap2 .ccmap2-tabs
button[aria-pressed=true] {
 color:#fff!important;
 background:var(--map-green)!important;
 border-color:var(--map-green)!important;
}

/* 04. Compact filters */

main.ccmap2 .ccmap2-area-picker {
 padding:12px;
 border:1px solid var(--map-border);
 border-radius:11px;
 background:#fff;
}

main.ccmap2 .ccmap2-area-picker h2 {
 margin:0 0 10px;
 font-size:15px;
}

main.ccmap2 .ccmap2-area-picker label {
 font-size:12px;
}

main.ccmap2 .ccmap2-area-picker input,
main.ccmap2 .ccmap2-area-picker select {
 width:100%;
 box-sizing:border-box;
 min-height:38px;
 border:1px solid #d4e0d7;
 border-radius:8px;
 font-size:12px;
}

main.ccmap2 .ccmap5-filter-actions {
 display:grid;
 grid-template-columns:1fr 1fr;
 gap:6px;
}

main.ccmap2 .ccmap5-filter-actions button {
 font-size:12px;
 min-height:36px;
 padding:7px 8px;
}

/* 05. Detailed sidebar cards */

main.ccmap2 .ccmap2-sidebar .ccmap72-card {
 margin:0 0 8px;
 padding:13px;
 gap:9px;
 border-radius:12px;
 box-shadow:0 2px 5px #183b2906;
}

main.ccmap2 .ccmap2-sidebar .ccmap72-card h3 {
 font-size:15px;
 line-height:1.45;
}

main.ccmap2 .ccmap72-description {
 font-size:13px;
 line-height:1.6;
}

main.ccmap2 .ccmap72-meta {
 font-size:11px;
}

/* 06. Compact map information panel */

main.ccmap2 .ccld-map-summary {
 position:absolute;
 left:14px;
 right:auto;
 bottom:96px;
 top:auto;
 z-index:4;

 width:min(300px,calc(100% - 84px));
 max-height:min(35dvh,300px);

 box-sizing:border-box;
 overflow:auto;
 overscroll-behavior:contain;
 scrollbar-width:thin;

 padding:10px;
 gap:7px;

 border:1px solid #d8e4dc;
 border-radius:12px;
 background:#fff;

 box-shadow:0 6px 24px #173b2924;
}

main.ccmap2 .ccld-map-summary header {
 gap:3px;
 padding-bottom:7px;
}

main.ccmap2 .ccld-map-summary header h3 {
 margin:2px 0;
 font-size:16px;
}

main.ccmap2 .ccld-map-summary
.ccmap72-card {
 margin:0;
 padding:9px;
 gap:6px;
 border-radius:9px;
 box-shadow:none;
}

main.ccmap2 .ccld-map-summary
.ccmap72-card h3 {
 font-size:14px;
}

main.ccmap2 .ccld-map-summary
.ccmap72-description {
 display:-webkit-box;
 -webkit-line-clamp:2;
 -webkit-box-orient:vertical;
 overflow:hidden;
 font-size:11px;
}

main.ccmap2 .ccld-map-summary
.ccmap72-status {
 padding:5px 7px;
 font-size:11px;
}

/*
 Full progress remains in the sidebar.
 Avoid duplicating long progress panels
 inside the map overlay.
*/

main.ccmap2 .ccmap7-summary
.ccmap72-progress,

main.ccmap2 .ccmap7-summary
.ccmap74-capacity,

main.ccmap2 .ccmap7-summary
.ccmap74-time,

main.ccmap2 .ccmap7-summary
.ccmap73-condition,

main.ccmap2 .ccmap7-summary
.ccmap72-media {
 display:none;
}

/* Expand media in the full sidebar card. */

main.ccmap2 .ccmap7-summary
.ccmap72-actions > button {
 display:none;
}

main.ccmap2 .ccld-map-summary
.ccmap72-actions {
 padding-top:5px;
}

main.ccmap2 .ccmap7-summary > footer {
 padding-top:5px;
}

/* 07. Fix invisible action button text */

main.ccmap2 .ccmap72-card
.ccmap72-actions > a,

main.ccmap2 .ccld-map-summary
.ccmap72-card .ccmap72-actions > a {
 display:flex;
 justify-content:center;
 align-items:center;

 background:#146c50!important;
 color:#ffffff!important;
 border:1px solid #146c50!important;

 min-height:35px;
 padding:8px 10px;
 border-radius:7px;

 font-size:12px;
 font-weight:600;
 text-decoration:none;
 line-height:1.4;
}

main.ccmap2 .ccmap72-card
.ccmap72-actions > a:hover {
 background:#0e513b!important;
 color:#fff!important;
}

main.ccmap2 .ccmap72-card
.ccmap72-actions > button {
 background:#fff;
 color:#146c50;
 min-height:35px;
 font-size:12px;
}

/* 08. Marker information */

main.ccmap2 .ccmap3-pin[data-count-kind]::after {
 max-width:155px;
 padding:5px 7px;
 font-size:10px;
 border-radius:6px;
 box-shadow:0 2px 7px #173b2920;
}

main.ccmap2 .ccmap3-pin[data-selected=true]::after,
main.ccmap2 .ccmap3-pin[data-count-kind]:hover::after {
 max-width:220px;
 font-size:11px;
 font-weight:700;
 border-color:#8cbca3;
}

/* 09. Compact statistics */

main.ccmap2 .ccmap4-statistics {
 padding:10px 13px;
 margin-bottom:12px;
}

main.ccmap2 .ccmap4-statistics-grid {
 gap:7px;
}

main.ccmap2 .ccmap4-statistic {
 padding:8px 10px;
 min-width:0;
}

main.ccmap2 .ccmap4-statistics-note {
 font-size:11px;
 line-height:1.5;
}

/* 10. Keyboard accessibility */

main.ccmap2 button:focus-visible,
main.ccmap2 a:focus-visible,
main.ccmap2 input:focus-visible,
main.ccmap2 select:focus-visible {
 outline:2px solid #29956e;
 outline-offset:2px;
}

/* 11. Large desktop */

@media(min-width:1600px) {

 main.ccmap2 .ccmap2-layout {
  grid-template-columns:
   minmax(320px,390px) minmax(0,1fr);
 }

 main.ccmap2 .ccld-map-summary {
  width:310px;
 }

}

/* 12. Tablet and mobile */

@media(max-width:1000px) {

 main.ccmap2 .ccmap2-layout {
  grid-template-columns:
   minmax(250px,290px) minmax(0,1fr);
  gap:10px;
 }

 main.ccmap2 .ccmap2-map {
  top:70px;
 }

}

@media(max-width:760px) {

 main.ccmap2 .ccmap2-layout {
  grid-template-columns:minmax(0,1fr);
 }

 main.ccmap2 .ccmap2-sidebar {
  max-height:46dvh!important;
  padding:2px 3px 10px;
 }

 main.ccmap2 .ccmap2-map {
  position:relative;
  top:auto;
 }

 main.ccmap2 .ccmap3-canvas {
  height:clamp(320px,52dvh,500px)!important;
 }

 main.ccmap2 .ccld-map-summary {
  position:relative;
  inset:auto;
  width:auto;
  max-height:260px;
  margin:8px 0;
  box-shadow:none;
 }

 main.ccmap2 .ccmap2-header h1 {
  font-size:20px;
 }

 main.ccmap2 .ccmap2-tabs button {
  padding:7px 10px;
  font-size:11px;
 }

 main.ccmap2 .ccmap3-pin[data-count-kind]::after {
  max-width:100px;
  font-size:9px;
 }

 main.ccmap2 .ccmap72-actions > a,
 main.ccmap2 .ccmap72-actions > button {
  min-height:40px;
 }

}

@media(prefers-reduced-motion:reduce) {

 main.ccmap2 .ccmap72-card,
 main.ccmap2 .ccmap2-tabs button {
  transition:none;
 }

}

~~~~

### apps/web/src/pages/community/AidAreaMap.tsx
~~~~tsx
import {useState} from 'react';
export function areaMapUrls(area:string,enabled:unknown,key:unknown){
 const label=area.trim();
 if(!label||label.length>200)return null;
 const query=label+', Việt Nam';
 const external=new URL('https://www.google.com/maps/search/');
 external.search=new URLSearchParams({api:'1',query}).toString();
 const embed=enabled==='true'&&typeof key==='string'&&/^[A-Za-z0-9_-]{20,100}$/.test(key)?new URL('https://www.google.com/maps/embed/v1/place'):null;
 if(embed&&typeof key==='string')embed.search=new URLSearchParams({key,q:query,language:'vi',zoom:'9'}).toString();
 return {external:external.toString(),embed:embed?.toString()??null};
}
export function AidAreaMap({area}:{area:string}){
 const [open,setOpen]=useState(false);
 const urls=areaMapUrls(area,import.meta.env.VITE_GOOGLE_MAPS_RUNTIME_ENABLED,import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
 if(!urls)return null;
 return <div className="ccma-area-map"><div className="ccma-map-head"><div><strong>Bản đồ khu vực</strong><small>{area}</small></div>{urls.embed&&<button type="button" className="ccw-button ccw-outline" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Đóng bản đồ':'Xem bản đồ'}</button>}<a href={urls.external} target="_blank" rel="noopener noreferrer">Mở Google Maps ↗</a></div>
 {open&&urls.embed&&<iframe title={'Google Maps khu vực '+area} src={urls.embed} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin" allow="geolocation 'none'; camera 'none'; microphone 'none'" allowFullScreen/>}
 <small className="ccw-muted">Chỉ hiển thị tên khu vực hành chính. Google nhận tên khu vực khi bạn mở bản đồ; không gửi địa chỉ nhà, nội dung hồ sơ hoặc GPS. {urls.embed?'':'Chưa cấu hình bản đồ nhúng; vẫn có thể mở Google Maps ở tab riêng.'}</small></div>;
}

~~~~

### apps/backend/src/routes/mutual-aid-directory.routes.ts
~~~~ts
import {volunteerProductionEnabled} from '../modules/volunteers/production.config.js';
import {mountLocationReports} from '../modules/locations/location-report.routes.js';
import {mountLocationPublication} from '../modules/locations/location-publication.routes.js';
import {mountLocationVerification} from '../modules/locations/location-verification.routes.js';
import {mountLocationModeration} from '../modules/locations/location-moderation.routes.js';
import {mountLocationSuggestions} from '../modules/locations/location-suggestion.routes.js';
import {
 locationCategoriesEnabled,
 publicLocationDirectoryEnabled,
 listLocationCategories
} from '../modules/locations/location-foundation.service.js';

import {aidReportsEnabled} from './mutual-aid-report.routes.js';
import {directPublishEnabled} from '../modules/support/direct-publish.policy.js';
import {getPrismaClient} from '../config/prisma.js';
import {createCommunityRouter} from '../modules/community/community-router.js';
import {communityReadMiddleware} from '../middlewares/community-http.middleware.js';
import {action} from '../modules/resources/controller.js';
import {resourceDirectPublishEnabled,resourceMultiItemConfigured} from '../modules/resources/policy.js';
import {resourceItemsTableExists} from '../modules/resources/repository.js';

export const mutualAidDirectoryRouter=createCommunityRouter(router=>{

 mountLocationSuggestions(router);
 mountLocationModeration(router);
 mountLocationVerification(router);
 mountLocationPublication(router);
 mountLocationReports(router);

 if(publicLocationDirectoryEnabled()){

  router.get(
   '/location-categories',
   ...communityReadMiddleware('read','optional'),
   action(async()=>listLocationCategories())
  );

 }
 router.get('/mutual-aid/availability',...communityReadMiddleware('read','optional'),action(async()=>{
  const nonProduction=process.env.NODE_ENV!=='production';
  const developmentOrTest=['development','test'].includes(process.env.NODE_ENV??'development');
  const support=process.env.SUPPORT_MANAGEMENT_ENABLED==='true';
  // PROD-02.9A
  const resource =
    process.env.RESOURCE_MANAGEMENT_ENABLED === "true" &&
    (
      nonProduction ||
      (
        process.env.PROD_RESOURCE_READ_ENABLED === "true" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true"
      )
    );
  const resourceDirectPublish=resource&&resourceDirectPublishEnabled();
  const resourceWrite=resource&&(nonProduction||resourceDirectPublish);
  const resourceMultiItem=resourceWrite&&resourceMultiItemConfigured()&&await resourceItemsTableExists(getPrismaClient());
  return {support,publicLocationCategories:publicLocationDirectoryEnabled(),locationCommunityWrite:locationCategoriesEnabled(),wholePackageForNewPosts:process.env.MUTUAL_AID_WHOLE_PACKAGE_ENABLED==='true',resourceMultiItem,publicOrganizations:process.env.ORGANIZATION_PUBLIC_DIRECTORY_ENABLED==='true',aidReports:aidReportsEnabled(),supportDirectPublish:support&&directPublishEnabled(),
   resource,resourceWrite,resourceDirectPublish,
   volunteer:(process.env.NODE_ENV === 'production' ? volunteerProductionEnabled() : (developmentOrTest&&process.env.VOLUNTEER_MANAGEMENT_ENABLED==='true')),
   handover:developmentOrTest&&process.env.HANDOVER_MANAGEMENT_ENABLED==='true'};
 }));
 // PROD-02.11B
 router.get(
  '/mutual-aid/areas',

  (_req, res, next) => {

   res.setHeader(
    'Cache-Control',
    'private, no-store'
   );

   res.vary('Authorization');

   next();
  },

  ...communityReadMiddleware('read','optional'),

  action(async()=>{
  const rows=await getPrismaClient().administrative_areas.findMany({where:{is_active:true},
   select:{id:true,name:true},orderBy:{id:'asc'},take:500});
  const publicRows = process.env.NODE_ENV === 'production'
   ? rows.filter(row => !/\bDEV\b/i.test(row.name))
   : rows;

  return publicRows.map(row => ({
   id: String(row.id),
   name: row.name
  }));
 }));
});

~~~~

## Route and schema references
### apps/backend/src/modules/organizations/public-directory.routes.ts
- 795: `const root='/public/organizations';`
- 3415: `router.get('/public/campaigns',...read,action(async req=>{`
- 3432: `'/public/campaigns/:campaignId/images',`
- 3475: `'/public/campaigns/:campaignId/images/:slot',`
- 3542: `router.get('/public/campaigns/:campaignId',...read,action(async req=>{`
### apps/backend/src/modules/locations/location-fixture.http.ts
- 9: `{op:'list',method:'GET',path:'/locations'},`
- 10: `{op:'mapPreview',method:'GET',path:'/locations/map-preview'},`
### apps/backend/prisma/schema.prisma
- 10: `model administrative_areas {`
- 258: `model campaigns {`
- 369: `model donation_resources {`
- 650: `model locations {`
- 868: `model organizations {`
- 1327: `model support_requests {`
- 1677: `model volunteer_tasks {`

## Integration status
- Full Map First layout, search, marker synchronization: NOT IMPLEMENTED by this patch.
- Coordinate provenance, production parity, Foundation compatibility: NOT VERIFIED.
- Browser QA: NOT RUN.
- Phase acceptance: NOT ACCEPTED.

## Build and typecheck
- @community-connect/web typecheck : PASS (exit 0)
- @community-connect/web build : PASS (exit 0)
- Backend checks NOT RUN (no backend changes; use -RunBackendChecks at integration).

## API transport
- Local /mutual-aid/availability : 200; JSON=True (transport only)
- Local /mutual-aid/areas : 200; JSON=True (transport only)
- Local /public/organizations?limit=1 : 400; JSON=False (transport only)
- Local /public/campaigns?limit=1 : 400; JSON=False (transport only)
- Local /locations?limit=1 : 400; JSON=False (transport only)
- Local /locations/map-preview?limit=1 : 400; JSON=False (transport only)
- Production: NOT RUN (base not supplied).
- No response bodies, environment values, or user coordinates logged.
- Commit/push/deploy: NOT RUN.
