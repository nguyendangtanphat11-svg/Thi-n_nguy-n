// FIX-ADMIN-007


import {PostLinks} from '../../features/community/PostLinks';
import { BatchPostMediaPreview } from '../../features/admin/BatchPostMediaPreview';
import {AdminPostInspection} from '../../features/community/AdminPostInspection';
import { useEffect, useRef, useState } from 'react';
import type { CommunityModerationReviewResponseDto, CommunityModerationTargetKindDto, CommunityModerationDecisionDto } from '@community-connect/api-contracts';
import { AdminCenterLayout } from '../../layouts/AdminCenterLayout';
import { workspaceApi, request, type QueuePost } from '../../features/community/workspace-api';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';

import {postStatuses,postQuery,parsePostPage,validActionReply,type PostStatus,type PostAction,type PostPage,type ManagedPost} from '../../features/admin/admin-posts-model';
import '../../features/admin/admin-posts.css';
const actionLabels:Record<PostAction,string>={EDIT:'Chỉnh sửa',HIDE:'Ẩn',DELETE:'Xóa vĩnh viễn',REQUEUE:'Đưa về chờ duyệt'};
const labels:Record<CommunityModerationDecisionDto,string>={APPROVE:'Phê duyệt',REJECT:'Từ chối',HIDE:'Ẩn nội dung'};
const statusLabels:Record<string,string>={PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',REJECTED:'Từ chối',HIDDEN:'Đã ẩn'};
export function LegacyModerationBody({scope,initialPostId,initialKind="POST"}:{scope:string;initialPostId:string|null;initialKind?:CommunityModerationTargetKindDto}) {
  const [queue,setQueue]=useState<QueuePost[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [queueError,setQueueError]=useState('');
  const [queueBusy,setQueueBusy]=useState(true);
  const [revision,reload]=useState(0);
  const [parentPost,setParentPost]=useState<string|null>(null);
  const [review,setReview]=useState<CommunityModerationReviewResponseDto|null>(null);
  const [reason,setReason]=useState('');
  const [mediaChecked,setMediaChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const lock=useRef(false);
  function clear(){setReview(null);setMediaChecked(false);setReason('');setNotice('');setError('');}
  useEffect(()=>{const abort=new AbortController();setQueueBusy(true);setQueueError('');void workspaceApi.queue(scope,null,abort.signal).then(r=>{if(!abort.signal.aborted){setQueue(r.items);setCursor(r.nextCursor);}}).catch(e=>{if(!abort.signal.aborted)setQueueError(getApiErrorMessage(e));}).finally(()=>{if(!abort.signal.aborted)setQueueBusy(false);});return()=>abort.abort();},[scope,revision]);
  async function more(){if(!cursor||queueBusy)return;setQueueBusy(true);try{const r=await workspaceApi.queue(scope,cursor);setQueue(prev=>[...prev,...r.items.filter(x=>!prev.some(y=>y.id===x.id))]);setCursor(r.nextCursor);}catch(e){setQueueError(getApiErrorMessage(e));}finally{setQueueBusy(false);}}
  async function load(kind:CommunityModerationTargetKindDto,id:string){
    if(lock.current)return;clear();if(kind==='POST')setParentPost(id);
    lock.current=true;setBusy(true);
    try{setReview(await workspaceApi.review(scope,{kind,id}));}catch(e){setError(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}
  }
  useEffect(()=>{if(initialPostId)void load(initialKind,initialPostId);},[scope,initialPostId,initialKind]);
  async function decide(decision:CommunityModerationDecisionDto){
    if(lock.current||!review||!review.allowedDecisions.includes(decision)||(decision==='APPROVE'&&review.kind==='POST'&&!mediaChecked))return;
    if(Date.parse(review.expiresAt)<=Date.now()){setReview(null);setError('Phiên xem xét đã hết hạn. Hãy tải lại nội dung.');return;}
    if(!reason.trim()||reason.trim().length>2000){setError('Vui lòng nhập lý do kiểm duyệt (1–2.000 ký tự).');return;}
    const body={kind:review.kind,id:review.id,decision,reason:reason.trim(),snapshotToken:review.snapshotToken};
    lock.current=true;setBusy(true);setError('');setNotice('');
    // The server consumes the snapshot once. Require a fresh review after any decision attempt.
    setReview(null);
    try{const result=await workspaceApi.decide(scope,body);setNotice(`Đã ${labels[decision].toLowerCase()} #${result.id}. Trạng thái: ${statusLabels[result.status]??result.status}.`);setReason('');reload(v=>v+1);}catch(e){setError(`${getApiErrorMessage(e)} Hãy tải lại nội dung trước khi quyết định tiếp.`);}finally{lock.current=false;setBusy(false);}
  }
  const loadedReviewRef=useRef<HTMLElement|null>(null);
  useEffect(()=>{if(review&&loadedReviewRef.current){loadedReviewRef.current.scrollIntoView({block:'start'});loadedReviewRef.current.focus({preventScroll:true});}},[review]);
  const content=review?.content;
  return <div className="ccw-stack">
    <header className="ccw-banner ccw-admin-banner"><span className="ccw-kicker">QUẢN TRỊ / KIỂM DUYỆT</span><h1>Trung tâm kiểm duyệt</h1><p>Xem xét nội dung thật, quyết định có lý do và ghi nhật ký trên hệ thống.</p></header>
    <section className="ccw-panel"><div className="ccw-section-head"><h2>Bài viết chờ duyệt</h2><button type="button" className="ccw-button ccw-outline" disabled={queueBusy||busy} onClick={()=>reload(v=>v+1)}>Làm mới</button></div><p className="ccw-muted">Chọn bài viết để xem nội dung và ảnh. Không cần nhập ID.</p>{queueError&&<p role="alert" className="ccw-error">{queueError}</p>}{queueBusy&&<p role="status">Đang tải hàng đợi…</p>}{!queueBusy&&!queueError&&!queue.length&&<p className="ccw-muted">Không có bài viết chờ duyệt.</p>}{queue.map(p=><div className="ccw-queue-row" key={p.id}><div><strong>{p.title}</strong><small>#{p.id} · {new Date(p.createdAt).toLocaleString('vi-VN')}</small></div><button type="button" className="ccw-button ccw-primary" disabled={busy} onClick={()=>void load('POST',p.id)}>Xem và duyệt</button></div>)}{cursor&&<button type="button" className="ccw-button ccw-outline" disabled={queueBusy||busy} onClick={()=>void more()}>Tải thêm</button>}</section>
    {parentPost&&<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>void load('POST',parentPost)}>Tải lại bài đang xem</button>}
    {error&&<p role="alert" className="ccw-error">{error}</p>}{notice&&<p role="status" className="ccw-success">{notice}</p>}
    {review&&content?<section ref={loadedReviewRef} tabIndex={-1} style={{scrollMarginTop:100}} className="ccw-panel ccw-review"><div className="ccw-section-head"><h2>Nội dung #{review.id}</h2><span className="ccw-status" data-state={review.status}>{statusLabels[review.status]??review.status}</span></div>
      {content.kind==='POST'?<><h3>{content.title}</h3><PostLinks text={content.content} video/><BatchPostMediaPreview key={review.snapshotToken} scope={scope} postId={review.id} mediaIds={content.mediaIds} hashes={(review as typeof review & {postMediaHashes?:unknown}).postMediaHashes} onChecked={setMediaChecked}/>{!content.mediaReady&&<p role="alert" className="ccw-error">Có media chưa đủ điều kiện phê duyệt. Kiểm tra hoặc đưa media bị ẩn/từ chối về hàng đợi.</p>}</>:content.kind==='COMMENT'?<><p className="ccw-muted">Bài gốc #{content.postId}: {content.postTitle}</p>{content.ancestors.map(a=><blockquote key={a.id} className="ccw-ancestor">#{a.id}: {a.content}</blockquote>)}<PostLinks text={content.content}/></>:<div className="ccw-review-image"><img alt="Ảnh đang được xem xét" src={`data:${content.mimeType};base64,${content.imageBase64}`}/></div>}
      <div className="ccw-form"><label>Lý do kiểm duyệt<textarea rows={4} required maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Ghi rõ lý do của quyết định…" disabled={busy}/></label><p className="ccw-muted">Phiên xem xét hết hạn lúc {new Date(review.expiresAt).toLocaleTimeString('vi-VN')}. Không lưu token kiểm duyệt vào trình duyệt.</p><div className="ccw-decision-actions">{review.allowedDecisions.map(d=><button key={d} className={`ccw-button ${d==='APPROVE'?'ccw-primary':d==='REJECT'?'ccw-danger':'ccw-outline'}`} type="button" disabled={busy||!reason.trim()||(d==='APPROVE'&&review.kind==='POST'&&!mediaChecked)} onClick={()=>void decide(d)}>{d==='APPROVE'&&review.kind==='POST'?'Phê duyệt bài và media':d==='REJECT'&&review.kind==='POST'?'Từ chối bài và media':labels[d]}</button>)}</div></div></section>:!busy&&!notice&&<section className="ccw-panel ccw-empty"><span className="ccw-empty-mark">◎</span><h2>Chưa chọn nội dung</h2><p>Chọn bài từ danh sách chờ duyệt để xem nội dung và các ảnh đính kèm.</p></section>}
  </div>;
}
function AdminPosts({scope}:{scope:string}){
 const [draft,setDraft]=useState(''),[query,setQuery]=useState(''),[status,setStatus]=useState<PostStatus|''>(''),[category,setCategory]=useState('');
 const [categories,setCategories]=useState<{id:string;name:string}[]>([]),[categoryError,setCategoryError]=useState('');
 const [cursors,setCursors]=useState<(string|null)[]>([null]),[revision,setRevision]=useState(0);
 const [result,setResult]=useState<{key:string;page:PostPage}|null>(null),[listError,setListError]=useState<{key:string;message:string}|null>(null);
 const [selected,setSelected]=useState<ManagedPost|null>(null),[title,setTitle]=useState(''),[content,setContent]=useState(''),[reason,setReason]=useState('');
 const [saving,setSaving]=useState(false),[actionError,setActionError]=useState(''),[notice,setNotice]=useState('');
 const [legacy,setLegacy]=useState(false),[reviewId,setReviewId]=useState<string|null>(null);const lock=useRef(false);
 const detailRef=useRef<HTMLDialogElement|null>(null), reviewRef=useRef<HTMLDivElement|null>(null);
 useEffect(()=>{
   const dialog=detailRef.current;

   if(!selected||!dialog)return;

   if(!dialog.open)dialog.showModal();

   return ()=>{
     if(dialog.open)dialog.close();
   };
 },[selected]);
 useEffect(()=>{if(legacy&&reviewId&&reviewRef.current){reviewRef.current.scrollIntoView({block:'start'});reviewRef.current.focus({preventScroll:true});}},[legacy,reviewId]);
 const cursor=cursors[cursors.length-1]??null;
 const key=JSON.stringify([scope,query,status,category,cursor,revision,legacy]);
 const page=result?.key===key?result.page:null;
 const error=listError?.key===key?listError.message:'';
 const busy=!legacy&&!page&&!error;
 useEffect(()=>{const a=new AbortController();setCategories([]);setCategoryError('');void workspaceApi.categories(scope,a.signal).then(r=>{if(!a.signal.aborted){setCategories(r.items);if(r.nextCursor)setCategoryError('Danh mục chỉ hiển thị trang đầu; có thể dùng tất cả danh mục.');}}).catch(e=>{if(!a.signal.aborted)setCategoryError(getApiErrorMessage(e));});return()=>a.abort();},[scope]);
 useEffect(()=>{if(legacy)return;const a=new AbortController();setResult(null);setListError(null);
 void request('/moderation/posts?'+postQuery(query,status,category,cursor),scope,'GET',undefined,a.signal).then(v=>{const parsed=parsePostPage(v,cursor,status,category);if(!parsed)throw createInvalidResponseError();if(!a.signal.aborted)setResult({key,page:parsed});}).catch(e=>{if(!a.signal.aborted)setListError({key,message:getApiErrorMessage(e)});});return()=>a.abort();},[scope,query,status,category,cursor,revision,legacy,key]);
 function reset(){setSelected(null);setActionError('');setCursors([null]);setRevision(v=>v+1);}
 function choose(p:ManagedPost){if(lock.current)return;setSelected(p);setTitle(p.title);setContent(p.content);setReason('');setActionError('');setNotice('');}
 function changePage(next:(string|null)[]){if(lock.current)return;setSelected(null);setActionError('');setCursors(next);}
 function openReview(id:string|null){if(lock.current)return;setSelected(null);setReviewId(id);setLegacy(true);}
 async function apply(action:PostAction){
  if(!selected||lock.current)return;const p=selected;const why=reason.trim();
  if(!why||why.length>2000){setActionError('Nhập lý do từ 1 đến 2.000 ký tự.');return;}
  if(action==='EDIT'&&(!title.trim()||!content.trim()||title.trim().length>200||content.trim().length>10000)){setActionError('Tiêu đề hoặc nội dung không hợp lệ.');return;}
  if(action==='HIDE'&&p.status!=='APPROVED'||action==='REQUEUE'&&!['HIDDEN','REJECTED'].includes(p.status))return;
  const confirmation=action==='DELETE'
    ?`Xóa vĩnh viễn bài viết #${p.id}, các bình luận, tương tác và bài chia sẻ phụ thuộc? Thao tác này không thể khôi phục.`
    :`${actionLabels[action]} bài viết #${p.id}?`;

  if(!window.confirm(confirmation))return;
  lock.current=true;setSaving(true);setActionError('');setNotice('');
  try{const v=await request(`/moderation/posts/${p.id}/manage`,scope,'POST',{action,reason:why,updatedAt:p.updatedAt,...(action==='EDIT'?{title:title.trim(),content:content.trim()}:{})});if(!validActionReply(v,p,action))throw createInvalidResponseError();setNotice(action==='REQUEUE'?`Đã đưa bài #${p.id} về hàng đợi. Chưa công khai lại.`:`${actionLabels[action]} bài #${p.id} thành công.`);reset();}
  catch(e){setActionError(getApiErrorMessage(e)+' Hãy làm mới danh sách trước khi thử lại.');}finally{lock.current=false;setSaving(false);}
 }
 return <div className="ccw-stack">
 <header className="cca-overview-head"><span className="ccw-kicker">QUẢN LÝ NỘI DUNG</span><h2>Quản lý bài viết</h2><p>Xem, chỉnh sửa, ẩn và xóa bài viết cộng đồng.</p>{legacy&&<div className="ccw-decision-actions"><button type="button" className="ccw-button ccw-outline" disabled={saving} onClick={()=>{setLegacy(false);setReviewId(null);reset();}}>Quay lại danh sách bài viết</button></div>}</header>
 {legacy?<div ref={reviewRef} tabIndex={-1} style={{scrollMarginTop:100}}><LegacyModerationBody key={reviewId??'queue'} scope={scope} initialPostId={reviewId}/></div>:<>
 <section className="ccw-panel cca-post-directory"><div className="ccw-section-head"><h2>Danh sách bài viết</h2><button type="button" className="ccw-button ccw-outline" disabled={saving} onClick={reset}>Làm mới</button></div>
 <form className="ccw-form cca-post-filters" onSubmit={e=>{e.preventDefault();if(lock.current)return;setQuery(draft.trim());reset();}}>
 <label>Tìm kiếm<input type="search" maxLength={100} value={draft} disabled={saving} placeholder="ID, tiêu đề hoặc nội dung" onChange={e=>setDraft(e.target.value)}/></label>
 <label>Trạng thái<select value={status} disabled={saving} onChange={e=>{setStatus(e.target.value as PostStatus|'');reset();}}><option value="">Tất cả</option>{postStatuses.map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></label>
 <label>Danh mục<select value={category} disabled={saving} onChange={e=>{setCategory(e.target.value);reset();}}><option value="">Tất cả</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <button className="ccw-button ccw-primary" disabled={saving} type="submit">Tìm kiếm</button></form>
 {categoryError&&<p className="ccw-muted" role="status">Danh mục: {categoryError}</p>}
 {error&&<p className="ccw-error" role="alert">{error}</p>}{busy&&<p role="status">Đang tải bài viết…</p>}
 {page&&(!page.items.length?<p className="ccw-muted">Không có bài viết phù hợp.</p>:<div className="cca-post-table-wrap"><table className="cca-post-table"><thead><tr><th scope="col">Bài viết</th><th scope="col">Tác giả</th><th scope="col">Danh mục</th><th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th><th scope="col">Thao tác</th></tr></thead><tbody>{page.items.map(p=><tr key={p.id}><td><strong>{p.title}</strong><small>#{p.id} · {p.mediaIds.length} tệp</small></td><td>{p.author??'Thành viên'}</td><td>{p.category.name}</td><td><span className="ccw-status" data-state={p.status}>{p.status==='APPROVED'?'Đã đăng':statusLabels[p.status]}</span></td><td>{new Date(p.createdAt).toLocaleString('vi-VN')}</td><td><button type="button" className="ccw-button ccw-outline" disabled={saving} aria-expanded={selected?.id===p.id} onClick={()=>{choose(p);}}>{selected?.id===p.id?'Đang quản lý':'Quản lý'}</button></td></tr>)}</tbody></table></div>)}
 <div className="cca-post-paging"><span className="ccw-muted">Trang {cursors.length} · Tối đa 20 bài/trang</span><button type="button" className="ccw-button ccw-outline" disabled={saving||busy||cursors.length===1} onClick={()=>changePage(cursors.slice(0,-1))}>Trang trước</button><button type="button" className="ccw-button ccw-outline" disabled={saving||!page?.nextCursor} onClick={()=>{if(page?.nextCursor)changePage([...cursors,page.nextCursor]);}}>Trang sau</button></div></section>
 {notice&&<p role="status" className="ccw-success">{notice}</p>}{!selected&&actionError&&<p role="alert" className="ccw-error">{actionError}</p>}
 {selected&&<dialog
   ref={detailRef}
   className="cca-post-dialog"
   aria-labelledby="cca-post-dialog-title"
   onCancel={e=>{
     e.preventDefault();
     if(!lock.current){
       setSelected(null);
       setActionError('');
     }
   }}
 >

   <div className="cca-post-dialog-header">

     <div>
       <span className="ccw-kicker">
         BÀI VIẾT · #{selected.id}
       </span>

       <h2 id="cca-post-dialog-title">
         Quản lý bài viết
       </h2>

       <p className="ccw-muted">
         {selected.category.name}
         {' · '}
         <span className="ccw-status" data-state={selected.status}>
           {selected.status==='APPROVED'
             ?'Đã đăng'
             :statusLabels[selected.status]}
         </span>
       </p>
     </div>

     <button
       type="button"
       className="cca-post-close"
       aria-label="Đóng chi tiết"
       disabled={saving}
       onClick={()=>{
         setSelected(null);
         setActionError('');
       }}
     >×</button>

   </div>

   <div className="cca-post-dialog-body">

     <section className="cca-post-edit">

       <h3>Thông tin bài viết</h3>

       {actionError&&
         <p role="alert" className="ccw-error">
           {actionError}
         </p>
       }

       <div className="ccw-form">

         <label>Tiêu đề
           <input
             value={title}
             maxLength={200}
             disabled={saving}
             onChange={e=>setTitle(e.target.value)}
           />
         </label>

         <label>Nội dung
           <textarea
             value={content}
             rows={7}
             maxLength={10000}
             disabled={saving}
             onChange={e=>setContent(e.target.value)}
           />
         </label>

         <label>Lý do quản trị
           <textarea
             value={reason}
             rows={3}
             required
             maxLength={2000}
             placeholder="Nhập lý do chỉnh sửa, ẩn hoặc xóa..."
             disabled={saving}
             onChange={e=>setReason(e.target.value)}
           />
         </label>

         <small className="ccw-muted">
           Cần nhập lý do trước khi thực hiện thao tác.
         </small>

       </div>

       <div className="cca-post-meta">

         <strong>Thông tin cập nhật</strong>

         <span>
           {new Date(selected.updatedAt).toLocaleString('vi-VN')}
         </span>

       </div>

     </section>

     <section className="cca-post-preview">

       <h3>Xem trước bài viết</h3>

       <div className="cca-post-preview-card">

         <strong>
           {selected.author??'Thành viên'}
         </strong>

         <small className="ccw-muted">
           {new Date(selected.createdAt).toLocaleString('vi-VN')}
         </small>

         <h3>{selected.title}</h3>

         <PostLinks text={selected.content} video/>

       </div>

       <AdminPostInspection
         key={selected.id+':'+selected.updatedAt}
         scope={scope}
         postId={selected.id}
         mediaIds={selected.mediaIds}
       />

     </section>

   </div>

   <footer className="cca-post-dialog-footer">

     <button
       type="button"
       className="ccw-button ccw-danger"
       disabled={saving||!reason.trim()}
       onClick={()=>void apply('DELETE')}
     >Xóa vĩnh viễn</button>

     <div className="cca-post-footer-right">

       {selected.status==='APPROVED'&&
         <button
           type="button"
           className="ccw-button ccw-outline"
           disabled={saving||!reason.trim()}
           onClick={()=>void apply('HIDE')}
         >Ẩn bài</button>
       }

       {['HIDDEN','REJECTED'].includes(selected.status)&&
         <button
           type="button"
           className="ccw-button ccw-outline"
           disabled={saving||!reason.trim()}
           onClick={()=>void apply('REQUEUE')}
         >Đưa về chờ duyệt</button>
       }

       {selected.status==='PENDING'&&
         <button
           type="button"
           className="ccw-button ccw-outline"
           disabled={saving}
           onClick={()=>openReview(selected.id)}
         >Xử lý bài chờ duyệt</button>
       }

       <button
         type="button"
         className="ccw-button ccw-outline"
         disabled={saving}
         onClick={()=>{
           setSelected(null);
           setActionError('');
         }}
       >Đóng</button>

       <button
         type="button"
         className="ccw-button ccw-primary"
         disabled={
           saving||
           !reason.trim()||
           !title.trim()||
           !content.trim()||
           (
             title.trim()===selected.title.trim()&&
             content.trim()===selected.content.trim()
           )
         }
         onClick={()=>void apply('EDIT')}
       >{saving?'Đang xử lý...':'Lưu chỉnh sửa'}</button>

     </div>

   </footer>

 </dialog>}</>}
 </div>;
}
export default function CommunityModerationWorkspace({match,auth}:{match:RouteMatch;auth:AuthState}) {
 return <AdminCenterLayout match={match} auth={auth}>{auth.status==='authenticated'&&auth.roles.includes('ADMIN')&&auth.permissions.includes('community.moderate')?<div className="ccw-stack"><div id="cca-post-management"><AdminPosts key={auth.sessionId} scope={auth.sessionId}/></div></div>:<div className="ccw-panel ccw-empty">Bạn chưa có quyền quản lý nội dung.</div>}</AdminCenterLayout>;
}
