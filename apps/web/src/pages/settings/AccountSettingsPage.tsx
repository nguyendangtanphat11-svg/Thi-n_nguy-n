import { WorkspaceFrame } from '../../features/community/WorkspaceFrame';
import { accountMenuLinks } from '../../features/community/account-menu-links';
import { Icon } from '../../components/ui';
import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';
import SessionManagementPage from './SessionManagementPage';

export default function AccountSettingsPage({match,auth}:{match:RouteMatch;auth:AuthState}) {
  if (auth.status !== 'authenticated') return null;
  const links=accountMenuLinks(auth).filter(link=>link.href.startsWith('/profile'));
  return <WorkspaceFrame match={match} auth={auth}><div className="cc-settings-grid">
    <section className="ccw-panel"><h1>Cài đặt & bảo mật</h1><p className="ccw-muted">Quản lý hồ sơ, quyền riêng tư và các phiên đăng nhập của tài khoản hiện tại.</p></section>
    {links.length>0&&<section className="ccw-panel"><h2>Hồ sơ & quyền riêng tư</h2><nav aria-label="Cài đặt hồ sơ" className="cc-settings-links">{links.map(link=><a href={link.href} key={link.href}><Icon name={link.icon}/>{link.label}</a>)}</nav></section>}
    <SessionManagementPage key={auth.sessionId}/>
  </div></WorkspaceFrame>;
}
