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
