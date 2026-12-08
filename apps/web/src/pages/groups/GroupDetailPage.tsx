import {useEffect,useRef,useState} from 'react';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import {WorkspaceFrame} from '../../features/community/WorkspaceFrame';
import {isId} from '../../features/community/workspace-api';
import {getApiErrorMessage} from '../../services/api-error';
import {groupApi} from '../../features/groups/group-api';
import {groupDetailApi} from '../../features/groups/group-detail-api';
import type {GroupDetail} from '../../features/groups/group.types';
import type {GroupPost} from '../../features/groups/group-detail.types';
import {GroupHeader} from '../../features/groups/GroupHeader';
import type {GroupMembershipAction} from '../../features/groups/GroupMembershipActions';
import {GroupDetailNavigation,groupDetailTabs,type GroupDetailTab} from '../../features/groups/GroupDetailNavigation';
import {GroupNewsFeed} from '../../features/groups/GroupNewsFeed';
import {GroupPostComposer,GroupComposerEntry,type GroupComposeMode} from '../../features/groups/GroupPostComposer';
import {GroupPostMenu} from '../../features/groups/GroupPostMenu';
import {GroupPostInteractions} from '../../features/groups/GroupPostInteractions';
import {GroupMembers} from '../../features/groups/GroupMembers';
import {GroupRules} from '../../features/groups/GroupRules';
import {GroupAdministration,type GroupAdminPanel} from '../../features/groups/GroupAdministration';
import {GroupWorkspaceSidebar,GroupWorkspaceAbout} from '../../features/groups/GroupWorkspaceRails';
import '../../features/groups/groups.css';
import './group-detail.css';
import './group-responsive.css';
import './group-workspace-v2.css';

