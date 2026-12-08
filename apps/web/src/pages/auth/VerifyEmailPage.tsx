import { useState, type FormEvent } from 'react';
import { Input } from '../../components/forms/Fields';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { paths } from '../../routes/paths';
import { navigate } from '../../routes/use-location';
import { authApi } from '../../services/auth.api';
import { ResendVerificationForm } from '../../features/auth/ResendVerificationForm';
import { getRegistrationHint, clearRegistrationHint, completeVerification } from '../../features/auth/auth-flow';
import { AUTH_FORM_LIMITS, readFormValue, validateVerificationToken, useAuthFormAction } from '../../features/auth/auth-form';
import '../../features/auth/auth-flow.css';

export default function VerifyEmailPage() {
  const [registration] = useState(getRegistrationHint);
  const [verified, setVerified] = useState(false);
  const [showResend, setShowResend] = useState(registration?.emailDelivery === 'FAILED');
  const { pending, error, setError, run } = useAuthFormAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || verified) return;
    const form = event.currentTarget;
    const token = readFormValue(new FormData(form), 'token').trim();
    const problem = validateVerificationToken(token);
    setError(problem);
    if (problem) return;
    void run(() => authApi.verifyEmail({ token }), result => {
      form.reset();
      if (!form.isConnected || location.pathname !== paths.verifyEmail) return;
      completeVerification(result.user.id);
      setVerified(true);
    });
  }
  if (verified) return <section className="cc-auth-flow" aria-labelledby="verify-success-heading">
    <ol className="cc-auth-flow__steps" aria-label="Tiến trình tạo tài khoản">
      <li data-complete="true"><span>✓</span>Đăng ký</li>
      <li data-complete="true"><span>✓</span>Xác minh email</li>
      <li aria-current="step"><span>3</span>Đăng nhập</li>
    </ol>
    <header className="cc-auth-flow__header"><h1 id="verify-success-heading" className="text-h2 font-bold">Tài khoản đã được kích hoạt!</h1><p role="status" className="text-text-secondary">Xác minh email thành công. Bạn có thể đăng nhập bằng tài khoản đã xác minh.</p></header>
    <Button fullWidth size="lg" onClick={() => navigate(paths.login, true)}>Tiếp tục đăng nhập</Button>
  </section>;
  return <section className="cc-auth-flow" aria-labelledby="verify-email-heading">
    {registration && <ol className="cc-auth-flow__steps" aria-label="Tiến trình tạo tài khoản">
      <li data-complete="true"><span>✓</span>Đăng ký</li>
      <li aria-current="step"><span>2</span>Xác minh email</li>
      <li><span>3</span>Đăng nhập</li>
    </ol>}
    <header className="cc-auth-flow__header"><p className="cc-auth-flow__eyebrow text-text-secondary">Bảo mật tài khoản</p><h1 id="verify-email-heading" className="text-h2 font-bold">Xác minh địa chỉ email</h1><p className="text-text-secondary">Nhập mã xác minh trong thư Community Connect để kích hoạt tài khoản.</p></header>
    {registration && <div className="cc-auth-flow__panel" role="status"><p className="text-sm text-text-secondary">Email vừa đăng ký</p><strong>{registration.email}</strong><p className="text-sm">Tài khoản đã được tạo. Hoàn tất xác minh để tiếp tục.</p></div>}
    {registration?.emailDelivery === 'FAILED' && <Alert tone="error" title="Chưa gửi được email xác minh">Tài khoản vẫn đã được tạo. Hãy gửi lại mã bằng chức năng bên dưới, không cần đăng ký lại.</Alert>}
    {registration?.emailDelivery === 'ACCEPTED' && <p className="text-sm text-text-secondary">Máy chủ thư đã tiếp nhận yêu cầu. Hãy kiểm tra hộp thư đến và thư rác.</p>}
    {error && <Alert tone="error" title="Không thể xác minh">{error}</Alert>}
    <form className="cc-auth-flow__form" noValidate onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={pending}>
        <Input id="verification-token" label="Mã xác minh" name="token" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={AUTH_FORM_LIMITS.verificationTokenLength + 2} helperText="Nhập mã xác minh được gửi đến email của bạn." required disabled={pending} className="cc-auth-flow__token" />
        <Button type="submit" fullWidth size="lg" loading={pending}>Xác minh tài khoản</Button>
      </fieldset>
    </form>
    <div className="cc-auth-flow__panel">
      <p className="text-sm font-semibold">Chưa nhận được mã hoặc mã đã hết hạn?</p>
      <Button variant="outline" fullWidth disabled={pending} aria-expanded={showResend} onClick={() => setShowResend(value => !value)}>{showResend ? 'Ẩn biểu mẫu gửi lại' : 'Gửi lại mã xác minh'}</Button>
      {showResend && <ResendVerificationForm initialEmail={registration?.email ?? ''} disabled={pending} />}
    </div>
    <p className="cc-auth-flow__footer"><a href={paths.login} className="cc-auth-flow__link" onClick={clearRegistrationHint}>Quay về đăng nhập</a></p>
  </section>;
}
