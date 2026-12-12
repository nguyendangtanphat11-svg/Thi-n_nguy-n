// QA-FEED-003-FIX.01
// QA-FEED-001
import '../../features/community/feed-refresh.css';
import { PublicImage } from '../../features/community/PublicPostImage';
import { SharedPostCard } from '../../features/community/SharedPostCard';
import { REPOST_CREATED_EVENT, REPOST_UI_ENABLED, SharePostDialog } from '../../features/community/SharePostDialog';
import { FeedIcon } from '../../features/community/FeedIcon';
import { ProfileLink } from '../../features/community/ProfileLink';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CommunityPostDto, CommunityOwnPostDto, CommunityPostCategoryDto, CommunityCreatePostRequestDto } from '@community-connect/api-contracts';
import {PostVideo} from '../../features/community/PostVideo';
import {safeWebUrl} from '../../features/community/PostLinks';
import {CollapsiblePostText} from '../../features/community/CollapsiblePostText';
import { useAuth } from '../../hooks/useAuth';
import {useAccountName} from '../../features/community/AccountName';
import { LivePostActions } from '../../features/community/LivePostActions';
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { workspaceApi, type SessionScope } from '../../features/community/workspace-api';
import { getApiErrorMessage } from '../../services/api-error';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import { navigate, useLocation } from '../../routes/use-location';

