import { useSyncExternalStore } from 'react';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { paths } from '../../routes/paths';
import { navigate } from '../../routes/use-location';
import { sessionManager } from './session-manager';

// Independent of the lifetime of a guarded page or menu.
export async function requestLogout(): Promise<void> {
  await sessionManager.logout();
  if (sessionManager.getSnapshot().auth.status === 'guest') navigate(paths.login, true);
}
function startLogout() { void requestLogout().catch(() => {}); }
export interface LogoutButtonProps { className?: string; }
export function LogoutButton({ className = '' }: LogoutButtonProps) {
  const { logoutStatus } = useSyncExternalStore(sessionManager.subscribe, sessionManager.getSnapshot);
  return <Button type="button" variant="danger" className={className} loading={logoutStatus === 'pending'} onClick={startLogout}>Đăng xuất</Button>;
}

export function SessionFeedback({ pathname }: { pathname: string }) {
  const state = useSyncExternalStore(sessionManager.subscribe, sessionManager.getSnapshot);
  // ResetPasswordPage owns its own confirmation and cleanup UX.
  if (pathname === paths.resetPassword || state.logoutStatus === 'idle') return null;
  if (state.logoutStatus === 'pending') return <div className="mx-auto max-w-xl p-3" role="status">Đang kết thúc phiên đăng nhập…</div>;
  return <div className="mx-auto max-w-xl space-y-2 p-3">
    <Alert tone="error" title="Chưa xác nhận đăng xuất">{state.logoutError} Vui lòng thử lại; máy chủ chưa xác nhận thu hồi phiên.</Alert>
    <Button variant="outline" onClick={startLogout}>Thử đăng xuất lại</Button>
  </div>;
}
