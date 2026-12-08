import type { ReactNode } from 'react';

export function Example({ name, children, wide }: { name: string; children: ReactNode; wide?: boolean }) {
  return <article id={name} className={`cc-card min-w-0 ${wide ? 'tablet:col-span-2' : ''}`}>
    <h3 className="mb-4 text-h5">{name}</h3>
    <div className="grid min-w-0 gap-3">{children}</div>
  </article>;
}

export const tones = ['success', 'warning', 'error', 'info'] as const;
export const messages = { success: 'Đã lưu', warning: 'Cần kiểm tra', error: 'Lưu chưa thành công', info: 'Đã nhận thông tin' };
export const row = 'flex flex-wrap items-center gap-2';
