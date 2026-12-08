import { useEffect, useState } from 'react';
import { request, loadPostVideo } from '../community/workspace-api';
import { getApiErrorMessage } from '../../services/api-error';
type Hash = { id:string; sha256:string };
function manifest(value:unknown, ids:string[]):Hash[]|null {
  if (!Array.isArray(value) || value.length!==ids.length) return null;
  for (const [i,h] of value.entries()) {
    if (!h || typeof h!=='object' || h.id!==ids[i] || typeof h.sha256!=='string' || !/^[a-f0-9]{64}$/.test(h.sha256)) return null;
  }
  return value as Hash[];
}
export function BatchPostMediaPreview({scope,postId,mediaIds,hashes,onChecked}:{scope:string;postId:string;mediaIds:string[];hashes:unknown;onChecked:(v:boolean)=>void}) {
  const [items,setItems]=useState<{id:string;url:string;video:boolean}[]>([]);
  const [error,setError]=useState(''),[ready,setReady]=useState(false),[confirmed,setConfirmed]=useState(false);
  useEffect(()=>{
    const abort=new AbortController(),urls:string[]=[];
    const expected=manifest(hashes,mediaIds);
    setItems([]);setReady(false);setError('');setConfirmed(false);onChecked(false);
    async function load(){
      if (expected && mediaIds.length && !globalThis.crypto?.subtle) throw new Error('Cần HTTPS hoặc localhost để xác minh media.');
      for (const [i,id] of mediaIds.entries()) {
        const value=await request(`/moderation/posts/${postId}/media/${id}`,scope,'GET',undefined,abort.signal);
        if (!value || typeof value!=='object') throw new Error('Media không hợp lệ.');
        const data=value as Record<string,unknown>;
        const video=data.mimeType==='video/mp4';
        let blob:Blob;
        if(video) blob=await loadPostVideo(scope,postId,id,true,abort.signal);
        else {
          if ((data.mimeType!=='image/jpeg'&&data.mimeType!=='image/png')||typeof data.imageBase64!=='string'||data.imageBase64.length>12_000_000||!(/^[A-Za-z0-9+/]+={0,2}$/).test(data.imageBase64)) throw new Error('Ảnh không hợp lệ.');
          const bytes=Uint8Array.from(atob(data.imageBase64),c=>c.charCodeAt(0));
          blob=new Blob([bytes],{type:data.mimeType});
        }
        if(expected){
          const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
          if(hash!==expected[i]?.sha256)throw new Error('Media đã thay đổi. Hãy tải lại bài.');
        }
        if(abort.signal.aborted)return;
        const url=URL.createObjectURL(blob);urls.push(url);setItems(old=>[...old,{id,url,video}]);
      }
      if(!abort.signal.aborted)setReady(expected!==null);
    }
    void load().catch(e=>{if(!abort.signal.aborted){setError(getApiErrorMessage(e));setReady(false);onChecked(false);}});
    return ()=>{abort.abort();urls.forEach(url=>URL.revokeObjectURL(url));};
  },[scope,postId,mediaIds,hashes,onChecked]);
  function failed(){setReady(false);setConfirmed(false);onChecked(false);setError('Không thể hiển thị media. Hãy tải lại bài.');}
  return <section className="ccw-stack"><h3>Ảnh và video đính kèm ({mediaIds.length})</h3>
    {error&&<p role="alert" className="ccw-error">{error}</p>}
    <div className="cc-admin-media">{items.map(m=><div key={m.id}>{m.video?<video controls preload="metadata" src={m.url} onError={failed}/>:<img src={m.url} alt={`Media #${m.id}`} onError={failed}/>}<small>#{m.id}</small></div>)}</div>
    {!error&&items.length<mediaIds.length&&<p role="status">Đang tải media…</p>}
    {ready&&<label><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);onChecked(e.target.checked);}}/> Tôi đã xem nội dung bài viết và tất cả media đính kèm.</label>}
  </section>;
}
