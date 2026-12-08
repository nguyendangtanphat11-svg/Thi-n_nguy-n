import type { AuthState } from '../../routes/auth-state';
import { allows } from '../../routes/access-policy';
import { matchRoute } from '../../routes/match-route';
import type { IconName } from '../../components/ui/Icon';

export type AccountMenuLink = { href: string; label: string; icon: IconName; group: 'profile' | 'activity' | 'settings' };
function canOpen(path: string, auth: AuthState): boolean {
  const match = matchRoute(path);
  return match !== null && allows(match, auth);
}
export function accountMenuLinks(auth: AuthState): AccountMenuLink[] {
  if (auth.status !== 'authenticated') return [];
  const result: AccountMenuLink[] = [];
  const admin = auth.roles.includes('ADMIN');
  if (canOpen('/profile', auth)) {
    result.push({href:'/profile',label:'Xem trang cá nhân',icon:'person',group:'profile'});
    if (auth.permissions.includes('profile.update')) result.push({href:'/profile?edit=1',label:'Chỉnh sửa hồ sơ',icon:'person',group:'profile'});
    result.push({href:'/profile?tab=privacy',label:'Quyền riêng tư hồ sơ',icon:'visibility',group:'settings'});
  }
  if (canOpen('/friends',auth)) result.push({href:'/friends',label:'Bạn bè',icon:'groups',group:'activity'});
  if (canOpen('/friends',auth) && auth.permissions.includes('user.block')) result.push({href:'/friends?tab=blocks',label:'Tài khoản đã chặn',icon:'shield',group:'settings'});
  // Feed's own/saved modes currently exclude ADMIN. Keep links aligned with it.
  if (!admin && canOpen('/feed',auth)) result.push({href:'/feed?view=own',label:'Bài viết của tôi',icon:'groups',group:'activity'},
    {href:'/feed?view=saved',label:'Bài viết đã lưu',icon:'inventory_2',group:'activity'});
  if (canOpen('/settings/privacy',auth)) result.push({href:'/settings/privacy',label:'Cài đặt & bảo mật',icon:'lock',group:'settings'});
  if (admin && canOpen('/admin/moderation',auth)) result.push({href:'/admin/moderation',label:'Quản lý nội dung',icon:'verified_user',group:'settings'});
  return result;
}
