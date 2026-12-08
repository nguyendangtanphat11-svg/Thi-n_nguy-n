import type { FormEvent } from 'react';
import { Input, PasswordInput } from '../../components/forms/Fields';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { paths } from '../../routes/paths';
import { navigate } from '../../routes/use-location';
import { authApi } from '../../services/auth.api';
import { beginVerification } from '../../features/auth/auth-flow';
import { AUTH_FORM_LIMITS, readFormValue, normalizeEmail, validateEmail, validateFullName, validateNewPassword, validatePasswordConfirmation, useAuthFormAction } from '../../features/auth/auth-form';
import '../../features/auth/auth-flow.css';

export default function RegisterPage() {
  const { pending, error, setError, run } = useAuthFormAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget, data = new FormData(form);
    const fullName = readFormValue(data, 'fullName').trim();
    const email = normalizeEmail(readFormValue(data, 'email'));
    const password = readFormValue(data, 'password');
    const confirmation = readFormValue(data, 'confirmPassword');
    const problem = validateFullName(fullName) ?? validateEmail(email) ?? validateNewPassword(password) ?? validatePasswordConfirmation(password, confirmation);
    setError(problem);
    if (problem) return;
    void run(() => authApi.register({ fullName, email, password }), result => {
      form.reset();
      if (!form.isConnected || location.pathname !== paths.register) return;
      beginVerification(result);
      // Replace the completed form. Back must not restore a submitted password.
      navigate(paths.verifyEmail, true);
    });
  }
  return <section className="cc-auth-flow" aria-labelledby="register-heading">
    <ol className="cc-auth-flow__steps" aria-label="Tiến trình tạo tài khoản">
      <li aria-current="step"><span>1</span>Đăng ký</li>
      <li><span>2</span>Xác minh email</li>
      <li><span>3</span>Đăng nhập</li>
    </ol>
    <header className="cc-auth-flow__header">
      <p className="cc-auth-flow__eyebrow text-text-secondary">Tham gia Community Connect</p>
      <h1 id="register-heading" className="text-h2 font-bold">Tạo tài khoản của bạn</h1>
      <p className="text-text-secondary">Kết nối cộng đồng, chia sẻ nguồn lực và lan tỏa những giá trị tích cực.</p>
    </header>
    {error && <><Alert tone="error" title="Không thể đăng ký">{error}</Alert><p className="text-sm text-text-secondary">Nếu đã tạo tài khoản nhưng chưa nhận được mã, hãy <a className="cc-auth-flow__link" href={paths.verifyEmail}>mở trang xác minh và gửi lại mã</a>.</p></>}
    <form className="cc-auth-flow__form" noValidate onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={pending}>
        <Input id="register-full-name" label="Họ và tên" name="fullName" autoComplete="name" required maxLength={AUTH_FORM_LIMITS.fullNameMaxLength} disabled={pending} placeholder="Nguyễn Văn A" />
        <Input id="register-email" label="Địa chỉ email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required maxLength={AUTH_FORM_LIMITS.emailMaxLength} disabled={pending} placeholder="name@example.com" />
        <PasswordInput id="register-password" label="Mật khẩu" name="password" autoComplete="new-password" helperText="Từ 15 đến 128 ký tự." required disabled={pending} />
        <PasswordInput id="register-confirm-password" label="Xác nhận mật khẩu" name="confirmPassword" autoComplete="new-password" required disabled={pending} />
        <Button type="submit" fullWidth loading={pending} size="lg">Tạo tài khoản</Button>
      </fieldset>
    </form>
    <p className="text-sm text-text-secondary">Sau khi tạo tài khoản, bạn cần xác minh địa chỉ email trước khi đăng nhập.</p>
    <p className="cc-auth-flow__footer">Đã có tài khoản? <a className="cc-auth-flow__link" href={paths.login}>Đăng nhập</a></p>
  </section>;
}
