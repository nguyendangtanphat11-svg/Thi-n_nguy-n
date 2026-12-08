import { useState } from 'react';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { GroupDiscovery } from '../../features/groups/GroupDiscovery';
import { MyGroups } from '../../features/groups/MyGroups';
import { CreateGroupForm } from '../../features/groups/CreateGroupForm';
import { GroupInvitationPanel } from '../../features/groups/GroupInvitationPanel';
import '../../features/groups/groups.css';
import './group-list.css';
import './group-responsive.css';

type Signed = Extract<AuthState, {status:'authenticated'}>;
const tabs = [{id:'discover',label:'Khám phá'},{id:'mine',label:'Nhóm của tôi'},{id:'invitations',label:'Lời mời'}] as const;
type Tab = typeof tabs[number]['id'] | 'create';
function GroupListBody({auth}:{auth:Signed}) {
  const [tab,setTab]=useState<Tab>(()=>{const view=new URLSearchParams(window.location.search).get('view');return view==='invitations'||view==='mine'?view:'discover';});
  const [notice,setNotice]=useState('');
  const scope=auth.sessionId, viewer=auth.userId;
  return <div className="ccw-stack cc-group-list-page">
    <header className="cc-group-list-head"><div><h1>Nhóm cộng đồng</h1><p className="ccw-muted">Khám phá và kết nối với cộng đồng.</p></div><button type="button" className="ccw-button ccw-primary ccgl-create" aria-pressed={tab==='create'} onClick={()=>{setNotice('');setTab('create');}}>+ Tạo nhóm</button></header>
    <nav className="cc-group-list-tabs" aria-label="Chức năng nhóm">{tabs.map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} onClick={()=>{setNotice('');setTab(t.id);}}>{t.label}</button>)}</nav>
    {notice&&<p className="ccw-success" role="status">{notice}</p>}
    {tab==='discover'&&<GroupDiscovery scope={scope} viewer={viewer}/>}
    {tab==='mine'&&<MyGroups scope={scope} viewer={viewer}/>}
    {tab==='invitations'&&<GroupInvitationPanel scope={scope} viewer={viewer}/>}
    {tab==='create'&&<CreateGroupForm scope={scope} onCancel={()=>setTab('discover')} onCreated={group=>{setNotice('Đã tạo nhóm: '+group.name);setTab('mine');}}/>}
  </div>;
}
export default function GroupListPage({match,auth}:{match:RouteMatch;auth:AuthState}) {
  if(auth.status!=='authenticated'||auth.roles.includes('ADMIN'))return null;
  return <WorkspaceFrame match={match} auth={auth}><GroupListBody key={JSON.stringify([auth.userId,auth.sessionId])} auth={auth}/></WorkspaceFrame>;
}
