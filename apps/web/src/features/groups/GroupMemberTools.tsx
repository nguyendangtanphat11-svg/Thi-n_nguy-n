import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GroupMember, GroupRole } from './group.types';
import { isGroupMemberIdentity } from './group-member-identity';
import { GroupFeedIcon } from './GroupFeedIcon';
import './group-members-v2.css';

export const groupMemberRoleNames: Record<GroupRole, string> = {
  OWNER: 'Chủ sở hữu', ADMIN: 'Quản trị viên', MODERATOR: 'Kiểm duyệt viên', MEMBER: 'Thành viên',
};
const roleOrder: GroupRole[] = ['OWNER', 'ADMIN', 'MODERATOR', 'MEMBER'];
export function groupMemberSections<T>(rows: readonly T[], member: (row: T) => GroupMember) {
  return roleOrder.map(role => ({ role, title: role === 'MEMBER' ? 'Thành viên' : groupMemberRoleNames[role], rows: rows.filter(row => member(row).role === role) })).filter(section => section.rows.length > 0);
}
export function matchesLoadedMember(row: GroupMember, query: string) {
  const term = query.trim().normalize('NFC').toLocaleLowerCase('vi-VN');
  if (!term) return true;
  if (row.userId.includes(term)) return true;
  const identity = row.identity;
  return identity != null && isGroupMemberIdentity(identity, row.userId) && (identity.displayName ?? '').normalize('NFC').toLocaleLowerCase('vi-VN').includes(term);
}
export function GroupMemberRoleBadge({role}: {role: GroupRole}) {
  return <span className={`ccgm-v2-role ccgm-v2-role-${role.toLowerCase()}`}>{role !== 'MEMBER' && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{role === 'OWNER' ? <path d="m3 6 5 4 4-6 4 6 5-4-2 12H5L3 6Zm3 15h12"/> : <path d="m12 3 8 4v5c0 4-3 7-8 9-5-2-8-5-8-9V7l8-4Zm-3 9 2 2 4-4"/>}</svg>}{groupMemberRoleNames[role]}</span>;
}
export function GroupMemberSections<T>({rows, member, renderRow, grouped = true}: {rows: readonly T[]; member: (row:T)=>GroupMember; renderRow:(row:T)=>ReactNode; grouped?:boolean}) {
  if (!grouped) return <div className="ccgm-v2-section">{rows.map(renderRow)}</div>;
  return <>{groupMemberSections(rows, member).map(section => <section key={section.role} className="ccgm-v2-section"><h4>{section.title} <small>{section.rows.length} đã tải</small></h4>{section.rows.map(renderRow)}</section>)}</>;
}
export type MemberMenuItem = {label: string; onSelect:()=>void; danger?:boolean};
export function GroupMemberMenu({items, disabled=false}: {items:readonly MemberMenuItem[]; disabled?:boolean}) {
  const [open,setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(disabled) setOpen(false);},[disabled]);
  useEffect(()=>{
    if(!open)return;
    function outside(e:PointerEvent){if(e.target instanceof Node && !root.current?.contains(e.target))setOpen(false);}
    function escape(e:KeyboardEvent){if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}}
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);
  if(!items.length)return null;
  return <div className="ccgm-v2-menu" ref={root}><button ref={trigger} type="button" className="ccgm-v2-menu-trigger" aria-label="Tùy chọn thành viên" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}><GroupFeedIcon name="more"/></button>{open&&!disabled&&<div className="ccgm-v2-menu-list">{items.map(item=><button key={item.label} type="button" className={item.danger?'ccgm-v2-danger':undefined} onClick={()=>{setOpen(false);trigger.current?.focus();item.onSelect();}}>{item.label}</button>)}</div>}</div>;
}
