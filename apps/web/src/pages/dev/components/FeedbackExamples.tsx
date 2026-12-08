import { useState } from 'react';
import { Alert, EmptyState, ErrorState, Loading, OfflineState, Skeleton, Toast } from '../../../components/feedback';
import { Button, type Tone } from '../../../components/ui';
import { Example, messages, row, tones } from './Examples';

export function FeedbackExamples() {
  const [toast, setToast] = useState<Tone | null>('success');
  const [attempt, setAttempt] = useState(0);
  return <>
    <Example name="Loading"><Loading label="Đang tải danh sách" /></Example>
    <Example name="Skeleton"><Skeleton lines={3} /></Example>
    <Example name="EmptyState"><EmptyState title="Chưa có vật phẩm" description="Vật phẩm tiếp nhận sẽ xuất hiện tại đây." /></Example>
    <Example name="ErrorState"><ErrorState description="Chưa đọc được danh sách mẫu." onRetry={() => setAttempt(n => n+1)} /><p role="status" className="text-caption">Số lần thử lại: {attempt}</p></Example>
    <Example name="OfflineState"><OfflineState description="Kiểm tra kết nối trước khi tiếp tục." /></Example>
    <Example name="Alert">{tones.map(tone => <Alert key={tone} tone={tone} title={messages[tone]} />)}</Example>
    <Example name="Toast" wide><div className={row}>{tones.map(tone =>
      <Button key={tone} size="sm" variant="outline" onClick={() => setToast(tone)}>{messages[tone]}</Button>)}</div>
      {toast && <Toast tone={toast} title={messages[toast]} onDismiss={() => setToast(null)} />}</Example>
  </>;
}
