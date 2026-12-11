import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { AdminMfaFlow } from '../../features/auth/mfa/AdminMfaFlow';
import { createMfaApi } from '../../features/auth/mfa/mfa-api';
import { LogoutButton } from '../../features/auth/LogoutButton';
import { Loading } from '../../components/feedback';
import { paths } from '../../routes/paths';
import { navigate } from '../../routes/use-location';
import { postLoginTarget, safeReturnTarget } from '../../routes/return-target';
import { matchRoute } from '../../routes/match-route';
import { allows } from '../../routes/access-policy';

export default function AdminMfaPage() {
  const { auth, completeAdminMfaLogin } = useAuth();
  const [ready, setReady] = useState(auth.status !== 'loading');
  const api = useMemo(() => createMfaApi('/api/v1'), []);
  useEffect(() => {
    if (auth.status !== 'loading') setReady(true);
    if (auth.status === 'authenticated' && auth.roles.includes('ADMIN')) {
      const target = postLoginTarget(history.state?.returnTo, true);
      const match = matchRoute(target);
      navigate(match && allows(match, auth) ? target : paths.admin, true);
    }
  }, [auth]);
  // Keep the flow mounted during explicit TOTP verification (auth becomes loading).
  if (!ready && auth.status === 'loading') return <Loading label="Đang kiểm tra phiên…" />;
  if (auth.status === 'authenticated') {
    if (auth.roles.includes('ADMIN')) return <Loading label="Đang mở trang quản trị…" />;
    return <section className="cc-admin-mfa">
      <h1>Đang có phiên đăng nhập</h1>
      <p>Đăng xuất tài khoản hiện tại trước khi đăng nhập quản trị.</p>
      <LogoutButton />
      <a href={paths.home}>Về trang chủ</a>
    </section>;
  }
  return <AdminMfaFlow api={api} completeLogin={completeAdminMfaLogin}
    onBack={() => navigate(paths.login, true, { returnTo: safeReturnTarget(history.state?.returnTo) })} />;
}
