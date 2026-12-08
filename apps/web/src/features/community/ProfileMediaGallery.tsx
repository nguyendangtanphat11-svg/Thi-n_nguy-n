import { useEffect, useRef, useState } from 'react';
import { Button, Modal } from '../../components/ui';
import { EmptyState, ErrorState, Loading } from '../../components/feedback';
import { getApiErrorMessage, isApiError, createInvalidResponseError } from '../../services/api-error';
import { workspaceApi, isId } from './workspace-api';
import { PostVideo } from './PostVideo';
import { useProfileRevision } from './profile-sync';
import { galleryItems, type GalleryItem, type GalleryKind } from './profile-gallery-items';
import './profile-gallery.css';

const PAGE_SIZE = 12;
function GalleryImage({scope,item,preview=false}:{scope:string;item:GalleryItem;preview?:boolean}) {
  const marker=useRef<HTMLDivElement>(null);
  const [near,setNear]=useState(preview);
  const [src,setSrc]=useState('');
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(near)return;
    const node=marker.current;
    if(!node)return;
    if(typeof IntersectionObserver==='undefined'){setNear(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setNear(true);observer.disconnect();}
    },{rootMargin:'100px'});
    observer.observe(node);return()=>observer.disconnect();
  },[near]);
  useEffect(()=>{
    if(!near)return;
    const controller=new AbortController();setSrc('');setFailed(false);
    void workspaceApi.postImage(scope,item.postId,item.mediaId,controller.signal).then(value=>{
      if(!controller.signal.aborted)setSrc(value);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return()=>controller.abort();
  },[scope,item.postId,item.mediaId,near]);
  return <div className={preview?'ccg-preview-image':'ccg-thumb'} ref={marker}>{src&&!failed?<img src={src} alt={item.title||'Ảnh bài viết'} loading={preview?'eager':'lazy'} onError={()=>setFailed(true)}/>:<span>{failed?'Ảnh không khả dụng':'Đang tải ảnh…'}</span>}</div>;
}

function GalleryBody({scope,memberId,kind}:{scope:string;memberId?:string;kind:GalleryKind}) {
  const [items,setItems]=useState<GalleryItem[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [limit,setLimit]=useState(PAGE_SIZE);
  const [selected,setSelected]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [denied,setDenied]=useState(false);
  const [retry,setRetry]=useState(0);
  const flight=useRef<AbortController|null>(null);
  async function load(next:string|null){
    if(flight.current)return;
    const controller=new AbortController();flight.current=controller;setLoading(true);setError('');
    try {
      const page=memberId?await workspaceApi.memberPosts(scope,memberId,next,controller.signal):await workspaceApi.ownGallery(scope,next,controller.signal);
      if(controller.signal.aborted)return;
      if(page.nextCursor!==null&&(!isId(page.nextCursor)||page.nextCursor===next))throw createInvalidResponseError();
      const batch=galleryItems(page.items,kind);
      setItems(old=>next?[...new Map([...old,...batch].map(x=>[x.key,x])).values()]:batch);
      setCursor(page.nextCursor);setDenied(false);
    }catch(e){
      if(controller.signal.aborted)return;
      if(isApiError(e)&&[401,403,404].includes(e.status??0)){
        setItems([]);setCursor(null);setSelected(null);setDenied(true);
      }
      setError(getApiErrorMessage(e));
    }finally{
      if(flight.current===controller){flight.current=null;if(!controller.signal.aborted)setLoading(false);}
    }
  }
  useEffect(()=>{
    setItems([]);setCursor(null);setLimit(PAGE_SIZE);setSelected(null);setDenied(false);
    void load(null);
    return()=>{flight.current?.abort();flight.current=null;};
  },[scope,memberId,kind,retry]);
  const visible=items.slice(0,limit);
  const index=visible.findIndex(item=>item.key===selected);
  const current=index>=0?visible[index]:undefined;
  function more(){
    if(loading)return;
    if(limit<items.length){setLimit(n=>n+PAGE_SIZE);return;}
    if(cursor){setLimit(n=>n+PAGE_SIZE);void load(cursor);}
  }
  return <section className="ccw-panel ccg-gallery" aria-label={kind==='photos'?'Thư viện hình ảnh':'Thư viện video'}>
    <div className="ccw-section-head"><h2>{kind==='photos'?'Hình ảnh':'Video'}</h2><Button size="sm" variant="outline" disabled={loading} onClick={()=>setRetry(n=>n+1)}>Làm mới</Button></div>
    <p className="ccw-muted">Tệp đính kèm từ các bài viết được phép xem. Không bao gồm ảnh bìa, ảnh đại diện hoặc video nhúng từ liên kết.</p>
    {error&&<ErrorState description={denied?'Bạn không còn quyền xem nội dung này.':error} onRetry={()=>setRetry(n=>n+1)}/>}
    {!!visible.length&&<div className="ccg-grid">{visible.map(item=><button key={item.key} type="button" className="ccg-tile" onClick={()=>setSelected(item.key)} aria-label={`Mở ${kind==='photos'?'ảnh':'video'}: ${item.title}`}>
      {kind==='photos'?<GalleryImage scope={scope} item={item}/>:<div className="ccg-thumb ccg-video-thumb"><span aria-hidden="true">▶</span><small>Video</small></div>}
      <span className="ccg-title">{item.title||'Bài viết'}</span>
    </button>)}</div>}
    {loading&&<Loading label="Đang tải thư viện…"/>}
    {!loading&&!error&&!items.length&&<EmptyState title={cursor?'Trang bài viết này chưa có tệp phù hợp':kind==='photos'?'Chưa có hình ảnh':'Chưa có video'} {...(cursor?{description:'Chọn Xem thêm để tìm trong các bài viết cũ hơn.'}:{})}/>}
    {!loading&&!denied&&(limit<items.length||cursor)&&<Button variant="outline" onClick={more}>Xem thêm</Button>}
    <Modal open={!!current} title={current?.title||'Xem tệp đính kèm'} onClose={()=>setSelected(null)}>
      {current&&<div className="ccg-viewer" onKeyDown={event=>{
        if(kind==='videos')return;
        if(event.key==='ArrowLeft'&&index>0){event.preventDefault();setSelected(visible[index-1]!.key);}
        if(event.key==='ArrowRight'&&index+1<visible.length){event.preventDefault();setSelected(visible[index+1]!.key);}
      }}>
        {kind==='photos'?<GalleryImage key={current.key} scope={scope} item={current} preview/>:<PostVideo key={current.key} scope={scope} postId={current.postId} mediaId={current.mediaId}/>}
        <div className="ccg-controls"><Button variant="outline" disabled={index===0} onClick={()=>setSelected(visible[index-1]!.key)}>Trước</Button><span>{index+1} / {visible.length}</span><Button variant="outline" disabled={index+1>=visible.length} onClick={()=>setSelected(visible[index+1]!.key)}>Sau</Button></div>
        <a className="ccw-button ccw-outline" href={`/posts/${current.postId}`}>Mở bài viết gốc</a>
      </div>}
    </Modal>
  </section>;
}

export function ProfileMediaGallery({scope,memberId,kind}:{scope:string;memberId?:string;kind:GalleryKind}) {
  const revision=useProfileRevision();
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    // Previously rendered bytes are dropped when revalidating. No persistent media cache.
    if(memberId)return; // MemberProfile already revalidates its entire view.
    const check=()=>{if(document.visibilityState==='visible')setRefresh(n=>n+1);};
    const timer=window.setInterval(check,60_000);
    window.addEventListener('focus',check);
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',check);};
  },[memberId]);
  return <GalleryBody key={`${scope}:${memberId??'own'}:${kind}:${revision}:${refresh}`} scope={scope} {...(memberId?{memberId}:{})} kind={kind}/>;
}
