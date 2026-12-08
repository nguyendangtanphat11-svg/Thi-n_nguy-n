import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {CommunitySharedPostDto,CommunityOwnPostDto} from '@community-connect/api-contracts';
import {workspaceApi} from './workspace-api';
import {repostCommunityPost,editCommunityRepost} from './post-repost-api';
import {getApiErrorMessage} from '../../services/api-error';
import {AccountAvatar} from './AccountAvatar';
import {useAccountName} from './AccountName';
import {FeedIcon} from './FeedIcon';
import {SharedPostCard} from './SharedPostCard';
import './post-sharing.css';

export const REPOST_CREATED_EVENT='community-repost-created';
// Keep UI disabled until server policy, management and acceptance gates are satisfied.
export const REPOST_UI_ENABLED=import.meta.env.VITE_POST_SHARING_ENABLED==='true';
export function SharePostDialog({scope,postId,onClose,onShared,editPost}:{scope:string;postId:string;onClose:()=>void;onShared:()=>void;editPost?:CommunityOwnPostDto}) {
  const dialog=useRef<HTMLDialogElement>(null),captionInput=useRef<HTMLTextAreaElement>(null),lock=useRef(false),mounted=useRef(false);
  const accountName=useAccountName();
  const [caption,setCaption]=useState(editPost?.content??''),[preview,setPreview]=useState<CommunitySharedPostDto|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[attempt,retry]=useState(0);
  useEffect(()=>{mounted.current=true;const d=dialog.current;const opener=document.activeElement;d?.showModal();captionInput.current?.focus();return()=>{mounted.current=false;d?.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus();};},[]);
  useEffect(()=>{if(editPost){setPreview(editPost.sharedPost??{state:'UNAVAILABLE'});setLoading(false);return;}const a=new AbortController();setLoading(true);setPreview(null);setError('');void workspaceApi.detail(scope,postId,a.signal).then(post=>{if(a.signal.aborted)return;if(post.sharedPost){setPreview(post.sharedPost);}else{const {sharedPost:_,...original}=post;setPreview({state:'AVAILABLE',post:original});}}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));}).finally(()=>{if(!a.signal.aborted)setLoading(false);});return()=>a.abort();},[scope,postId,attempt,editPost]);
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current||loading||!REPOST_UI_ENABLED||(!editPost&&preview?.state!=='AVAILABLE')||caption.length>1000)return;lock.current=true;setBusy(true);setError('');try{if(editPost){await editCommunityRepost(scope,postId,caption,editPost.updatedAt,editPost.content);if(mounted.current)onShared();return;}const result=await repostCommunityPost(scope,postId,caption);if(!mounted.current)return;onShared();window.dispatchEvent(new CustomEvent(REPOST_CREATED_EVENT,{detail:{scope,id:result.id}}));}catch(e){if(mounted.current)setError(getApiErrorMessage(e));}finally{lock.current=false;if(mounted.current)setBusy(false);}}
  return <dialog ref={dialog} className="cc-share-dialog" aria-label={editPost?"Chỉnh sửa bài chia sẻ":"Chia sẻ bài viết"} onCancel={e=>{e.preventDefault();if(!lock.current)onClose();}}>
    <form onSubmit={submit}>
      <header className="cc-share-dialog-head"><h2>{editPost?"Chỉnh sửa bài chia sẻ":"Chia sẻ bài viết"}</h2><button type="button" aria-label="Đóng" disabled={busy} onClick={onClose}><FeedIcon name="close"/></button></header>
      <div className="cc-share-dialog-body">
        <div className="cc-share-destination"><AccountAvatar own name={accountName||'Tài khoản của bạn'}/><div><strong>{accountName||'Tài khoản của bạn'}</strong><small><FeedIcon name="globe"/> Chia sẻ lên trang cá nhân · Công khai</small></div></div>
        <textarea ref={captionInput} aria-label="Nội dung chia sẻ (không bắt buộc)" placeholder="Hãy nói gì đó về bài viết này..." value={caption} maxLength={1000} rows={3} disabled={busy} onChange={e=>setCaption(e.target.value)}/>
        <div className="cc-share-counter">{caption.length}/1.000</div>
        {loading?<p role="status">Đang tải bài viết gốc…</p>:preview?<SharedPostCard scope={scope} shared={preview} preview/>:null}
        {error&&<p role="alert" className="ccw-error">{error} {!preview&&!loading&&<button type="button" onClick={()=>retry(v=>v+1)}>Thử lại</button>}</p>}
      </div>
      <footer className="cc-share-dialog-foot"><button type="submit" disabled={busy||loading||(!editPost&&preview?.state!=='AVAILABLE')}>{busy?(editPost?'Đang lưu…':'Đang chia sẻ…'):(editPost?'Lưu thay đổi':'Chia sẻ ngay')}</button></footer>
    </form>
  </dialog>;
}
