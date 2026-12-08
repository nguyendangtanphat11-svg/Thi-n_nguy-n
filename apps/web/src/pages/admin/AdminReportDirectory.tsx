import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAdminRead } from '../../features/admin/useAdminRead';
import { request } from '../../features/community/workspace-api';
import { createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import { parseReportPage, parseReportDetail, record, reportStates, reportLabels, decisionLabels, type ReportRow, type ReportDetail, type ReportDecision } from '../../features/admin/admin-reports-model';
import '../../features/admin/admin-reports.css';
const targetLabels:Record<string,string>={PENDING:'Chờ duyệt',APPROVED:'Đã duyệt',REJECTED:'Từ chối',HIDDEN:'Đã ẩn',DELETED:'Đã xóa'};
const format=(date:string)=>new Date(date).toLocaleString('vi-VN');
export default function AdminReportDirectory({scope}:{scope:string}){
 const [filter,setFilter]=useState({q:'',status:'ALL',target:''});
 const [pages,setPages]=useState<string[]>([]);
 const [selected,select]=useState<ReportRow>();
 const [detail,setDetail]=useState<ReportDetail>();
 const [pending,setPending]=useState<ReportDecision>();
 const [note,setNote]=useState('');
 const [error,setError]=useState('');
 const [notice,setNotice]=useState<{id:string;text:string}>();
 const [busy,setBusy]=useState(false);
 const lock=useRef(false),read=useRef<AbortController|null>(null),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;read.current?.abort();};},[]);
 const params=new URLSearchParams({limit:'20',status:filter.status});
 if(filter.q)params.set('q',filter.q);if(filter.target)params.set('target',filter.target);const cursor=pages.at(-1);if(cursor)params.set('cursor',cursor);
 const {data,error:loadError,retry}=useAdminRead(scope,'/moderation/reports?'+params,parseReportPage);
 function clear(){read.current?.abort();read.current=null;select(undefined);setDetail(undefined);setPending(undefined);setNote('');setError('');}
 function search(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current)return;const f=new FormData(e.currentTarget);clear();setNotice(undefined);setPages([]);setFilter({q:String(f.get('q')??'').trim(),status:String(f.get('status')??'ALL'),target:String(f.get('target')??'')});retry();}
 async function open(row:ReportRow){
  if(lock.current)return;clear();setNotice(undefined);select(row);const a=new AbortController();read.current=a;
  try{const v=await request('/moderation/reports/'+row.id+'/detail',scope,'GET',undefined,a.signal);if(!a.signal.aborted&&active.current)setDetail(parseReportDetail(v,row));}
  catch(e){if(!a.signal.aborted&&active.current)setError(getApiErrorMessage(e));}
 }
 async function submit(){
  if(!selected||!detail||!pending||detail.status!=='PENDING'||lock.current)return;
  const row=selected,choice=pending;lock.current=true;setBusy(true);setError('');setNotice(undefined);
  try{const v=await request('/moderation/reports/'+row.id+'/decision',scope,'POST',{decision:choice,reason:note.trim(),revision:detail.revision});
   if(!record(v)||v.id!==row.id||v.status!==choice)throw createInvalidResponseError();
   if(active.current){clear();setNotice({id:row.id,text:decisionLabels[choice]+' thành công.'});retry();}
  }catch(e){if(active.current){setError(getApiErrorMessage(e)+' Hãy tải lại chi tiết trước khi thử lại.');setPending(undefined);setDetail(undefined);}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function page(next:string[]){if(lock.current)return;clear();setNotice(undefined);setPages(next);}
 return <section className="ccw-panel ccw-stack"><h1>Quản lý báo cáo vi phạm</h1>
  <form className="ccw-form cca-report-filters" onSubmit={search}>
   <label>Tìm kiếm<input name="q" type="search" maxLength={100} placeholder="ID, lý do hoặc ID nội dung" disabled={busy}/></label>
   <label>Trạng thái<select name="status" disabled={busy}><option value="ALL">Tất cả</option>{reportStates.map(s=><option key={s} value={s}>{reportLabels[s]}</option>)}</select></label>
   <label>Loại nội dung<select name="target" disabled={busy}><option value="">Tất cả</option><option value="POST">Bài viết</option><option value="COMMENT">Bình luận</option></select></label>
   <button className="ccw-button ccw-primary" disabled={busy}>Tìm kiếm</button><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>{clear();setNotice(undefined);retry();}}>Làm mới</button>
  </form>
  {loadError?<p className="ccw-error" role="alert">{loadError}</p>:!data?<p role="status">Đang tải báo cáo…</p>:<>
   {!data.items.length&&<p>Không có báo cáo phù hợp.</p>}
   {data.items.map(row=><article key={row.id} className="cca-report-row">
    <div className="cca-report-head"><div><strong>Báo cáo #{row.id}</strong><small>{row.commentId?'Bình luận #'+row.commentId:'Bài viết #'+row.postId} · {format(row.createdAt)}</small></div><span className="ccw-status" data-state={row.status}>{reportLabels[row.status]}</span></div>
    <p><strong>Người báo cáo:</strong> {row.reporter??'Thành viên'}</p><p className="cca-report-text">{row.reason}</p>
    <div className="cca-report-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} aria-expanded={selected?.id===row.id} onClick={()=>selected?.id===row.id?clear():void open(row)}>{selected?.id===row.id?'Đóng chi tiết':row.status==='PENDING'?'Xem và xử lý':'Chi tiết'}</button></div>
    {notice?.id===row.id&&<p role="status" className="ccw-success">{notice.text}</p>}
    {selected?.id===row.id&&<section className="cca-report-inline" aria-label={'Chi tiết báo cáo '+row.id}>
     {error&&<p role="alert" className="ccw-error">{error}</p>}
     {!detail?(error?<button className="ccw-button ccw-outline" type="button" onClick={()=>void open(row)}>Tải lại chi tiết</button>:<p role="status">Đang tải nội dung…</p>):<>
      <h3>Nội dung bị báo cáo</h3><p>Trạng thái báo cáo: {reportLabels[detail.status]}</p><p>Trạng thái nội dung: {targetLabels[detail.targetStatus]??detail.targetStatus}</p>
      <p><strong>Bài viết #{detail.postId}:</strong> {detail.postTitle??'Không còn khả dụng'}</p>
      {detail.content===null?<p>Nội dung đã xóa hoặc không còn khả dụng.</p>:<p className="cca-report-text">{detail.content}</p>}
      <div className="cca-report-actions"><a href={'/posts/'+detail.postId}>Mở bài gốc (nếu được phép xem)</a><a href="/admin/moderation">Quản lý bài viết</a>{detail.kind==='COMMENT'&&<a href="/admin/comments">Quản lý bình luận</a>}</div>
      <h3>Lịch sử xử lý của bạn</h3>{detail.history.length?detail.history.map(h=><div key={h.id} className="cca-report-history"><strong>{decisionLabels[h.decision]}</strong><small>{format(h.createdAt)}</small>{h.note&&<p className="cca-report-text">{h.note}</p>}</div>):<p className="ccw-muted">Chưa có quyết định của bạn cho báo cáo này.</p>}
      {detail.status==='PENDING'&&<><p className="ccw-muted">Xử lý báo cáo không tự động ẩn hoặc xóa nội dung. Kiểm duyệt nội dung ở trang quản lý tương ứng.</p>
       {!pending?<div className="cca-report-actions">{(['RESOLVED','DISMISSED'] as const).map(d=><button key={d} type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>setPending(d)}>{decisionLabels[d]}</button>)}</div>:<div className="ccw-form"><strong>{decisionLabels[pending]}?</strong><label>Ghi chú (không bắt buộc)<textarea rows={3} maxLength={2000} value={note} disabled={busy} onChange={e=>setNote(e.target.value)}/></label><div className="cca-report-actions"><button type="button" className="ccw-button ccw-primary" disabled={busy} onClick={()=>void submit()}>{busy?'Đang xử lý…':'Xác nhận'}</button><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>setPending(undefined)}>Hủy</button></div></div>}</>}
     </>}
    </section>}
   </article>)}
   {notice&&!data.items.some(r=>r.id===notice.id)&&<p role="status" className="ccw-success">Báo cáo #{notice.id}: {notice.text}</p>}
   <div className="cca-report-actions"><small>Trang {pages.length+1}</small><button type="button" className="ccw-button ccw-outline" disabled={busy||pages.length===0} onClick={()=>page(pages.slice(0,-1))}>Trang trước</button><button type="button" className="ccw-button ccw-outline" disabled={busy||!data.next} onClick={()=>{if(data.next)page([...pages,data.next]);}}>Trang sau</button></div>
  </>}
 </section>;
}
