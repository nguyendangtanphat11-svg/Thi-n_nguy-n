import { useEffect, useState } from 'react';
import type { AuthState } from '../../routes/auth-state';
import type { LayoutLink } from '../../layouts/WorkspaceShell';
import { FollowSuggestions } from './FollowSuggestions';
import { FeedSidebarExtras } from './FeedSidebarExtras';

// Match the shared panel breakpoint. Hidden rails should not poll suggestions.
const desktopRail = '(min-width: 1201px)';
export function CommunityRightSidebar({ auth, feed = false }: { auth: AuthState; links: readonly LayoutLink[]; feed?: boolean }) {
  const [visible, setVisible] = useState(() => typeof window !== 'undefined' && window.matchMedia(desktopRail).matches);
  useEffect(() => {
    const media = window.matchMedia(desktopRail);
    const sync = () => setVisible(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  if (!visible) return null;
  const showSuggestions = auth.status === 'authenticated' && !auth.roles.includes('ADMIN') && auth.permissions.includes('profile.read');
  if (!showSuggestions && (!feed || auth.status !== 'authenticated' || auth.roles.includes('ADMIN'))) return null;
  return <div className="ccw-stack ccw-rail">
    {showSuggestions && auth.status === 'authenticated' && <FollowSuggestions key={`${auth.sessionId}:${auth.userId}`} scope={auth.sessionId} viewer={auth.userId}/>}
    {feed&&<FeedSidebarExtras auth={auth} side="right"/>}
    <small className="ccw-muted">Community Connect · V2.0</small>
  </div>;
}
