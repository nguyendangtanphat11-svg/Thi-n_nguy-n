import {useEffect,useRef,useState} from 'react';
import {groupDetailApi} from './group-detail-api';
import type {GroupDetail} from './group.types';
import type {GroupRule} from './group-detail.types';
import {getApiErrorMessage} from '../../services/api-error';
import './group-members-rules.css';
type Props={scope:string;group:GroupDetail;revision?:number};
export function GroupRules(props:Props){
 if(props.group.membership?.status!=='ACTIVE')return <p className="ccw-panel">Chỉ thành viên được xem nội quy nhóm.</p>;
 return <Rules key={JSON.stringify([props.scope,props.group.id,props.group.membership.role,props.revision])} {...props}/>;
}
function Rules({scope,group}:Props){
 const [rows,setRows]=useState<GroupRule[]>([]),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const flight=useRef<AbortController|null>(null);
 async function load(){
  flight.current?.abort();const a=new AbortController();flight.current=a;setRows([]);setBusy(true);setError('');
  try{const r=await groupDetailApi.rules(scope,group.id,a.signal);if(!a.signal.aborted&&flight.current===a)setRows([...r].sort((x,y)=>x.sortOrder-y.sortOrder||(BigInt(x.id)<BigInt(y.id)?-1:BigInt(x.id)>BigInt(y.id)?1:0)));}
  catch(e){if(!a.signal.aborted&&flight.current===a)setError(getApiErrorMessage(e));}
  finally{if(flight.current===a){flight.current=null;setBusy(false);}}
 }
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')void load();else{flight.current?.abort();flight.current=null;setRows([]);setBusy(false);}};refresh();const timer=window.setInterval(refresh,60_000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);window.addEventListener('community-relationship-updated',refresh);return()=>{flight.current?.abort();flight.current=null;window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('community-relationship-updated',refresh);};},[scope,group.id]);
 return <section className="ccw-panel cc-gmr" aria-busy={busy}><div className="ccw-section-head"><h2>Nội quy nhóm</h2><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>void load()}>Làm mới</button></div><p className="ccw-muted">Đọc và tuân thủ nội quy khi tham gia hoạt động trong nhóm.</p>{error&&<p role="alert" className="ccw-error">{error} <button type="button" onClick={()=>void load()}>Thử lại</button></p>}{busy&&<p role="status">Đang tải nội quy…</p>}{!busy&&!error&&!rows.length&&<p className="ccw-muted">Nhóm chưa có nội quy.</p>}<ol className="cc-gmr-rules">{rows.map(r=><li key={r.id}><h3>{r.title}</h3><p>{r.content}</p></li>)}</ol></section>;
}
