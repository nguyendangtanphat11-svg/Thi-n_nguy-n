// NOVA-ADMIN-01A
import AdminNovaWorkspace from '../features/admin/AdminNovaWorkspace';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/ui';
import { AdminAccountMenu } from '../features/admin/AdminAccountMenu';
import { AccountNameProvider, useOwnAccountProfile } from '../features/community/AccountName';
import { adminNavigation, adminNavigationGroups } from '../routes/admin-navigation';
import type { AuthState } from '../routes/auth-state';
import type { RouteMatch } from '../routes/match-route';
import { registry } from '../routes/route-config';
import ForbiddenPage from '../pages/errors/ForbiddenPage';
import '../features/community/workspace.css';
import '../features/community/social-layout.css';
import './admin-center.css';

type Props = { match: RouteMatch; auth: AuthState; children: ReactNode };
export function AdminCenterLayout({ match, auth, children }: Props) {
  const links = adminNavigation(auth);
  if (auth.status !== 'authenticated' || !links.some(link => link.id === match.id)) return <ForbiddenPage />;
  return <AdminFrame key={auth.sessionId + ':' + auth.userId} auth={auth} match={match}>{children}</AdminFrame>;
}
function AdminFrame({ match, auth, children }: Omit<Props, 'auth'> & { auth: Extract<AuthState, { status: 'authenticated' }> }) {
  const [expanded, setExpanded] = useState(false);
  const navId = useId();
  const mainId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const links = adminNavigation(auth);
  const canRead = auth.permissions.includes('profile.read');
  const { profile } = useOwnAccountProfile(auth.sessionId, auth.userId, canRead);
  const name = profile?.displayName?.trim() || profile?.fullName?.trim() || 'Quản trị viên';
  useEffect(() => {
    if (!expanded) return;
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { setExpanded(false); toggle.current?.focus(); }
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [expanded]);
  const canNova=auth.roles.includes('ADMIN')&&
    auth.permissions.includes('community.moderate');

  const novaOpen=canNova&&match.id==='admin'&&
    new URLSearchParams(window.location.search).get('view')==='nova';

  const title = novaOpen?'Nova ADMIN':links.find(link => link.id === match.id)?.label ?? registry[match.id].label;
  return <AccountNameProvider name={name}><div className="ccw-shell cca-shell">
    <a className="cca-skip" href={'#' + mainId}>Đến nội dung chính</a>
    <header className="cca-header">
      <div className="cca-header-title"><button ref={toggle} type="button" className="cca-toggle" aria-controls={navId} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}><Icon name={expanded ? 'close' : 'more_horiz'} /><span>{expanded ? 'Đóng menu' : 'Danh mục'}</span></button><span className="cca-current">{title}</span></div>
      <AdminAccountMenu auth={auth} name={name} />
    </header>
    <aside id={navId} className="cca-sidebar" data-expanded={expanded}>
      <a className="cca-brand" href="/admin"><span className="cca-mark"><Icon name="shield" size="lg" /></span><span><strong>Community Connect</strong><small>ADMIN CENTER / V3.0</small></span></a>
      <nav aria-label="Danh mục quản trị" className="cca-v3-nav">

  {adminNavigationGroups.map(group=>{

    const entries=group.ids.flatMap(id=>{
      const link=links.find(row=>row.id===id);
      return link?[link]:[];
    });

    if(!entries.length)return null;

    return <section
      key={group.title}
      className="cca-v3-group"
    >

      <h2>{group.title}</h2>

      <div className="cca-v3-links">

        {entries.map(link=>

          <a
            key={link.id}
            href={link.href}
            aria-current={
              (!novaOpen&&link.id===match.id)
                ?'page'
                :undefined
            }
            onClick={()=>setExpanded(false)}
          >

            <Icon name={link.icon}/>
            <span>{link.label}</span>

          </a>
        )}

      </div>

    </section>;
  })}


      {canNova&&
        <section className="cca-v3-group">

          <h2>NOVA AI</h2>

          <div className="cca-v3-links">

            <a
              href="/admin?view=nova"
              aria-current={novaOpen?'page':undefined}
              onClick={()=>setExpanded(false)}
            >
              <Icon name="shield"/>
              <span>Nova ADMIN</span>
            </a>

          </div>

        </section>
      }
</nav>
      <div className="cca-sidebar-foot"><a href="/"><Icon name="arrow_back" size="sm" />Trang chủ giới thiệu</a><small>Community Connect · Admin V3.0</small></div>
    </aside>
    <main className="cca-main" id={mainId} tabIndex={-1}>
      <nav className="cca-breadcrumb" aria-label="Đường dẫn hiện tại">{match.id === 'admin' && !novaOpen ? <span aria-current="page">Tổng quan</span> : <><a href="/admin">Tổng quan</a><Icon name="chevron_right" size="sm" /><span aria-current="page">{title}</span></>}</nav>
      {novaOpen
        ?<AdminNovaWorkspace
          key={auth.sessionId}
          scope={auth.sessionId}
        />
        :children}
    </main>
  </div></AccountNameProvider>;
}
