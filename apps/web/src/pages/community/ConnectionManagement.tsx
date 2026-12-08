import { useEffect,useRef,useState } from 'react';
import { Button,Icon,Modal } from '../../components/ui';
import { EmptyState,ErrorState,Loading } from '../../components/feedback';
import { AccountAvatar } from '../../features/community/AccountAvatar';
import { ProfileLink } from '../../features/community/ProfileLink';
import { request } from '../../features/community/workspace-api';
import { changeRelationship,readRelationship } from '../../features/community/profile-relationships';
import { connectionTabs,connectionTab,parseConnectionPage,connectionLabel,filterConnections,type ConnectionRow,type ConnectionTab } from '../../features/community/connection-state';
import { mergeSearchPage } from '../../features/community/search-state';
import { createInvalidResponseError,getApiErrorMessage } from '../../services/api-error';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import { navigate,useLocation } from '../../routes/use-location';
import { friendsPath } from '../../features/friends/friends-navigation';
import './connection-management.css';
const labels:Record<ConnectionTab,string>={followers:'Người theo dõi',following:'Đang theo dõi',blocks:'Đã chặn'};
type Action={row:ConnectionRow;kind:'follow'|'block';active:boolean};
export function ConnectionList({scope,viewer,tab}:{scope:string;viewer:string;tab:ConnectionTab}){
  const [rows,setRows]=useState<ConnectionRow[]>([]),[cursor,setCursor]=useState<string|null>(null),[query,setQuery]=useState('');
  const [busy,setBusy]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[action,setAction]=useState<Action|null>(null),[pending,setPending]=useState<string|null>(null);
  const flight=useRef<AbortController|null>(null),live=useRef(false),locked=useRef(false),refreshNeeded=useRef(false);
  const actionRead=useRef<AbortController|null>(null);
  async function load(next:string|null){
    if(locked.current){refreshNeeded.current=true;return;}
    if(flight.current){if(next!==null)return;flight.current.abort();}
    const abort=new AbortController();flight.current=abort;setBusy(true);setError('');
    if(next===null){setRows([]);setCursor(null);setAction(null);}
    try{
      const q=new URLSearchParams({limit:'20'});if(next)q.set('cursor',next);
      const value=await request(`/me/${tab}?${q}`,scope,'GET',undefined,abort.signal);
      if(abort.signal.aborted||flight.current!==abort)return;
      let page:ReturnType<typeof parseConnectionPage>;
      try{page=parseConnectionPage(value,tab,viewer,next);}catch{throw createInvalidResponseError();}
      setRows(old=>mergeSearchPage(next===null?[]:old,page.items,r=>r.userId));setCursor(page.nextCursor);
    }catch(e){if(!abort.signal.aborted&&flight.current===abort){setRows([]);setCursor(null);setError(getApiErrorMessage(e));}}
    finally{if(flight.current===abort){flight.current=null;if(!abort.signal.aborted)setBusy(false);}}
  }
  useEffect(()=>{
    live.current=true;void load(null);
    const refresh=()=>{if(document.visibilityState==='visible')void load(null);};
    const events=['focus','community-relationship-updated','community-profile-updated','community-profile-external-update'];
    for(const event of events)window.addEventListener(event,refresh);
    const timer=window.setInterval(refresh,60_000);
    return()=>{live.current=false;flight.current?.abort();flight.current=null;actionRead.current?.abort();window.clearInterval(timer);for(const event of events)window.removeEventListener(event,refresh);};
    // Parent keys list by session, viewer and tab.
  },[scope,viewer,tab]);
  async function prepare(row:ConnectionRow){
    if(locked.current||flight.current)return;
    if(tab==='blocks'){setAction({row,kind:'block',active:false});return;}
    if(tab==='following'){setAction({row,kind:'follow',active:false});return;}
    locked.current=true;setPending(row.userId);setError('');setNotice('');
    const abort=new AbortController();actionRead.current=abort;
    try{
      const relationship=await readRelationship(scope,row.userId,abort.signal);
      if(!live.current||abort.signal.aborted)return;
      if(relationship.blocked){refreshNeeded.current=true;setNotice('Quan hệ đã thay đổi. Đang làm mới danh sách.');return;}
      if(!refreshNeeded.current)setAction({row,kind:'follow',active:!relationship.following});
    }catch(e){if(live.current&&!abort.signal.aborted){setNotice(getApiErrorMessage(e));refreshNeeded.current=true;}}
    finally{if(actionRead.current===abort)actionRead.current=null;locked.current=false;if(live.current&&!abort.signal.aborted){setPending(null);if(refreshNeeded.current){refreshNeeded.current=false;void load(null);}}}
  }
  async function apply(){
    if(!action||locked.current||flight.current)return;
    locked.current=true;setPending(action.row.userId);setNotice('');
    try{
      await changeRelationship(scope,action.row.userId,action.kind,action.active);
      if(action.kind==='follow')window.dispatchEvent(new Event('community-relationship-updated'));
      if(live.current)setNotice(action.kind==='block'?'Đã bỏ chặn tài khoản.':action.active?'Đã theo dõi thành viên.':'Đã bỏ theo dõi thành viên.');
    }catch(e){if(live.current)setNotice(getApiErrorMessage(e));}
    finally{locked.current=false;if(live.current){setPending(null);setAction(null);refreshNeeded.current=false;void load(null);}}
  }
  const filtered=filterConnections(rows,tab,query);
  const actionText=action?.kind==='block'?'Bỏ chặn':action?.active?'Theo dõi':'Bỏ theo dõi';
  return <section className="ccw-panel ccm-list" aria-busy={busy}>
    <div className="ccm-heading"><h2>{labels[tab]}</h2><Button variant="outline" size="sm" leadingIcon="refresh" disabled={busy||pending!==null} onClick={()=>void load(null)}>Làm mới</Button></div>
    <p className="ccw-muted">{tab==='blocks'?'Danh sách chỉ hiển thị mã tài khoản và thời gian chặn.':'Chỉ hiển thị thành viên đủ điều kiện theo quyền riêng tư hiện tại.'}</p>
    <label className="ccw-form">Tìm trong danh sách đã tải<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tab==='blocks'?'Mã tài khoản':'Tên thành viên'}/></label>
    {notice&&<p role="status" className="ccm-notice">{notice}</p>}
    {error?<ErrorState description={error} onRetry={()=>void load(null)}/>:<>
      <p className="ccw-muted">{rows.length} tài khoản đã tải{query.trim()?` · ${filtered.length} phù hợp`:''}</p>
      <ul className="ccm-rows">{filtered.map(row=><li key={row.userId}>
        {tab==='blocks'?<span className="ccm-block-icon"><Icon name="shield" size="lg"/></span>:<ProfileLink userId={row.userId} label="Xem hồ sơ"><AccountAvatar userId={row.userId} name={connectionLabel(row,tab)} size="lg"/></ProfileLink>}
        <div className="ccm-person"><strong>{tab==='blocks'?connectionLabel(row,tab):<ProfileLink userId={row.userId}>{connectionLabel(row,tab)}</ProfileLink>}</strong><small>{tab==='blocks'?'Đã chặn':tab==='followers'?'Theo dõi bạn từ':'Theo dõi từ'} {new Date(row.createdAt).toLocaleDateString('vi-VN')}</small></div>
        <Button variant="outline" size="sm" disabled={busy||pending!==null||action!==null} loading={pending===row.userId} onClick={()=>void prepare(row)}>{tab==='blocks'?'Bỏ chặn':tab==='following'?'Bỏ theo dõi':'Quản lý theo dõi'}</Button>
      </li>)}</ul>
      {busy&&<Loading label="Đang tải kết nối…"/>}
      {!busy&&!filtered.length&&<EmptyState title={query.trim()?'Không tìm thấy trong danh sách đã tải':'Chưa có tài khoản hiển thị'}/>}
      {cursor!==null&&<Button variant="outline" disabled={busy||pending!==null||action!==null} onClick={()=>void load(cursor)}>Xem thêm</Button>}
    </>}
    <Modal open={action!==null} title={`${actionText} tài khoản?`} onClose={()=>{if(!locked.current)setAction(null);}}>
      {action&&<><p>{actionText} {connectionLabel(action.row,tab)}?</p>{action.kind==='block'&&<p>Bỏ chặn không tự động khôi phục quan hệ bạn bè; các quan hệ khác tuân theo chính sách hiện tại.</p>}<div className="ccm-dialog-actions"><Button variant="outline" disabled={pending!==null} onClick={()=>setAction(null)}>Hủy</Button><Button variant="primary" loading={pending!==null} disabled={busy} onClick={()=>void apply()}>Xác nhận</Button></div></>}
    </Modal>
  </section>;
}
// Compatibility route only: no independent management page remains.
export default function ConnectionManagement({auth}:{match:RouteMatch;auth:AuthState}){
 const address=useLocation();
 const allowed=auth.status==='authenticated'?connectionTabs(auth.permissions):[];
 const tab=connectionTab(address,allowed);
 useEffect(()=>{if(tab)navigate(friendsPath(tab),true);},[tab]);
 return tab?<Loading label="Đang chuyển đến Bạn bè…"/>:<EmptyState title="Không có quyền quản lý kết nối"/>;
}
