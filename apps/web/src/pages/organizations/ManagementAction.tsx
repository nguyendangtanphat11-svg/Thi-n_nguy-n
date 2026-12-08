// ORG-UI.06.7.4
import {getApiErrorMessage} from '../../services/api-error';
import {useEffect,useRef,useState} from 'react';
import './management-actions.css';
export function ManagementAction({label,description,run,reload}:{label:string;description:string;run:(signal:AbortSignal)=>Promise<void>;reload:()=>void}){
 const [open,setOpen]=useState(false),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[unknown,setUnknown]=useState(false);
 const [error,setError]=useState('');
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 async function submit(){
  if(!confirm||unknown||active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);
  try{await run(c.signal);if(!c.signal.aborted)reload();}
  catch(e){
    if(!c.signal.aborted){
      setError(getApiErrorMessage(e));
      setUnknown(true);
    }
  }
  finally{if(active.current===c){active.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 return <section className="cc-management-action">
  {!open?<button type="button" className="ccw-button ccw-outline" onClick={()=>setOpen(true)}>{label}</button>:<>
   <h3>{label}</h3><p>{description}</p>
   {unknown?<>

   {error&&
     <p role="alert" style={{color:'#b42318'}}>
       {error}
     </p>
   }

   <p>Không xác nhận được kết quả. Có thể yêu cầu đã được xử lý, hoặc bị từ chối do quyền, phiên bản hay trạng thái. Hãy tải lại dữ liệu trước khi quyết định thử lại.</p><button type="button" className="ccw-button ccw-outline" onClick={reload}>Tải lại dữ liệu</button></>:<>
    <label><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/> Tôi xác nhận thao tác này.</label>
    <div className="cc-management-buttons"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>{setOpen(false);setConfirm(false);}}>Quay lại</button><button type="button" className="ccw-button ccw-primary" disabled={busy||!confirm} onClick={()=>void submit()}>{busy?'Đang xử lý…':'Xác nhận'}</button></div>
   </>}
  </>}
 </section>;
}
