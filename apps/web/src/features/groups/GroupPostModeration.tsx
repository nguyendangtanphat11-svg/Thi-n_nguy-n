import {GroupMemberIdentity} from './GroupMemberIdentity';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { groupAdminApi } from './group-admin-api';
import type { ModerationRow, ModerationDetail, ModerationPreview } from './group-admin.types';
import type { GroupPostStatus } from './group-detail.types';
import type { GroupDetail } from './group.types';
import { getApiErrorMessage } from '../../services/api-error';
import { GroupModerationMedia } from './GroupModerationMedia';
import './group-post-moderation.css';

type Props={scope:string;group:GroupDetail;onChanged:()=>void};
type Action='APPROVE'|'REJECT'|'HIDE';
const statuses:GroupPostStatus[]=['PENDING','APPROVED','REJECTED','HIDDEN'];
const labels:Record<GroupPostStatus,string>={PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',REJECTED:'Từ chối',HIDDEN:'Đã ẩn'};
const actions:Record<Action,string>={APPROVE:'Phê duyệt',REJECT:'Từ chối',HIDE:'Ẩn bài viết'};
const allowed=(g:GroupDetail)=>g.membership?.status==='ACTIVE'&&g.adminCapabilities?.posts===true;
const validReason=(v:string)=>v.trim().length>0&&v.trim().length<=2000&&!v.includes('\0')&&!/[\uD800-\uDFFF]/u.test(v);
export function GroupPostModeration(props:Props){
 if(!allowed(props.group))return <section className="ccw-panel"><p role="status">Bạn không có quyền kiểm duyệt bài viết nhóm.</p></section>;
 return <Queue key={JSON.stringify([props.scope,props.group.id,props.group.membership?.role])} {...props}/>;
}
function Queue({scope,group,onChanged}:Props){
 const gid=group.id;
 const [status,setStatus]=useState<GroupPostStatus>('PENDING'),[rows,setRows]=useState<ModerationRow[]>([]),[cursor,setCursor]=useState<string|null>(null);
 const [selected,setSelected]=useState<string|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[denied,setDenied]=useState(false);
 const live=useRef(false),flight=useRef<AbortController|null>(null),mutation=useRef(false);
 async function load(next:GroupPostStatus,after:string|null=null){
  if(!live.current||mutation.current)return;
  flight.current?.abort();const a=new AbortController();flight.current=a;
  setLoading(true);setError('');setSelected(null);if(after===null){setRows([]);setCursor(null);}
  try{
   const g=await groupAdminApi.detail(scope,gid,a.signal);
   if(a.signal.aborted||!live.current)return;
   if(!allowed(g)){setDenied(true);setRows([]);setCursor(null);return;}
   const page=await groupAdminApi.queue(scope,gid,next,after,a.signal);
   if(!a.signal.aborted&&live.current){setDenied(false);setRows(old=>after===null?page.items:[...old,...page.items.filter(p=>!old.some(o=>o.id===p.id))]);setCursor(page.nextCursor);
      if(
        after===null&&
        next==='PENDING'&&
        page.items.length
      ){
        setSelected(page.items[0]!.id);
      }}
  }catch(e){if(!a.signal.aborted&&live.current){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
  finally{if(flight.current===a){flight.current=null;if(live.current)setLoading(false);}}
 }
 useEffect(()=>{live.current=true;void load(status);return()=>{live.current=false;flight.current?.abort();};},[scope,gid,status]);
 function lock(value:boolean){mutation.current=value;if(live.current)setBusy(value);}
 function finished(message:string,changed:boolean){if(!live.current)return;setNotice(message);setSelected(null);void load(status);if(changed)onChanged();}
 return <section className="ccw-panel ccgm-panel">
  <header className="ccgm-head"><div><h2>Kiểm duyệt bài viết</h2><p className="ccw-muted">Quản lý nội dung của nhóm {group.name}</p></div><button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>{setNotice('');void load(status);}}>Làm mới</button></header>
  <div className="ccgm-filters" role="group" aria-label="Trạng thái bài viết">{statuses.map(s=><button key={s} type="button" className={`ccw-button ${s===status?'ccw-primary':'ccw-outline'}`} aria-pressed={s===status} disabled={busy} onClick={()=>{if(s===status)return;setNotice('');setSelected(null);setRows([]);setCursor(null);setLoading(true);setStatus(s);}}>{labels[s]}</button>)}</div>
  {notice&&<p role="status" className="ccgm-notice">{notice}</p>}
  {error&&<p role="alert" className="ccw-error">{error}</p>}
  {denied?<p role="alert">Quyền kiểm duyệt không còn hợp lệ.</p>:<>
   {loading&&<p role="status">Đang tải hàng đợi…</p>}
   {!loading&&!error&&!rows.length&&<p role="status" className="ccw-muted">Không có bài viết phù hợp.</p>}
   {rows.map(p=><article key={p.id} className="ccgm-row"><div className="ccgm-head"><GroupMemberIdentity
      scope={scope}
      userId={p.authorId}
      identity={p.authorIdentity}
    >
      <small>
        {new Date(p.createdAt).toLocaleString('vi-VN')}
      </small>
    </GroupMemberIdentity><span className="ccgm-status">{labels[p.status]}</span></div>
    {selected!==p.id?<><h3 className="ccgm-post-title">{p.title}</h3>
    <p className="ccgm-content">{p.content}</p><button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>setSelected(p.id)}>{p.status==='PENDING'?'Kiểm duyệt bài viết':'Xem bài viết'}</button></>:<Review key={p.id} scope={scope} gid={gid} pid={p.id} expected={status} onClose={()=>setSelected(null)} onLock={lock} onFinished={finished}/>}
   </article>)}
   {cursor!==null&&<button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>void load(status,cursor)}>Tải thêm</button>}
  </>}
 </section>;
}
type ReviewProps={scope:string;gid:string;pid:string;expected:GroupPostStatus;onClose:()=>void;onLock:(busy:boolean)=>void;onFinished:(message:string,changed:boolean)=>void};
function Review({scope,gid,pid,expected,onClose,onLock,onFinished}:ReviewProps){
 const [detail,setDetail]=useState<ModerationDetail|null>(null),[preview,setPreview]=useState<ModerationPreview|null>(null),[ready,setReady]=useState<Record<string,boolean>>({});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[previewError,setPreviewError]=useState('');
 const [choice,setChoice]=useState<Action|null>(null),[reason,setReason]=useState(''),[confirm,setConfirm]=useState(false),[revision,setRevision]=useState(0);
 const live=useRef(false),lock=useRef(false);
 useEffect(()=>{
  live.current=true;const a=new AbortController();setDetail(null);setPreview(null);setReady({});setLoading(true);setError('');setPreviewError('');setChoice(null);setReason('');setConfirm(false);
  void(async()=>{try{
   if(!allowed(await groupAdminApi.detail(scope,gid,a.signal)))throw new Error('Bạn không còn quyền kiểm duyệt.');
   const d=await groupAdminApi.postDetail(scope,gid,pid,a.signal);
   if(a.signal.aborted)return;
   if(d.status!==expected)throw new Error('Trạng thái bài viết đã thay đổi. Hãy đóng và làm mới hàng đợi.');
   setDetail(d);
   if(d.status==='PENDING'){
    try{const p=await groupAdminApi.preview(scope,gid,pid,a.signal);if(a.signal.aborted)return;if(p.decisionFingerprint!==d.decisionFingerprint)throw new Error('Bài viết đã thay đổi giữa hai lần đọc.');setPreview(p);}
    catch(e){if(!a.signal.aborted)setPreviewError(getApiErrorMessage(e));}
   }
  }catch(e){if(!a.signal.aborted){setDetail(null);setError(getApiErrorMessage(e));}}finally{if(!a.signal.aborted)setLoading(false);}})();
  return()=>{live.current=false;a.abort();};
 },[scope,gid,pid,expected,revision]);
 const allReady=!!preview&&preview.attachments.every(m=>ready[m.id]===true);
 function select(action:Action){setChoice(action);setReason('');setConfirm(false);}
 const enabled=(action:Action)=>!!detail&&(action==='APPROVE'?!!preview?.canApprove&&allReady:action==='REJECT'?detail.canReject:detail.canHide);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||loading||!detail||!choice||!enabled(choice)||!confirm||(choice!=='APPROVE'&&!validReason(reason)))return;
  const action=choice,d=detail,p=preview;lock.current=true;setBusy(true);onLock(true);let changed=false,message='';
  try{
   if(!allowed(await groupAdminApi.detail(scope,gid)))throw new Error('Bạn không còn quyền kiểm duyệt.');
   if(!live.current)return;
   if(action==='APPROVE'){
    if(!p)throw new Error('Chưa có bản xem trước hợp lệ.');
    const fresh=await groupAdminApi.preview(scope,gid,pid);
    if(!fresh.canApprove||fresh.reviewFingerprint!==p.reviewFingerprint)throw new Error('Nội dung hoặc media đã thay đổi. Cần kiểm tra lại.');
    if(!live.current)return;
    await groupAdminApi.approve(scope,gid,pid,{reviewFingerprint:p.reviewFingerprint,confirm:true});
   }else{
    const fresh=await groupAdminApi.postDetail(scope,gid,pid);
    if(fresh.decisionFingerprint!==d.decisionFingerprint||(action==='REJECT'?!fresh.canReject:!fresh.canHide))throw new Error('Bài viết đã thay đổi. Cần kiểm tra lại.');
    if(!live.current)return;
    await groupAdminApi.decidePost(scope,gid,pid,action,{decisionFingerprint:d.decisionFingerprint,reason:reason.trim(),confirm:true});
   }
   changed=true;message=actions[action]+' thành công.';
  }catch(err){message='Chưa xác nhận được thao tác. Hãy kiểm tra trạng thái mới trước khi thử lại. '+getApiErrorMessage(err);}
  finally{lock.current=false;if(live.current){setBusy(false);onLock(false);onFinished(message,changed);}}
 }
 const shown=preview??detail;
 return <div className="ccgm-review">
  <div className="ccgm-filters"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={onClose}>Thu gọn</button><button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>setRevision(n=>n+1)}>Tải lại bản xem trước</button></div>
  {loading&&<p role="status">Đang xác minh nội dung…</p>}{error&&<p role="alert" className="ccw-error">{error}</p>}
  {shown&&<><h3>{shown.title}</h3><p className="ccgm-content">{shown.content}</p><p className="ccw-muted">Cập nhật {new Date(shown.updatedAt).toLocaleString('vi-VN')}</p><p>Media: {shown.attachments.length} tệp.</p>
   {previewError&&<p role="alert" className="ccw-error">Không xác minh được media: {previewError}. Không thể phê duyệt bản này.</p>}
   {preview?<><p role="status">Ảnh và video đính kèm ({preview.attachments.filter(m=>ready[m.id]).length}/{preview.attachments.length}).</p><div className="ccgm-media">{preview.attachments.map(m=><GroupModerationMedia key={`${revision}:${preview.reviewFingerprint}:${m.id}`} scope={scope} gid={gid} pid={pid} item={m} busy={busy} onReady={(id,value)=>{setReady(old=>({...old,[id]:value}));if(!value)setConfirm(false);}}/>)}</div>{!preview.canApprove&&<p role="status">Không đủ điều kiện phê duyệt (tác giả không còn là thành viên hoạt động).</p>}</>:shown.attachments.length>0&&<p className="ccw-muted">API chi tiết chỉ cung cấp ID tệp. Không có bản xem trước media hợp lệ cho trạng thái này.</p>}
   {!loading&&<div className="ccgm-filters">{(['APPROVE','REJECT','HIDE'] as Action[]).filter(a=>a==='APPROVE'?shown.status==='PENDING':a==='REJECT'?shown.canReject:shown.canHide).map(a=><button type="button" key={a} className={`ccw-button ${a==='APPROVE'?'ccw-primary':'ccw-outline'}`} disabled={busy||!enabled(a)} onClick={()=>select(a)}>{actions[a]}</button>)}</div>}
   {choice&&<form className="ccgm-confirm" onSubmit={submit}><strong>Xác nhận {actions[choice].toLowerCase()}</strong>{choice==='APPROVE'?<p>Phê duyệt bài viết và các media kèm theo trong cùng giao dịch.</p>:<label>Lý do<textarea rows={3} maxLength={2000} value={reason} disabled={busy} onChange={e=>{setReason(e.target.value);setConfirm(false);}} required/></label>}<label className="ccgm-check"><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/>{choice==='APPROVE'?'Tôi đã kiểm tra nội dung và toàn bộ media.':'Tôi xác nhận quyết định này.'}</label><div className="ccgm-filters"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>setChoice(null)}>Hủy</button><button type="submit" className="ccw-button ccw-primary" disabled={busy||!confirm||!enabled(choice)||(choice!=='APPROVE'&&!validReason(reason))}>{busy?'Đang xử lý…':'Xác nhận'}</button></div></form>}
  </>}
 </div>;
}
