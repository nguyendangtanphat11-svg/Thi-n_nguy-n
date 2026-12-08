import { useRef, type ReactNode } from 'react';
import { Badge, Button, IconButton, Modal, toneIcons, type Tone } from '../ui';
import { Input } from '../forms';

export function SearchBar({ label, value, onChange, onSearch, placeholder }: {
  label: string; value: string; onChange: (value: string) => void; onSearch: (value: string) => void; placeholder?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return <form role="search" aria-label={label} className="cc-search" onSubmit={e => { e.preventDefault(); onSearch(value.trim()); }}>
    <Input ref={ref} type="search" label={label} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
    {value && <IconButton icon="close" label="Xóa từ khóa" onClick={() => { onChange(''); ref.current?.focus(); }} />}
    <Button type="submit" leadingIcon="search">Tìm</Button>
  </form>;
}

export function StatusBadge<S extends string>({ status, labels }: { status: S; labels: Record<S, { label: string; tone: Tone }> }) {
  const { label, tone } = labels[status];
  return <Badge tone={tone} icon={toneIcons[tone]}>{label}</Badge>;
}

export function ConfirmDialog({ open, title, children, onCancel, onConfirm, confirmLabel = 'Xác nhận', cancelLabel = 'Hủy', danger }: {
  open: boolean; title: string; children: ReactNode; onCancel: () => void; onConfirm: () => void;
  confirmLabel?: string; cancelLabel?: string; danger?: boolean;
}) {
  return <Modal open={open} title={title} onClose={onCancel}><div className="my-4">{children}</div>
    <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={onCancel}>{cancelLabel}</Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button></div>
  </Modal>;
}
