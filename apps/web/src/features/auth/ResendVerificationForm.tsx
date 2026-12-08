import { useId, useState, type FormEvent } from 'react';
import { Input } from '../../components/forms/Fields';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/feedback/Messages';
import { authApi } from '../../services/auth.api';
import { AUTH_FORM_LIMITS, readFormValue, normalizeEmail, validateEmail, useAuthFormAction } from './auth-form';

export interface ResendVerificationFormProps { initialEmail?: string; disabled?: boolean; }
export function ResendVerificationForm({ initialEmail = '', disabled = false }: ResendVerificationFormProps) {
  const id = useId();
  const [message, setMessage] = useState<string | null>(null);
  const { pending, error, setError, run } = useAuthFormAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || disabled) return;
    setMessage(null);
    const email = normalizeEmail(readFormValue(new FormData(event.currentTarget), 'email'));
    const problem = validateEmail(email); setError(problem);
    if (problem) return;
    void run(() => authApi.resendVerification({ email }), () => setMessage('Nếu tài khoản đủ điều kiện, hệ thống sẽ xử lý yêu cầu gửi lại email xác minh.'));
  }
  return <section className="space-y-3 rounded-lg border p-4" aria-labelledby={id + '-heading'}>
    <h2 id={id + '-heading'} className="font-semibold">Gửi lại email xác minh</h2>
    <p className="text-sm text-text-secondary">Yêu cầu mã mới nếu chưa nhận được email hoặc mã đã hết hạn.</p>
    {error && <Alert tone="error" title="Không thể gửi yêu cầu">{error}</Alert>}
    {message && <p role="status" className="text-sm">{message}</p>}
    <form noValidate onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={pending || disabled} className="space-y-3">
        <Input id={id} label="Địa chỉ email" name="email" type="email" autoComplete="email" defaultValue={initialEmail} maxLength={AUTH_FORM_LIMITS.emailMaxLength} required disabled={pending || disabled} />
        <Button variant="outline" type="submit" fullWidth loading={pending} disabled={disabled}>Gửi lại email</Button>
      </fieldset>
    </form>
  </section>;
}
