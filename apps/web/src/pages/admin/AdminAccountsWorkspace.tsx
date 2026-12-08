import { useState, type FormEvent } from 'react';
import { AdminCenterLayout } from '../../layouts/AdminCenterLayout';
import { useAuth } from '../../hooks/useAuth';
import type { AuthState } from '../../routes/auth-state';
import type { RouteMatch } from '../../routes/match-route';
export default function AdminAccountsWorkspace({ match, auth }: { match: RouteMatch; auth: AuthState }) {
  const { getAccessToken } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ userId: string; bootstrapToken: string; expiresAt: string } | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy || !email.trim()) return;
    setBusy(true); setResult(null); setError('');
    try {
      const token = await getAccessToken();
      const response = await fetch('/api/v1/auth/mfa/admin-accounts', { method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CC-Auth': '1', Authorization: `Bearer ${token}` }, body: JSON.stringify({ email: email.trim() }) });
      if (!response.ok) throw new Error(response.status === 403 ? 'Không đủ quyền, phiên MFA đã quá 5 phút hoặc tài khoản chưa đủ điều kiện. Hãy đăng nhập lại và kiểm tra email.' : 'Không thể cấp tài khoản quản trị.');
      const data = await response.json();
      if (typeof data.userId !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.bootstrapToken) || !Number.isFinite(Date.parse(data.expiresAt))) throw new Error('Phản hồi không hợp lệ.');
      setResult(data); setEmail('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể cấp tài khoản quản trị.'); }
    finally { setBusy(false); }
  }
  return <AdminCenterLayout match={match} auth={auth}><div className="ccw-stack"><header className="ccw-banner ccw-admin-banner"><span className="ccw-kicker">QUẢN TRỊ / TÀI KHOẢN</span><h1>Cấp tài khoản ADMIN</h1><p>Chỉ quản trị viên có quyền phân vai trò và phiên MFA mới xác thực mới có thể cấp quyền.</p></header><section className="ccw-panel"><h2>Thêm quản trị viên</h2><p>Người nhận phải đăng ký và xác minh email trước. Hệ thống thu hồi phiên cũ và yêu cầu thiết lập MFA một lần.</p>{error && <p role="alert" className="ccw-error">{error}</p>}<form className="ccw-form" onSubmit={submit}><label>Email tài khoản<input type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={255} disabled={busy} /></label><button className="ccw-button ccw-primary" disabled={busy} type="submit">{busy ? 'Đang cấp quyền…' : 'Cấp quyền ADMIN'}</button></form></section>{result && <section className="ccw-panel"><h2>Đã cấp quyền — cần thiết lập ban đầu</h2><p>Mã kích hoạt một lần, hết hạn lúc {new Date(result.expiresAt).toLocaleTimeString('vi-VN')}. Chỉ chuyển mã qua kênh tin cậy cho đúng người nhận. Không lưu mã vào trình duyệt.</p><input aria-label="Mã kích hoạt" readOnly value={result.bootstrapToken} /><p>Người nhận mở /admin/login và chọn Đăng ký MFA để thiết lập lần đầu. Lần sau đăng nhập tại trang chung và nhận xác nhận qua hộp thư quản trị.</p><button type="button" className="ccw-button ccw-outline" onClick={() => setResult(null)}>Ẩn mã</button></section>}</div></AdminCenterLayout>;
}
