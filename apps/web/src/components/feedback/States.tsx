import { Button, Icon, type IconName } from '../ui';

export function Loading({ label = 'Đang tải…' }: { label?: string }) {
  return <span role="status" className="inline-flex items-center gap-2"><span className="cc-spinner animate-loading" aria-hidden="true" />{label}</span>;
}

export function Skeleton({ label = 'Đang tải nội dung', lines = 3 }: { label?: string; lines?: number }) {
  return <div role="status" className="grid gap-2"><span className="sr-only">{label}</span>
    {Array.from({ length: Math.max(1, Math.min(20, Math.floor(lines))) }, (_, i) =>
      <span aria-hidden="true" className="cc-skeleton animate-pulse" key={i} />)}
  </div>;
}

interface StateProps { title?: string; description?: string; onRetry?: () => void }
function State({ title, description, onRetry, icon, urgent }: StateProps & { icon: IconName; urgent?: boolean }) {
  return <div className="cc-state">
    <div role={urgent ? 'alert' : 'status'}><Icon name={icon} size="lg" /><p className="font-semibold">{title}</p>
      {description && <p className="text-caption text-text-muted">{description}</p>}</div>
    {onRetry && <Button variant="outline" size="sm" leadingIcon="refresh" onClick={onRetry}>Thử lại</Button>}
  </div>;
}

export function EmptyState({ title = 'Chưa có dữ liệu', ...props }: Omit<StateProps, 'onRetry'>) {
  return <State {...props} title={title} icon="folder_open" />;
}
export function ErrorState({ title = 'Không thể tải dữ liệu', ...props }: StateProps) {
  return <State {...props} title={title} icon="error" urgent />;
}
export function OfflineState({ title = 'Đang ngoại tuyến', ...props }: StateProps) {
  return <State {...props} title={title} icon="cloud_off" />;
}
