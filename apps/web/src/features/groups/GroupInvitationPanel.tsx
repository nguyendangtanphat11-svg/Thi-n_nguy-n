import { GroupMemberIdentity } from './GroupMemberIdentity';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/ui';
import { getApiErrorMessage, createInvalidResponseError } from '../../services/api-error';
import { useProfileRevision } from '../community/profile-sync';
import { groupApi } from './group-api';
import type { GroupInvitation } from './group.types';
import './groups.css';
import './group-invitations.css';

export function GroupInvitationPanel({scope,viewer}:{scope:string;viewer:string}) {
  return <InvitationBody key={JSON.stringify([scope,viewer])} scope={scope} viewer={viewer}/>;
}
function InvitationBody({scope,viewer}:{scope:string;viewer:string}) {
  const [rows,setRows]=useState<GroupInvitation[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [pending,setPending]=useState<string|null>(null);
  const [selected,setSelected]=useState<{id:string;accept:boolean}|null>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [revision,refresh]=useState(0);
  const profileRevision=useProfileRevision();
  const flight=useRef<AbortController|null>(null), live=useRef(false), lock=useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false;flight.current?.abort();};},[]);
  async function load(next:string|null){
    if(lock.current)return;
    flight.current?.abort();const a=new AbortController();flight.current=a;
    setLoading(true);setError('');setSelected(null);
    if(next===null){setRows([]);setCursor(null);}
    try{
      const page=await groupApi.invitations(scope,next,a.signal);
      if(page.items.some(r=>r.inviteeId!==viewer||r.status!=='PENDING'))throw createInvalidResponseError();
      if(a.signal.aborted||flight.current!==a)return;
      setRows(old=>[...new Map([...(next?old:[]),...page.items].map(r=>[r.id,r])).values()]);setCursor(page.nextCursor);
    }catch(e){if(!a.signal.aborted&&flight.current===a){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
    finally{if(flight.current===a){flight.current=null;if(!a.signal.aborted)setLoading(false);}}
  }
  useEffect(()=>{void load(null);return()=>{flight.current?.abort();flight.current=null;};},[scope,viewer,revision,profileRevision]);
  useEffect(()=>{
    const check=()=>{if(document.visibilityState==='visible'&&!lock.current)refresh(n=>n+1);};
    const timer=window.setInterval(check,60000);
    window.addEventListener('focus',check);window.addEventListener('community-group-membership-updated',check);window.addEventListener('community-relationship-updated',check);document.addEventListener('visibilitychange',check);
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',check);window.removeEventListener('community-group-membership-updated',check);window.removeEventListener('community-relationship-updated',check);document.removeEventListener('visibilitychange',check);};
  },[]);
  async function respond(row:GroupInvitation,accept:boolean){
    if(lock.current||flight.current||selected?.id!==row.id||selected.accept!==accept)return;
    if(Date.parse(row.expiresAt)<=Date.now()){refresh(n=>n+1);return;}
    lock.current=true;setPending(row.id);setError('');setNotice('');
    try{
      const result=await groupApi.respondInvitation(scope,row.id,accept);
      if(result.groupId!==row.groupId||result.inviteeId!==viewer||result.status!==(accept?'ACCEPTED':'REJECTED'))throw createInvalidResponseError();
      if(live.current){setRows(old=>old.filter(r=>r.id!==row.id));setNotice(accept?'Đã chấp nhận lời mời tham gia nhóm.':'Đã từ chối lời mời.');window.dispatchEvent(new Event('community-group-membership-updated'));}
    }catch(e){if(live.current){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
    finally{lock.current=false;if(live.current){setPending(null);setSelected(null);}}
  }
  return <section className="ccw-stack cc-group-invitations" aria-label="Lời mời tham gia nhóm" aria-busy={loading||pending!==null}>
    <div className="ccw-panel"><h2>Lời mời tham gia nhóm</h2><p className="ccw-muted">Các lời mời còn hiệu lực. Kiểm tra thông tin trước khi chấp nhận.</p><button type="button" className="ccw-button ccw-outline" disabled={loading||pending!==null} onClick={()=>refresh(n=>n+1)}>Làm mới</button></div>
    {notice&&<p role="status" className="ccw-success">{notice}</p>}{error&&<p role="alert" className="ccw-error">{error}</p>}
    {rows.map(row=><article className="ccw-panel cc-invite-row" key={row.id}><div className="cc-group-heading"><span className="cc-group-avatar"><Icon name="groups"/></span><div><h3><a className="cc-profile-link" href={`/groups/${row.groupId}`}>Nhóm #{row.groupId}</a></h3><p className="ccw-muted">Người mời</p><GroupMemberIdentity scope={scope} userId={row.inviterId} identity={row.inviterIdentity} size="sm"/></div></div><p>Hết hạn: {new Date(row.expiresAt).toLocaleString('vi-VN')}</p>
    {selected?.id===row.id?<div className="ccw-stack"><p>{selected.accept?'Xác nhận tham gia nhóm này?':'Xác nhận từ chối lời mời này?'}</p><div className="cc-group-actions"><button type="button" className="ccw-button ccw-outline" disabled={pending!==null} onClick={()=>setSelected(null)}>Hủy</button><button type="button" className="ccw-button ccw-primary" disabled={loading||pending!==null} onClick={()=>void respond(row,selected.accept)}>{pending===row.id?'Đang xử lý…':'Xác nhận'}</button></div></div>:<div className="cc-group-actions"><button type="button" className="ccw-button ccw-outline" disabled={loading||pending!==null} onClick={()=>setSelected({id:row.id,accept:false})}>Từ chối</button><button type="button" className="ccw-button ccw-primary" disabled={loading||pending!==null||Date.parse(row.expiresAt)<=Date.now()} onClick={()=>setSelected({id:row.id,accept:true})}>Chấp nhận</button></div>}</article>)}
    {loading&&<p role="status">Đang tải lời mời…</p>}{!loading&&!error&&!rows.length&&<p className="ccw-panel ccw-muted">Không có lời mời đang chờ.</p>}{cursor&&!error&&<button type="button" className="ccw-button ccw-outline" disabled={loading||pending!==null} onClick={()=>void load(cursor)}>Tải thêm</button>}
  </section>;
}
