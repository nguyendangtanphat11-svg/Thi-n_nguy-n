import { useEffect, useId, useState, type ReactNode } from 'react';

export function Tooltip({ text, children }: { text: string; children: (props: { 'aria-describedby': string }) => ReactNode }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setVisible(false);
    };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [visible]);
  return <span className="cc-popup" onMouseEnter={() => setVisible(true)} onMouseLeave={e => setVisible(e.currentTarget.contains(document.activeElement))}
    onFocus={() => setVisible(true)} onBlur={e => setVisible(e.currentTarget.matches(':hover'))}>
    {children({ 'aria-describedby': id })}
    <span role="tooltip" id={id} hidden={!visible} className="cc-tooltip">{text}</span>
  </span>;
}
