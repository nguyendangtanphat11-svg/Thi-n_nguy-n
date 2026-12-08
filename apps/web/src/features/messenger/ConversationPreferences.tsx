import {useEffect,useRef,useState} from 'react';
import {preferencesApi,type ConversationPreference} from './preferences-api';
import {isApiError} from '../../services/api-error';
export function ConversationPreferences({scope,id,revision,onChanged}:{scope:string;id:string;revision:number;onChanged:()=>void}){
 const [data,setData]=useState<ConversationPreference|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const lock=useRef(false),write=useRef<AbortController|null>(null),read=useRef<AbortController|null>(null);
 useEffect(()=>()=>write.current?.abort(),[scope,id]);
 useEffect(()=>{if(lock.current)return;const c=new AbortController();read.current=c;setError('');void preferencesApi.get(scope,id,c.signal).then(v=>{if(!c.signal.aborted)setData(v);}).catch(()=>{if(!c.signal.aborted){setData(null);setError('Không tải được cài đặt đoạn chat.');}});return()=>c.abort();},[scope,id,revision,retry]);
 async function toggle(){if(!data||lock.current)return;read.current?.abort();const c=new AbortController();write.current=c;lock.current=true;setBusy(true);setError('');try{const saved=await preferencesApi.save(scope,id,!data.archived,data.version,c.signal);if(!c.signal.aborted){setData(saved);onChanged();}}catch(e){if(!c.signal.aborted){setData(null);setError(isApiError(e)&&e.status===409?'Cài đặt đã thay đổi trên thiết bị khác. Hãy tải lại.':'Không thể xác nhận cài đặt. Hãy tải lại.');}}finally{lock.current=false;if(!c.signal.aborted)setBusy(false);}}
 return <section className="ccmsg-preferences" aria-label="Cài đặt đoạn chat"><h3>Cài đặt đoạn chat</h3>{data?<><button type="button" disabled={busy} onClick={()=>void toggle()}>{busy?'Đang lưu…':data.archived?'Bỏ lưu trữ đoạn chat':'Lưu trữ đoạn chat'}</button><p>{data.archived?'Đoạn chat nằm trong mục Lưu trữ.':'Ẩn khỏi hộp thư chính, không xóa tin nhắn.'}</p></>:error?<><p role="alert">{error}</p><button type="button" onClick={()=>setRetry(v=>v+1)}>Thử lại</button></>:<p role="status">Đang tải cài đặt…</p>}</section>;
}
