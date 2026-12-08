import './organization-sidebar-fix.css';
import { allows as allowsUserCenterRoute } from '../../routes/access-policy';
import { matchRoute as matchUserCenterRoute } from '../../routes/match-route';

// USER CENTER V2.0

import {FloatingNova} from './FloatingNova';
import {FloatingChat} from '../messenger/FloatingChat';
import { NotificationBell } from "../notifications/NotificationPanel";
import { AccountAvatar } from './AccountAvatar';
import { useId, type ReactNode } from 'react';
import { HeaderSearch } from './HeaderSearch';
import { WorkspaceShell, type LayoutLink } from '../../layouts/WorkspaceShell';
import { Icon } from '../../components/ui';
import { CommunityUiIcon } from './CommunityUiIcon';
import { CommunityRightSidebar } from './CommunityRightSidebar';
import { pageNavigation } from '../../routes/navigation';
import type { RouteMatch } from '../../routes/match-route';
import type { AuthState } from '../../routes/auth-state';
import { AccountMenu } from './AccountMenu';
import { navigate, useLocation } from '../../routes/use-location';
import { OrganizationNavigation } from '../organizations/OrganizationNavigation';
import { findOrganizationRoute } from '../organizations/organization-navigation';
import { AccountNameProvider, useOwnAccountProfile } from './AccountName';
import './workspace.css';
import './social-layout.css';
import './feed-navigation.css';
import './feed-refresh.css';
import './community-header.css';
import './community-panels.css';
import '../messenger/messenger-ui-fix.css';

const navNames: Record<string,string> = {'/feed':'Bảng tin','/mutual-aid':'Tương trợ','/organizations':'Tổ chức','/map':'Bản đồ','/messages':'Tin nhắn','/notifications':'Thông báo','/profile':'Cá nhân','/search':'Tìm kiếm','/admin/moderation':'Quản lý bài viết'};
const primaryPaths = ['/feed','/groups','/mutual-aid','/organizations','/map'];
function NavigationLink({link, top=false}: {link:LayoutLink;top?:boolean}) {
  return <a href={link.href} className={top?'ccf-top-link':'ccf-shortcut'} aria-current={link.current?'page':undefined} title={link.label} aria-label={link.label}><span className="ccf-nav-icon">{top||link.href==='/feed'?<CommunityUiIcon name={link.href==='/feed'?'home':link.icon} className="ccf-feed-icon"/>:<Icon name={link.icon} size="lg"/>}</span><span className={top?'ccf-top-label':undefined}>{link.label}</span></a>;
}
function BookmarkIcon(){return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>;}
function OwnPostsIcon(){return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>;}

