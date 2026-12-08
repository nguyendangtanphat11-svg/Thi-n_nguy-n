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

 const [opened,open]=useState(false);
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
