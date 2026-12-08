import { useEffect, useId, useRef, useState, type ComponentProps, type PropsWithChildren, type ReactNode } from 'react';
import { Breadcrumb, NavItem } from '../components/navigation';
import { Dropdown, Icon, IconButton, Modal, type IconName } from '../components/ui';
import './layout.css';

export interface LayoutLink {
  label: string;
  href: string;
  icon: IconName;
  current?: boolean;
  mobileLabel?: string;
}
export interface NavigationGroup { label: string; links: readonly LayoutLink[] }
export interface WorkspaceProps extends PropsWithChildren {
  navigation?: readonly NavigationGroup[];
  userMenu?: ComponentProps<typeof Dropdown>;
  breadcrumb?: ComponentProps<typeof Breadcrumb>['items'];
}

export function Brand() {
  return <a className="ly-brand" href="/" aria-label="Community Connect · Trang chủ">
    <span className="ly-mark"><Icon name="volunteer_activism" size="lg" /></span>
    <span>Community Connect</span>
  </a>;
}

export function SkipToMain({ target }: { target: string }) {
  return <a className="ly-skip" href={'#' + target} onClick={event => {
    const content = document.getElementById(target);
    if (content) {
      event.preventDefault();
      content.focus();
    }
  }}>Đến nội dung chính</a>;
}

function SidebarLinks({ navigation, onNavigate }: {
  navigation: readonly NavigationGroup[];
  onNavigate?: () => void;
}) {
  return <nav aria-label="Danh mục không gian">{navigation.map(group =>
    <div key={group.label} className="ly-group">
      <p className="text-label text-text-muted">{group.label}</p>
      <ul>{group.links.map(link => <li key={link.href}><NavItem href={link.href} icon={link.icon}
        current={link.current} onClick={onNavigate}>{link.label}</NavItem></li>)}</ul>
    </div>)}</nav>;
}

interface ShellProps extends WorkspaceProps {
  title: string;
  search?: ReactNode;
  actions?: ReactNode;
  context?: ReactNode;
  rightSidebar?: ReactNode;
  mobileMenu?: boolean;
}

export function WorkspaceShell({ title, children, navigation = [], userMenu, breadcrumb,
  search, actions, context, rightSidebar, mobileMenu }: ShellProps) {
  const mainId = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const quickLinks = navigation.flatMap(group => group.links).filter(link => link.mobileLabel);
  const hasNavigation = navigation.length > 0;
  useEffect(() => {
    const button = trigger.current;
    if (!open || !button) return;
    const observer = new ResizeObserver(() => {
      if (!button.getClientRects().length) {
        setOpen(false);
        requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
      }
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [open]);

  return <div className="ly-shell">
    <SkipToMain target={mainId} />
    <header className="ly-header">
      <div className="ly-identity">
        {hasNavigation && <IconButton ref={trigger} className="ly-drawer-trigger" icon="more_horiz" label="Mở danh mục" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} />}
        <Brand />
        <span className="ly-context-name">{title}</span>
      </div>
      {search && <div className="ly-search">{search}</div>}
      <div className="ly-actions">{actions}
        {userMenu && <div className="ly-user"><Dropdown {...userMenu} /></div>}
      </div>
    </header>
    <div className="ly-body">
      {hasNavigation && <aside className="ly-sidebar" aria-label={title}>
        <SidebarLinks navigation={navigation} />
      </aside>}
      <main id={mainId} ref={main} tabIndex={-1} className="ly-main">
        <div className="ly-container">
          {(context || breadcrumb?.length) ? <div className="ly-page-context">
            {context}{!!breadcrumb?.length && <Breadcrumb items={breadcrumb} />}
          </div> : null}
          <div className={rightSidebar ? 'ly-columns' : undefined}>
            <div className="min-w-0">{children}</div>
            {rightSidebar && <aside className="ly-related" aria-label="Thông tin liên quan">{rightSidebar}</aside>}
          </div>
        </div>
      </main>
    </div>
    {(quickLinks.length > 0 || (mobileMenu && hasNavigation)) && <nav aria-label="Điều hướng nhanh" className="ly-mobile-nav">
      {quickLinks.map(link => <NavItem key={link.href} href={link.href} current={link.current} icon={link.icon}>{link.mobileLabel}</NavItem>)}
      {mobileMenu && hasNavigation && <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <Icon name="more_horiz" />Menu</button>}
    </nav>}
    <div className="ly-drawer"><Modal title={title} open={open} onClose={() => setOpen(false)}>
      <SidebarLinks navigation={navigation} onNavigate={() => setOpen(false)} />
    </Modal></div>
  </div>;
}