export function WorkspaceFrame({match,auth,children,rightSidebar,leftSidebar,fullWidth=false}: {match:RouteMatch;auth:AuthState;children:ReactNode;rightSidebar?:ReactNode;leftSidebar?:ReactNode;fullWidth?:boolean}) {
  const url=useLocation();
  const mainId=useId();
  const signed=auth.status==='authenticated',admin=signed&&auth.roles.includes('ADMIN');
  const scope=signed?auth.sessionId:null;
  const {profile,error:profileError}=useOwnAccountProfile(scope,signed?auth.userId:null,signed&&auth.permissions.includes('profile.read'));
  const accountName=profile?.displayName?.trim()||profile?.fullName?.trim()||(admin?'Quản trị viên':signed?'Tài khoản của bạn':'');
  const navigation=pageNavigation(match,auth).map(g=>({...g,links:g.links.map(l=>({...l,label:navNames[l.href]??l.label}))}));
  const links=navigation.flatMap(g=>g.links);
  const find=(href:string)=>links.find(l=>l.href===href);
  const primary=primaryPaths.flatMap(href=>{const link=find(href);return link?[link]:[];});
  const selectedView=match.id==='feed'?new URLSearchParams(url.split('?')[1]??'').get('view'):null;
  const canUseShortcuts=signed&&!admin&&!!find('/feed');
  const search=<HeaderSearch key={scope??auth.status} auth={auth} address={url}/>;
  const profileMenu=signed?<AccountMenu key={auth.sessionId} auth={auth} name={accountName} error={profileError}/>:auth.status==='guest'?<a className="ccw-button ccw-primary" href="/login">Đăng nhập</a>:null;
  const actions=<div className="ccw-head-actions cc-social-actions">{!admin&&signed&&['/friends','/messages','/notifications'].map(href=>{const link=find(href);return link?(href==='/notifications'&&scope?<NotificationBell key={scope} scope={scope}/>:<a key={href} className="cc-social-icon" href={href} aria-current={link.current?'page':undefined} aria-label={link.label} title={link.label}><CommunityUiIcon name={link.icon} className="ccf-feed-icon"/></a>):null;})}{profileMenu}</div>;
  // Preserve the existing admin layout and navigation in full.
  if(admin||match.id==='moderation'||match.id==='admin'||match.id==='users') return <div className="ccw-shell cc-social-shell cc-social-admin"><WorkspaceShell title="Quản trị" navigation={navigation} actions={actions} mobileMenu {...(rightSidebar?{rightSidebar}:{})}><AccountNameProvider name={accountName}>{children}</AccountNameProvider></WorkspaceShell></div>;
  const orgPage=!!findOrganizationRoute(match.pathname);
  const feedLink=find('/feed');
  const ownProfileActive=match.id==='profile'||match.id==='privacy';
  const rail=rightSidebar??<CommunityRightSidebar auth={auth} links={links}/>;
  function userCenterLink(
    href:string,
    label:string,
    icon:LayoutLink['icon']
  ):LayoutLink|undefined {
    const existing=find(href);

    if(existing) {
      return {...existing,label};
    }

    if(!signed) return undefined;

    const target=matchUserCenterRoute(href);

    if(!target||!allowsUserCenterRoute(target,auth)) {
      return undefined;
    }

    return {
      href,
      label,
      icon,
      current:target.id===match.id
    };
  }

  const renderUserLink=(
    href:string,
    label:string,
    icon:LayoutLink['icon']
  )=>{
    const link=userCenterLink(href,label,icon);

    return link
      ? <NavigationLink key={href} link={link}/>
      : null;
  };

  const aidLink=find('/mutual-aid');
  const mapLink=find('/map');
  // ORG-SIMPLE.01.4
  const orgLink=userCenterLink(
    '/organizations',
    'Tổ chức',
    'inventory_2'
  );

  const campaignLink=userCenterLink(
    '/campaigns',
    'Chiến dịch',
    'volunteer_activism'
  );

  const knownPaths=new Set([
    '/feed',
    '/groups',
    '/friends',
    '/search',
    '/profile',
    '/mutual-aid',
    '/registrations',
    '/map',
    '/messages',
    '/notifications',
    '/organizations',
    '/settings/privacy',
    '/nova',
    '/incidents/new'
  ]);

  const extraLinks=links.filter(
    link=>!knownPaths.has(link.href)&&!findOrganizationRoute(link.href)
  );

  const shortcuts=<>

    {renderUserLink(
      '/groups',
      'Nhóm cộng đồng',
      'groups'
    )}

    {renderUserLink(
      '/friends',
      'Bạn bè',
      'groups'
    )}

    {canUseShortcuts&&<>
      <a
        className="ccf-shortcut"
        href="/feed?view=saved"
        aria-current={
          selectedView==='saved'?'page':undefined
        }
      >
        <BookmarkIcon/>
        <span>Bài viết đã lưu</span>
      </a>

      <a
        className="ccf-shortcut"
        href="/feed?view=own"
        aria-current={
          selectedView==='own'?'page':undefined
        }
      >
        <OwnPostsIcon/>
        <span>Bài viết của tôi</span>
      </a>
    </>}

    {(aidLink||mapLink)&&<>
      <h2 className="ccu-section-heading">
        Thiện nguyện
      </h2>

      {aidLink&&
        <NavigationLink
          link={{
            ...aidLink,
            label:'Trung tâm tương trợ'
          }}
        />
      }

      {aidLink&&renderUserLink(
        '/registrations',
        'Hoạt động của tôi',
        'folder_open'
      )}

      {mapLink&&
        <NavigationLink
          link={{
            ...mapLink,
            label:'Bản đồ thiện nguyện'
          }}
        />
      }
    </>}

    {signed&&(orgLink||campaignLink)&&<>
      <h2 className="ccu-section-heading">
        Kết nối
      </h2>

      {orgLink&&
        <NavigationLink
          link={{
            ...orgLink,
            icon:'inventory_2'
          }}
        />
      }

      {campaignLink&&
        <NavigationLink
          link={{
            ...campaignLink,
            icon:'volunteer_activism'
          }}
        />
      }
    </>}

    {signed&&<>
      <h2 className="ccu-section-heading">
        Cá nhân
      </h2>

      {renderUserLink(
        '/profile',
        'Trang cá nhân',
        'person'
      )}

      {renderUserLink(
        '/settings/privacy',
        'Quyền riêng tư',
        'shield'
      )}
    </>}

    {extraLinks.length>0&&<>
      <h2 className="ccu-section-heading">
        Chức năng khác
      </h2>

      {extraLinks.map(link=>
        <NavigationLink
          key={link.href}
          link={link}
        />
      )}
    </>}

  </>;
  return <div className={"ccw-shell cc-social-shell ccf-shell ccf-shared-panels"+(match.id==='feed'?' ccf-feed-v2':'')+(match.id==='friends'?' ccf-friends-shell':'')+(leftSidebar!==undefined?' ccf-custom-rails':'')+(fullWidth?' ccf-full-workspace':'')}>
    <a className="ly-skip" href={'#'+mainId}>Đến nội dung chính</a>
    <header className="ccf-header">
      <div className="ccf-brand-search"><a href="/" className="ccf-logo" title="Community Connect · Trang chủ" aria-label="Community Connect · Trang chủ"><Icon name="volunteer_activism" size="lg"/></a>{search}</div>
      <nav className="ccf-top-nav" aria-label="Chức năng chính">{primary.map(l=><NavigationLink key={l.href} link={l} top/>)}</nav>
      <div className="ccf-header-right">{actions}</div>
    </header>
    <div className="ccf-body ccf-three-columns">
      {!fullWidth&&<aside className="ccf-left" aria-label={leftSidebar!==undefined?"Điều hướng theo trang":"Lối tắt cộng đồng"}>{leftSidebar!==undefined?leftSidebar:<>
        {signed&&find('/profile')&&<a href="/profile" className="ccf-profile" aria-current={ownProfileActive?'page':undefined}><span className="ccw-avatar"><AccountAvatar userId={signed?auth.userId:undefined} name={accountName}/></span><span><strong>{accountName}</strong><small>Hồ sơ của bạn</small></span></a>}
        <nav className="ccf-shortcut-group ccu-navigation" aria-label="Điều hướng người dùng"><h2>Cộng đồng</h2>{feedLink&&<NavigationLink link={{...feedLink,current:feedLink.current&&selectedView!=='saved'&&selectedView!=='own'}}/>}{shortcuts}</nav>
        
        <div className="ccf-left-foot ccu-footer">Community Connect · User Center V2.0</div></>}
      </aside>}
      <main id={mainId} tabIndex={-1} className="ccf-main"><AccountNameProvider name={accountName}>{orgPage&&<div className="ccorg-main-navigation"><OrganizationNavigation auth={auth} pathname={match.pathname} navigate={navigate}/></div>}{children}</AccountNameProvider></main>
      {!fullWidth&&<aside className="ccf-right" aria-label={leftSidebar!==undefined?"Thông tin theo trang":"Khám phá cộng đồng"}>{rail}</aside>}
    </div>
    <FloatingChat auth={auth} pathname={match.pathname}/>
    <FloatingNova auth={auth} routeId={match.id}/>
  </div>;
}
