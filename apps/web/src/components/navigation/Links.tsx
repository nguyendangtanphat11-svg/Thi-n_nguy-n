import type { ComponentProps } from 'react';
import { Icon, type IconName } from '../ui';

export function NavItem({ current, icon, children, className = '', ...props }: ComponentProps<'a'> & { href: string; current?: boolean; icon?: IconName }) {
  return <a {...props} aria-current={current ? 'page' : props['aria-current']} className={`cc-nav-item ${className}`}>
    {icon && <Icon name={icon} />}{children}
  </a>;
}
export function Breadcrumb({ items }: { items: readonly { label: string; href?: string }[] }) {
  return <nav aria-label="Đường dẫn"><ol className="flex flex-wrap items-center gap-2 text-caption">
    {items.map((item, index) => <li key={index} className="inline-flex items-center gap-2">
      {index > 0 && <Icon name="chevron_right" size="sm" />}
      {item.href && index < items.length - 1 ? <a className="cc-link" href={item.href}>{item.label}</a>
        : <span aria-current={index === items.length - 1 ? 'page' : undefined}>{item.label}</span>}
    </li>)}
  </ol></nav>;
}
