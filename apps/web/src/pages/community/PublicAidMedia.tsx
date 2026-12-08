import {useEffect,useRef,useState} from 'react';
import {Modal} from '../../components/ui/Modal';
import {isApiError,getApiErrorMessage} from '../../services/api-error';
import {isId,request,type SessionScope} from '../../features/community/workspace-api';
import './public-aid-media.css';

type Kind='support'|'resource';
type PublicMedia={id:string;mimeType:'image/jpeg'|'image/png'|'video/mp4';fileSize:string};
const path=(kind:Kind,id:string)=>`/mutual-aid/${kind}/${id}/public-media`;
function valid(value:unknown):value is PublicMedia{
 if(!value||typeof value!=='object')return false;
 const item=value as Record<string,unknown>;
 return isId(item.id)&&['image/jpeg','image/png','video/mp4'].includes(String(item.mimeType))&&typeof item.fileSize==='string'&&/^[1-9][0-9]{0,8}$/.test(item.fileSize);
}
function AidImage({scope,kind,id,media,title}:{scope:SessionScope;kind:Kind;id:string;media:PublicMedia;title:string}){
 const marker=useRef<HTMLDivElement>(null),[near,setNear]=useState(false),[src,setSrc]=useState(''),[error,setError]=useState(false),[expanded,setExpanded]=useState(false);
 useEffect(()=>{const el=marker.current;if(!el||near)return;if(typeof IntersectionObserver==='undefined'){setNear(true);return;}const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:'180px'});observer.observe(el);return()=>observer.disconnect();},[near]);
 useEffect(()=>{if(!near)return;const abort=new AbortController();setSrc('');setError(false);
  void request(path(kind,id)+'/'+media.id+'/image',scope,'GET',undefined,abort.signal).then(value=>{
   if(!value||typeof value!=='object'||!('mimeType' in value)||value.mimeType!==media.mimeType||!('imageBase64' in value)||typeof value.imageBase64!=='string'||value.imageBase64.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(value.imageBase64))throw new Error('Ảnh không hợp lệ.');
   if(!abort.signal.aborted)setSrc('data:'+media.mimeType+';base64,'+value.imageBase64);
  }).catch(()=>{if(!abort.signal.aborted)setError(true);});return()=>abort.abort();
 },[scope,kind,id,media.id,media.mimeType,near]);
 return <div ref={marker} className="ccma-public-media-item">
  {src?<><button type="button" className="ccma-public-image-open" onClick={()=>setExpanded(true)} aria-label={'Mở ảnh của bài '+title}><img loading="lazy" src={src} alt={'Ảnh minh họa cho '+title}/></button><Modal open={expanded} title="Ảnh bài tương trợ" onClose={()=>setExpanded(false)}><img className="ccma-public-expanded" src={src} alt={'Ảnh minh họa cho '+title}/></Modal></>:
   <span className="ccma-public-media-message">{error?'Ảnh không còn khả dụng':'Đang tải ảnh…'}</span>}
 </div>;
}
function AidVideo({kind,id,media,title}:{kind:Kind;id:string;media:PublicMedia;title:string}){
 const [error,setError]=useState(false);
 return <div className="ccma-public-media-item">
  <video controls playsInline preload="none" aria-label={'Video của bài '+title} src={'/api/v1'+path(kind,id)+'/'+media.id+'/video'} onError={()=>setError(true)}/>
  {error&&<span className="ccma-public-media-message">Video không còn khả dụng.</span>}
 </div>;
}
export function PublicAidMedia({scope,kind,id,title,compact=false,href}:{scope:SessionScope;kind:Kind;id:string;title:string;compact?:boolean;href?:string}){
 const [items,setItems]=useState<PublicMedia[]>(),[error,setError]=useState('');
 useEffect(()=>{const abort=new AbortController();setItems(undefined);setError('');
  void request(path(kind,id),scope,'GET',undefined,abort.signal).then(value=>{
   if(!value||typeof value!=='object'||!('items' in value)||!Array.isArray(value.items)||!value.items.every(valid))throw new Error('Danh sách ảnh/video không hợp lệ.');
   if(!abort.signal.aborted)setItems(value.items);
  }).catch(reason=>{if(!abort.signal.aborted){setItems([]);if(!isApiError(reason)||reason.status!==404)setError(getApiErrorMessage(reason));}});
  return()=>abort.abort();
 },[scope,kind,id]);
 if(!items?.length&&!error)return null;
 const shown=compact?items?.slice(0,2):items;
 return <section className={'ccma-public-media'+(compact?' ccma-public-media-compact':'')} aria-label="Ảnh và video công khai của bài đăng">
  {!!shown?.length&&<div className="ccma-public-media-grid">{shown.map(media=>media.mimeType==='video/mp4'?<AidVideo key={media.id} kind={kind} id={id} media={media} title={title}/>:<AidImage key={media.id} scope={scope} kind={kind} id={id} media={media} title={title}/>)}</div>}
  {compact&&items&&items.length>shown!.length&&href&&<a className="ccma-public-media-more" href={href}>Xem đủ {items.length} ảnh và video</a>}
  {error&&!compact&&<p role="alert" className="ccma-public-media-error">Không tải được ảnh/video công khai: {error}</p>}
 </section>;
}


