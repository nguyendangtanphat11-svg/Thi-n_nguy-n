import { useEffect, useLayoutEffect, useId, useRef, useState, type FormEvent } from 'react';
import { groupDetailApi } from './group-detail-api';
import type { GroupPost } from './group-detail.types';
import type { GroupDetail } from './group.types';
import { getApiErrorMessage } from '../../services/api-error';
import { isId } from '../community/workspace-api';
import { AccountAvatar } from '../community/AccountAvatar';
import './group-composer.css';
import { GroupFeedIcon } from './GroupFeedIcon';
import './group-composer-v2.css';

type Category = {id:string;name:string};
export type GroupComposeMode = 'text'|'image'|'video';
type Props = {initialMode?:GroupComposeMode;scope:string;group:GroupDetail;post?:GroupPost;onSaved:(post:GroupPost)=>void;onCancel?:()=>void};
// The collapsed entry is a real button, not an editable fake input.
export function GroupComposerEntry({group,onOpen}:{group:GroupDetail;onOpen:(mode:GroupComposeMode)=>void}) {
 if(group.membership?.status!=='ACTIVE')return null;
 return <section className="ccw-panel ccgc-entry" aria-label="Đăng bài trong nhóm">
  <div className="ccgc-entry-row"><AccountAvatar own name="Bạn" size="md"/><button type="button" className="ccgc-entry-trigger" onClick={()=>onOpen('text')}>Bạn muốn chia sẻ điều gì?</button></div>
  <div className="ccgc-quick-actions">
   <button type="button" onClick={()=>onOpen('image')}><GroupFeedIcon name="image"/> Hình ảnh</button>
   <button type="button" onClick={()=>onOpen('video')}><GroupFeedIcon name="video"/> Video</button>
   <button type="button" onClick={()=>onOpen('text')}><GroupFeedIcon name="edit"/> Bài viết</button>
  </div>
 </section>;
}
function Preview({file}:{file:File}) {
 const [url,setUrl]=useState('');
 useEffect(()=>{const u=URL.createObjectURL(file);setUrl(u);return()=>URL.revokeObjectURL(u);},[file]);
 return url ? file.type==='video/mp4'?<video src={url} controls playsInline preload="metadata"/>:<img src={url} alt="Tệp đính kèm xem trước"/>:null;
}
export function GroupPostComposer(props:Props){
 if(props.group.membership?.status!=='ACTIVE'||(props.post&&(!props.post.canEdit||props.post.groupId!==props.group.id)))return null;
 return <Composer key={`${props.scope}:${props.group.id}:${props.post?.id??'new'}:${props.post?.updatedAt??''}`} {...props}/>;
}
function Composer({scope,group,post,onSaved,onCancel,initialMode="text"}:Props){
 const [title,setTitle]=useState(post?.title??''),[content,setContent]=useState(post?.content??''),[category,setCategory]=useState(post?.categoryId??'');
 const [categories,setCategories]=useState<Category[]>([]),[loading,setLoading]=useState(true),[categoryError,setCategoryError]=useState(''),[retry,setRetry]=useState(0);
 const [files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[uncertain,setUncertain]=useState(false);
 const titleRef=useRef<HTMLInputElement>(null), fileRef=useRef<HTMLInputElement>(null), dialogRef=useRef<HTMLDialogElement>(null);
 const imageButton=useRef<HTMLButtonElement>(null),videoButton=useRef<HTMLButtonElement>(null);
 const headingId=useId();
 const [mediaKind,setMediaKind]=useState<'image'|'video'>(initialMode==='video'?'video':'image');
 const lock=useRef(false),live=useRef(false);const uploads=useRef(new Map<File,string>());
 useLayoutEffect(()=>{const dialog=dialogRef.current;if(!dialog)return;const opener=document.activeElement;dialog.showModal();
  if(initialMode==='image'&&!post)imageButton.current?.focus();else if(initialMode==='video'&&!post)videoButton.current?.focus();else titleRef.current?.focus();
  return()=>{dialog.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus();};},[initialMode,post?.id]);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{const a=new AbortController();setLoading(true);setCategoryError('');void groupDetailApi.categories(scope,a.signal).then(p=>{if(!a.signal.aborted)setCategories(p.items);}).catch(e=>{if(!a.signal.aborted)setCategoryError(getApiErrorMessage(e));}).finally(()=>{if(!a.signal.aborted)setLoading(false);});return()=>a.abort();},[scope,retry]);
 function add(next:File[]){
  if(lock.current||uncertain)return;setError('');const all=[...files,...next];
  if(all.length>10||all.filter(f=>f.type==='video/mp4').length>1||all.some(f=>!['image/jpeg','image/png','video/mp4'].includes(f.type)||f.size<1||f.size>(f.type==='video/mp4'?100:8)*1024*1024)){setError('Chọn tối đa 10 tệp JPEG/PNG (8 MiB) hoặc MP4 (100 MiB), tối đa một video.');return;}setFiles(all);
 }
 function chooseMedia(kind:'image'|'video'){
  if(lock.current||uncertain||files.length>=10||(kind==='video'&&files.some(f=>f.type==='video/mp4')))return;
  setMediaKind(kind);const input=fileRef.current;if(input){input.accept=kind==='video'?'video/mp4':'image/jpeg,image/png';input.multiple=kind==='image';input.click();}
 }
 function close(){if(!lock.current)onCancel?.();}
 const valid=!!title.trim()&&title.trim().length<=200&&!!content.trim()&&content.trim().length<=10000&&isId(category)&&(categories.some(c=>c.id===category)||category===post?.categoryId);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(lock.current||!valid||loading||categoryError||uncertain)return;
  lock.current=true;setBusy(true);setError('');let sent=false;
  try{
   const mediaIds:string[]=[];
   if(!post)for(const [index,file] of files.entries()){
    if(!live.current)return;setProgress(`Đang tải tệp ${index+1}/${files.length}…`);
    let id=uploads.current.get(file);if(!id){id=await groupDetailApi.uploadMedia(scope,file);uploads.current.set(file,id);}mediaIds.push(id);
   }
   if(!live.current)return;
   setProgress('Đang lưu bài viết…');sent=true;
   const fields={title:title.trim(),content:content.trim(),...(post&&category===post.categoryId?{}:{categoryId:category})};
   const result=post?await groupDetailApi.updatePost(scope,group.id,post.id,fields):await groupDetailApi.createPost(scope,group.id,{title:title.trim(),content:content.trim(),categoryId:category,...(mediaIds.length?{mediaIds}:{})});
   if(!live.current)return;
   setTitle('');setContent('');setFiles([]);uploads.current.clear();onSaved(result);
  }catch(e){if(live.current){setError(getApiErrorMessage(e));if(sent)setUncertain(true);}}finally{lock.current=false;if(live.current){setBusy(false);setProgress('');}}
 }
 return <dialog className="ccgc-dialog" ref={dialogRef} aria-labelledby={headingId} onCancel={e=>{e.preventDefault();close();}}>
 <div className="ccgc-dialog-header"><h2 id={headingId}>{post?'Chỉnh sửa bài viết':'Tạo bài viết'}</h2><button type="button" className="ccgc-close" disabled={busy} onClick={close} aria-label="Đóng trình soạn bài">×</button></div>
 <form className="ccw-form ccgc-composer" onSubmit={submit} aria-busy={busy} aria-label={post?'Chỉnh sửa bài viết':'Tạo bài viết trong nhóm'}>
  <div className="ccgc-heading"><AccountAvatar own name="Bạn" size="md"/><div className="ccgc-heading-text"><strong>{group.name}</strong><p className="ccgc-policy"><GroupFeedIcon name="users"/> {(group.activityCapabilities?.requiresReview===undefined?group.postPolicy==='DIRECT':!group.activityCapabilities.requiresReview)?'Đăng trực tiếp':'Có thể cần xét duyệt'}</p></div></div>
  <label className="ccgc-title-label">Tiêu đề<input ref={titleRef} required maxLength={200} placeholder="Tiêu đề bài viết" value={title} disabled={busy||uncertain} onChange={e=>setTitle(e.target.value)}/></label>
  <label className="ccgc-content-label">Nội dung<textarea required maxLength={10000} rows={5} placeholder="Bạn muốn chia sẻ điều gì với nhóm?" value={content} disabled={busy||uncertain} onChange={e=>setContent(e.target.value)}/></label>
  <label className="ccgc-category">Danh mục bài viết<select required value={category} disabled={busy||loading||uncertain} onChange={e=>setCategory(e.target.value)}><option value="">{loading?'Đang tải danh mục…':'Chọn danh mục'}</option>{post&&!categories.some(c=>c.id===post.categoryId)&&<option value={post.categoryId}>Danh mục hiện tại #{post.categoryId}</option>}{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  {categoryError&&<p role="alert" className="ccw-error">{categoryError} <button type="button" disabled={busy||uncertain} onClick={()=>setRetry(n=>n+1)}>Tải lại danh mục</button></p>}
  {!post?<><div className="ccgc-attachment-bar" onDragOver={e=>{e.preventDefault();}} onDrop={e=>{e.preventDefault();add(Array.from(e.dataTransfer.files));}}><input ref={fileRef} type="file" hidden multiple={mediaKind==='image'} accept={mediaKind==='video'?'video/mp4':'image/jpeg,image/png'} disabled={busy||uncertain} onChange={e=>{add(Array.from(e.target.files??[]));e.target.value='';}}/><div><strong>Thêm vào bài viết</strong><small className="ccw-muted">{files.length}/10 tệp · JPEG/PNG/MP4</small></div><div className="ccgc-media-actions"><button ref={imageButton} type="button" title="Thêm hình ảnh" aria-label="Thêm hình ảnh" disabled={busy||uncertain||files.length>=10} onClick={()=>chooseMedia('image')}><GroupFeedIcon name="image"/></button><button ref={videoButton} type="button" title="Thêm video" aria-label="Thêm video" disabled={busy||uncertain||files.length>=10||files.some(f=>f.type==='video/mp4')} onClick={()=>chooseMedia('video')}><GroupFeedIcon name="video"/></button></div></div>
   {files.length>0&&<div className="ccgc-previews">{files.map((file,i)=><div key={JSON.stringify([i,file.name,file.size,file.lastModified])}><Preview file={file}/><span title={file.name}>{file.name}</span><button type="button" className="ccgc-remove-media" aria-label={'Bỏ tệp '+file.name} disabled={busy||uncertain} onClick={()=>{uploads.current.delete(file);setFiles(old=>old.filter((_,n)=>n!==i));}}>×</button></div>)}</div>}
  </>:<p className="ccw-muted">Tệp đính kèm hiện có được giữ nguyên khi lưu.</p>}
  {progress&&<p role="status">{progress}</p>}{error&&<p role="alert" className="ccw-error">{error}</p>}{uncertain&&<p role="status">Chưa xác nhận được kết quả lưu. Hãy đóng form và làm mới danh sách bài viết trước khi thử lại để tránh đăng trùng.</p>}
  <div className="ccgc-footer"><small className="ccw-muted">{(group.activityCapabilities?.requiresReview===undefined?group.postPolicy==='DIRECT':!group.activityCapabilities.requiresReview)?'Trạng thái cuối cùng do máy chủ xác định.':'Bài viết có thể cần ban quản trị xét duyệt.'}</small><div className="ccgc-buttons">{onCancel&&<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={onCancel}>Đóng</button>}<button type="submit" className="ccw-button ccw-primary" disabled={busy||loading||!!categoryError||!valid||uncertain}>{busy?'Đang xử lý…':post?'Lưu thay đổi':'Đăng bài'}</button></div></div>
 </form></dialog>;
}
