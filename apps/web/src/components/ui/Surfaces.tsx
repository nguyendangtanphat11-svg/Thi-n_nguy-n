import { useState, type ComponentProps, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export type Tone = 'success' | 'warning' | 'error' | 'info';
export const toneIcons: Record<Tone, IconName> = { success: 'check_circle', warning: 'warning', error: 'error', info: 'info' };

export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return <div {...props} className={`cc-card ${className}`} />;
}

export function Badge({ tone = 'info', children, icon }: { tone?: Tone; children: ReactNode; icon?: IconName }) {
  return <span className="cc-badge cc-tone" data-tone={tone}>{icon && <Icon name={icon} size="sm" />}{children}</span>;
}

export function Avatar({ name, src, size = 'md' }: { name: string; src?: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' }) {
  const [failed, setFailed] = useState<string>();
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const initials = [words[0], words.length > 1 ? words.at(-1) : ''].map(word => Array.from(word ?? '')[0]).join('').toLocaleUpperCase('vi');
  return <span role="img" aria-label={name || 'Người dùng'} className="cc-avatar" data-size={size}>
    {src && src !== failed ? <img src={src} alt="" onError={() => setFailed(src)} /> : initials || <Icon name="person" />}
  </span>;
}
