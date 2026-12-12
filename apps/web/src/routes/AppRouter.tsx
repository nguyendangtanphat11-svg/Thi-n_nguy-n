import { lazy, Suspense, useEffect } from 'react';
import { HomePage } from '../pages/home/HomePage';
import ForbiddenPage from '../pages/errors/ForbiddenPage';
import NotFoundPage from '../pages/errors/NotFoundPage';
import { Loading } from '../components/feedback';
import { AuthLayout } from '../layouts/AuthLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleGuard } from './RoleGuard';
import { RouteErrorBoundary, routeModule } from './RouteErrorBoundary';
import { unauthenticated, type AuthState } from './auth-state';
import { matchRoute } from './match-route';
import { registry } from './route-config';
import { postLoginTarget } from './return-target';
import { navigate } from './use-location';
import { AdminCenterLayout } from '../layouts/AdminCenterLayout';
import { findOrganizationRoute } from '../features/organizations/organization-navigation';
import { canPreview } from '../features/advanced/advanced-preview.model';

const MessengerPage = lazy(() => routeModule(import('../pages/messages/MessengerPage')));
const NovaChat = lazy(() => routeModule(import('../pages/community/NovaChatWorkspace')));
const AdvancedPreview = lazy(() => routeModule(import('../features/advanced/AdvancedPreviewPage')));
const PublicOrganization = lazy(() => routeModule(import('../pages/organizations/PublicOrganizationPage')));
const OrganizationWorkspace = lazy(() => routeModule(import('../features/organizations/OrganizationRoutePages').then(module => ({ default: module.OrganizationRoutePage }))));
const AdminManagement = lazy(() => routeModule(import('../pages/admin/AdminManagementRoute')));
const AdminOrganizationReview = lazy(() => routeModule(import('../pages/admin/AdminOrganizationReviewPage')));
const NotificationCenter = lazy(() => routeModule(import('../pages/notifications/NotificationCenter')));
const AccountSettings = lazy(() => routeModule(import('../pages/settings/AccountSettingsPage')));
const SearchWorkspace = lazy(() => routeModule(import('../pages/community/CommunitySearchWorkspace')));
const MemberProfile = lazy(() => routeModule(import('../pages/community/MemberProfile')));
const FriendsPage = lazy(() => routeModule(import('../pages/community/FriendsPage')));
const Connections = lazy(() => routeModule(import('../pages/community/ConnectionManagement')));
const PersonalProfile = lazy(() => routeModule(import('../pages/community/PersonalProfile')));
const GroupDetailPage = lazy(() => routeModule(import('../pages/groups/GroupDetailPage')));
const GroupListPage = lazy(() => routeModule(import('../pages/groups/GroupListPage')));
const FeedWorkspace = lazy(() => routeModule(import('../pages/community/CommunityFeedWorkspace')));
const PostDetailWorkspace = lazy(() => routeModule(import('../pages/community/CommunityPostDetailWorkspace')));
const AdminIntegration = lazy(() => routeModule(import('../pages/admin/AdminIntegrationPage')));
const AdminOverview = lazy(() => routeModule(import('../pages/admin/AdminOverview')));
const AdminUserDirectory = lazy(() => routeModule(import('../pages/admin/AdminUserDirectory')));
const AdminAccountsWorkspace = lazy(() => routeModule(import('../pages/admin/AdminAccountsWorkspace')));
const AdminMedia = lazy(() => routeModule(import('../pages/admin/AdminMedia')));
const OwnAudit = lazy(() => routeModule(import('../pages/admin/OwnAudit')));
const AdminRoles = lazy(() => routeModule(import('../pages/admin/AdminRoles')));
const AdminQueue = lazy(() => routeModule(import('../pages/admin/AdminQueue')));
const ModerationWorkspace = lazy(() => routeModule(import('../pages/admin/CommunityModerationWorkspace')));
const Volunteers = lazy(() => routeModule(import('../pages/community/VolunteerCenter')));
const Handovers = lazy(() => routeModule(import('../pages/community/HandoverWorkspace')));
const MutualAid = lazy(() => routeModule(import('../pages/community/MutualAidWorkspace')));
const Placeholder = lazy(() => routeModule(import('../pages/RoutePlaceholder')));
const Login = lazy(() => routeModule(import('../pages/auth/LoginPage')));
const AdminMfa = lazy(() => routeModule(import('../pages/auth/AdminMfaPage')));
const Register = lazy(() => routeModule(import('../pages/auth/RegisterPage')));
const VerifyEmail = lazy(() => routeModule(import('../pages/auth/VerifyEmailPage')));
const ForgotPassword = lazy(() => routeModule(import('../pages/auth/ForgotPasswordPage')));
const ResetPassword = lazy(() => routeModule(import('../pages/auth/ResetPasswordPage')));
const previews = import.meta.env.DEV ? {
  '/dev/design-system': lazy(() => routeModule(import('../pages/dev/DesignSystemPreview'))),
  '/dev/components': lazy(() => routeModule(import('../pages/dev/components/ComponentShowcase'))),
  '/dev/layouts': lazy(() => routeModule(import('../pages/dev/LayoutShowcase'))),
} : null;

function ResumeSession({ admin }: { admin: boolean }) {
  useEffect(() => {
    if (location.pathname === '/login') {
      navigate(postLoginTarget(history.state?.returnTo, admin), true);
    }
  }, []);
  return <Loading />;
}

