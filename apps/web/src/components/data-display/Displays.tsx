import { useId, type ReactNode } from 'react';
import { Card, Icon, type IconName } from '../ui';

export function StatCard({ label, value, icon, detail }: { label: string; value: string | number; icon?: IconName; detail?: string }) {
  return <Card><dl><dt className="flex items-center gap-2 text-text-secondary">{icon && <Icon name={icon} />}{label}</dt>
    <dd className="text-h3 text-primary-dark">{value}</dd></dl>{detail && <p className="text-caption">{detail}</p>}</Card>;
}

export function ProgressBar({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
  const id = useId();
  const limit = Number.isFinite(max) && max > 0 ? max : 100;
  const progress = Number.isFinite(value) ? Math.min(limit, Math.max(0, value)) : 0;
  return <div className="grid gap-2"><label htmlFor={id} className="flex flex-wrap justify-between gap-2">
    {label}<span aria-hidden="true">{Math.round(progress/limit*100)}%</span></label>
    <progress className="cc-progress" id={id} value={progress} max={limit} />
  </div>;
}

export function Timeline({ items }: { items: readonly { id: string; title: string; detail?: ReactNode; time?: string; dateTime?: string }[] }) {
  return <ol className="cc-timeline">{items.map(item => <li key={item.id}><strong>{item.title}</strong>
    {item.time && <time dateTime={item.dateTime} className="block text-caption text-text-muted">{item.time}</time>}{item.detail}</li>)}</ol>;
}
export function ListItem({ title, description, leading, trailing }: { title: string; description?: string; leading?: ReactNode; trailing?: ReactNode }) {
  return <li className="cc-list-item">{leading}<div className="min-w-0 flex-1"><strong>{title}</strong>
    {description && <p className="text-caption text-text-muted">{description}</p>}</div>{trailing}</li>;
}
