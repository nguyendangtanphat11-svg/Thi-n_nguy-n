import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { MfaEnrollmentStartResponseDto, MfaLoginVerificationRequestDto } from '@community-connect/api-contracts';
import { MfaApiError, type MfaApi } from './mfa-api';
import { MfaSetupQr, validateAuthenticatorUri } from './MfaSetupQr';
import { isApiError } from '../../../services/api-error';
import { validateLoginPassword } from '../auth-form';
import './admin-mfa.css';

type Mode = 'login' | 'enrollment' | 'recovery';
type Stage = { kind: 'credentials'; mode: Mode } |
  { kind: 'login' | 'recovery'; token: string; expiresAt: string } |
  { kind: 'enroll'; data: MfaEnrollmentStartResponseDto } |
  { kind: 'codes'; codes: readonly string[] };
interface Props {
  api: MfaApi;
  /** Must serialize with logout/refresh and publish server-validated principal; never save tokens in storage. */
  completeLogin: (request: MfaLoginVerificationRequestDto) => Promise<void>;
  onBack: () => void;
}
const initial: Stage = { kind: 'credentials', mode: 'login' };
const validToken = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(s);
const validExpiry = (s: unknown): s is string => typeof s === 'string' && Number.isFinite(Date.parse(s)) && Date.parse(s) > Date.now();
const validRecovery = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_-]{21}[AQgw]$/.test(s);
function checkEnrollment(data: MfaEnrollmentStartResponseDto) {
  if (!data || !validToken(data.enrollmentToken) || !validExpiry(data.expiresAt) ||
      typeof data.secret !== 'string' || !/^[A-Z2-7]{32}$/.test(data.secret) ||
      typeof data.authenticatorUri !== 'string' || !validateAuthenticatorUri(data.authenticatorUri, data.secret)) throw new MfaApiError(0);
  return data;
}
export function AdminMfaFlow({ api, completeLogin, onBack }: Props) {
  const [stage, setStage] = useState<Stage>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const inFlight = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const active = useRef<AbortController | null>(null);
  const generation = useRef(0);
  useEffect(() => {
    const clear = () => {
      generation.current++;
      active.current?.abort();
      formRef.current?.reset();
      // A session-issuing request must be reconciled by the session manager.
      setStage(initial); setError('');
    };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) clear(); };
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', restore);
    return () => { generation.current++; active.current?.abort();
      window.removeEventListener('pagehide', clear); window.removeEventListener('pageshow', restore); };
  }, []);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const expiresAt = stage.kind === 'enroll' ? stage.data.expiresAt :
    stage.kind === 'login' || stage.kind === 'recovery' ? stage.expiresAt : null;
  const seconds = expiresAt ? Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000)) : null;
  useEffect(() => {
    if (seconds === 0 && !inFlight.current) { setStage(initial); setError('Yêu cầu đã hết hạn. Vui lòng bắt đầu lại.'); }
  }, [seconds, busy]);
  function reset(mode: Mode = 'login') { if (inFlight.current) return; setError(''); setStage({ kind: 'credentials', mode }); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) { reset(); setError('Yêu cầu đã hết hạn.'); return; }
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key) ?? '');
    const controller = new AbortController(); active.current = controller;
    const current = generation.current;
    const live = () => generation.current === current;
    inFlight.current = true; setBusy(true); setError('');
    try {
      if (stage.kind === 'credentials') {
        const email = value('email').trim(), password = value('password');
        const passwordError = validateLoginPassword(password);
        if (passwordError) { setError(passwordError); return; }
        const bootstrapToken = value('bootstrapToken').trim(); form.reset();
        if (stage.mode === 'enrollment') {
          const data = checkEnrollment(await api.startEnrollment({ email, password, bootstrapToken }, controller.signal));
          if (live()) setStage({ kind: 'enroll', data });
        } else if (stage.mode === 'login') {
          const data = await api.startLogin({ email, password, platform: 'WEB', rememberMe: false }, controller.signal);
          if (data?.status !== 'MFA_REQUIRED' || data.method !== 'EMAIL_OTP' || !validToken(data.challengeToken) || !validExpiry(data.expiresAt)) throw new MfaApiError(0);
          if (live()) setStage({ kind: 'login', token: data.challengeToken, expiresAt: data.expiresAt });
        } else {
          const data = await api.startRecovery({ email, password }, controller.signal);
          if (data?.status !== 'RECOVERY_REQUIRED' || data.method !== 'RECOVERY_CODE' || !validToken(data.challengeToken) || !validExpiry(data.expiresAt)) throw new MfaApiError(0);
          if (live()) setStage({ kind: 'recovery', token: data.challengeToken, expiresAt: data.expiresAt });
        }
      } else if (stage.kind === 'login') {
        const code = value('code'); form.reset();
        await completeLogin({ challengeToken: stage.token, code });
        if (live()) setStage(initial);
      } else if (stage.kind === 'recovery') {
        const recoveryCode = value('recoveryCode').trim(); form.reset();
        const response = await api.confirmRecovery({ challengeToken: stage.token, recoveryCode }, controller.signal);
        if (response?.status !== 'ENROLLMENT_REQUIRED') throw new MfaApiError(0);
        const data = checkEnrollment(response);
        if (live()) setStage({ kind: 'enroll', data });
      } else if (stage.kind === 'enroll') {
        const code = value('code'); form.reset();
        const data = await api.confirmEnrollment({ enrollmentToken: stage.data.enrollmentToken, code }, controller.signal);
        if (data?.status !== 'ENROLLED' || data.signInRequired !== true || !Array.isArray(data.recoveryCodes) ||
            data.recoveryCodes.length !== 10 || !data.recoveryCodes.every(validRecovery) || new Set(data.recoveryCodes).size !== 10) throw new MfaApiError(0);
        if (live()) setStage({ kind: 'codes', codes: data.recoveryCodes });
      }
    } catch (e: unknown) {
      if (live()) setError(e instanceof MfaApiError || isApiError(e) ? e.message : 'Không thể hoàn tất xác thực. Vui lòng thử lại.');
    } finally {
      inFlight.current = false; active.current = null; setBusy(false);
    }
  }
  return <section className="cc-admin-mfa" aria-labelledby="admin-mfa-title" aria-busy={busy}>
    <header><p className="cc-mfa-eyebrow">COMMUNITY CONNECT · ADMIN</p><h1 id="admin-mfa-title">{stage.kind === 'codes' ? 'Mã khôi phục' : stage.kind === 'enroll' ? 'Thiết lập Authenticator' : stage.kind === 'recovery' ? 'Xác minh mã khôi phục' : stage.kind === 'login' ? 'Xác thực hai lớp' : 'Xác thực quản trị'}</h1></header>
    {error && <p role="alert" className="cc-mfa-error">{error}</p>}
    {seconds !== null && <p>Thời gian còn lại: {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>}
    {stage.kind === 'codes' ? <><p>Lưu các mã ở nơi an toàn. Mỗi mã chỉ dùng một lần và không thể xem lại sau khi rời màn hình.</p><ol className="cc-mfa-codes">{stage.codes.map(code => <li key={code}><code>{code}</code></li>)}</ol><button type="button" onClick={() => reset()}>Đã lưu mã — đăng nhập lại</button></> :
      <form ref={formRef} key={stage.kind === 'credentials' ? stage.mode : stage.kind} onSubmit={submit} autoComplete="off">
        {stage.kind === 'credentials' ? <>
          <nav aria-label="Chọn chức năng MFA" className="cc-mfa-modes">{(['login', 'enrollment', 'recovery'] as const).map(mode => <button key={mode} type="button" disabled={busy} aria-pressed={stage.mode === mode} onClick={() => reset(mode)}>{mode === 'login' ? 'Đăng nhập' : mode === 'enrollment' ? 'Đăng ký MFA' : 'Khôi phục'}</button>)}</nav>
          <label>Email<input name="email" type="email" autoComplete="username" maxLength={255} required disabled={busy} /></label>
          <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required disabled={busy} /></label>
          {stage.mode === 'enrollment' && <label>Mã kích hoạt do quản trị viên cấp<input name="bootstrapToken" type="password" minLength={43} maxLength={43} required disabled={busy} spellCheck={false} /></label>}
        </> : stage.kind === 'recovery' ? <label>Mã khôi phục<input name="recoveryCode" type="password" minLength={22} maxLength={22} required disabled={busy} spellCheck={false} /></label> : <>
          {stage.kind === 'enroll' && <div className="cc-mfa-secret"><p>Quét mã QR bằng ứng dụng Authenticator hoặc nhập khóa thủ công. Chọn mã theo thời gian (TOTP), 6 chữ số, 30 giây.</p><MfaSetupQr uri={stage.data.authenticatorUri} secret={stage.data.secret} /><code>{stage.data.secret}</code><p>Không chia sẻ khóa thiết lập này.</p></div>}
          {stage.kind === 'login' && <p>Mã xác nhận đã được gửi đến email quản trị được cấu hình.</p>}
          <label>Mã xác thực 6 chữ số<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required disabled={busy} /></label>
        </>}
        <button type="submit" disabled={busy || seconds === 0}>{busy ? 'Đang xác thực…' : 'Tiếp tục'}</button>
        {stage.kind !== 'credentials' && <button type="button" className="cc-mfa-secondary" disabled={busy} onClick={() => reset()}>Bắt đầu lại</button>}
      </form>}
    {stage.kind !== 'codes' && <button type="button" className="cc-mfa-secondary" disabled={busy} onClick={() => { reset(); onBack(); }}>Về đăng nhập thông thường</button>}
  </section>;
}