function Destination({ pathname, auth }: { pathname: string; auth: AuthState }) {
  if (import.meta.env.DEV && previews && Object.hasOwn(previews, pathname)) {
    const Preview = previews[pathname as keyof typeof previews];
    return <Preview />;
  }
  const match = matchRoute(pathname);
  if (!match || match.id === 'notFound') return <NotFoundPage />;
  if (match.id === 'forbidden') return <ForbiddenPage />;
  if (match.id === 'home') return <HomePage />;
  if (match.id === 'login' && auth.status === 'authenticated') return <ResumeSession admin={auth.roles.includes('ADMIN')} />;
  switch (match.id) {
    case 'login': return <AuthLayout><Login /></AuthLayout>;
    case 'adminLogin': return <AuthLayout><AdminMfa /></AuthLayout>;
    case 'register': return <AuthLayout><Register /></AuthLayout>;
    case 'verifyEmail': return <AuthLayout><VerifyEmail /></AuthLayout>;
    case 'forgotPassword': return <AuthLayout><ForgotPassword /></AuthLayout>;
    case 'resetPassword': return <AuthLayout><ResetPassword /></AuthLayout>;
  }
  if (auth.status === 'guest' && (match.id === 'campaigns' || match.id === 'organizations')) {
    const params = new URLSearchParams(window.location.search);
    const privateView = match.id === 'campaigns'
      ? params.get('manage') === '1'
      : ['mine', 'following'].includes(params.get('view') ?? '') || params.get('create') === '1';
    if (!privateView) return <PublicOrganization match={match} auth={auth} />;
  }
  const page = (match.id === 'messages' || match.id === 'conversation') ? <MessengerPage match={match} auth={auth} />
    : match.id === 'map' ? <MutualAid match={match} auth={auth} />
    : match.id === 'nova' && import.meta.env.VITE_NOVA_CHAT_ENABLED === 'true' ? <NovaChat match={match} auth={auth} />
    : canPreview(match.id, auth, import.meta.env.DEV) ? <AdvancedPreview match={match} auth={auth} />
    : (match.id === 'organization' || match.id === 'campaign') ? <PublicOrganization match={match} auth={auth} />
    : [
        'adminGroupsManagement',
        'adminAidSupport',
        'adminAidResources',
        'adminAidActivity',
        'adminOrganizationDirectory',
        'adminCampaignDirectory',
        'adminCatalogManagement'
      ].includes(match.id)
      ? <AdminManagement match={match} auth={auth} />
    : findOrganizationRoute(match.pathname) ? <OrganizationWorkspace match={match} auth={auth} />
    : match.id === 'adminOrganizationReview' ? <AdminCenterLayout match={match} auth={auth}><AdminOrganizationReview auth={auth} /></AdminCenterLayout>
    : match.id === 'feed' ? <FeedWorkspace match={match} auth={auth} />
    : match.id === 'volunteers' ? <Volunteers match={match} auth={auth} />
    : (match.id === 'handover' || match.id === 'receipt' || match.id === 'appointment' || match.id === 'history') ? <Handovers match={match} auth={auth} />
    : ['mutualAid','newRequest','request','newResource','resource','registrations'].includes(match.id) ? <MutualAid match={match} auth={auth} />
    : match.id === 'groups' ? <GroupListPage match={match} auth={auth} />
    : match.id === 'groupDetail' ? <GroupDetailPage match={match} auth={auth} />
    : match.id === 'notifications' ? <NotificationCenter match={match} auth={auth} />
    : match.id === 'memberProfile' ? <MemberProfile match={match} auth={auth} />
    : match.id === 'privacy' ? <AccountSettings match={match} auth={auth} />
    : match.id === 'friends' ? <FriendsPage match={match} auth={auth} />
    : match.id === 'connections' ? <Connections match={match} auth={auth} />
    : match.id === 'profile' ? <PersonalProfile match={match} auth={auth} />
    : match.id === 'search' ? <SearchWorkspace match={match} auth={auth} />
    : match.id === 'post' ? <PostDetailWorkspace match={match} auth={auth} />
    : match.id === 'analytics' && import.meta.env.DEV && import.meta.env.VITE_ADMIN_INTEGRATION_ENABLED === 'true' ? <AdminIntegration match={match} auth={auth} />
    : match.id === 'admin' ? <AdminOverview match={match} auth={auth} />
    : match.id === 'adminUserDirectory' ? <AdminUserDirectory match={match} auth={auth} />
    : match.id === 'users' ? <AdminAccountsWorkspace key={auth.status === 'authenticated' ? auth.sessionId : auth.status} match={match} auth={auth} />
    : match.id === 'adminMedia' ? <AdminMedia match={match} auth={auth} />
    : match.id === 'audit' ? <OwnAudit match={match} auth={auth} />
    : match.id === 'adminRoles' ? <AdminRoles match={match} auth={auth} />
    : match.id === 'adminComments' || match.id === 'adminReports' ? <AdminQueue match={match} auth={auth} />
    : match.id === 'moderation' ? <ModerationWorkspace match={match} auth={auth} />
    : <Placeholder match={match} auth={auth} />;
  if (registry[match.id].policy === 'public') return page;
  return <ProtectedRoute auth={auth} target={pathname}><RoleGuard auth={auth} match={match}>{page}</RoleGuard></ProtectedRoute>;
}

export function AppRouter({ pathname, auth = unauthenticated }: { pathname: string; auth?: AuthState }) {
  return <RouteErrorBoundary key={pathname}><Suspense fallback={<Loading />}>
    <Destination pathname={pathname} auth={auth} />
  </Suspense></RouteErrorBoundary>;
}
