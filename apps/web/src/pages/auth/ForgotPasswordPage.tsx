import { useEffect, useState, type FormEvent } from 'react';
import { Input, PasswordInput } from '../../components/forms/Fields';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { paths } from '../../routes/paths';
import { authApi } from '../../services/auth.api';
import { ApiError } from '../../services/api-error';
import { requestResetCode, verifyResetCode } from '../../services/password-reset-otp.api';
import { useAuth } from '../../hooks/useAuth';
import { sessionManager } from '../../features/auth/session-manager';
import { AUTH_FORM_LIMITS, readFormValue, normalizeEmail, validateEmail, validateNewPassword, validatePasswordConfirmation, useAuthFormAction } from '../../features/auth/auth-form';
import '../../features/auth/auth-flow.css';
import './forgot-password-otp.css';

type Stage = 'email' | 'code' | 'password' | 'done';

export default function ForgotPasswordPage() {
  const [stage, setStage] = useState<Stage>('email');
  const [email, setEmail] = useState('');
  const [challenge, setChallenge] = useState('');
  const [grant, setGrant] = useState('');
  const [resendUntil, setResendUntil] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState('');
  const [signedOut, setSignedOut] = useState(false);
  const { pending, error, setError, run } = useAuthFormAction();
  const logoutAction = useAuthFormAction();
  const { logout } = useAuth();

  useEffect(() => {
    if (!resendUntil) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [resendUntil]);

  function send(address: string) {
    void run(() => requestResetCode(address), nextChallenge => {
      setEmail(address); setChallenge(nextChallenge); setGrant('');
      setSeconds(60); setResendUntil(Date.now() + 60_000); setStage('code');
      setNotice('Nếu tài khoản đủ điều kiện, mã xác nhận sẽ được gửi đến email của bạn.');
    });
  }
  function restart() {
    setGrant(''); setChallenge(''); setError(null); setNotice(''); setStage('email');
  }
  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const address = normalizeEmail(readFormValue(new FormData(event.currentTarget), 'email'));
    const problem = validateEmail(address); setError(problem);
    if (!problem) send(address);
  }
  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending || !challenge) return;
    const form = event.currentTarget;
    const code = readFormValue(new FormData(form), 'code').trim();
    if (!/^[0-9]{6}$/.test(code)) { setError('Vui lòng nhập đúng 6 chữ số.'); return; }
    void run(() => verifyResetCode(email, challenge, code), token => {
      form.reset(); setGrant(token); setChallenge(''); setNotice(''); setStage('password');
    });
  }
  function signOut() {
    void logoutAction.run(async () => {
      await logout();
      if (sessionManager.getSnapshot().auth.status !== 'guest') throw new ApiError({ status: null, code: 'SESSION_CLEANUP_INCOMPLETE', message: 'Chưa xác nhận kết thúc phiên trình duyệt.' });
    }, () => setSignedOut(true));
  }
  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending || !grant) return;
    const form = event.currentTarget, data = new FormData(form);
    const newPassword = readFormValue(data, 'newPassword');
    const problem = validateNewPassword(newPassword) ?? validatePasswordConfirmation(newPassword, readFormValue(data, 'confirmPassword'));
    setError(problem); if (problem) return;
    void run(() => authApi.confirmPasswordReset({ token: grant, newPassword }), () => {
      form.reset(); setGrant(''); setEmail(''); setStage('done'); signOut();
    });
  }

  if (stage === 'done') return <section className="cc-auth-flow cc-reset-otp" aria-labelledby="reset-complete-heading">
    <header className="cc-auth-flow__header"><span className="cc-reset-otp__complete" aria-hidden="true">✓</span><h1 id="reset-complete-heading" className="text-h2 font-bold">Đổi mật khẩu thành công</h1><p className="text-text-secondary" role="status">Mật khẩu mới đã được lưu. Các phiên đăng nhập cũ của tài khoản đã bị thu hồi.</p></header>
    {logoutAction.pending && <p role="status">Đang kết thúc phiên trình duyệt…</p>}
    {logoutAction.error && <Alert tone="error" title="Chưa xác nhận đăng xuất">{logoutAction.error}</Alert>}
    {!signedOut && !logoutAction.pending && <Button fullWidth variant="outline" onClick={signOut}>Hoàn tất đăng xuất</Button>}
    {signedOut && <p className="cc-auth-flow__footer"><a className="cc-auth-flow__link" href={paths.login}>Đăng nhập bằng mật khẩu mới</a></p>}
  </section>;

  const step = stage === 'email' ? 0 : stage === 'code' ? 1 : 2;
  return <section className="cc-auth-flow cc-reset-otp" aria-labelledby="forgot-password-heading">
    <ol className="cc-auth-flow__steps" aria-label="Tiến trình khôi phục mật khẩu">
      {['Email', 'Xác nhận mã', 'Mật khẩu mới'].map((label, i) => <li key={label} aria-current={i === step ? 'step' : undefined}><span>{i < step ? '✓' : i + 1}</span>{label}</li>)}
    </ol>
    <header className="cc-auth-flow__header">
      <p className="cc-auth-flow__eyebrow text-text-secondary">Bước {step + 1} / 3</p>
      <h1 id="forgot-password-heading" className="text-h2 font-bold">{stage === 'email' ? 'Quên mật khẩu?' : stage === 'code' ? 'Nhập mã xác nhận' : 'Tạo mật khẩu mới'}</h1>
      <p className="text-text-secondary">{stage === 'email' ? 'Nhập địa chỉ email đã đăng ký.' : stage === 'code' ? 'Kiểm tra hộp thư đến hoặc thư rác để lấy mã 6 chữ số.' : 'Mã đã được xác nhận. Hãy tạo mật khẩu mới cho tài khoản.'}</p>
    </header>
    {error && <Alert tone="error" title="Không thể tiếp tục">{error}</Alert>}
    {stage === 'email' && <form key="email" className="cc-auth-flow__form" noValidate onSubmit={submitEmail} aria-busy={pending}>
      <fieldset disabled={pending}>
        <Input id="forgot-email" label="Địa chỉ email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={AUTH_FORM_LIMITS.emailMaxLength} defaultValue={email} required disabled={pending} />
        <Button type="submit" fullWidth loading={pending} size="lg">Gửi mã xác nhận</Button>
      </fieldset>
    </form>}
    {stage === 'code' && <>
      <div className="cc-auth-flow__panel" role="status"><strong className="cc-reset-otp__address">{email}</strong><p className="text-sm">{notice}</p></div>
      <form key="code" className="cc-auth-flow__form" noValidate onSubmit={submitCode} aria-busy={pending}>
        <fieldset disabled={pending}>
          <div className="cc-reset-otp__code"><label htmlFor="reset-code">Mã xác nhận (6 chữ số)</label><input id="reset-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required placeholder="000000" spellCheck={false} /></div>
          <p className="text-sm text-text-secondary">Mã có hiệu lực tối đa 10 phút. Không chia sẻ mã với người khác.</p>
          <Button type="submit" fullWidth loading={pending} size="lg">Xác nhận mã</Button>
        </fieldset>
      </form>
      <div className="cc-reset-otp__actions"><Button variant="outline" disabled={pending || seconds > 0} onClick={() => send(email)}>{seconds > 0 ? `Gửi lại sau ${seconds}s` : 'Gửi lại mã'}</Button><Button variant="outline" disabled={pending} onClick={restart}>Đổi email</Button></div>
    </>}
    {stage === 'password' && grant && <form key="password" className="cc-auth-flow__form" noValidate onSubmit={submitPassword} aria-busy={pending}>
      <fieldset disabled={pending}>
        <PasswordInput id="reset-new-password" label="Mật khẩu mới" name="newPassword" autoComplete="new-password" helperText="Từ 15 đến 128 ký tự." required disabled={pending} />
        <PasswordInput id="reset-confirm-password" label="Xác nhận mật khẩu mới" name="confirmPassword" autoComplete="new-password" required disabled={pending} />
        <p className="text-sm text-text-secondary">Bạn có 5 phút để hoàn thành bước này. Phiên đăng nhập cũ sẽ bị thu hồi.</p>
        <Button type="submit" fullWidth loading={pending} size="lg">Đổi mật khẩu</Button>
      </fieldset>
      <Button type="button" variant="outline" fullWidth disabled={pending} onClick={restart}>Yêu cầu mã mới</Button>
    </form>}
    <p className="cc-auth-flow__footer"><a className="cc-auth-flow__link" href={paths.login}>Quay về đăng nhập</a></p>
  </section>;
}
