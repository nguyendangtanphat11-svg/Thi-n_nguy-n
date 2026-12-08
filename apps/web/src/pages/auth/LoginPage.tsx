import { useEffect, useState, type FormEvent } from 'react';
import { isApiError } from '../../services/api-error';
import { createMfaApi, MfaApiError } from '../../features/auth/mfa/mfa-api';
import { sessionManager } from '../../features/auth/session-manager';
import { Input, PasswordInput, Checkbox } from '../../components/forms/Fields';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { useAuth } from '../../hooks/useAuth';
import { paths } from '../../routes/paths';
import { getLoginHint, clearLoginHint } from '../../features/auth/auth-flow';
import { AUTH_FORM_LIMITS, readFormValue, normalizeEmail, validateEmail, useAuthFormAction } from '../../features/auth/auth-form';
import '../../features/auth/auth-flow.css';

export default function LoginPage() {
  const { auth, isLoading, isAuthenticated, login } = useAuth();
  const [hint] = useState(getLoginHint);
  const [challenge, setChallenge] = useState<{ token: string; expiresAt: string } | null>(null);
  useEffect(() => { clearLoginHint(); }, []);
  const { pending, error, setError, run } = useAuthFormAction();
  const disabled = pending || isLoading || isAuthenticated;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget, data = new FormData(form);
    const email = normalizeEmail(readFormValue(data, 'email'));
    const password = readFormValue(data, 'password');
    const problem = validateEmail(email) ?? (!password ? 'Vui lòng nhập mật khẩu.' : Array.from(password).length > AUTH_FORM_LIMITS.passwordMaxLength ? 'Mật khẩu quá dài.' : null);
    setError(problem);
    if (problem) return;
    void run(async () => {
      try { await login({ email, password, platform: 'WEB', rememberMe: data.get('rememberMe') === 'on' }); return null; }
      catch (e) {
        if (!isApiError(e) || e.code !== 'MFA_REQUIRED') throw e;
        const result = await createMfaApi('/api/v1').startLogin({ email, password, platform: 'WEB', rememberMe: false });
        if (result.status !== 'MFA_REQUIRED' || result.method !== 'EMAIL_OTP' || !/^[A-Za-z0-9_-]{43}$/.test(result.challengeToken) || !Number.isFinite(Date.parse(result.expiresAt)) || Date.parse(result.expiresAt) <= Date.now()) throw new MfaApiError(0);
        return { token: result.challengeToken, expiresAt: result.expiresAt };
      } finally { form.reset(); }
    }, result => { if (result) setChallenge(result); });
  }
  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending || isLoading || !challenge) return;
    if (Date.parse(challenge.expiresAt) <= Date.now()) { setChallenge(null); setError('Mã đã hết hạn. Vui lòng đăng nhập lại.'); return; }
    const form = event.currentTarget;
    const code = readFormValue(new FormData(form), 'code').trim();
    if (!/^[0-9]{6}$/.test(code)) { setError('Vui lòng nhập đúng 6 chữ số.'); return; }
    void run(() => sessionManager.completeAdminMfaLogin({ challengeToken: challenge.token, code }), () => { form.reset(); setChallenge(null); });
  }
  if (challenge) return <section className="cc-auth-flow" aria-labelledby="login-otp-heading">
    <header className="cc-auth-flow__header"><p className="cc-auth-flow__eyebrow text-text-secondary">Community Connect · Admin</p><h1 id="login-otp-heading" className="text-h2 font-bold">Xác nhận đăng nhập</h1><p>Mã 6 chữ số đã được gửi tới hộp thư quản trị. Nhập mã để hoàn tất đăng nhập.</p></header>
    {error && <Alert tone="error" title="Không thể xác nhận">{error}</Alert>}
    <form className="cc-auth-flow__form" onSubmit={verify}><fieldset disabled={pending || isLoading}><Input id="admin-email-code" name="code" label="Mã xác nhận" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required /><p className="text-sm">Hết hạn lúc {new Date(challenge.expiresAt).toLocaleTimeString('vi-VN')}.</p><Button type="submit" fullWidth loading={pending} disabled={pending || isLoading} size="lg">Xác nhận</Button></fieldset></form>
    <button type="button" className="cc-auth-flow__link" disabled={pending || isLoading} onClick={() => { setChallenge(null); setError(null); }}>Quay lại đăng nhập / gửi mã mới</button>
  </section>;
  const sessionMessage = auth.status === 'invalid' ? 'Phiên không còn hợp lệ. Vui lòng đăng nhập lại.'
    : auth.status === 'offline' ? 'Không có kết nối mạng.'
    : auth.status === 'error' ? 'Chưa thể xác định phiên. Bạn có thể đăng nhập lại.'
    : auth.status === 'mfa-required' ? 'Tài khoản yêu cầu xác thực bổ sung. Quyền truy cập chưa được cấp.' : null;
  return <section className="cc-auth-flow" aria-labelledby="login-heading">
    <header className="cc-auth-flow__header"><p className="cc-auth-flow__eyebrow text-text-secondary">Community Connect</p><h1 id="login-heading" className="text-h2 font-bold">Chào mừng bạn trở lại</h1><p className="text-text-secondary">Đăng nhập để tiếp tục kết nối với cộng đồng.</p></header>
    {hint?.verified && <div role="status" className="cc-auth-flow__panel"><strong>Xác minh email thành công</strong><p className="text-sm">Đăng nhập để bắt đầu sử dụng tài khoản đã kích hoạt.</p></div>}
    {error && <Alert tone="error" title="Không thể đăng nhập">{error}</Alert>}
    {!error && !pending && sessionMessage && <p role="status" className="text-sm text-text-secondary">{sessionMessage}</p>}
    {isLoading && !pending && <p role="status">Đang kiểm tra phiên đăng nhập…</p>}
    <form className="cc-auth-flow__form" noValidate onSubmit={submit} aria-busy={pending || isLoading}>
      <fieldset disabled={disabled}>
        <Input id="login-email" label="Địa chỉ email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={AUTH_FORM_LIMITS.emailMaxLength} placeholder="name@example.com" defaultValue={hint?.email ?? ''} disabled={disabled} />
        <PasswordInput id="login-password" label="Mật khẩu" name="password" autoComplete="current-password" required disabled={disabled} />
        <div className="flex flex-wrap items-center justify-between gap-3"><Checkbox label="Ghi nhớ đăng nhập" name="rememberMe" disabled={disabled} /><a className="cc-auth-flow__link" href={paths.forgotPassword}>Quên mật khẩu?</a></div>
        <Button type="submit" fullWidth loading={pending} disabled={disabled} size="lg">Đăng nhập</Button>
      </fieldset>
    </form>
    <p className="cc-auth-flow__footer">Chưa có tài khoản? <a className="cc-auth-flow__link" href={paths.register}>Đăng ký</a></p>
  </section>;
}
