import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { CommunityUiIcon } from '../../features/community/CommunityUiIcon';
import { FriendDirectory } from '../../features/friends/FriendDirectory';
import { FRIENDS_ENABLED } from '../../features/friends/friend-api';
import { friendsTabs, friendsPath, selectedFriendsTab, isFriendTab, isConnectionTab, type FriendsTab } from '../../features/friends/friends-navigation';
import { ConnectionList } from './ConnectionManagement';
import { MemberDiscovery } from '../../features/community/MemberDiscovery';
import { useLocation } from '../../routes/use-location';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
import './community-search.css';
import '../../features/friends/friends.css';
import '../../features/friends/friends-workspace.css';

const navigationGroups: ReadonlyArray<{label:string;ids:readonly FriendsTab[]}> = [
  {label:'Bạn bè',ids:['suggestions','incoming','outgoing','friends']},
  {label:'Khám phá',ids:['discover']},
  {label:'Theo dõi và quyền riêng tư',ids:['followers','following','blocks']},
];
const icons:Record<FriendsTab,string>={suggestions:'groups',incoming:'person',outgoing:'add_circle_outline',friends:'groups',discover:'public',followers:'person',following:'favorite',blocks:'lock'};
const subtitles:Record<FriendsTab,string>={suggestions:'Khám phá những người bạn có thể biết.',incoming:'Xác nhận hoặc từ chối lời mời kết bạn.',outgoing:'Quản lý các lời mời đang chờ xác nhận.',friends:'Tìm và quản lý bạn bè của bạn.',discover:'Khám phá các hồ sơ công khai trong cộng đồng.',followers:'Những thành viên đang theo dõi bạn.',following:'Những thành viên bạn đang theo dõi.',blocks:'Quản lý các tài khoản bạn đã chặn.'};

function FriendsRail({tabs,tab}:{tabs:ReturnType<typeof friendsTabs>;tab:FriendsTab}){
  return <div className="ccfr-rail">
    <header className="ccfr-rail-heading"><strong>Bạn bè</strong><a href="/feed" title="Về bảng tin" aria-label="Về bảng tin"><CommunityUiIcon name="home"/></a></header>
    <nav className="ccfr-side-nav" aria-label="Điều hướng Bạn bè">
      {navigationGroups.map(group=>{const entries=group.ids.flatMap(id=>tabs.filter(t=>t[0]===id));return entries.length>0&&<section key={group.label} className="ccfr-side-group" aria-label={group.label}>
        <h2>{group.label}</h2>
        {entries.map(([id,label])=><a key={id} href={friendsPath(id)} aria-current={id===tab?'page':undefined}><span className="ccfr-nav-icon"><CommunityUiIcon name={icons[id]}/></span><span>{label}</span><span className="ccfr-nav-chevron" aria-hidden="true">›</span></a>)}
      </section>;})}
    </nav>
  </div>;
}

export default function FriendsPage({match,auth}:{match:RouteMatch;auth:AuthState}){
  const url=useLocation();
  const tabs=auth.status==='authenticated'?friendsTabs(auth.permissions,FRIENDS_ENABLED,auth.roles.includes('ADMIN')):[];
  const tab=selectedFriendsTab(url,tabs);
  if(auth.status!=='authenticated'||!tab)return <WorkspaceFrame match={match} auth={auth}><p>Không có quyền truy cập Bạn bè.</p></WorkspaceFrame>;
  const key=`${auth.sessionId}:${auth.userId}:${tab}`;
  const rail=<FriendsRail tabs={tabs} tab={tab}/>;
  const admin=auth.roles.includes('ADMIN');
  const title=tabs.find(([id])=>id===tab)?.[1]??'Bạn bè';
  return <WorkspaceFrame match={match} auth={auth} leftSidebar={rail} rightSidebar={<></>}>
    <div className="ccfr-page ccfr-unified ccfr-workspace">
      {admin&&rail}
      <header className="ccfr-content-heading"><div><h1>{title}</h1><p>{subtitles[tab]}</p></div></header>
      {isFriendTab(tab)?<FriendDirectory key={key} scope={auth.sessionId} kind={tab}/>:isConnectionTab(tab)?<ConnectionList key={key} scope={auth.sessionId} viewer={auth.userId} tab={tab}/>:<MemberDiscovery key={key} scope={auth.sessionId} viewer={auth.userId}/>}
    </div>
  </WorkspaceFrame>;
}
