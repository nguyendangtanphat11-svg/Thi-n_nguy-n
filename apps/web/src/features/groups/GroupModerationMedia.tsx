import { useEffect, useState } from 'react';
import { groupAdminApi } from './group-admin-api';
import type { ReviewAttachment } from './group-admin.types';
import { getApiErrorMessage } from '../../services/api-error';
type Props={scope:string;gid:string;pid:string;item:ReviewAttachment;onReady:(id:string,ready:boolean)=>void;busy:boolean};
async function verify(bytes:Uint8Array,expected:string){
 if(!globalThis.crypto?.subtle)throw new Error('Cần HTTPS hoặc localhost để kiểm tra SHA-256.');
 const hash=await crypto.subtle.digest('SHA-256',new Uint8Array(bytes).buffer);
 if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!==expected)throw new Error('Media không khớp bản xem trước. Vui lòng tải lại bài viết.');
}
export function GroupModerationMedia({scope,gid,pid,item,onReady,busy}:Props){
 const [src,setSrc]=useState(''),[error,setError]=useState(''),[attempt,setAttempt]=useState(1),[loading,setLoading]=useState(false);
 const video=item.mimeType==='video/mp4';
 useEffect(()=>{
  if(!attempt)return;
  const a=new AbortController();let url='';setLoading(true);setSrc('');setError('');
  void(async()=>{try{
   if(video){const blob=await groupAdminApi.previewVideo(scope,gid,pid,item.id,a.signal);await verify(new Uint8Array(await blob.arrayBuffer()),item.sha256);if(a.signal.aborted)return;url=URL.createObjectURL(blob);setSrc(url);}
   else{const data=await groupAdminApi.previewImage(scope,gid,pid,item.id,a.signal);const prefix=`data:${item.mimeType};base64,`;if(!data.startsWith(prefix))throw new Error('Định dạng media không khớp.');await verify(Uint8Array.from(atob(data.slice(prefix.length)),c=>c.charCodeAt(0)),item.sha256);if(!a.signal.aborted)setSrc(data);}
  }catch(e){if(!a.signal.aborted)setError(e instanceof Error?e.message:getApiErrorMessage(e));}finally{if(!a.signal.aborted)setLoading(false);}})();
  return()=>{a.abort();if(url)URL.revokeObjectURL(url);};
 },[scope,gid,pid,item.id,item.sha256,item.mimeType,video,attempt]);
 function failed(){onReady(item.id,false);setError('Trình duyệt không thể hiển thị tệp.');setSrc('');}
 return <div className="ccgm-media-item"><p>Tệp {item.sortOrder+1} · {item.mimeType}</p>
  {error&&<p role="alert" className="ccw-error">{error}</p>}
  {src&&(video?<video controls playsInline preload="auto" src={src} onLoadedData={()=>onReady(item.id,true)} onError={failed}/>:<img alt={`Ảnh kiểm duyệt ${item.sortOrder+1}`} src={src} onLoad={()=>onReady(item.id,true)} onError={failed}/>)}
  {!src&&<button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>{onReady(item.id,false);setAttempt(n=>n+1);}}>{loading?'Đang kiểm tra tệp…':error?'Thử tải lại':video?'Tải video để xem':'Tải ảnh để xem'}</button>}
 </div>;
}
