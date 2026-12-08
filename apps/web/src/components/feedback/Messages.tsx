import type { ReactNode } from 'react';
import { Icon, IconButton, toneIcons, type Tone } from '../ui';

interface MessageProps { tone: Tone; title: string; children?: ReactNode }
export function Alert({ tone, title, children }: MessageProps) {
  return <div role={tone === 'error' ? 'alert' : 'status'} className="cc-alert cc-tone" data-tone={tone}>
    <Icon name={toneIcons[tone]} /><div><strong>{title}</strong>{children && <div>{children}</div>}</div>
  </div>;
}

export function Toast({ tone, title, children, onDismiss }: MessageProps & { onDismiss: () => void }) {
  return <div className="cc-toast"><Alert tone={tone} title={title}>{children}</Alert>
    <IconButton icon="close" label="Đóng thông báo" onClick={onDismiss} /></div>;
}
