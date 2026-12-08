import {useEffect,useRef,useState} from 'react';
import {Modal} from '../../components/ui';
import {workspaceApi,type SessionScope} from './workspace-api';
export function PublicImage({scope,postId,mediaId}:{scope:SessionScope;postId:string;mediaId:string}){
  const [src,setSrc]=useState('');const [error,setError]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const marker=useRef<HTMLDivElement>(null);const [near,setNear]=useState(false);
  useEffect(()=>{if(near)return;const el=marker.current;if(!el)return;if(typeof IntersectionObserver==='undefined'){setNear(true);return;}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:'160px'});observer.observe(el);return()=>observer.disconnect();},[near]);
  useEffect(()=>{if(!near)return;const abort=new AbortController();setSrc('');setError(false);void workspaceApi.postImage(scope,postId,mediaId,abort.signal).then(v=>{if(!abort.signal.aborted)setSrc(v);}).catch(()=>{if(!abort.signal.aborted)setError(true);});return()=>abort.abort();},[scope,postId,mediaId,near]);
  return <div ref={marker} className="ccw-image-slot">{src?<><button type="button" className="ccw-open-image" aria-label="Xem ảnh đính kèm toàn màn hình" onClick={()=>setExpanded(true)}><img loading="lazy" className="ccw-post-image" alt="Ảnh đính kèm bài viết" src={src}/></button><Modal open={expanded} title="Ảnh đính kèm" onClose={()=>setExpanded(false)}><img className="ccw-expanded-image" src={src} alt="Ảnh đính kèm bài viết"/></Modal></>:<span className="ccw-muted">{error?'Ảnh không còn khả dụng':'Đang tải ảnh…'}</span>}</div>;
}
