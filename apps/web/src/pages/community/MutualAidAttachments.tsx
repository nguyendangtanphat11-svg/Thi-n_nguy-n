import {useEffect,useRef,useState} from 'react';
import {request,isId} from '../../features/community/workspace-api';
import {sessionManager} from '../../features/auth/session-manager';
import {getApiErrorMessage} from '../../services/api-error';
export type Attachment={id:string;mimeType:string;status:'PENDING'|'APPROVED'|'REJECTED';fileSize:string;visibility?:'PRIVATE'|'PUBLIC';originalName?:string};
export type AttachmentAvailability={enabled:boolean;video:boolean;readable:boolean;directPublish?:boolean;resourceDirectPublish?:boolean};
export const attachmentPath=(kind:'support'|'resource',id:string)=>'/mutual-aid/'+kind+'/'+id+'/attachments';
function attachment(v:unknown):v is Attachment{return !!v&&typeof v==='object'&&'id' in v&&isId(v.id)&&'mimeType' in v&&['image/jpeg','image/png','video/mp4'].includes(String(v.mimeType))&&'status' in v&&['PENDING','APPROVED','REJECTED'].includes(String(v.status))&&'fileSize' in v&&typeof v.fileSize==='string'&&/^[1-9][0-9]{0,8}$/.test(v.fileSize)&&(!('visibility' in v)||['PRIVATE','PUBLIC'].includes(String(v.visibility)))&&(!('originalName' in v)||(typeof v.originalName==='string'&&v.originalName.length<=255));}
export async function uploadAttachment(scope:string,kind:'support'|'resource',id:string,file:File,publish=false){const body=new FormData();body.append('file',file,file.name);const v=await request(attachmentPath(kind,id)+(publish?'/public':''),scope,'POST',body);if(!attachment(v)||(publish?(v.status!=='APPROVED'||v.visibility!=='PUBLIC'):v.status!=='PENDING'))throw new Error('Chưa xác nhận được tệp đính kèm.');return v;}
function checkScope(scope:string){const a=sessionManager.getSnapshot().auth;if(a.status!=='authenticated'||a.sessionId!==scope)throw new Error('Phiên đăng nhập đã thay đổi.');}
// CHAT04_C0405B: published attachments use explicit management endpoints.
function AttachmentPreview({scope,path,item,onChanged,managePublished=false,directPublish=false,readOnly=false}:{scope:string;path:string;item:Attachment;onChanged:()=>void;managePublished?:boolean;directPublish?:boolean;readOnly?:boolean}){
 const [src,setSrc]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false),[changing,setChanging]=useState(false);const live=useRef(true),controller=useRef<AbortController|null>(null),url=useRef('');
 useEffect(()=>{live.current=true;return()=>{live.current=false;controller.current?.abort();if(url.current)URL.revokeObjectURL(url.current);};},[]);
 const readPath=path;
 async function open(){if(controller.current)return;const c=new AbortController();controller.current=c;setLoading(true);setError('');try{
  if(item.mimeType==='video/mp4'){
   checkScope(scope);const token=await sessionManager.getAccessToken();checkScope(scope);
   const r=await fetch('/api/v1'+readPath+'/'+item.id+'/video',{headers:{Authorization:`Bearer ${token}`,Accept:'video/mp4'},credentials:'omit',mode:'same-origin',cache:'no-store',redirect:'error',signal:c.signal});checkScope(scope);
   if(!r.ok||r.headers.get('content-type')?.split(';')[0]!=='video/mp4'||Number(r.headers.get('content-length'))>100*1024*1024)throw new Error('Video chưa khả dụng.');const blob=await r.blob();checkScope(scope);if(blob.size<1||blob.size>100*1024*1024)throw new Error('Video không hợp lệ.');if(!live.current)return;url.current=URL.createObjectURL(blob);setSrc(url.current);
  }else{
   const v=await request(readPath+'/'+item.id+'/image',scope,'GET',undefined,c.signal);
   if(!v||typeof v!=='object'||!('mimeType' in v)||v.mimeType!==item.mimeType||!('imageBase64' in v)||typeof v.imageBase64!=='string'||v.imageBase64.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(v.imageBase64))throw new Error('Ảnh không hợp lệ.');if(live.current)setSrc('data:'+v.mimeType+';base64,'+v.imageBase64);
  }
 }catch(e){if(live.current&&!c.signal.aborted)setError(getApiErrorMessage(e));}finally{controller.current=null;if(live.current)setLoading(false);}}
  async function manage(action:'PUBLIC'|'PRIVATE'|'REMOVE'){
   if(changing||!item.visibility)return;
   if(action==='PUBLIC'&&(!directPublish||item.status==='REJECTED'))return;
   if(action==='PUBLIC'&&!window.confirm('Công khai tệp này? Chỉ tiếp tục nếu không có thông tin riêng tư hoặc hình ảnh người chưa đồng ý.'))return;
   if(action==='REMOVE'&&!window.confirm('Gỡ tệp khỏi bài đăng? Tệp sẽ không còn xuất hiện trên bài. Dữ liệu gốc không bị xóa.'))return;
   setChanging(true);setError('');
   try{const v=await request(path+'/'+item.id+'/manage',scope,'PATCH',{action,expectedVisibility:item.visibility,expectedStatus:item.status});
    if(!v||typeof v!=='object'||!('id' in v)||v.id!==item.id||!('removed' in v)||v.removed!==(action==='REMOVE')||!('visibility' in v)||v.visibility!==(action==='PUBLIC'?'PUBLIC':'PRIVATE'))throw new Error('Chưa xác nhận được thay đổi. Hãy tải lại danh sách.');
    onChanged();
   }catch(e){setError(getApiErrorMessage(e));}finally{if(live.current)setChanging(false);}
  }
  async function changePublication(){
   if(managePublished){await manage(item.visibility==='PUBLIC'?'PRIVATE':'PUBLIC');return;}
  if(changing||item.status==='REJECTED')return;
  const publish=item.visibility!=='PUBLIC';
  if(publish&&!window.confirm('Sau khi quản trị viên duyệt, mọi người có thể xem tệp này. Chỉ tiếp tục nếu tệp không chứa thông tin riêng hoặc hình ảnh của người chưa đồng ý.'))return;
  setChanging(true);setError('');
  try{await request(path+'/'+item.id+'/publication-intent',scope,publish?'POST':'DELETE',publish?{}:undefined);onChanged();}
  catch(e){setError(getApiErrorMessage(e));}
  finally{if(live.current)setChanging(false);}
 }
 const status=item.status==='REJECTED'?'Bị từ chối':item.status==='APPROVED'?'Khả dụng':'Chờ duyệt';
 return <article><strong>{item.originalName?.trim()||`${item.mimeType==='video/mp4'?'Video':'Ảnh'} #${item.id}`}</strong><small>{item.mimeType==='video/mp4'?'Video':'Ảnh'} · {status} · {item.visibility==='PUBLIC'?'Đã chọn công khai':'Riêng tư'}</small>
  {item.status!=='APPROVED'?<p className="ccw-muted">{item.status==='REJECTED'?'Tệp này không được công bố.':'Tệp chưa được phép phát. Bản xem trước trước khi đăng vẫn là bản trên thiết bị của bạn.'}</p>:src?(item.mimeType==='video/mp4'?<video controls playsInline preload="metadata" src={src}/>:<img alt="Ảnh minh họa của bài tương trợ" src={src}/>):<button type="button" className="ccw-button ccw-outline" disabled={loading} onClick={()=>void open()}>{loading?'Đang tải…':'Xem tệp'}</button>}
   {!readOnly&&item.status!=='REJECTED'&&<button type="button" className="ccw-button ccw-outline" disabled={changing||(managePublished&&(!item.visibility||(item.visibility!=='PUBLIC'&&!directPublish)))} onClick={()=>void changePublication()}>{changing?'Đang lưu…':item.visibility==='PUBLIC'?'Chuyển sang riêng tư':managePublished?'Công khai':'Chọn công khai sau khi duyệt'}</button>}
   {!readOnly&&managePublished&&<button type="button" className="ccw-button ccw-outline" disabled={changing||!item.visibility} onClick={()=>void manage('REMOVE')}>Gỡ khỏi bài</button>}
  {error&&<p role="alert">{error}</p>}</article>;
}
export function OwnAttachments({scope,kind,id,revision,managePublished=false,directPublish=false,readOnly=false,onMediaChanged}:{scope:string;kind:'support'|'resource';id:string;revision:number;managePublished?:boolean;directPublish?:boolean;readOnly?:boolean;onMediaChanged?:()=>void}){const [rows,setRows]=useState<Attachment[]>(),[error,setError]=useState('');const path=attachmentPath(kind,id);
 const [localRevision,reload]=useState(0);
 useEffect(()=>{const c=new AbortController();setRows(undefined);setError('');void request(path,scope,'GET',undefined,c.signal).then(v=>{if(c.signal.aborted)return;if(!Array.isArray(v)||!v.every(attachment))throw new Error('Danh sách media không hợp lệ.');setRows(v);}).catch(e=>{if(!c.signal.aborted)setError(getApiErrorMessage(e));});return()=>c.abort();},[scope,path,revision,localRevision]);
 return <section className="ccma-form-section"><h3>Ảnh và video của bạn</h3><p className="ccw-muted">Ảnh và video công khai khả dụng sẽ xuất hiện khi bài đăng được xuất bản. Tệp riêng tư vẫn được bảo vệ. Bạn có thể ngừng công khai bất cứ lúc nào.</p>{error?<p role="alert">{error}</p>:!rows?<p role="status">Đang tải…</p>:!rows.length?<p className="ccw-muted">Chưa có tệp đính kèm.</p>:<div className="ccma-media-grid">{rows.map(m=><AttachmentPreview key={`${scope}:${id}:${m.id}:${m.status}:${m.visibility??'PRIVATE'}`} scope={scope} path={path} item={m} managePublished={managePublished} directPublish={directPublish} readOnly={readOnly} onChanged={()=>{reload(value=>value+1);onMediaChanged?.();}}/>)}</div>}</section>;
}