// QA-MA-001

export function AidCatalogCover({
  scope,kind,id,title
}:{
  scope:SessionScope;
  kind:Kind;
  id:string;
  title:string;
}){

  const marker=useRef<HTMLDivElement>(null);

  const [near,setNear]=useState(false);
  const [src,setSrc]=useState('');
  const [hasVideo,setHasVideo]=useState(false);

  useEffect(()=>{

    const element=marker.current;

    if(!element||near)return;

    if(typeof IntersectionObserver==='undefined'){
      setNear(true);
      return;
    }

    const observer=new IntersectionObserver(
      entries=>{

        if(entries.some(e=>e.isIntersecting)){
          setNear(true);
          observer.disconnect();
        }

      },
      {rootMargin:'100px'}
    );

    observer.observe(element);

    return ()=>observer.disconnect();

  },[near]);

  useEffect(()=>{

    if(!near)return;

    const controller=new AbortController();

    setSrc('');
    setHasVideo(false);

    async function load(){

      const value=await request(
        path(kind,id),
        scope,
        'GET',
        undefined,
        controller.signal
      );

      if(
        !value||
        typeof value!=='object'||
        !('items' in value)||
        !Array.isArray(value.items)||
        !value.items.every(valid)
      ){
        return;
      }

      if(controller.signal.aborted)return;

      const items=value.items as PublicMedia[];

      setHasVideo(
        items.some(item=>item.mimeType==='video/mp4')
      );

      const cover=items.find(
        item=>item.mimeType==='image/jpeg'||
              item.mimeType==='image/png'
      );

      if(!cover)return;

      const image=await request(
        path(kind,id)+'/'+cover.id+'/image',
        scope,
        'GET',
        undefined,
        controller.signal
      );

      if(controller.signal.aborted)return;

      if(
        !image||
        typeof image!=='object'||
        !('mimeType' in image)||
        image.mimeType!==cover.mimeType||
        !('imageBase64' in image)||
        typeof image.imageBase64!=='string'||
        image.imageBase64.length>12_000_000||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(image.imageBase64)
      ){
        return;
      }

      setSrc(
        'data:'+cover.mimeType+
        ';base64,'+image.imageBase64
      );

    }

    void load().catch(()=>{

      if(!controller.signal.aborted){
        setSrc('');
      }

    });

    return ()=>controller.abort();

  },[scope,kind,id,near]);

  return <div
    ref={marker}
    className="ccma-catalog-cover"
  >

    {src?

      <img
        src={src}
        alt={'Ảnh minh họa: '+title}
        loading="lazy"
        decoding="async"
      />

    :

      <div className="ccma-catalog-placeholder">

        <svg
          viewBox="0 0 24 24"
          width="38"
          height="38"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="3"
          />
          <circle cx="8" cy="8" r="1.5"/>
          <path d="m3 17 5-5 4 4 4-5 5 6"/>
        </svg>

        <small>
          {hasVideo?'Có video đính kèm':'Tương trợ cộng đồng'}
        </small>

      </div>

    }

    {hasVideo&&
      <span className="ccma-catalog-video">
        <span aria-hidden="true">▶</span>
        Video
      </span>
    }

  </div>;

}
