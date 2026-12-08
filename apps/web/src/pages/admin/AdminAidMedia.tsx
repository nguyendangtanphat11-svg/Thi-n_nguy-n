import {useEffect,useRef,useState} from 'react';
import {sessionManager} from '../../features/auth/session-manager';
import {isId,request} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';

type Media={id:string;kind:'support'|'resource';recordId:string;mimeType:'image/jpeg'|'image/png'|'video/mp4';fileSize:string;createdAt:string};
type Page={items:Media[];nextCursor:string|null};
const path='/admin/mutual-aid/media';
function validMedia(value:unknown):value is Media{
 if(!value||typeof value!=='object')return false;
 const row=value as Record<string,unknown>;
 return isId(row.id)&&['support','resource'].includes(String(row.kind))&&isId(row.recordId)&&['image/jpeg','image/png','video/mp4'].includes(String(row.mimeType))&&typeof row.fileSize==='string'&&/^[1-9][0-9]{0,8}$/.test(row.fileSize)&&typeof row.createdAt==='string';
}
function validPage(value:unknown):value is Page{
 return !!value&&typeof value==='object'&&'items' in value&&Array.isArray(value.items)&&value.items.every(validMedia)&&'nextCursor' in value&&(value.nextCursor===null||typeof value.nextCursor==='string');
}
function Preview({scope,item}:{scope:string;item:Media}){
 const [src,setSrc]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const url=useRef(''),controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>{controller.current?.abort();if(url.current)URL.revokeObjectURL(url.current);},[]);
 async function open(){
  if(controller.current)return;
  const abort=new AbortController();controller.current=abort;setLoading(true);setError('');
  try{
   if(item.mimeType==='video/mp4'){
    const snapshot=sessionManager.getSnapshot().auth;
    if(snapshot.status!=='authenticated'||snapshot.sessionId!==scope)throw new Error('Phiên đăng nhập đã thay đổi.');
    const token=await sessionManager.getAccessToken();
    const response=await fetch('/api/v1'+path+'/'+item.id+'/video',{headers:{Authorization:`Bearer ${token}`,Accept:'video/mp4'},credentials:'omit',mode:'same-origin',cache:'no-store',redirect:'error',signal:abort.signal});
    if(!response.ok||response.headers.get('content-type')?.split(';')[0]!=='video/mp4')throw new Error('Không thể xem video.');
    const blob=await response.blob();
    if(blob.size<1||blob.size>100*1024*1024)throw new Error('Video không hợp lệ.');
    const current=sessionManager.getSnapshot().auth;
    if(current.status!=='authenticated'||current.sessionId!==scope)throw new Error('Phiên đăng nhập đã thay đổi.');
    if(!abort.signal.aborted){url.current=URL.createObjectURL(blob);setSrc(url.current);}
   }else{
    const value=await request(path+'/'+item.id+'/image',scope,'GET',undefined,abort.signal);
    if(!value||typeof value!=='object'||!('mimeType' in value)||value.mimeType!==item.mimeType||!('imageBase64' in value)||typeof value.imageBase64!=='string'||value.imageBase64.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(value.imageBase64))throw new Error('Ảnh không hợp lệ.');
    if(!abort.signal.aborted)setSrc('data:'+item.mimeType+';base64,'+value.imageBase64);
   }
  }catch(reason){if(!abort.signal.aborted)setError(getApiErrorMessage(reason));}
  finally{if(controller.current===abort)controller.current=null;if(!abort.signal.aborted)setLoading(false);}
 }
 return <div className="ccw-stack">
  {src?item.mimeType==='video/mp4'?<video controls playsInline preload="metadata" src={src} style={{maxWidth:'100%',maxHeight:420}}/>:<img src={src} alt="Tệp tương trợ đang được xét duyệt" style={{maxWidth:'100%',maxHeight:420,objectFit:'contain'}}/>:<button type="button" className="ccw-button ccw-outline" disabled={loading} onClick={()=>void open()}>{loading?'Đang tải…':'Xem tệp để duyệt'}</button>}
  {error&&<p role="alert">{error}</p>}
 </div>;
}
export default function AdminAidMedia({scope}:{scope:string}){
 const [cursor,setCursor]=useState(''),[revision,reload]=useState(0),[page,setPage]=useState<Page>(),[selected,select]=useState<Media>();
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),mutation=useRef<AbortController|null>(null);
 useEffect(()=>{
  const abort=new AbortController();setPage(undefined);setError('');
  void request(path+'?limit=20'+(cursor?'&cursor='+encodeURIComponent(cursor):''),scope,'GET',undefined,abort.signal)
   .then(value=>{if(!validPage(value))throw new Error('Hàng đợi tệp không hợp lệ.');if(!abort.signal.aborted)setPage(value);})
   .catch(reason=>{if(!abort.signal.aborted)setError(getApiErrorMessage(reason));});
  return()=>abort.abort();
 },[scope,cursor,revision]);
 useEffect(()=>()=>mutation.current?.abort(),[scope]);
 return <section className="ccw-panel ccw-stack">
  <h2>Ảnh và video tương trợ chờ duyệt</h2>
  <p className="ccw-muted">Tệp chỉ xuất hiện trên bài viết sau khi người đăng chọn công khai và quản trị viên chấp thuận.</p>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!page&&!error&&<p role="status">Đang tải hàng đợi…</p>}
  {page?.items.length===0&&<p>Không có tệp đang chờ trong khu vực được phân công.</p>}
  {page?.items.map(item=><div className="ccw-queue-row" key={item.id}>
   <span>{item.mimeType==='video/mp4'?'Video':'Ảnh'} #{item.id} · {item.kind==='support'?'Yêu cầu hỗ trợ':'Vật phẩm'} #{item.recordId} · {new Date(item.createdAt).toLocaleDateString('vi-VN')}</span>
   <button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>{select(item);setError('');setNotice('');}}>Xem để duyệt</button>
  </div>)}
  {cursor&&<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>{setCursor('');select(undefined);}}>Trang đầu</button>}
  {page?.nextCursor&&<button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>{setCursor(page.nextCursor??'');select(undefined);}}>Trang sau</button>}
  {selected&&<section className="ccw-stack" key={selected.id}>
   <h3>Duyệt tệp #{selected.id}</h3>
   <a href={(selected.kind==='support'?'/support/requests/':'/resources/')+selected.recordId}>Xem bài tương trợ</a>
   <Preview scope={scope} item={selected}/>
   <form className="ccw-form" onSubmit={async event=>{
    event.preventDefault();if(mutation.current)return;
    const form=new FormData(event.currentTarget),decision=form.get('decision'),reason=String(form.get('reason')??'').trim();
    if(!['APPROVED','REJECTED'].includes(String(decision))||!reason)return;
    if(!window.confirm(decision==='APPROVED'?'Duyệt và cho phép tệp hiển thị công khai?':'Từ chối tệp này?'))return;
    const abort=new AbortController();mutation.current=abort;setBusy(true);setError('');setNotice('');
    try{await request(path+'/'+selected.id+'/decision',scope,'POST',{decision,reason},abort.signal);if(!abort.signal.aborted){setNotice('Đã lưu quyết định cho tệp #'+selected.id+'.');select(undefined);reload(value=>value+1);}}
    catch(reason){if(!abort.signal.aborted)setError(getApiErrorMessage(reason));}
    finally{if(mutation.current===abort)mutation.current=null;setBusy(false);}
   }}>
    <label>Quyết định<select name="decision"><option value="APPROVED">Duyệt công khai</option><option value="REJECTED">Từ chối</option></select></label>
    <label>Lý do quyết định<textarea name="reason" required maxLength={500}/></label>
    <label><input type="checkbox" required/> Tôi đã xem tệp và kiểm tra thông tin riêng tư trước khi quyết định.</label>
    <button className="ccw-button ccw-primary" disabled={busy}>Lưu quyết định</button>
   </form>
  </section>}
 </section>;
}
