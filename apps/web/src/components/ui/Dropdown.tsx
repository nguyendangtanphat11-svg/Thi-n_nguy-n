import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from './Button';

interface MenuItem { id: string; label: string; onSelect: () => void; disabled?: boolean }

export function Dropdown({ label, items }: { label: string; items: readonly MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const initial = useRef<'first' | 'last'>('first');
  const id = useId();
  const buttons = () => Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:enabled') ?? []);
  function close() { setOpen(false); trigger.current?.focus(); }
  useLayoutEffect(() => {
    if (open) (initial.current === 'first' ? buttons()[0] : buttons().at(-1))?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return <div className="cc-popup" ref={root} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <Button ref={trigger} variant="outline" trailingIcon="expand_more" disabled={items.every(item => item.disabled)}
      aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => { initial.current = 'first'; setOpen(!open); }}
      onKeyDown={e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault(); initial.current = e.key === 'ArrowDown' ? 'first' : 'last'; setOpen(true);
        }
      }}>{label}</Button>
    {open && <div className="cc-menu" role="menu" aria-label={label} id={id} onKeyDown={e => {
      const entries = buttons();
      const index = entries.indexOf(document.activeElement as HTMLButtonElement);
      const targets: Record<string, number> = { Home: 0, End: entries.length - 1, ArrowDown: (index + 1) % entries.length, ArrowUp: (index + entries.length - 1) % entries.length };
      const target = targets[e.key];
      if (target !== undefined) { e.preventDefault(); entries[target]?.focus(); }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    }}>{items.map(item => <button type="button" key={item.id} role="menuitem" tabIndex={-1} disabled={item.disabled}
      onClick={() => { close(); item.onSelect(); }}>{item.label}</button>)}</div>}
  </div>;
}
