import {useEffect,useRef,useState} from 'react';
import {groupDetailApi} from './group-detail-api';
import type {GroupPostMedia as Attachment} from './group-detail.types';
import {getApiErrorMessage} from '../../services/api-error';
import {GroupFeedVideo} from './GroupFeedVideo';

type Props={scope:string;gid:string;pid:string;item:Attachment};
function GroupImage({scope,gid,pid,item}:Props) {
  const ref=useRef<HTMLDivElement>(null);
  const [wanted,setWanted]=useState(false),[src,setSrc]=useState(''),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!ref.current||typeof IntersectionObserver==='undefined'){setWanted(true);return;}
    const observer=new IntersectionObserver(([entry])=>{if(entry?.isIntersecting){setWanted(true);observer.disconnect();}},{rootMargin:'120px'});
    observer.observe(ref.current);return()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!wanted)return;
    const a=new AbortController();setSrc('');setError('');
    void groupDetailApi.image(scope,gid,pid,item.id,a.signal).then(image=>{if(!a.signal.aborted)setSrc(image);}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));});
    return()=>a.abort();
  },[scope,gid,pid,item.id,wanted,attempt]);
  return <div ref={ref} className="ccgf-image" aria-busy={!src&&!error}>
    {error?<div className="ccgf-media-state" role="alert"><span>{error}</span><button type="button" onClick={()=>setAttempt(n=>n+1)}>Thử lại</button></div>:src?<img src={src} alt="Ảnh đính kèm bài viết nhóm" loading="lazy" decoding="async" onError={()=>{setSrc('');setError('Không thể hiển thị ảnh.');}}/>:<div className="ccgf-media-skeleton" role="status">Đang tải ảnh…</div>}
  </div>;
}
export function GroupPostMedia({scope,gid,pid,items,autoplay=true}:{scope:string;gid:string;pid:string;items:Attachment[];autoplay?:boolean}){
  const sorted=[...items].sort((a,b)=>a.sortOrder-b.sortOrder);
  const imageCount=sorted.filter(item=>item.mimeType!=='video/mp4').length;
  return <div className="ccgf-media ccgf-media-v2" data-images={Math.min(imageCount,3)}>{sorted.map(item=>
    <div className="ccgf-media-item" data-kind={item.mimeType==='video/mp4'?'video':'image'} key={`${scope}:${gid}:${pid}:${item.id}:${item.mimeType}`}>
      {item.mimeType==='video/mp4'?<GroupFeedVideo scope={scope} gid={gid} pid={pid} mid={item.id} autoplay={autoplay}/>:<GroupImage scope={scope} gid={gid} pid={pid} item={item}/>}
    </div>)}</div>;
}
