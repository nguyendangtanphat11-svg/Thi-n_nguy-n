
import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { NotificationPanel } from '../../features/notifications/NotificationPanel';

import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';

import ForbiddenPage from '../errors/ForbiddenPage';

interface NotificationCenterProps {
  match: RouteMatch;
  auth: AuthState;
}

export function NotificationCenter({
  match,
  auth,
}: NotificationCenterProps) {
  if (
    auth.status !== 'authenticated' ||
    auth.roles.includes('ADMIN')
  ) {
    return <ForbiddenPage />;
  }

  return (
    <WorkspaceFrame match={match} auth={auth}>
      <NotificationPanel
        key={auth.sessionId}
        scope={auth.sessionId}
      />
    </WorkspaceFrame>
  );
}

export default NotificationCenter;
