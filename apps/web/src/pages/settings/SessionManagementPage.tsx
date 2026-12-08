import { useEffect, useRef, useState } from 'react';
import type { SessionListResponseDto, ManagedSessionDto } from '@community-connect/api-contracts';
import { Card } from '../../components/ui';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { useAuth } from '../../hooks/useAuth';
import { authApi } from '../../services/auth.api';
import { ApiError, isApiError, createInvalidResponseError, getApiErrorMessage } from '../../services/api-error';
import { sessionManager } from '../../features/auth/session-manager';
import { LogoutButton } from '../../features/auth/LogoutButton';

const PAGE_SIZE = 20;
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
function date(value: string | null): string { return value === null ? 'Chưa có dữ liệu' : dateFormat.format(new Date(value)); }
function checkIdentity(sessionId: string): void {
  const { auth } = sessionManager.getSnapshot();
  if (auth.status !== 'authenticated' || auth.sessionId !== sessionId) {
    throw new ApiError({ status: 401, code: 'SESSION_OPERATION_SUPERSEDED', message: 'Phiên đăng nhập đã thay đổi.' });
  }
}
function sessionName(item: ManagedSessionDto): string { return item.deviceName ?? `Thiết bị ${item.platform}`; }

export default function SessionManagementPage() {
  const { auth, getAccessToken } = useAuth();
  const sessionId = auth.status === 'authenticated' ? auth.sessionId : null;
  const [cursor, setCursor] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<SessionListResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [mutation, setMutation] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ kind: 'others' } | { kind: 'one'; id: string } | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (sessionId === null) return;
    const controller = new AbortController();
    setLoading(true); setData(null); setError(null);
    let usedToken: string | null = null;
    void (async () => {
      try {
        const token = await getAccessToken();
        if (controller.signal.aborted) return;
        checkIdentity(sessionId); usedToken = token;
        const result = await authApi.listSessions(token, { limit: PAGE_SIZE, ...(cursor === null ? {} : { cursor }) }, controller.signal);
        if (controller.signal.aborted) return;
        checkIdentity(sessionId);
        if (result.currentSessionId !== sessionId || result.sessions.length > PAGE_SIZE || result.nextCursor === cursor && cursor !== null) throw createInvalidResponseError();
        setData(result);
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (usedToken !== null && isApiError(cause) && cause.status === 401) sessionManager.invalidateAccessToken(usedToken);
        setError(getApiErrorMessage(cause));
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [sessionId, cursor, version, getAccessToken]);

  function reload() { setConfirmation(null); setCursor(null); setVersion(value => value + 1); }
  async function revoke() {
    if (busy.current || confirmation === null || sessionId === null) return;
    const action = confirmation;
    if (action.kind === 'one' && (action.id === sessionId || !data?.sessions.some(item => item.id === action.id && !item.isCurrent))) return;
    busy.current = true; setMutation(action.kind === 'one' ? action.id : 'others');
    setConfirmation(null); setError(null); setMessage(null);
    let usedToken: string | null = null;
    try {
      const token = await getAccessToken(); checkIdentity(sessionId); usedToken = token;
      if (action.kind === 'others') {
        const result = await authApi.revokeOtherSessions(token);
        checkIdentity(sessionId);
        setMessage(`Đã thu hồi ${result.revokedCount} phiên khác.`);
      } else {
        await authApi.revokeSession(token, action.id);
        checkIdentity(sessionId);
        setMessage('Đã thu hồi phiên đăng nhập được chọn.');
      }
      reload();
    } catch (cause) {
      if (usedToken !== null && isApiError(cause) && cause.status === 401) sessionManager.invalidateAccessToken(usedToken);
      setError(getApiErrorMessage(cause));
    } finally { busy.current = false; setMutation(null); }
  }

  if (sessionId === null) return null;
  return <Card><section className="min-w-0 space-y-4" aria-labelledby="session-list-heading">
    <header className="space-y-2"><h2 id="session-list-heading" className="text-h3">Phiên đăng nhập</h2>
      <p className="text-sm text-text-secondary">Xem và thu hồi các phiên của tài khoản hiện tại. Phiên đang dùng chỉ có thể kết thúc bằng đăng xuất.</p></header>
    {error && <Alert tone="error" title="Không thể hoàn tất thao tác">{error}</Alert>}
    {message && <p className="text-sm text-text-secondary" role="status">{message}</p>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={loading || mutation !== null} onClick={reload}>Tải lại danh sách</Button>
      <Button variant="danger" disabled={loading || mutation !== null || data === null} onClick={() => setConfirmation({ kind: 'others' })}>Thu hồi tất cả phiên khác</Button>
    </div>
    {confirmation && <div className="space-y-2 rounded-lg border p-3" role="group" aria-label="Xác nhận thu hồi phiên">
      <p>{confirmation.kind === 'others' ? 'Bạn muốn đăng xuất khỏi tất cả các phiên khác?' : 'Bạn muốn kết thúc phiên được chọn?'}</p>
      <div className="flex flex-wrap gap-2"><Button variant="danger" disabled={mutation !== null} onClick={() => { void revoke(); }}>Xác nhận thu hồi</Button><Button variant="outline" onClick={() => setConfirmation(null)}>Hủy</Button></div>
    </div>}
    {loading && <p role="status">Đang tải danh sách phiên…</p>}
    {data && <>
      {data.sessions.length === 0 ? <p>Không có phiên nào trong trang này.</p> : <ul className="space-y-3">
        {data.sessions.map(item => <li key={item.id} className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong className="break-all">{sessionName(item)}</strong>
            {item.isCurrent ? <span className="text-sm font-medium">Phiên hiện tại</span> : <Button size="sm" variant="outline" disabled={mutation !== null || loading} onClick={() => setConfirmation({ kind: 'one', id: item.id })}>Thu hồi</Button>}
          </div>
          <dl className="grid grid-cols-1 gap-1 text-sm text-text-secondary sm:grid-cols-2">
            <dt>Nền tảng</dt><dd>{item.platform}</dd><dt>Khởi tạo</dt><dd>{date(item.createdAt)}</dd><dt>Lần dùng gần nhất</dt><dd>{date(item.lastUsedAt)}</dd><dt>Hết hạn</dt><dd>{date(item.expiresAt)}</dd>
          </dl>
        </li>)}
      </ul>}
      <div className="flex flex-wrap gap-2">
        {cursor !== null && <Button variant="outline" disabled={loading || mutation !== null} onClick={() => { setConfirmation(null); setCursor(null); }}>Trang đầu</Button>}
        {data.nextCursor !== null && <Button variant="outline" disabled={loading || mutation !== null} onClick={() => { setConfirmation(null); setCursor(data.nextCursor); }}>Trang tiếp theo</Button>}
      </div>
    </>}
    {mutation !== null && <p role="status">Đang thu hồi phiên…</p>}
    <div className="border-t pt-4"><LogoutButton /></div>
  </section></Card>;
}