import { resolveFeedTab, feedViewHref, type FeedTab as Tab } from '../../features/community/feed-view';
type Draft = {title:string; content:string; categoryId:string};
const blank = ():Draft => ({title:'',content:'',categoryId:''});
const statuses:Record<string,string> = {PENDING:'Chờ duyệt',APPROVED:'Công khai',REJECTED:'Từ chối',HIDDEN:'Đã ẩn'};
const date = (value:string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)) : 'Không rõ thời gian';
export function PostCard({scope,post,owner,onEdit,onDelete,busy,inlineActions=false,collapseContent=true}: {scope:SessionScope;post:CommunityPostDto;owner?:CommunityOwnPostDto;onEdit?:(p:CommunityOwnPostDto)=>void;onDelete?:(p:CommunityOwnPostDto)=>void;busy:boolean;inlineActions?:boolean;collapseContent?:boolean}) {
  const accountName=useAccountName();
  const { auth } = useAuth();
  const ownAuthor = !!owner || (auth.status === 'authenticated' && post.author?.userId === auth.userId);
  const author = (ownAuthor ? accountName : '') || post.author?.displayName?.trim() || (owner ? 'Bài viết của bạn' : 'Thành viên cộng đồng');
  return <article className="ccw-panel ccw-post ccf-post-card">
    <div className="ccw-post-head"><ProfileLink own={ownAuthor} userId={post.author?.userId} label={`Xem hồ sơ ${author}`}><AccountAvatar own={ownAuthor} userId={post.author?.userId} name={author}/></ProfileLink><div className="ccw-post-author"><strong><ProfileLink own={ownAuthor} userId={post.author?.userId}>{author}</ProfileLink>{post.sharedPost&&<span className="cc-share-label"> đã chia sẻ một bài viết</span>}</strong><small>{date(post.createdAt)} · {post.category.name}{!owner&&<> · <FeedIcon name="globe"/></>}</small></div>{owner && <span className="ccw-status" data-state={owner.status}>{statuses[owner.status] ?? owner.status}</span>}{owner && <details className="ccf-post-menu"><summary aria-label="Tùy chọn bài viết"><FeedIcon name="more"/></summary><div><span className="ccw-muted ccw-id">ID: {owner.id}</span>{owner.status==='APPROVED'&&<a className="ccw-button ccw-outline" href={`/posts/${owner.id}`}>Xem bài viết</a>}{onEdit&&(!post.sharedPost||(REPOST_UI_ENABLED&&owner.status==='APPROVED'))&&<button type="button" className="ccw-button ccw-quiet" onClick={()=>onEdit(owner)} disabled={busy}>Chỉnh sửa</button>}{onDelete&&<button type="button" className="ccw-button ccw-danger" onClick={()=>onDelete(owner)} disabled={busy}>Xóa</button>}</div></details>}</div>
    {!post.sharedPost&&<h3>{owner ? post.title : <a href={`/posts/${post.id}`}>{post.title}</a>}</h3>}{post.content.trim()&&<CollapsiblePostText text={post.content} video enabled={collapseContent}/>}{post.sharedPost&&<SharedPostCard scope={scope} shared={post.sharedPost} collapseContent={collapseContent}/>}
    {(!owner||owner.status==='APPROVED')&&post.media.length>0&&<div className="ccw-post-images">{post.media.map(m=>m.media.mimeType==='video/mp4'?<PostVideo key={m.media.id} scope={scope} postId={post.id} mediaId={m.media.id}/>:<PublicImage key={JSON.stringify([scope,post.id,m.media.id])} scope={scope} postId={post.id} mediaId={m.media.id}/>)}</div>}
    {(!owner||owner.status==='APPROVED')&&inlineActions&&<LivePostActions scope={scope} postId={post.id} inline canShare={post.sharedPost?.state!=='UNAVAILABLE'}/>}

  </article>;
}
function FilePreview({file}:{file:File}){
  const [url,setUrl]=useState('');useEffect(()=>{const u=URL.createObjectURL(file);setUrl(u);return()=>URL.revokeObjectURL(u);},[file]);
  return url?(file.type.startsWith("video/")?<video className="ccw-file-thumb" src={url} controls playsInline preload="metadata" onLoadedData={e=>{const v=e.currentTarget;if(Number.isFinite(v.duration)&&v.duration>0.2)v.currentTime=Math.min(1,v.duration/2);}}/>:<img className="ccw-file-thumb" src={url} alt="Ảnh xem trước"/>):null;
}
export function FeedBody({scope,canPost,tab,embedded=false}: {scope:SessionScope;canPost:boolean;tab:Tab;embedded?:boolean}) {
  const accountName=useAccountName();
  const [link,setLink]=useState('');
  const [categories,setCategories] = useState<CommunityPostCategoryDto[]>([]);
  const [catError,setCatError] = useState('');
  const [categoryFilter,setCategoryFilter] = useState('');
  const [posts,setPosts] = useState<(CommunityPostDto|CommunityOwnPostDto)[]>([]);
  const [cursor,setCursor] = useState<string|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [formError,setFormError] = useState('');
  const [draft,setDraft] = useState<Draft>(blank);
  const [files,setFiles]=useState<File[]>([]);
  const [uploaded,setUploaded]=useState<string[]>([]);
  const [editing,setEditing] = useState<string|null>(null);
  const [editingRepost,setEditingRepost]=useState<CommunityOwnPostDto|null>(null);
  const [expanded,setExpanded] = useState(false);
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef=useRef<HTMLDialogElement>(null);
  const [mediaKind,setMediaKind]=useState<'media'|'video'>('media');
  const composeFocus=useRef<'media'|'video'|'link'|'title'>('title');
  useEffect(()=>{const d=dialogRef.current;if(expanded&&d&&!d.open){d.showModal();d.querySelector<HTMLElement>(`[data-compose-focus="${composeFocus.current}"]`)?.focus();}else if(!expanded&&d?.open)d.close();},[expanded]);
  const [version,reload] = useState(0);
  const [catVersion,reloadCats] = useState(0);
  const listRequest = useRef<AbortController|null>(null);
  useEffect(()=>{
    const abort = new AbortController();
    setCatError('');
    void workspaceApi.categories(scope,abort.signal).then(r=>{if(!abort.signal.aborted)setCategories(r.items);}).catch(e=>{if(!abort.signal.aborted)setCatError(getApiErrorMessage(e));});
    return ()=>abort.abort();
  },[scope,catVersion]);
  useEffect(()=>{
    const abort = new AbortController(); listRequest.current?.abort(); listRequest.current=abort;
    setPosts([]);setCursor(null);setLoading(true);setError('');
    const request = tab === 'feed' ? workspaceApi.feed(scope,null,categoryFilter,abort.signal) : scope !== null ? (tab==='following'?workspaceApi.followingFeed(scope,null,categoryFilter,abort.signal):tab==='saved'?workspaceApi.saved(scope,null,abort.signal):workspaceApi.own(scope,null,categoryFilter,abort.signal)) : Promise.reject(new Error('Session required'));
    void request.then(r=>{if(!abort.signal.aborted){setPosts(r.items);setCursor(r.nextCursor);}}).catch(e=>{if(!abort.signal.aborted)setError(getApiErrorMessage(e));}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});
    return ()=>{abort.abort();listRequest.current?.abort();};
  },[scope,tab,categoryFilter,version]);
  useEffect(()=>{
    if(tab!=='following'||scope===null)return;
    const refresh=()=>{listRequest.current?.abort();setPosts([]);setCursor(null);setLoading(true);reload(v=>v+1);};
    window.addEventListener('community-relationship-updated',refresh);
    window.addEventListener('community-profile-external-update',refresh);
    window.addEventListener('focus',refresh);
    return ()=>{window.removeEventListener('community-relationship-updated',refresh);window.removeEventListener('community-profile-external-update',refresh);window.removeEventListener('focus',refresh);};
  },[tab,scope]);
  useEffect(()=>{
    if(scope===null||tab==='saved')return;
    const refresh=(event:Event)=>{
      const detail=(event as CustomEvent<{scope:string;id:string}>).detail;
      if(detail?.scope!==scope)return;
      setNotice('Đã chia sẻ bài viết lên trang cá nhân.');
      reload(v=>v+1);
    };
    window.addEventListener(REPOST_CREATED_EVENT,refresh);
    return ()=>window.removeEventListener(REPOST_CREATED_EVENT,refresh);
  },[scope,tab]);
  function switchTab(next:Tab) { if(next===tab)return;listRequest.current?.abort();setPosts([]);setCursor(null);setLoading(true);navigate(feedViewHref(next));setNotice(''); }
  function openForm(post?:CommunityOwnPostDto,focus:'media'|'video'|'link'|'title'='title') {
    if(post?.sharedPost){if(REPOST_UI_ENABLED&&post.status==='APPROVED')setEditingRepost(post);return;}
    composeFocus.current=focus==='video'?'media':focus;setMediaKind(focus==='video'?'video':'media');
    setFiles([]);setUploaded([]);setLink('');setExpanded(true);setFormError('');setEditing(post?.id ?? null);setDraft(post ? {title:post.title,content:post.content,categoryId:post.category.id} : blank());
    
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(!canPost||scope===null||lock.current)return;
    const body:CommunityCreatePostRequestDto={title:draft.title.trim(),content:draft.content.trim(),categoryId:draft.categoryId};
    if(!body.title||!body.content||!categories.some(c=>c.id===body.categoryId)){setFormError('Vui lòng nhập tiêu đề, nội dung và chọn danh mục đang hoạt động.');return;}
    lock.current=true;setBusy(true);setFormError('');setNotice('');
    try {
      const ids=[...uploaded];
      if(!editing){
        for(const file of files.slice(ids.length)){
          ids.push(await workspaceApi.uploadPostImage(scope,file));setUploaded([...ids]);
        }
      }
      const result=editing ? await workspaceApi.update(scope,editing,body) : await workspaceApi.create(scope,{...body,...(ids.length?{mediaIds:ids}:{})});
      setFiles([]);setUploaded([]);
      listRequest.current?.abort();setPosts([]);setCursor(null);setLoading(true);setDraft(blank());setEditing(null);setExpanded(false);setCategoryFilter('');if(!embedded)navigate(result.status==='APPROVED'?'/feed':'/feed?view=own');reload(v=>v+1);
      setNotice(result.status==='PENDING' ? `Đã gửi bài viết #${result.id}. Bài viết đang chờ xử lý và chưa hiển thị công khai.` : `Đã ${editing?'cập nhật':'gửi'} bài viết #${result.id}. Trạng thái: ${statuses[result.status]??result.status}.`);
    } catch(e){setFormError(getApiErrorMessage(e));} finally{lock.current=false;setBusy(false);}
  }
  async function remove(post:CommunityOwnPostDto) {
    if(scope===null||!canPost||lock.current||!window.confirm(`Xóa bài viết #${post.id}? Bài sẽ không còn hiển thị.`))return;
    lock.current=true;setBusy(true);setError('');setNotice('');
    try{await workspaceApi.remove(scope,post.id);if(editing===post.id){setEditing(null);setDraft(blank());setExpanded(false);}setNotice(`Đã xóa bài viết #${post.id}.`);reload(v=>v+1);}catch(e){setError(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}
  }
  async function more(){
    if(!cursor||loading||lock.current)return;
    const abort=new AbortController();listRequest.current?.abort();listRequest.current=abort;setLoading(true);setError('');
    try{const r=tab==='feed'?await workspaceApi.feed(scope,cursor,categoryFilter,abort.signal):tab==='following'?await workspaceApi.followingFeed(scope!,cursor,categoryFilter,abort.signal):tab==='saved'?await workspaceApi.saved(scope!,cursor,abort.signal):await workspaceApi.own(scope!,cursor,categoryFilter,abort.signal);if(!abort.signal.aborted){setPosts(prev=>[...prev,...r.items.filter(p=>!prev.some(old=>old.id===p.id))]);setCursor(r.nextCursor);}}catch(e){if(!abort.signal.aborted)setError(getApiErrorMessage(e));}finally{if(!abort.signal.aborted)setLoading(false);}
  }
  const visible=posts;
  return <div className="ccw-stack ccf-feed-stream">
    {editingRepost&&scope!==null&&<SharePostDialog key={editingRepost.id} scope={scope} postId={editingRepost.id} editPost={editingRepost} onClose={()=>setEditingRepost(null)} onShared={()=>{setEditingRepost(null);setNotice("Đã cập nhật nội dung chia sẻ.");reload(v=>v+1);}}/>}
    {canPost && (!embedded || tab==='own') ? <section className="ccw-panel ccw-compose" aria-label="Tạo bài viết">
      {!expanded ? <><div className="ccf-composer-row"><AccountAvatar own name={accountName || "Tài khoản của bạn"}/><button className="ccw-compose-trigger" type="button" onClick={()=>openForm()}>{accountName?`${accountName}, bạn đang nghĩ gì?`:"Bạn muốn chia sẻ gì?"}</button></div><div className="ccf-composer-actions"><button type="button" onClick={()=>openForm(undefined,'media')}><FeedIcon name="photo"/><span>Ảnh</span></button><button type="button" onClick={()=>openForm(undefined,'video')}><FeedIcon name="video"/><span>Video</span></button><button type="button" onClick={()=>openForm(undefined,'link')}><FeedIcon name="link"/><span>Liên kết</span></button></div></> : <dialog ref={dialogRef} className="cc-compose-dialog" aria-labelledby="cc-compose-title" onCancel={e=>{e.preventDefault();if(!busy){setExpanded(false);setEditing(null);setDraft(blank());setFiles([]);setUploaded([]);setFormError('');}}}><form ref={formRef} onSubmit={submit} className="ccw-form"><div className="ccw-section-head"><h2 id="cc-compose-title">{editing?`Chỉnh sửa #${editing}`:'Tạo bài viết'}</h2><button type="button" className="ccw-button ccw-quiet ccf-close-compose" aria-label="Đóng form" disabled={busy} onClick={()=>{setExpanded(false);setEditing(null);setDraft(blank());setFiles([]);setUploaded([]);setFormError('');}}><FeedIcon name="close"/></button></div><div className="ccw-post-head"><AccountAvatar own name={accountName||"Tài khoản của bạn"}/><div><strong>{accountName||"Tài khoản của bạn"}</strong><p className="ccw-muted">Cộng đồng</p></div></div>
      <label>Danh mục<select required value={draft.categoryId} disabled={busy} onChange={e=>setDraft(p=>({...p,categoryId:e.target.value}))}><option value="">Chọn danh mục</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>{catError&&<p role="alert" className="ccw-error">{catError} <button type="button" onClick={()=>reloadCats(v=>v+1)}>Thử lại</button></p>}{!categories.length&&!catError&&<p className="ccw-muted">Chưa tải được danh mục hoặc chưa có danh mục hoạt động.</p>}
      <p className="ccw-muted ccf-moderation-note">Bài viết hợp lệ được đăng trực tiếp lên cộng đồng.</p><label>Tiêu đề<input data-compose-focus="title" required maxLength={200} value={draft.title} disabled={busy} placeholder="Một tiêu đề ngắn gọn" onChange={e=>setDraft(p=>({...p,title:e.target.value}))}/></label><label className="ccf-content-field"><span className="ccw-sr">Nội dung</span><textarea aria-label="Nội dung bài viết" required rows={4} maxLength={10000} value={draft.content} disabled={busy} placeholder="Hãy chia sẻ câu chuyện của bạn…" onChange={e=>setDraft(p=>({...p,content:e.target.value}))}/></label><div className="cc-link-composer"><label>Thêm liên kết website hoặc video YouTube<input data-compose-focus="link" type="text" inputMode="url" value={link} maxLength={2048} disabled={busy} onChange={e=>setLink(e.target.value)} placeholder="https://..."/></label><button className="ccw-button ccw-outline" type="button" disabled={busy||!link.trim()} onClick={()=>{const u=safeWebUrl(link.trim());if(!u){setFormError('Liên kết phải là HTTP hoặc HTTPS hợp lệ.');return;}const next=(draft.content.trim()?draft.content.trim()+'\n':'')+u.href;if(next.length>10000){setFormError('Nội dung vượt giới hạn 10.000 ký tự.');return;}setDraft(p=>({...p,content:next}));setLink('');setFormError('');}}>Thêm liên kết</button></div>{!editing&&<div className="ccw-image-picker"><label>Ảnh / video (tối đa 10 tệp, 8 MB/ảnh; 1 video MP4/WebM ≤ 100 MB, 5 phút)<input data-compose-focus="media" type="file" accept={mediaKind==='video'?'video/mp4,video/webm':'image/jpeg,image/png,video/mp4,video/webm'} multiple disabled={busy||uploaded.length>0} onChange={e=>{const selected=Array.from(e.target.files??[]);if(selected.length>10||selected.filter(f=>f.type.startsWith('video/')).length>1||selected.some(f=>!['image/jpeg','image/png','video/mp4','video/webm'].includes(f.type)||f.size>(f.type.startsWith('video/')?100:8)*1024*1024)){setFiles([]);setUploaded([]);setFormError('Tối đa 10 tệp, ảnh JPEG/PNG ≤ 8 MB; chỉ một video MP4/WebM ≤ 100 MB.');e.target.value='';return;}setFiles(selected);setUploaded([]);setFormError('');e.target.value='';}}/></label>{files.map((f,i)=><div className="ccw-file-row" key={`${i}:${f.name}`}><FilePreview file={f}/><span>{f.name}</span><span>{i<uploaded.length?'Đã tải lên':'Chờ tải lên'}</span><button type="button" className="ccw-button ccw-quiet" disabled={busy||uploaded.length>0} onClick={()=>setFiles(old=>old.filter((_,index)=>index!==i))}>Xóa tệp</button></div>)}<p className="ccw-muted">Ảnh và video được kiểm tra trước khi đăng. Video có thể cần thời gian chuyển mã; nếu lỗi, thử lại với tệp đã tải.</p></div>}
      <div className="ccw-compose-foot"><span className="ccw-muted">{draft.content.length.toLocaleString('vi-VN')} / 10.000</span><button className="ccw-button ccw-primary" type="submit" disabled={busy||!categories.length}>{busy?`Đang gửi ${uploaded.length}/${files.length} tệp…`:editing?'Lưu thay đổi':'Đăng bài'}</button></div>{formError&&<p role="alert" className="ccw-error">{formError}</p>}</form></dialog>}
    </section>: scope===null?<div className="ccw-panel ccw-guest"><p>Đăng nhập để tham gia và chia sẻ bài viết.</p><a className="ccw-button ccw-primary" href="/login">Đăng nhập</a></div>:null}
    {notice&&<p role="status" className="ccw-success">{notice}</p>}
    <div className="ccf-feed-title"><h1>{tab==='saved'?'Bài viết đã lưu':tab==='own'?'Bài viết của tôi':tab==='following'?'Bảng tin đang theo dõi':'Bảng tin'}</h1><span>Mới nhất</span></div>
    {(!embedded||tab!=='saved')&&<section className="ccw-panel ccw-toolbar">{!embedded&&<div className="ccw-tabs" aria-label="Lọc bài viết"><button aria-pressed={tab==='feed'} onClick={()=>switchTab('feed')}>Cộng đồng</button>{canPost&&<><button type="button" aria-pressed={tab==='following'} onClick={()=>switchTab('following')}>Đang theo dõi</button><button aria-pressed={tab==='own'} onClick={()=>switchTab('own')}>Của tôi</button><button aria-pressed={tab==='saved'} onClick={()=>switchTab('saved')}>Đã lưu</button></>}</div>}{tab!=='saved'&&<label className="ccw-filter"><span className="ccw-sr">Lọc danh mục</span><select value={categoryFilter} onChange={e=>{listRequest.current?.abort();setPosts([]);setCursor(null);setLoading(true);setCategoryFilter(e.target.value);}}><option value="">Tất cả danh mục</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}</section>}
    {error&&<p role="alert" className="ccw-error">{error} <button type="button" onClick={()=>reload(v=>v+1)}>Tải lại</button></p>}
    {visible.map(p=><PostCard key={p.id} scope={scope} post={p} {...(tab==='own'&&'status' in p?{owner:p as CommunityOwnPostDto,...(canPost?{onEdit:openForm,onDelete:remove}:{})}:{})} busy={busy} inlineActions={tab!=='own'||embedded||!!p.sharedPost}/>)}
    {loading&&<div className="ccw-panel ccw-empty" role="status">Đang tải bài viết…</div>}
    {!loading&&!error&&!visible.length&&<div className="ccw-panel ccw-empty"><span className="ccw-empty-mark" aria-hidden="true">◎</span><h2>{tab==='saved'?'Chưa có bài viết đã lưu':tab==='feed'?'Chưa có bài viết công khai':tab==='following'?'Chưa có bài viết từ người bạn theo dõi':'Bạn chưa có bài viết'}</h2><p>{tab==='saved'?'Bấm Lưu trên bài viết để xem lại tại đây.':tab==='feed'?'Bài viết mới sẽ xuất hiện tại đây.':tab==='following'?'Theo dõi thêm thành viên để cập nhật bài viết công khai của họ.':'Hãy chia sẻ câu chuyện đầu tiên của bạn.'}</p>{tab==='following'&&<a className="ccw-button ccw-primary" href="/search?kind=USER">Khám phá thành viên</a>}{canPost&&tab!=='saved'&&tab!=='following'&&<button type="button" className="ccw-button ccw-primary" onClick={()=>openForm()}>Tạo bài viết</button>}</div>}
    {cursor&&!loading&&<button type="button" className="ccw-button ccw-outline ccw-more" onClick={()=>void more()}>Tải thêm bài viết</button>}
  </div>;
}
export default function CommunityFeedWorkspace({match,auth}:{match:RouteMatch;auth:AuthState}) {
  const signed=auth.status==='authenticated';const scope=signed?auth.sessionId:null;
  const canPost=signed&&!auth.roles.includes('ADMIN');
  const url=useLocation();
  const view=new URLSearchParams(url.split('?')[1]??'').get('view');
  const tab=resolveFeedTab(view,canPost);
  return <WorkspaceFrame match={match} auth={auth}>{signed||auth.status==='guest'?<FeedBody key={`${scope??'guest'}:${tab}`} scope={scope} canPost={canPost} tab={tab}/>:<div className="ccw-panel ccw-empty">{auth.status==='loading'?'Đang xác định phiên đăng nhập…':'Không xác định được phiên. Vui lòng đăng nhập lại.'}<a href="/login">Đăng nhập</a></div>}</WorkspaceFrame>;
}
