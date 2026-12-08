import { PostLikePeople } from './PostLikePeople';
import { SharePostDialog, REPOST_UI_ENABLED } from './SharePostDialog';
import { FeedIcon } from './FeedIcon';
import { ProfileLink } from './ProfileLink';
import { AccountAvatar } from './AccountAvatar';
import { useAccountName } from './AccountName';
import { useAuth } from '../../hooks/useAuth';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {getApiErrorMessage} from '../../services/api-error';
import {liveSocialApi,type InteractionState,type LiveComment} from './live-social-api';
import type {SessionScope} from './workspace-api';
import './live-social.css';
import {PostLinks} from './PostLinks';
function CommentTime({date}:{date:string}) {
 const time = new Date(date);
 const elapsed = Math.max(0, Math.floor((Date.now()-time.getTime())/60000));
 const label = !Number.isFinite(elapsed) ? 'Không rõ thời gian' : elapsed < 1 ? 'Vừa xong' : elapsed < 60 ? `${elapsed} phút` : elapsed < 1440 ? `${Math.floor(elapsed/60)} giờ` : elapsed < 10080 ? `${Math.floor(elapsed/1440)} ngày` : time.toLocaleDateString('vi-VN');
 return <time dateTime={date} title={time.toLocaleString('vi-VN')}>{label}</time>;
}
function Comments({scope,postId,parentId=null,onChange}:{scope:SessionScope;postId:string;parentId?:string|null;onChange:()=>void}){
 const accountName = useAccountName();
 const { auth } = useAuth();
 const authorName = (c: LiveComment) => (auth.status === "authenticated" && c.author?.userId === auth.userId ? accountName : "") || c.author?.displayName || "Thành viên cộng đồng";
 const [rows,setRows]=useState<LiveComment[]>([]),[cursor,setCursor]=useState<string|null>(null),[text,setText]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[reply,setReply]=useState<string|null>(null),[revision,reload]=useState(0),[menu,setMenu]=useState<string|null>(null),[operation,setOperation]=useState<{id:string;kind:'EDIT'|'HIDE'|'DELETE'|'REPORT';own?:boolean}|null>(null),[value,setValue]=useState('');const lock=useRef(false);
 useEffect(()=>{const a=new AbortController();setLoading(true);setError('');void liveSocialApi.comments(scope,postId,parentId,null,a.signal).then(r=>{if(!a.signal.aborted){setRows(r.items);setCursor(r.nextCursor);}}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));}).finally(()=>{if(!a.signal.aborted)setLoading(false);});return()=>a.abort();},[scope,postId,parentId,revision]);
 async function more(){if(!cursor||lock.current)return;lock.current=true;setBusy(true);try{const r=await liveSocialApi.comments(scope,postId,parentId,cursor);setRows(prev=>[...prev,...r.items.filter(c=>!prev.some(p=>p.id===c.id))]);setCursor(r.nextCursor);}catch(e){setError(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}}
 async function send(e:FormEvent<HTMLFormElement>){e.preventDefault();if(scope===null||lock.current||!text.trim())return;lock.current=true;setBusy(true);setError('');setNotice('');try{await liveSocialApi.addComment(scope,postId,text.trim(),parentId);setText('');reload(v=>v+1);onChange();}catch(e){setError(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}}
 function choose(c:LiveComment,kind:'EDIT'|'HIDE'|'DELETE'|'REPORT',own=false){setOperation({id:c.id,kind,own});setValue(kind==='EDIT'?c.content:'');setMenu(null);setError('');setNotice('');}
 async function apply(e:FormEvent<HTMLFormElement>){e.preventDefault();if(scope===null||lock.current||!operation)return;const {kind,id,own}=operation;if(!(kind==='DELETE'&&own)&&!value.trim())return;lock.current=true;setBusy(true);setError('');try{if(kind==='EDIT')await liveSocialApi.editComment(scope,postId,id,value.trim());else if(kind==='REPORT')await liveSocialApi.reportComment(scope,id,value.trim());else if(kind==='DELETE'&&own)await liveSocialApi.deleteComment(scope,postId,id);else await liveSocialApi.manageComment(scope,postId,id,kind,value.trim());setOperation(null);setValue('');if(kind==='REPORT')setNotice('Đã gửi báo cáo.');else{reload(v=>v+1);onChange();}}catch(e){setError(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}}
 const composer = scope!==null && <form onSubmit={send} className="cc-live-compose">
  <AccountAvatar own name={accountName || "Tài khoản của bạn"} size={parentId?'xs':'sm'}/>
  <div className="cc-comment-input"><textarea aria-label={parentId?'Viết trả lời':'Viết bình luận'} placeholder={parentId?'Viết câu trả lời…':'Viết bình luận…'} required rows={1} maxLength={2000} value={text} onChange={e=>setText(e.target.value)} disabled={busy} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(text.trim()&&!busy)e.currentTarget.form?.requestSubmit();}}}/>
   <button type="submit" aria-label="Gửi" title="Gửi" disabled={busy||!text.trim()}><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 3l19 9-19 9 3-8 10-1-10-1z"/></svg></button></div>
 </form>;
 const displayed = parentId ? [...rows].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)) : rows;
 return <div className={'cc-live-comments'+(parentId?' cc-live-replies':' cc-live-roots')}>
  {!parentId&&composer}
  {notice&&<p className="ccw-success" role="status">{notice}</p>}
  {error&&<p className="ccw-error" role="alert">{error}</p>}
  {loading?<p className="cc-comment-status" role="status">Đang tải…</p>:!rows.length&&!error&&!parentId?<p className="cc-comment-status">Chưa có bình luận.</p>:null}
  {displayed.map(c=><article className="cc-live-comment" key={c.id}>
   <div className="cc-comment-main">
    <ProfileLink userId={c.author?.userId} label={`Xem hồ sơ ${authorName(c)}`}><AccountAvatar userId={c.author?.userId} name={authorName(c)} size={parentId?'xs':'sm'}/></ProfileLink>
    <div className="cc-comment-body">
     <div className="cc-comment-line"><div className="cc-comment-bubble"><strong><ProfileLink userId={c.author?.userId}>{authorName(c)}</ProfileLink></strong><PostLinks text={c.content}/></div>
     {scope!==null&&(c.canEdit||c.canManage||c.canReport)&&<div className="cc-comment-menu"><button type="button" aria-label="Tùy chọn bình luận" aria-expanded={menu===c.id} onClick={()=>setMenu(v=>v===c.id?null:c.id)}><FeedIcon name="more"/></button>{menu===c.id&&<div className="cc-comment-menu-panel">{c.canEdit&&<><button onClick={()=>choose(c,'EDIT')}>Chỉnh sửa</button><button onClick={()=>choose(c,'DELETE',true)}>Xóa bình luận của tôi</button></>}{c.canManage&&<><button onClick={()=>choose(c,'HIDE')}>Ẩn bình luận</button><button onClick={()=>choose(c,'DELETE')}>Xóa bình luận</button></>}{c.canReport&&<button onClick={()=>choose(c,'REPORT')}>Báo cáo</button>}</div>}</div>}</div>
     <div className="cc-comment-meta"><CommentTime date={c.createdAt}/>{parentId===null&&<button type="button" aria-expanded={reply===c.id} onClick={()=>setReply(v=>v===c.id?null:c.id)}>{reply===c.id?'Ẩn phản hồi':'Trả lời · Xem phản hồi'}</button>}</div>
     {operation?.id===c.id&&<form className="cc-live-comment-form" onSubmit={apply}><label>{operation.kind==='EDIT'?'Nội dung mới':operation.kind==='DELETE'&&operation.own?'Xác nhận xóa bình luận?':'Lý do'}{!(operation.kind==='DELETE'&&operation.own)&&<textarea required maxLength={2000} value={value} onChange={e=>setValue(e.target.value)} rows={2}/>}</label><div className="cc-live-action-row"><button type="submit" disabled={busy}>Xác nhận</button><button type="button" onClick={()=>setOperation(null)}>Hủy</button></div></form>}
     {reply===c.id&&parentId===null&&<Comments scope={scope} postId={postId} parentId={c.id} onChange={onChange}/>}
    </div>
   </div>
  </article>)}
  {cursor&&<button className="cc-comment-more" type="button" disabled={busy} onClick={()=>void more()}>{parentId?'Xem thêm phản hồi':'Xem thêm bình luận'}</button>}
  {parentId&&composer}
 </div>;
}
type LiveActionsProps = {scope:SessionScope; postId:string; inline?:boolean; canShare?:boolean};
export function LivePostActions(props:LiveActionsProps) {
  return <ScopedLiveActions key={JSON.stringify([props.scope,props.postId])} {...props}/>;
}
function ScopedLiveActions({scope,postId,inline=false,canShare=true}:LiveActionsProps){
 const [state,setState]=useState<InteractionState|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[report,setReport]=useState(false),[reason,setReason]=useState(''),[opened,setOpened]=useState(!inline),[revision,reload]=useState(0);const lock=useRef(false);
 const [sharing,setSharing]=useState(false);
 useEffect(()=>{const a=new AbortController();if(scope!==null)void liveSocialApi.state(scope,postId,a.signal).then(v=>{if(!a.signal.aborted)setState(v);}).catch(e=>{if(!a.signal.aborted)setError(getApiErrorMessage(e));});return()=>a.abort();},[scope,postId,revision]);
 async function action(kind:'likes'|'saves'|'report'){if(scope===null||lock.current||(!state&&kind!=='report'))return;lock.current=true;setBusy(true);setError('');setNotice('');try{if(kind==='report'){await liveSocialApi.report(scope,postId,reason.trim());setReport(false);setReason('');setNotice('Đã gửi báo cáo.');}else{await liveSocialApi.toggle(scope,postId,kind,kind==='likes'?!state!.liked:!state!.saved);setState(await liveSocialApi.state(scope,postId));}}catch(e){setError(getApiErrorMessage(e));}finally{lock.current=false;setBusy(false);}}
 return <section className={'cc-live-social'+(inline?' cc-live-inline':' ccw-panel')} aria-label="Tương tác bài viết">{state&&<div className="cc-live-counts"><PostLikePeople scope={scope} postId={postId} count={state.likeCount}/><button type="button" onClick={()=>setOpened(v=>!v)}>{state.totalCommentCount} bình luận</button><span>{state.shareCount} lượt chia sẻ</span></div>}<div className="cc-live-action-row cc-social-buttons">{scope!==null&&<button type="button" aria-pressed={state?.liked??false} disabled={busy||!state} onClick={()=>void action('likes')}><FeedIcon name="like"/><span>{state?.liked?'Đã thích':'Thích'}</span></button>}<button type="button" aria-expanded={opened} onClick={()=>setOpened(v=>!v)}><FeedIcon name="comment"/><span>Bình luận</span></button>{scope!==null&&<><button type="button" disabled={busy||!state||!REPOST_UI_ENABLED||!canShare} title={!REPOST_UI_ENABLED?'Chức năng đang được hoàn thiện':!canShare?'Bài viết gốc không còn khả dụng':undefined} onClick={()=>{setError('');setNotice('');setSharing(true);}}><FeedIcon name="share"/><span>Chia sẻ</span></button><button type="button" aria-pressed={state?.saved??false} disabled={busy||!state} onClick={()=>void action('saves')}><FeedIcon name="bookmark"/><span>{state?.saved?'Đã lưu':'Lưu'}</span></button><details className="ccf-post-menu"><summary aria-label="Tùy chọn tương tác"><FeedIcon name="more"/></summary><div><button type="button" onClick={async e=>{e.currentTarget.closest('details')?.removeAttribute('open');const url=new URL(`/posts/${postId}`,window.location.origin).href;try{await navigator.clipboard.writeText(url);setNotice('Đã sao chép liên kết bài viết.');}catch{setNotice('Liên kết: '+url);}}}>Sao chép liên kết</button><button type="button" onClick={e=>{setReport(v=>!v);e.currentTarget.closest('details')?.removeAttribute('open');}}>Báo cáo</button></div></details></>}{scope===null&&<a href="/login">Đăng nhập để tương tác</a>}</div>{report&&<form className="cc-live-comment-form" onSubmit={e=>{e.preventDefault();if(reason.trim())void action('report');}}><label>Lý do báo cáo<textarea required maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label><button className="ccw-button ccw-primary" disabled={busy||!reason.trim()}>Gửi báo cáo</button></form>}{error&&<p className="ccw-error" role="alert">{error} <button type="button" onClick={()=>{setError('');reload(v=>v+1);}}>Thử lại</button></p>}{notice&&<p className="ccw-success" role="status">{notice}</p>}{sharing&&scope!==null&&<SharePostDialog scope={scope} postId={postId} onClose={()=>setSharing(false)} onShared={()=>{setSharing(false);setNotice('Đã chia sẻ bài viết lên trang cá nhân.');reload(v=>v+1);}}/>}{opened&&<Comments key={`${scope??'guest'}:${postId}`} scope={scope} postId={postId} onChange={()=>reload(v=>v+1)}/>}</section>;
}
