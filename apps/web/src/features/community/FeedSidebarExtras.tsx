import { useEffect, useState, type ReactNode } from 'react';
import type { AuthState } from '../../routes/auth-state';
import { allows } from '../../routes/access-policy';
import { matchRoute } from '../../routes/match-route';
import { groupApi } from '../groups/group-api';
import type { DiscoveryGroup } from '../groups/group.types';
import { friendApi, FRIENDS_ENABLED, type FriendPerson } from '../friends/friend-api';
import { MESSENGER_ENABLED } from '../messenger/messenger-api';
import { StartChatButton } from '../messenger/StartChatButton';
import { AccountAvatar } from './AccountAvatar';
import { CommunityUiIcon } from './CommunityUiIcon';

const desktop = '(min-width: 1201px)';
function permitted(auth: AuthState, href: string) {
  const match = matchRoute(href);
  return match !== null && allows(match, auth);
}
type Load<T> = (scope: string, signal: AbortSignal) => Promise<T[]>;
const loadMine: Load<DiscoveryGroup> = async (scope, signal) =>
  (await groupApi.mine(scope, { membershipStatus: 'ACTIVE' }, signal)).items.filter(g => g.membership?.status === 'ACTIVE').slice(0, 4);
const loadGroups: Load<DiscoveryGroup> = async (scope, signal) =>
  (await groupApi.recommendations(scope, {}, signal)).items.filter(g => g.visibility === 'PUBLIC' && g.canJoin && g.membership?.status !== 'ACTIVE' && g.membership?.status !== 'PENDING' && g.membership?.status !== 'BANNED').slice(0, 3);
const loadFriends: Load<FriendPerson> = async (scope, signal) =>
  (await friendApi.list(scope, 'friends', '', null, undefined, signal)).items.filter(p => p.relationship === 'FRIENDS' && p.profileVisible).slice(0, 5);

function RailPanel<T>({scope,title,load,empty,href,linkLabel,renderRow}: {
  scope:string;title:string;load:Load<T>;empty:string;href:string;linkLabel:string;renderRow:(row:T)=>ReactNode;
}) {
  const [revision,setRevision] = useState(0);
  const [result,setResult] = useState<{rows:T[];status:'loading'|'ready'|'error'}>({rows:[],status:'loading'});
  useEffect(() => {
    const controller = new AbortController();
    setResult({rows:[],status:'loading'});
    void load(scope,controller.signal).then(rows => {
      if (!controller.signal.aborted) setResult({rows,status:'ready'});
    }).catch(() => {
      if (!controller.signal.aborted) setResult({rows:[],status:'error'});
    });
    return () => controller.abort();
  },[scope,load,revision]);
  return <section className="cc05-rail-card" aria-label={title} aria-busy={result.status==='loading'}>
    <div className="cc05-rail-heading"><h2>{title}</h2><button type="button" className="cc05-rail-refresh" aria-label={'Làm mới '+title.toLowerCase()} title="Làm mới" disabled={result.status==='loading'} onClick={()=>setRevision(v=>v+1)}><CommunityUiIcon name="refresh"/></button></div>
    {result.status==='loading'?<p className="cc05-rail-status" role="status">Đang tải…</p>:result.status==='error'?<p className="cc05-rail-status" role="status">Chưa tải được dữ liệu. Bấm làm mới để thử lại.</p>:result.rows.length===0?<p className="cc05-rail-status">{empty}</p>:<div className="cc05-rail-list">{result.rows.map(renderRow)}</div>}
    <a className="cc05-rail-more" href={href}>{linkLabel}<span aria-hidden="true">›</span></a>
  </section>;
}
function GroupRow({group}:{group:DiscoveryGroup}) {
  return <a className="cc05-rail-row" href={'/groups/'+group.id}>
    <span className="cc05-group-symbol" aria-hidden="true"><CommunityUiIcon name="groups"/></span>
    <span className="cc05-rail-copy"><strong>{group.name}</strong><small>{group.visibility==='PRIVATE'?'Nhóm riêng tư':'Nhóm công khai'}{group.memberCount!=null?' · '+group.memberCount.toLocaleString('vi-VN')+' thành viên':''}</small></span>
  </a>;
}
export function FeedSidebarExtras({auth,side}:{auth:AuthState;side:'left'|'right'}) {
  const [visible,setVisible] = useState(()=>typeof window!=='undefined' && window.matchMedia(desktop).matches);
  useEffect(()=>{
    const media=window.matchMedia(desktop);const update=()=>setVisible(media.matches);
    update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);
  },[]);
  if (!visible || auth.status!=='authenticated' || auth.roles.includes('ADMIN')) return null;
  const scope=auth.sessionId;
  const groups=permitted(auth,'/groups');
  const friends=FRIENDS_ENABLED && auth.permissions.includes('profile.read') && permitted(auth,'/friends');
  const chat=MESSENGER_ENABLED && auth.permissions.includes('message.use') && permitted(auth,'/messages');
  return <div className="cc05-rail-extras" key={scope+':'+auth.userId+':'+side}>
    {side==='left'&&groups&&<RailPanel scope={scope} title="Nhóm của bạn" load={loadMine} empty="Bạn chưa có nhóm để truy cập nhanh." href="/groups" linkLabel="Xem tất cả nhóm" renderRow={g=><GroupRow key={g.id} group={g}/>}/>}
    {side==='right'&&groups&&<RailPanel scope={scope} title="Nhóm đề xuất" load={loadGroups} empty="Chưa có nhóm đề xuất phù hợp." href="/groups" linkLabel="Khám phá nhóm" renderRow={g=><GroupRow key={g.id} group={g}/>}/>}
    {side==='right'&&friends&&<RailPanel scope={scope} title="Bạn bè" load={loadFriends} empty="Chưa có bạn bè có hồ sơ hiển thị." href="/friends?tab=friends" linkLabel="Xem tất cả bạn bè" renderRow={p=>{const name=p.displayName?.trim()||'Thành viên cộng đồng';return <div className="cc05-rail-friend" key={p.userId}><a className="cc05-rail-row" href={'/profile/'+p.userId}><AccountAvatar userId={p.userId} name={name} size="md"/><span className="cc05-rail-copy"><strong>{name}</strong><small>Bạn bè</small></span></a>{chat&&<StartChatButton scope={scope} userId={p.userId} disabled={false}/>}</div>;}}/>}
  </div>;
}
