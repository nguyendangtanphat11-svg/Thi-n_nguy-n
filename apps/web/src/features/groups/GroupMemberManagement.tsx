import { GroupInviteManager } from "./GroupInviteManager";
import { GroupMemberRestrictions } from "./GroupMemberRestrictions";
import { useProfileRevision } from '../community/profile-sync';
import { GroupMemberIdentity } from './GroupMemberIdentity';
import {useEffect,useRef,useState} from 'react';
import {groupAdminApi} from './group-admin-api';
import type {GroupMemberList,GroupMemberDecision} from './group-admin.types';
import type {GroupDetail,GroupMember} from './group.types';
import {getApiErrorMessage} from '../../services/api-error';
import './group-member-management.css';
import { GroupMemberMenu, GroupMemberRoleBadge, GroupMemberSections, matchesLoadedMember } from './GroupMemberTools';

type Props={scope:string;viewer:string;group:GroupDetail;onChanged:()=>void};
const canManage=(g:GroupDetail)=>g.membership?.status==='ACTIVE'&&!!g.adminCapabilities&&[g.adminCapabilities.invite,g.adminCapabilities.review,g.adminCapabilities.remove,g.adminCapabilities.ban,g.adminCapabilities.restrict].some(Boolean);
const tabs:readonly {id:GroupMemberList;label:string}[]=[{id:'members',label:'Thành viên'},{id:'join-requests',label:'Chờ xét duyệt'},{id:'banned-members',label:'Đã cấm'}];
const labels:Record<GroupMemberDecision,string>={APPROVE:'Phê duyệt',REJECT:'Từ chối',REMOVE:'Loại khỏi nhóm',BAN:'Cấm tham gia',UNBAN:'Bỏ cấm'};
const messages:Record<GroupMemberDecision,string>={APPROVE:'Thành viên sẽ được tham gia nhóm.',REJECT:'Yêu cầu tham gia sẽ bị từ chối.',REMOVE:'Thành viên sẽ rời nhóm và mất quyền truy cập dành cho thành viên.',BAN:'Thành viên sẽ bị cấm tham gia nhóm.',UNBAN:'Thành viên có thể xin tham gia lại, không tự động được khôi phục tư cách thành viên.'};
function allowed(g:GroupDetail,action:GroupMemberDecision){const c=g.adminCapabilities;return !!(action==='APPROVE'||action==='REJECT'?c?.review:action==='REMOVE'?c?.remove:c?.ban);}
function actions(row:GroupMember,viewer:string,group:GroupDetail):GroupMemberDecision[]{
 if(row.userId===viewer||row.role!=='MEMBER')return [];
 const candidates:GroupMemberDecision[]=row.status==='ACTIVE'?['REMOVE','BAN']:row.status==='PENDING'?['APPROVE','REJECT','BAN']:row.status==='BANNED'?['UNBAN']:[];
 return candidates.filter(action=>allowed(group,action));
}
export function GroupMemberManagement(props:Props){
 if(!canManage(props.group)||!props.group.adminCapabilities||![props.group.adminCapabilities.invite,props.group.adminCapabilities.review,props.group.adminCapabilities.remove,props.group.adminCapabilities.ban,props.group.adminCapabilities.restrict].some(Boolean))return <section className="ccw-panel"><p role="status">Bạn không có quyền quản lý thành viên.</p></section>;
 return <Management key={JSON.stringify([props.scope,props.viewer,props.group.id,props.group.membership?.role,props.group.adminCapabilities])} {...props}/>;
}
function Management({scope,viewer,group,onChanged}:Props){
 const [tab,setTab]=useState<GroupMemberList>('members');
 const visibleTabs=tabs.filter(t=>t.id==='members'||(t.id==='join-requests'?group.adminCapabilities?.review:group.adminCapabilities?.ban));
 const selectedTab=visibleTabs.some(t=>t.id===tab)?tab:'members';
 const [revision,reload]=useState(0);
 const [notice,setNotice]=useState('');
 function changed(message:string){setNotice(message);onChanged();}
 return <section className="ccw-stack ccgm-management" aria-label="Quản lý thành viên nhóm">
  <div className="ccw-panel ccgm-heading"><div><h2>Quản lý thành viên</h2><p className="ccw-muted">Xét duyệt yêu cầu, quản lý thành viên và lời mời.</p></div></div>
  {notice&&<p className="ccw-success" role="status">{notice}</p>}
  {group.adminCapabilities?.invite&&<GroupInviteManager scope={scope} gid={group.id} viewer={viewer} onChanged={()=>{reload(n=>n+1);onChanged();}}/>}
  <div className="ccw-panel ccgm-tabs" aria-label="Loại danh sách">{visibleTabs.map(t=><button key={t.id} type="button" aria-pressed={selectedTab===t.id} className={'ccw-button '+(selectedTab===t.id?'ccw-primary':'ccw-outline')} onClick={()=>setTab(t.id)}>{t.label}</button>)}</div>
  <MemberList key={JSON.stringify([selectedTab,revision])} scope={scope} viewer={viewer} group={group} kind={selectedTab} onChanged={changed}/>
 </section>;
}
type ListProps=Omit<Props,'onChanged'>&{kind:GroupMemberList;onChanged:(message:string)=>void};
function MemberList({scope,viewer,group,kind,onChanged}:ListProps){
 const profileRevision=useProfileRevision();
 const [rows,setRows]=useState<GroupMember[]>([]),[cursor,setCursor]=useState<string|null>(null),[query,setQuery]=useState('');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[actionError,setActionError]=useState('');
 const [selected,setSelected]=useState<{row:GroupMember;action:GroupMemberDecision}|null>(null);
 const [restrictionMember,setRestrictionMember]=useState<string|null>(null);
 const flight=useRef<AbortController|null>(null),live=useRef(false),lock=useRef(false);
 const gid=group.id;
 async function load(next:string|null=null){
  if(!live.current||lock.current)return;
  if(flight.current){if(next!==null)return;flight.current.abort();}
  const a=new AbortController();flight.current=a;setLoading(true);setError('');setSelected(null);
  if(next===null){setRows([]);setCursor(null);}
  try{
   const fresh=await groupAdminApi.detail(scope,gid,a.signal);if(!canManage(fresh)||(kind==='join-requests'&&!fresh.adminCapabilities?.review)||(kind==='banned-members'&&!fresh.adminCapabilities?.ban))throw new Error('Bạn không còn quyền xem danh sách này.');
   const p=await groupAdminApi.members(scope,gid,kind,next,a.signal);
   if(!a.signal.aborted&&live.current&&flight.current===a){setRows(old=>next?[...new Map([...old,...p.items].map(r=>[r.id,r])).values()]:p.items);setCursor(p.nextCursor);}
  }catch(e){if(!a.signal.aborted&&live.current&&flight.current===a){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
  finally{if(flight.current===a){flight.current=null;if(live.current&&!a.signal.aborted)setLoading(false);}}
 }
 useEffect(()=>{
  live.current=true;void load();
  const refresh=()=>{if(document.visibilityState==='visible')void load();};
  const timer=window.setInterval(refresh,60_000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);window.addEventListener('community-relationship-updated',refresh);
  return()=>{live.current=false;flight.current?.abort();flight.current=null;window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('community-relationship-updated',refresh);};
 },[scope,gid,kind,profileRevision]);
 async function apply(){
  if(!selected||lock.current||flight.current||!canManage(group)||!actions(selected.row,viewer,group).includes(selected.action))return;
  const {row,action}=selected;lock.current=true;setBusy(true);setActionError('');
  try{
   const fresh=await groupAdminApi.detail(scope,gid);if(!canManage(fresh)||!allowed(fresh,action))throw new Error('Bạn không còn quyền thực hiện thao tác này.');
   if(!live.current)return;
   const result=await groupAdminApi.decideMember(scope,gid,row.id,action);
   if(result.userId!==row.userId)throw new Error('Phản hồi thành viên không khớp.');
   if(live.current){setSelected(null);setRows([]);setCursor(null);onChanged(`${labels[action]} thành viên #${row.userId}: thành công.`);}
  }catch(e){if(live.current){setSelected(null);setActionError('Chưa xác nhận được thao tác: '+getApiErrorMessage(e));}}
  finally{lock.current=false;if(live.current){setBusy(false);void load();}}
 }
 const visible=rows.filter(r=>matchesLoadedMember(r,query));
 return <section className="ccw-panel ccw-stack" aria-busy={loading||busy}>
  <div className="ccgm-heading"><h3>{tabs.find(t=>t.id===kind)?.label}</h3><button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>{setActionError('');void load();}}>Làm mới</button></div>
  <label className="ccw-form">Tìm trong danh sách đã tải<input type="search" maxLength={200} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tên hiển thị hoặc ID"/></label>
  {actionError&&<p className="ccw-error" role="alert">{actionError}</p>}{error&&<p className="ccw-error" role="alert">{error}</p>}
  <GroupMemberSections rows={visible} member={row=>row} grouped={kind==='members'} renderRow={row=><article className="ccgm-row ccgm-v2-person" key={row.id}>
   <div className="ccgm-heading ccgm-v2-person-head"><GroupMemberIdentity scope={scope} userId={row.userId} identity={row.identity}><p className="ccw-muted">{kind==='join-requests'?'Yêu cầu lúc':row.joinedAt?'Tham gia lúc':'Yêu cầu lúc'} {new Date((kind==='join-requests'?row.requestedAt:row.joinedAt)||row.requestedAt).toLocaleString('vi-VN')}</p></GroupMemberIdentity><GroupMemberRoleBadge role={row.role}/><GroupMemberMenu disabled={loading||busy} items={actions(row,viewer,group).map(action=>({label:labels[action],danger:action==='BAN'||action==='REMOVE'||action==='REJECT',onSelect:()=>{setSelected({row,action});setActionError('');}}))}/></div>
   {group.adminCapabilities?.restrict&&row.role==='MEMBER'&&row.userId!==viewer&&kind==='members'&&<><button type="button" className="ccw-button ccw-outline" disabled={loading||busy} onClick={()=>setRestrictionMember(old=>old===row.id?null:row.id)}>{restrictionMember===row.id?'Đóng hạn chế':'Hạn chế hoạt động'}</button>{restrictionMember===row.id&&<GroupMemberRestrictions key={row.id} scope={scope} gid={gid} mid={row.id}/>}</>}
   {row.role!=='MEMBER'&&<small className="ccw-muted">Chức vụ được quản lý tại mục Chức vụ & sở hữu.</small>}
   {selected?.row.id===row.id&&<div className="ccgm-confirm"><strong>{labels[selected.action]} thành viên #{row.userId}?</strong><p>{messages[selected.action]}</p><div className="ccgm-actions"><button className="ccw-button ccw-outline" type="button" disabled={busy} onClick={()=>setSelected(null)}>Hủy</button><button className="ccw-button ccw-primary" type="button" disabled={busy||loading} onClick={()=>void apply()}>{busy?'Đang xử lý…':'Xác nhận'}</button></div></div>}
  </article>}/>
  {loading&&<p role="status" className="ccw-muted">Đang tải danh sách…</p>}
  {!loading&&!error&&!visible.length&&<p className="ccw-muted">{query.trim()?'Không tìm thấy trong các trang đã tải.':'Chưa có thành viên trong danh sách này.'}</p>}
  {cursor&&!error&&<button className="ccw-button ccw-outline" type="button" disabled={busy||loading} onClick={()=>void load(cursor)}>Tải thêm</button>}
 </section>;
}
