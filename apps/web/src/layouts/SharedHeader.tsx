import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/ui';
import { AccountMenu } from '../features/community/AccountMenu';
import { HeaderSearch } from '../features/community/HeaderSearch';
import { useOwnAccountProfile } from '../features/community/AccountName';
import { NotificationBell } from '../features/notifications/NotificationPanel';
import type { AuthState } from '../routes/auth-state';
import { allows } from '../routes/access-policy';
import { matchRoute } from '../routes/match-route';
import { getSiteSection, siteNavigation } from './site-layout-contract';
// Shared header styles are scoped to the new shell; widgets import their own CSS.
import '../styles/site-foundation.css';

export function canOpenSiteLink(href: string, auth: AuthState): boolean {
  const pathname = href.split(/[?#]/)[0];
  if (!pathname) return false;
  const match = matchRoute(pathname);
  return match !== null && allows(match, auth);
}
export function SiteBrand() {
  return <a className="ccv2-brand" href="/" aria-label="Community Connect – Trang chủ">
    <span className="ccv2-brand-mark"><Icon name="volunteer_activism" size="lg"/></span>
    <span className="ccv2-brand-text"><strong>Community Connect</strong><small>Kết nối yêu thương</small></span>
  </a>;
}
export function SharedHeader({auth,address,accountName,profileError}: {
  auth: AuthState; address: string; accountName?: string; profileError?: string;
}) {
  const signed = auth.status === 'authenticated';
  const admin = signed && auth.roles.includes('ADMIN');
  const scope = signed ? auth.sessionId : null;
  const own = useOwnAccountProfile(scope,signed?auth.userId:null,accountName===undefined && signed && auth.permissions.includes('profile.read'));
  const name = accountName ?? (own.profile?.displayName?.trim() || own.profile?.fullName?.trim() || (admin?'Quản trị viên':'Tài khoản của bạn'));
  const match = matchRoute(address.split(/[?#]/)[0] || '/');
  const active = match ? getSiteSection(match.id) : undefined;
  const [open,setOpen] = useState<string|null>(null);
  const nav = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(()=>{
    const element=header.current;
    const shell=element?.parentElement;
    if(!element || !shell) return;
    const update=()=>shell.style.setProperty('--ccv2-header-height',`${Math.ceil(element.getBoundingClientRect().height)}px`);
    update();
    const observer=typeof ResizeObserver==='undefined'?undefined:new ResizeObserver(update);
    observer?.observe(element);
    window.addEventListener('resize',update);
    return ()=>{observer?.disconnect();window.removeEventListener('resize',update);shell.style.removeProperty('--ccv2-header-height');};
  },[]);
  useEffect(()=>{setOpen(null);},[address,scope]);
  useEffect(()=>{
    if(!open) return;
    const outside = (e:PointerEvent)=>{if(e.target instanceof Node && !nav.current?.contains(e.target))setOpen(null);};
    const key = (e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(null);nav.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
  },[open]);
  return <header ref={header} className="ccf-header ccv2-header">
    <div className="ccv2-header-inner">
      <SiteBrand/>
      <div className="ccv2-search"><HeaderSearch key={scope??auth.status} auth={auth} address={address}/></div>
      <div className="ccv2-header-actions">
        {signed ? <>
          {!admin && canOpenSiteLink('/friends',auth) && <a className="cc-social-icon ccv2-friends" href="/friends" aria-label="Bạn bè" title="Bạn bè"><Icon name="groups"/></a>}
          {!admin && canOpenSiteLink('/messages',auth) && <a className="cc-social-icon" href="/messages" aria-label="Messenger" title="Messenger"><Icon name="chat_bubble"/></a>}
          {!admin && scope && canOpenSiteLink('/notifications',auth) && <NotificationBell key={`notifications:${scope}`} scope={scope}/>}
          {canOpenSiteLink('/admin',auth) && <a className="cc-social-icon" href="/admin" aria-label="Quản trị" title="Quản trị"><Icon name="shield"/></a>}
          <AccountMenu key={`account:${auth.sessionId}`} auth={auth} name={name} error={profileError??own.error}/>
        </> : auth.status==='loading' ? <span role="status" className="ccv2-session">Đang tải…</span> : <>
          <a className="ccv2-login" href="/login">Đăng nhập</a><a className="ccv2-register" href="/register">Đăng ký</a>
        </>}
      </div>
      <nav ref={nav} className="ccv2-navigation" aria-label="Điều hướng chính" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(null);}}>
        {siteNavigation.map(item=>{
          const links = item.links.filter(link=>canOpenSiteLink(link.href,auth) && (String(link.href)!=='/organizations?view=mine' || (auth.status==='authenticated' && !auth.roles.includes('ADMIN') && auth.permissions.includes('verification.submit'))));
          const permitted = !signed || canOpenSiteLink(item.href,auth);
          const expanded = open===item.section;
          return <div className="ccv2-nav-item" key={item.section} data-active={active===item.section}>
            {permitted ? <a href={item.href} aria-current={match?.id===item.id?'page':active===item.section?'location':undefined}>{item.label}</a> : <span aria-disabled="true" title="Tài khoản không có quyền truy cập">{item.label}</span>}
            {links.length>0 && <><button type="button" className="ccv2-nav-toggle" aria-label={'Mở danh mục '+item.label} aria-expanded={expanded} aria-controls={expanded?'ccv2-menu-'+item.section:undefined} onClick={()=>setOpen(expanded?null:item.section)}><Icon name="expand_more" size="sm"/></button>
              {expanded && <div id={'ccv2-menu-'+item.section} className="ccv2-nav-dropdown">{links.map(link=><a key={link.href} href={link.href} onClick={()=>setOpen(null)}>{link.label}</a>)}</div>}</>}
          </div>;
        })}
      </nav>
    </div>
  </header>;
}
