import {useEffect,useRef,useState} from 'react';
import {request} from '../community/workspace-api';
import {GUIDES,guideFor,type GuideKey} from './advanced-preview.model';
import {checkedGuide,mapEmbedUrl,type GuideResponse} from './advanced-runtime.model';
export function GoogleMapRuntime(){
 const [open,setOpen]=useState(false);
 const url=mapEmbedUrl(import.meta.env.DEV,import.meta.env.VITE_GOOGLE_MAPS_RUNTIME_ENABLED,import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
 if(!url)return null;
 return <section className="ccadv-panel"><h2>Google Maps — bản đồ nền</h2><p>Bản đồ bên ngoài; không gửi hồ sơ, GPS hoặc dữ liệu địa điểm mẫu. Google có thể nhận thông tin kết nối trình duyệt.</p><button type="button" onClick={()=>setOpen(v=>!v)}>{open?'Đóng bản đồ Google':'Mở bản đồ Google'}</button>{open&&<iframe title="Google Maps — bản đồ nền thành phố" src={url} referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin" allow="geolocation 'none'; camera 'none'; microphone 'none'" loading="lazy" style={{width:'100%',height:360,border:0,minWidth:200}}/>}<p className="ccadv-muted">Chưa có điểm Community Connect đã xác minh trên bản đồ thật.</p></section>;
}
export function NovaRuntime({scope}:{scope:string}){
 const [rows,setRows]=useState<readonly {key:GuideKey;result:GuideResponse}[]>([]);const [busy,setBusy]=useState(false);const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[scope]);
 const enabled=import.meta.env.DEV&&import.meta.env.VITE_NOVA_RUNTIME_GUIDE_ENABLED==='true';
 async function ask(key:GuideKey){if(pending.current)return;const g=guideFor(key);if(!g)return;const controller=new AbortController();pending.current=controller;setBusy(true);let result:GuideResponse={answer:g.answer,mode:'OFFLINE_GUIDE'};
 try{if(enabled){const raw=await request('/me/nova/runtime-guide',scope,'POST',{guideKey:key},controller.signal);result=checkedGuide(key,raw)??result;}}catch{/* curated fallback only */}finally{if(pending.current===controller&&!controller.signal.aborted){pending.current=null;setRows(v=>[...v.slice(-19),{key,result}]);setBusy(false);}}}
 function clear(){pending.current?.abort();pending.current=null;setBusy(false);setRows([]);}
 return <><h1>Nova Assistant</h1><p className="ccadv-muted">{enabled?'Ollama chọn hướng dẫn đã duyệt; nếu không khả dụng sẽ dùng hướng dẫn ngoại tuyến.':'OFFLINE_GUIDE · Phản hồi soạn sẵn.'}</p><section className="ccadv-panel"><h2>Chọn chủ đề hướng dẫn</h2><div className="ccadv-topics">{GUIDES.map(g=><button type="button" key={g.key} disabled={busy} onClick={()=>void ask(g.key)}>{g.question}</button>)}</div><p role="status">{busy?'Đang xử lý hướng dẫn…':''}</p><div aria-live="polite" className="ccadv-guide">{rows.map((r,i)=><article key={`${i}-${r.key}`} className="ccadv-item"><strong>{guideFor(r.key)?.question}</strong><p>{r.result.answer}</p><small>{r.result.mode==='OLLAMA_SELECTED_GUIDE'?'Ollama · chọn hướng dẫn':'Hướng dẫn ngoại tuyến'}</small></article>)}</div><button type="button" onClick={clear} disabled={!rows.length&&!busy}>Xóa lịch sử minh họa</button><p>Không nhập văn bản tự do; không lưu dữ liệu cá nhân hoặc gửi nội dung sang Gemini.</p></section></>;
}
