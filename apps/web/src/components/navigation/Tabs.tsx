import { useId, type ReactNode } from 'react';

interface Tab { id: string; label: string; content: ReactNode }
export function Tabs({ label, items, value, onChange }: { label: string; items: readonly Tab[]; value: string; onChange: (id: string) => void }) {
  const group = useId();
  const active = items.find(item => item.id === value) ?? items[0];
  return <div><div className="cc-tabs" role="tablist" aria-label={label}>
    {items.map((item, i) => <button key={item.id} id={group + '-tab-' + i} type="button" role="tab"
      aria-selected={item === active} tabIndex={item === active ? 0 : -1} aria-controls={group + '-panel-' + i}
      onClick={() => onChange(item.id)} onKeyDown={event => {
        const targets: Record<string, number> = { Home: 0, End: items.length - 1,
          ArrowRight: (i + 1) % items.length, ArrowLeft: (i + items.length - 1) % items.length };
        const index = targets[event.key];
        if (index === undefined) return;
        const next = items[index];
        if (next) { event.preventDefault(); document.getElementById(group + '-tab-' + index)?.focus(); onChange(next.id); }
      }}>{item.label}</button>)}
  </div>
    {items.map((item, i) => <div key={item.id} role="tabpanel" tabIndex={0} hidden={item !== active}
      id={group + '-panel-' + i} aria-labelledby={group + '-tab-' + i} className="py-3">{item.content}</div>)}
  </div>;
}
