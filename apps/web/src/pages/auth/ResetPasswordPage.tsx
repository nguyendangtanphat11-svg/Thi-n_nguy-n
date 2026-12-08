import { useLayoutEffect, useState, type FormEvent } from 'react';
import { PasswordInput } from '../../components/forms/Fields';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { paths } from '../../routes/paths';
import { authApi } from '../../services/auth.api';
import { ApiError } from '../../services/api-error';
import { useAuth } from '../../hooks/useAuth';
import { sessionManager } from '../../features/auth/session-manager';
import { readFormValue, validateNewPassword, validatePasswordConfirmation, validateVerificationToken, useAuthFormAction } from '../../features/auth/auth-form';

// Pure read: React StrictMode may call the state initializer twice.
export function readResetToken(url: Pick<Location, 'search' | 'hash'>): string | null {
  if (url.search !== '' || !url.hash.startsWith('#')) return null;
  const params = new URLSearchParams(url.hash.slice(1));
  const tokens = params.getAll('token');
  if (tokens.length !== 1 || [...params.keys()].some(key => key !== 'token')) return null;
  const token = tokens[0];
  return token !== undefined && validateVerificationToken(token) === null ? token : null;
}
function scrub() {
  if (location.pathname === paths.resetPassword && (location.search || location.hash)) history.replaceState(null, '', paths.resetPassword);
}

export default function ResetPasswordPage() {
  const [link, setLink] = useState(() => ({ token: readResetToken(window.location), revision: 0 }));
  useLayoutEffect(() => {
    // Do not read again on effect replay after the URL has already been scrubbed.
    scrub();
    function onNavigation(event: Event) {
      if (location.pathname !== paths.resetPassword) return;
      // popstate can be followed by hashchange after we removed the fragment.
      if (event.type === 'hashchange' && !location.hash && !location.search) return;
      const token = readResetToken(location);
      scrub();
      setLink(previous => ({ token, revision: previous.revision + 1 }));
    }
    window.addEventListener('hashchange', onNavigation);
    window.addEventListener('popstate', onNavigation);
    window.addEventListener('community:navigate', onNavigation);
    return () => {
      window.removeEventListener('hashchange', onNavigation);
      window.removeEventListener('popstate', onNavigation);
      window.removeEventListener('community:navigate', onNavigation);
    };
  }, []);
  return <ResetForm key={link.revision} token={link.token} onConsumed={() => {
    setLink(previous => previous.revision === link.revision ? { ...previous, token: null } : previous);
  }} />;
}

function ResetForm({ token, onConsumed }: { token: string | null; onConsumed: () => void }) {
  const { logout } = useAuth();
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const { pending, error, setError, run } = useAuthFormAction();
  const logoutAction = useAuthFormAction();
  function signOut() {
    void logoutAction.run(async () => {
      await logout();
      if (sessionManager.getSnapshot().auth.status !== 'guest') throw new ApiError({ status: null, code: 'SESSION_CLEANUP_INCOMPLETE', message: 'Chưa xác nhận kết thúc phiên trình duyệt.' });
    }, () => setSignedOut(true));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || token === null || passwordChanged) return;
    const form = event.currentTarget, data = new FormData(form);
    const newPassword = readFormValue(data, 'newPassword');
    const problem = validateVerificationToken(token) ?? validateNewPassword(newPassword) ?? validatePasswordConfirmation(newPassword, readFormValue(data, 'confirmPassword'));
    setError(problem);
    if (problem) return;
    void run(() => authApi.confirmPasswordReset({ token, newPassword }), () => {
      form.reset(); setPasswordChanged(true); onConsumed(); signOut();
    });
  }
  if (passwordChanged) return <section className="mx-auto w-full max-w-md space-y-5" aria-labelledby="reset-success-heading">
    <h1 id="reset-success-heading" className="text-h2 font-bold">Đặt lại mật khẩu thành công</h1>
    <p role="status">Mật khẩu đã được cập nhật. Các phiên cũ của tài khoản được thu hồi theo chính sách backend.</p>
    {logoutAction.pending && <p role="status">Đang kết thúc phiên hiện tại của trình duyệt…</p>}
    {logoutAction.error && <Alert tone="error" title="Chưa xác nhận đăng xuất">Mật khẩu đã được đổi. {logoutAction.error}</Alert>}
    {!signedOut && !logoutAction.pending && <Button variant="outline" fullWidth onClick={signOut}>Hoàn tất đăng xuất</Button>}
    {signedOut && <a className="font-medium underline" href={paths.login}>Đăng nhập bằng mật khẩu mới</a>}
  </section>;
  if (token === null) return <section className="mx-auto w-full max-w-md space-y-5" aria-labelledby="invalid-reset-heading">
    <h1 id="invalid-reset-heading" className="text-h2 font-bold">Liên kết không hợp lệ</h1>
    <Alert tone="error" title="Thiếu mã đặt lại mật khẩu">Vui lòng mở lại liên kết từ email hoặc yêu cầu liên kết mới.</Alert>
    <a className="font-medium underline" href={paths.forgotPassword}>Yêu cầu liên kết mới</a>
    <p className="text-center text-sm"><a className="underline" href={paths.login}>Quay về đăng nhập</a></p>
  </section>;
  return <section className="mx-auto w-full max-w-md space-y-5" aria-labelledby="reset-password-heading">
    <header className="space-y-2"><h1 id="reset-password-heading" className="text-h2 font-bold">Đặt lại mật khẩu</h1><p className="text-text-secondary">Tạo mật khẩu mới cho tài khoản của bạn.</p></header>
    {error && <Alert tone="error" title="Không thể đặt lại mật khẩu">{error}</Alert>}
    <form noValidate onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={pending} className="space-y-4">
        <PasswordInput id="reset-new-password" label="Mật khẩu mới" name="newPassword" autoComplete="new-password" helperText="Mật khẩu từ 15 đến 128 ký tự." required disabled={pending} />
        <PasswordInput id="reset-confirm-password" label="Xác nhận mật khẩu mới" name="confirmPassword" autoComplete="new-password" required disabled={pending} />
        <p className="rounded-lg border p-3 text-sm">Sau khi đổi mật khẩu, các phiên cũ của tài khoản sẽ bị thu hồi. Phiên hiện tại trên trình duyệt này cũng được kết thúc, kể cả khi thuộc tài khoản khác.</p>
        <Button type="submit" fullWidth loading={pending}>Đặt lại mật khẩu</Button>
      </fieldset>
    </form>
    {!pending && <p className="text-center text-sm"><a className="underline" href={paths.forgotPassword}>Yêu cầu liên kết mới</a></p>}
  </section>;
}
