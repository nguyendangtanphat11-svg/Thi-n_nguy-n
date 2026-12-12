import { CompactAccountItems } from './CompactAccountNavigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { AuthState } from '../../routes/auth-state';
import { Icon } from '../../components/ui';
import { LogoutButton } from '../auth/LogoutButton';
import { AccountAvatar } from './AccountAvatar';
import { accountMenuLinks } from './account-menu-links';
import './account-menu.css';

export function AccountMenu({auth,name,error}: {auth: Extract<AuthState,{status:'authenticated'}>;name:string;error:string}) {
  const [open,setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const links = accountMenuLinks(auth);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return () => {document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);
  return <div className="cc-social-menu cc-account-menu" ref={root} onBlur={event=>{
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={trigger} type="button" className="ccw-avatar cc-account-trigger" aria-label="Menu tài khoản" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>setOpen(v=>!v)}><AccountAvatar userId={auth.userId} name={name}/></button>
    {open&&<div id={id} className="cc-social-menu-panel cc-account-panel"><CompactAccountItems>
      <div className="cc-account-identity"><AccountAvatar userId={auth.userId} name={name} size="lg"/><div><strong>{name}</strong><small>{auth.roles.includes('ADMIN')?'Tài khoản quản trị':'Tài khoản cộng đồng'}</small></div></div>
      {error&&<small role="status" className="ccw-muted">{error}</small>}
      <nav aria-label="Quản lý tài khoản">{(['profile','activity','settings'] as const).map(group=>{
        const items=links.filter(link=>link.group===group);
        return items.length?<div className="cc-account-group" key={group}>{items.map(link=><a key={link.href} href={link.href} onClick={()=>setOpen(false)}><Icon name={link.icon}/><span>{link.label}</span></a>)}</div>:null;
      })}<div className="cc-account-group"><a href="/" onClick={()=>setOpen(false)}><Icon name="arrow_back"/><span>Trang chủ giới thiệu</span></a></div></nav>
      <div className="cc-account-logout"><LogoutButton/></div>
    </CompactAccountItems></div>}
  </div>;
}