type Signed=Extract<AuthState,{status:'authenticated'}>;
function DetailBody({scope,viewer,gid,match,auth}:{scope:string;viewer:string;gid:string;match:RouteMatch;auth:Signed}){
 const [group,setGroup]=useState<GroupDetail|null>(null),[tab,setTab]=useState<GroupDetailTab>(()=>{const view=new URLSearchParams(window.location.search).get('view');return view==='own'||view==='manage'||view==='moderation'||view==='members'||view==='rules'?view:'feed';});
 const [adminPanel,setAdminPanel]=useState<GroupAdminPanel|null>(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [categoryName,setCategoryName]=useState(''),[revision,refreshPosts]=useState(0),[compose,setCompose]=useState<GroupComposeMode|null>(null);
 const [postReady,setPostReady]=useState(false),[probeError,setProbeError]=useState(''),[retry,setRetry]=useState(0);
 const flight=useRef<AbortController|null>(null),lock=useRef(false),live=useRef(false);
 async function load(){
  if(!live.current||lock.current)return;
  flight.current?.abort();const a=new AbortController();flight.current=a;setLoading(true);setError('');
  try{
   const g=await groupApi.detail(scope,gid,a.signal);
   if(a.signal.aborted||flight.current!==a||!live.current)return;
   if(g.membership?.status==='BANNED'){setGroup(null);setPostReady(false);setCompose(null);setError('Bạn không có quyền truy cập nhóm.');return;}
   setGroup(g);setTab(old=>groupDetailTabs(g).some(t=>t.id===old)?old:'feed');
   if(g.membership?.status!=='ACTIVE'){setCompose(null);setPostReady(false);}
  }catch(e){if(!a.signal.aborted&&flight.current===a&&live.current){setGroup(null);setCompose(null);setPostReady(false);setError(getApiErrorMessage(e));}}
  finally{if(flight.current===a){flight.current=null;if(live.current&&!a.signal.aborted)setLoading(false);}}
 }
 useEffect(()=>{
  live.current=true;void load();
  const check=()=>{if(document.visibilityState==='visible')void load();};
  const timer=window.setInterval(check,60_000);
  const events=['focus','community-group-membership-updated','community-relationship-updated'];
  events.forEach(e=>window.addEventListener(e,check));document.addEventListener('visibilitychange',check);
  return()=>{live.current=false;flight.current?.abort();flight.current=null;window.clearInterval(timer);events.forEach(e=>window.removeEventListener(e,check));document.removeEventListener('visibilitychange',check);};
 },[scope,gid]);
 const cat=group?.categoryId;
 useEffect(()=>{const a=new AbortController();setCategoryName('');if(cat)void groupApi.categories(scope,a.signal).then(rows=>{if(!a.signal.aborted)setCategoryName(rows.find(c=>c.id===cat)?.name??'');}).catch(()=>{});return()=>a.abort();},[scope,cat]);
 const active=group?.membership?.status==='ACTIVE';
 const role=group?.membership?.role;
 // Probe the guarded read endpoint before exposing a composer: avoid uploads when group posts are disabled.
 useEffect(()=>{const a=new AbortController();setPostReady(false);setProbeError('');if(active)void groupDetailApi.posts(scope,gid,null,false,a.signal).then(()=>{if(!a.signal.aborted)setPostReady(true);}).catch(e=>{if(!a.signal.aborted)setProbeError(getApiErrorMessage(e));});return()=>a.abort();},[scope,gid,active,role,retry]);
 async function membership(action:GroupMembershipAction){
  if(!group||lock.current||loading||flight.current)return;
  const m=group.membership;
  if(action==='LEAVE'&&(m?.status!=='ACTIVE'||m.role==='OWNER')||action==='CANCEL'&&m?.status!=='PENDING'||action==='JOIN'&&(m?.status==='ACTIVE'||m?.status==='PENDING'||m?.status==='BANNED'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');setGroup(null);setCompose(null);setPostReady(false);
  try{
   if(action==='JOIN'){await groupApi.join(scope,gid);}else if(action==='CANCEL'){await groupApi.cancelJoin(scope,gid);}else{await groupApi.leave(scope,gid);}
   if(live.current){setNotice(action==='JOIN'?'Đã gửi yêu cầu. Trạng thái thành viên được cập nhật từ máy chủ.':action==='CANCEL'?'Đã hủy yêu cầu tham gia.':'Đã rời nhóm.');window.dispatchEvent(new Event('community-group-membership-updated'));}
  }catch(e){if(live.current)setNotice('Chưa xác nhận được thao tác: '+getApiErrorMessage(e));}
  finally{lock.current=false;if(live.current){setBusy(false);await load();}}
 }
 function administrationChanged(){
  if(!live.current)return;
  refreshPosts(n=>n+1);
  setNotice('Đã yêu cầu làm mới thông tin và quyền hạn nhóm.');
  void load();
 }
 function archived(){
  if(!live.current)return;
  flight.current?.abort();flight.current=null;setGroup(null);setCompose(null);setPostReady(false);
  window.location.replace('/groups');
 }
 function saved(post:GroupPost){setCompose(null);setNotice(post.status==='PENDING'?'Đã gửi bài viết chờ duyệt.':'Đã lưu bài viết.');setTab(post.status==='APPROVED'?'feed':'own');refreshPosts(n=>n+1);}
 const menu=(post:GroupPost)=>group?<GroupPostMenu scope={scope} group={group} post={post} viewer={viewer} onChanged={()=>refreshPosts(n=>n+1)}/>:null;
 const actions=(post:GroupPost)=><GroupPostInteractions scope={scope} post={post} active={active} canReport={group?.adminCapabilities?.reportSubmit===true} canComment={group?.activityCapabilities?.comment!==false} viewer={viewer}/>;
 const selected=group&&groupDetailTabs(group).some(t=>t.id===tab)?tab:'feed';
 function selectTab(t:GroupDetailTab,panel:GroupAdminPanel|null=null){
  if(!group||busy||!groupDetailTabs(group).some(x=>x.id===t))return;
  setTab(t);setAdminPanel(panel);setCompose(null);setNotice('');
 }
 const left=<GroupWorkspaceSidebar group={group} scope={scope} tab={selected} panel={adminPanel} busy={busy} onSelect={selectTab}/>;
 const right=<GroupWorkspaceAbout group={group} categoryName={categoryName} busy={busy} onSelect={selectTab}/>;
 return <WorkspaceFrame match={match} auth={auth} leftSidebar={left} rightSidebar={right}><div className="ccw-stack cc-group-detail-page cc-group-workspace-v2">
  <div className="ccgd-back"><a className="ccw-button ccw-outline" href="/groups">← Danh sách nhóm</a><button type="button" className="ccw-button ccw-outline" disabled={busy||loading} onClick={()=>{void load();setRetry(n=>n+1);}}>Làm mới</button></div>
  {notice&&<p role="status" className="ccw-panel">{notice}</p>}
  {error&&<p role="alert" className="ccw-error">{error}</p>}
  {!group?<div className="ccw-panel" role="status">{busy?'Đang cập nhật thành viên…':loading?'Đang tải thông tin nhóm…':'Không thể hiển thị nhóm.'}</div>:<>
   <GroupHeader scope={scope} onMediaChanged={()=>void load()} group={group} busy={busy||loading} onAction={a=>void membership(a)} categoryName={categoryName} onInvite={()=>selectTab('manage','members')} onSettings={()=>selectTab('manage','overview')} onMembers={()=>selectTab('members')}/>
   <GroupDetailNavigation group={group} tab={selected} busy={busy} onChange={t=>selectTab(t)}/>
   {active&&(group.canManage||role==='MODERATOR')&&!group.adminCapabilities&&<p role="status" className="ccw-panel">Máy chủ chưa cung cấp quyền quản trị V2. Hãy cập nhật backend GROUP.09.</p>}
   {groupDetailTabs(group).length>0&&<>
    {(selected==='feed'||selected==='own')&&<div className="ccgd-feed-column">
     {active&&postReady&&group.activityCapabilities?.post!==false&&<><GroupComposerEntry group={group} onOpen={setCompose}/>{compose&&<GroupPostComposer scope={scope} group={group} initialMode={compose} onSaved={saved} onCancel={()=>setCompose(null)}/>}</>}
     {active&&group.activityCapabilities?.postBlocked&&<p role="status" className="ccw-panel">Bạn đang bị tạm hạn chế đăng và chỉnh sửa bài viết trong nhóm này.</p>}
     {active&&group.postPolicy==='DIRECT'&&group.activityCapabilities?.requiresReview&&<p role="status" className="ccw-panel">Bài viết của bạn cần được ban quản trị xét duyệt trước khi hiển thị.</p>}
     {active&&group.activityCapabilities?.commentBlocked&&<p role="status" className="ccw-panel">Bạn đang bị tạm hạn chế viết và chỉnh sửa bình luận trong nhóm này.</p>}
     {active&&probeError&&<p role="status" className="ccw-muted">Chức năng đăng bài chưa khả dụng: {probeError}</p>}
     <GroupNewsFeed scope={scope} group={group} mine={selected==='own'} revision={revision} actions={actions} menu={menu}/>
    </div>}
    {selected==='members'&&active&&<GroupMembers scope={scope} group={group} revision={revision}/>}
    {selected==='rules'&&active&&<GroupRules scope={scope} group={group} revision={revision}/>}
    {(selected==='manage'||selected==='moderation')&&<GroupAdministration scope={scope} viewer={viewer} group={group} section={selected} panel={adminPanel} onPanelChange={setAdminPanel} revision={revision} onNavigate={selectTab} onChanged={administrationChanged} onArchived={archived}/>}
   </>}
  </>}
 </div></WorkspaceFrame>;
}
export default function GroupDetailPage({match,auth}:{match:RouteMatch;auth:AuthState}){
 if(auth.status!=='authenticated'||auth.roles.includes('ADMIN')||!isId(match.params.groupId))return null;
 const signed:Signed=auth;const gid=match.params.groupId;
 return <DetailBody match={match} auth={signed} key={JSON.stringify([signed.userId,signed.sessionId,gid])} scope={signed.sessionId} viewer={signed.userId} gid={gid}/>;
}
