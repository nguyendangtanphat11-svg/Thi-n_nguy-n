import type { ReactNode } from 'react';
import ForbiddenPage from '../pages/errors/ForbiddenPage';
import type { AuthState } from './auth-state';
import type { RouteMatch } from './match-route';
import { allows } from './access-policy';

export function RoleGuard({ auth, match, children }: { auth: AuthState; match: RouteMatch; children: ReactNode }) {
  return allows(match, auth) ? children : <ForbiddenPage />;
}
