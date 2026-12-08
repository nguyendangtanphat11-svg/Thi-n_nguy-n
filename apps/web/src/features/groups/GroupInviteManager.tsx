import {useEffect,useRef,useState} from 'react';
import {groupAdminApi,type InviteCandidate,type SentInvitation} from './group-admin-api';
import {GroupMemberIdentity} from './GroupMemberIdentity';
import {getApiErrorMessage} from '../../services/api-error';
import {useProfileRevision} from '../community/profile-sync';
import './group-invitations-v2.css';
const labels={PENDING:'Đang chờ',ACCEPTED:'Đã chấp nhận',REJECTED:'Đã từ chối',CANCELLED:'Đã hủy',EXPIRED:'Hết hạn'} as const;
export function GroupInviteManager({scope,gid,viewer,onChanged}:{scope:string;gid:string;viewer:string;onChanged:()=>void}){
 const [tab,setTab]=useState<'search'|'sent'>('search');
 const [input,setInput]=useState(''),[term,setTerm]=useState(''),[rows,setRows]=useState<InviteCandidate[]>([]),[sent,setSent]=useState<SentInvitation[]>([]);
 const [cursor,setCursor]=useState<string|null>(null),[revision,reload]=useState(0),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false);
 const [selected,setSelected]=useState<string|null>(null),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const profileRevision=useProfileRevision();const alive=useRef(false),flight=useRef<AbortController|null>(null),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;flight.current?.abort();};},[]);
 async function load(next:string|null){
  if(lock.current)return;flight.current?.abort();const a=new AbortController();flight.current=a;setLoading(true);setError('');setSelected(null);
  if(next===null){setRows([]);setSent([]);setCursor(null);}
  try{
   if(tab==='search'){
    if(term.length<2)return;
    const p=await groupAdminApi.inviteCandidates(scope,gid,term,next,a.signal);
    if(a.signal.aborted||flight.current!==a)return;setRows(old=>[...new Map([...(next?old:[]),...p.items].map(r=>[r.id,r])).values()]);setCursor(p.nextCursor);
   }else{
    const p=await groupAdminApi.sentInvitations(scope,gid,next,a.signal);
    if(a.signal.aborted||flight.current!==a)return;setSent(old=>[...new Map([...(next?old:[]),...p.items].map(r=>[r.id,r])).values()]);setCursor(p.nextCursor);
   }
  }catch(e){if(!a.signal.aborted&&flight.current===a){setRows([]);setSent([]);setCursor(null);setError(getApiErrorMessage(e));}}
  finally{if(flight.current===a){flight.current=null;if(!a.signal.aborted)setLoading(false);}}
 }
 useEffect(()=>{void load(null);return()=>{flight.current?.abort();flight.current=null;};},[scope,gid,tab,term,revision,profileRevision]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&!lock.current)reload(n=>n+1);};window.addEventListener('focus',refresh);window.addEventListener('community-relationship-updated',refresh);window.addEventListener('community-group-membership-updated',refresh);const timer=window.setInterval(refresh,60000);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('community-relationship-updated',refresh);window.removeEventListener('community-group-membership-updated',refresh);window.clearInterval(timer);};},[]);
 async function invite(uid:string){
  if(lock.current||loading||selected!==uid||!rows.some(r=>r.id===uid)||uid===viewer)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{const r=await groupAdminApi.invite(scope,gid,uid);if(!alive.current)return;setNotice(r.inviterId===viewer?'Lời mời đang có hiệu lực đến '+new Date(r.expiresAt).toLocaleString('vi-VN'):'Người này đã có lời mời còn hiệu lực từ nhóm.');setRows(old=>old.filter(x=>x.id!==uid));onChanged();}
  catch(e){if(alive.current)setError(getApiErrorMessage(e));}
  finally{lock.current=false;if(alive.current){setSelected(null);setBusy(false);reload(n=>n+1);}}
 }
 return <section className="ccw-panel ccw-stack cc-invite-v2" aria-busy={loading||busy}><h3>Mời thành viên</h3>
  <div className="ccgm-tabs"><button type="button" className={'ccw-button '+(tab==='search'?'ccw-primary':'ccw-outline')} disabled={busy} onClick={()=>{setTab('search');setSelected(null);}}>Tìm người để mời</button><button type="button" className={'ccw-button '+(tab==='sent'?'ccw-primary':'ccw-outline')} disabled={busy} onClick={()=>{setTab('sent');setSelected(null);}}>Lời mời đã gửi</button></div>
  {tab==='search'?<form className="cc-invite-v2-search" onSubmit={e=>{e.preventDefault();if(input.trim().length>=2&&!busy){setTerm(input.trim());reload(n=>n+1);}}}><label>Tìm theo tên hiển thị<input type="search" value={input} onChange={e=>{setInput(e.target.value);setSelected(null);}} maxLength={100} placeholder="Nhập ít nhất 2 ký tự" disabled={busy}/></label><button className="ccw-button ccw-outline" type="submit" disabled={input.trim().length<2||busy}>Tìm kiếm</button></form>:<button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>reload(n=>n+1)}>Làm mới</button>}
  {notice&&<p role="status" className="ccw-success">{notice}</p>}{error&&<p role="alert" className="ccw-error">{error}</p>}
  {tab==='search'&&rows.map(r=><article key={r.id} className="cc-invite-v2-row"><GroupMemberIdentity scope={scope} userId={r.id} identity={r.identity}/>{selected===r.id?<div className="cc-invite-v2-actions"><button type="button" className="ccw-button ccw-outline" disabled={busy} onClick={()=>setSelected(null)}>Hủy</button><button type="button" className="ccw-button ccw-primary" disabled={busy||loading} onClick={()=>void invite(r.id)}>Xác nhận mời</button></div>:<button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>setSelected(r.id)}>Mời</button>}</article>)}
  {tab==='sent'&&sent.map(r=><article key={r.id} className="cc-invite-v2-row"><GroupMemberIdentity scope={scope} userId={r.inviteeId} identity={r.inviteeIdentity}><small>Hết hạn: {new Date(r.expiresAt).toLocaleString('vi-VN')}</small></GroupMemberIdentity><span className="cc-invite-v2-status">{labels[r.status]}</span></article>)}
  {loading&&<p role="status">Đang tải…</p>}{!loading&&!error&&(tab==='search'?term.length>=2&&rows.length===0:sent.length===0)&&<p className="ccw-muted">{tab==='search'?'Không tìm thấy người phù hợp.':'Chưa có lời mời đã gửi.'}</p>}
  {cursor&&!error&&<button type="button" className="ccw-button ccw-outline" disabled={loading||busy} onClick={()=>void load(cursor)}>Tải thêm</button>}
  <small className="ccw-muted">{tab==='search'?'Chỉ tìm hồ sơ công khai đủ điều kiện. Lời mời không tự động thêm thành viên.':'Chỉ hiển thị trạng thái lời mời do bạn gửi; không phải lịch sử từng lần gửi.'}</small>
 </section>;
}
