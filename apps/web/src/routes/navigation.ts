import type { NavigationGroup } from '../layouts/WorkspaceShell';
import type { IconName } from '../components/ui/Icon';
import type { AuthState } from './auth-state';
import { allows } from './access-policy';
import { matchRoute, type RouteMatch } from './match-route';
import { paths, type RouteId } from './paths';
import { registry } from './route-config';
import { canPreview } from '../features/advanced/advanced-preview.model';

export function pageNavigation(match: RouteMatch, auth: AuthState): NavigationGroup[] {
  const destinations: [RouteId, IconName, string?][] = [
    ['feed', 'groups', 'Bảng tin'], ['groups', 'groups', 'Nhóm'], ['mutualAid', 'volunteer_activism', 'Tương trợ'],
    ['map', 'map', 'Bản đồ'], ['organizations', 'verified'], ['messages', 'chat_bubble'],
    ['notifications', 'notifications', 'Thông báo'], ['profile', 'person', 'Cá nhân'],
    ['search', 'groups', 'Tìm kiếm'], ['friends','groups','Bạn bè'], ['admin', 'shield'], ['moderation', 'shield', 'Kiểm duyệt'], ['verifications', 'verified_user'], ['users', 'person', 'Tài khoản ADMIN'],
  ];
  if (canPreview('nova', auth, import.meta.env.DEV)) destinations.push(['nova', 'chat_bubble', 'Nova (xem thử)']);
  if (canPreview('newIncident', auth, import.meta.env.DEV)) destinations.push(['newIncident', 'shield', 'Báo cáo mẫu']);
  const links = destinations.flatMap(([id, icon, mobileLabel]) => {
    if (registry[id].layout !== registry[match.id].layout || !allows({ id, params: {}, pathname: paths[id] }, auth)) return [];
    return [{ label: mobileLabel ?? registry[id].label, href: paths[id], current: id === match.id || (id === 'groups' && match.id === 'groupDetail') || (id === 'messages' && match.id === 'conversation'), icon, ...(mobileLabel && (id === 'feed' || id === 'mutualAid' || id === 'profile' || id === 'admin' || id === 'moderation') && { mobileLabel }) }];
  });
  return links.length ? [{ label: 'Danh mục', links }] : [];
}
export function breadcrumbs(match: RouteMatch) {
  const segments = match.pathname.split('/');
  const items = [{ label: registry.home.label as string, href: paths.home as string | undefined }];
  for (let i = 2; i <= segments.length; i++) {
    const parent = matchRoute(segments.slice(0, i).join('/'));
    if (parent) items.push({ label: registry[parent.id].label, href: parent.id === match.id ? undefined : parent.pathname });
  }
  return items;
}
