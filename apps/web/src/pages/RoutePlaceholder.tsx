import { CommunityLayout } from '../layouts/CommunityLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { OrganizationLayout } from '../layouts/OrganizationLayout';
import { Card } from '../components/ui';
import type { AuthState } from '../routes/auth-state';
import type { RouteMatch } from '../routes/match-route';
import { breadcrumbs, pageNavigation } from '../routes/navigation';
import { allows } from '../routes/access-policy';
import { registry } from '../routes/route-config';
import { paths } from '../routes/paths';
import { navigate } from '../routes/use-location';
import { requestLogout } from '../features/auth/LogoutButton';
import SessionManagementPage from './settings/SessionManagementPage';
import CommunityReadPage from './community/CommunityReadPage';

export default function RoutePlaceholder({ match, auth }: { match: RouteMatch; auth: AuthState }) {
  const page = registry[match.id];
  const content = <Card><h1 className="text-h3">{page.label}</h1><p className="mt-3 text-text-secondary">
    {page.layout === 'auth' ? 'Chức năng tài khoản đang chờ tích hợp.' : 'Nội dung nghiệp vụ đang được phát triển.'}
  </p></Card>;
  if (page.layout === 'auth') return <AuthLayout>{content}</AuthLayout>;
  const userMenu = auth.status === 'authenticated' ? {
    label: 'Tài khoản', items: [
      ...(allows({ id: 'profile', params: {}, pathname: paths.profile }, auth)
        ? [{ id: 'profile', label: 'Trang cá nhân', onSelect: () => navigate(paths.profile) }] : []),
      { id: 'sessions', label: 'Quyền riêng tư và phiên đăng nhập', onSelect: () => navigate(paths.privacy) },
      { id: 'logout', label: 'Đăng xuất', onSelect: () => { void requestLogout().catch(() => {}); } },
    ],
  } : {
    label: 'Tài khoản', items: [
      { id: 'login', label: 'Đăng nhập', onSelect: () => navigate(paths.login) },
      { id: 'register', label: 'Đăng ký', onSelect: () => navigate(paths.register) },
    ],
  };
  const children = match.id === 'privacy' && auth.status === 'authenticated'
    ? <div className="space-y-4"><Card><h1 className="text-h3">{page.label}</h1></Card><SessionManagementPage key={auth.sessionId} /></div>
    : ['feed', 'post', 'search', 'profile'].includes(match.id)
      ? <CommunityReadPage key={match.pathname + ':' + (auth.status === 'authenticated' ? auth.sessionId : auth.status)} match={match} auth={auth} />
      : content;
  const props = { navigation: pageNavigation(match, auth), breadcrumb: breadcrumbs(match), userMenu, children };
  if (page.layout === 'organization') return <OrganizationLayout {...props} />;
  if (page.layout === 'admin') return <AdminLayout {...props} />;
  return <CommunityLayout {...props} />;
}
