import { useEffect, useState } from 'react';
import type { AuthState } from '../../routes/auth-state';
import type { LayoutLink } from '../../layouts/WorkspaceShell';
import { FeedIcon } from './FeedIcon';
import { FollowSuggestions } from './FollowSuggestions';

// Match the shared panel breakpoint. Hidden rails should not poll suggestions.
const desktopRail = '(min-width: 1201px)';
const discovery = [
  { href: '/mutual-aid', label: 'Khám phá tương trợ', icon: 'like' },
  { href: '/organizations', label: 'Tìm tổ chức', icon: 'home' },
  { href: '/search', label: 'Khám phá thành viên', icon: 'person' },
] as const;

export function CommunityRightSidebar({ auth, links }: { auth: AuthState; links: readonly LayoutLink[] }) {
  const [visible, setVisible] = useState(() => typeof window !== 'undefined' && window.matchMedia(desktopRail).matches);
  useEffect(() => {
    const media = window.matchMedia(desktopRail);
    const sync = () => setVisible(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  if (!visible) return null;
  const allowed = discovery.filter(item => links.some(link => link.href === item.href));
  const showSuggestions = auth.status === 'authenticated' && !auth.roles.includes('ADMIN') && auth.permissions.includes('profile.read');
  return <div className="ccw-stack ccw-rail">
    {showSuggestions && auth.status === 'authenticated' && <FollowSuggestions key={`${auth.sessionId}:${auth.userId}`} scope={auth.sessionId} viewer={auth.userId}/>}
    {allowed.length > 0 && <section className="ccw-panel ccw-info ccf-discovery-links">
      <h2>Khám phá</h2>
      {allowed.map(item => <a key={item.href} href={item.href === '/search' && links.some(link=>link.href==='/friends') && auth.status==='authenticated' && auth.permissions.includes('profile.read') ? '/friends?tab=discover' : item.href === '/search' ? '/search?kind=USER' : item.href}>
        <span className="ccf-discovery-icon"><FeedIcon name={item.icon}/></span>{item.label}<FeedIcon name="arrow"/>
      </a>)}
    </section>}
    <small className="ccw-muted">Community Connect · V1.2</small>
  </div>;
}
