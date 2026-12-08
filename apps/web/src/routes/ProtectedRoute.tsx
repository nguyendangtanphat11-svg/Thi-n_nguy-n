import { useEffect, type ReactNode } from 'react';
import { Loading, OfflineState, ErrorState } from '../components/feedback';
import ForbiddenPage from '../pages/errors/ForbiddenPage';
import type { AuthState } from './auth-state';
import { paths } from './paths';
import { safeReturnTarget } from './return-target';
import { navigate } from './use-location';

export function LoginRedirect({ target }: { target: string }) {
  useEffect(() => {
    const loginPath = paths.login;
    navigate(loginPath, true, { returnTo: safeReturnTarget(target) });
  }, [target]);
  return <Loading label="Chuyển đến đăng nhập…" />;
}
export function ProtectedRoute({ auth, target, children }: { auth: AuthState; target: string; children: ReactNode }) {
  switch (auth.status) {
    case 'authenticated': return children;
    case 'loading': return <Loading label="Đang xác định phiên…" />;
    case 'invalid':
    case 'guest':
    case 'mfa-required': return <LoginRedirect target={target} />;
    case 'offline': return <OfflineState onRetry={() => location.reload()} />;
    case 'error': return <ErrorState title="Chưa xác định được phiên" onRetry={() => location.reload()} />;
    default: return <ForbiddenPage />;
  }
}
