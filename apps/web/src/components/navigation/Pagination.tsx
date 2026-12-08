import { Button, IconButton } from '../ui';

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  const total = Number.isFinite(totalPages) ? Math.max(0, Math.floor(totalPages)) : 0;
  if (!total) return <p className="text-caption text-text-muted">Chưa có trang dữ liệu.</p>;
  const current = Math.min(total, Math.max(1, Math.floor(page) || 1));
  const pages = [...new Set([1, current - 1, current, current + 1, total])].filter(n => n >= 1 && n <= total).sort((a,b) => a-b);
  return <nav aria-label="Phân trang" className="flex flex-wrap items-center gap-1">
    <IconButton icon="chevron_left" label="Trang trước" disabled={current === 1} onClick={() => onChange(current-1)} />
    {pages.map((n, i) => <span key={n} className="inline-flex items-center gap-1">
      {i > 0 && n > pages[i-1]! + 1 && <span aria-hidden="true">…</span>}
      <Button variant={current === n ? 'secondary' : 'ghost'} size="sm" aria-label={`Trang ${n}`}
        aria-current={n === current ? 'page' : undefined} onClick={() => onChange(n)}>{n}</Button>
    </span>)}
    <IconButton icon="chevron_right" label="Trang sau" disabled={current === total} onClick={() => onChange(current+1)} />
  </nav>;
}