export function PublishedAidAttachments({scope,kind,id,revision,onMediaChanged}:{scope:string;kind:'support'|'resource';id:string;revision:number;onMediaChanged?:()=>void}){
 const [availability,setAvailability]=useState<AttachmentAvailability|null>(null),[file,setFile]=useState<File|null>(null),[publish,setPublish]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[localRevision,reload]=useState(0);
 const input=useRef<HTMLInputElement>(null),lock=useRef(false),live=useRef(true);
 useEffect(()=>{live.current=true;const c=new AbortController();void request('/mutual-aid/attachments/availability',scope,'GET',undefined,c.signal).then(v=>{
  if(!c.signal.aborted&&v&&typeof v==='object'&&'enabled' in v&&typeof v.enabled==='boolean'&&'readable' in v&&typeof v.readable==='boolean'&&'video' in v&&typeof v.video==='boolean')setAvailability(v as AttachmentAvailability);
 }).catch(e=>{if(!c.signal.aborted)setError(getApiErrorMessage(e));});return()=>{live.current=false;c.abort();};},[scope]);
 async function submit(){
  if(lock.current||!file||!availability?.enabled||(publish&&availability.directPublish!==true))return;
  if(publish&&!window.confirm('Mọi người có thể xem tệp này. Chỉ công khai nếu tệp không có thông tin riêng tư hoặc hình ảnh người chưa đồng ý.'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{checkScope(scope);const body=new FormData();body.append('file',file,file.name);const v=await request(attachmentPath(kind,id)+'/manage'+(publish?'/public':''),scope,'POST',body);
   if(!attachment(v)||v.visibility!==(publish?'PUBLIC':'PRIVATE')||(publish&&v.status!=='APPROVED'))throw new Error('Chưa xác nhận được tệp đã lưu. Kiểm tra danh sách trước khi gửi lại.');
   if(live.current){setNotice('Đã thêm tệp.');setFile(null);if(input.current)input.current.value='';}
  }catch(e){if(live.current)setError(getApiErrorMessage(e));}finally{lock.current=false;if(live.current){setBusy(false);reload(v=>v+1);onMediaChanged?.();}}
 }
 return <section className="ccma-form-section"><h3>Quản lý ảnh và video</h3>
  <p className="ccw-muted">Chọn công khai hoặc riêng tư cho từng tệp. Tệp riêng tư không hiển thị trên Marketplace. Không đưa thông tin liên hệ, giấy tờ cá nhân hoặc hình ảnh chưa được đồng ý lên bài công khai.</p>
  {availability?.enabled&&<div className="ccma-actions"><label>Thêm ảnh/video<input ref={input} type="file" accept={availability.video?'image/jpeg,image/png,video/mp4':'image/jpeg,image/png'} disabled={busy} onChange={e=>setFile(e.currentTarget.files?.[0]??null)}/></label>
   <label><input type="checkbox" checked={publish} disabled={busy||availability.directPublish!==true} onChange={e=>setPublish(e.currentTarget.checked)}/> Công khai tệp này</label>
   <button type="button" className="ccw-button ccw-primary" disabled={busy||!file} onClick={()=>void submit()}>{busy?'Đang tải lên…':'Thêm tệp'}</button></div>}
  {availability&&!availability.enabled&&<p role="status">Chức năng ghi media chưa được bật trên máy chủ.</p>}
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {availability?.readable&&<OwnAttachments scope={scope} kind={kind} id={id} revision={revision+localRevision} managePublished={true} readOnly={!availability.enabled} directPublish={availability.directPublish===true} onMediaChanged={()=>onMediaChanged?.()}/>}
 </section>;
}
