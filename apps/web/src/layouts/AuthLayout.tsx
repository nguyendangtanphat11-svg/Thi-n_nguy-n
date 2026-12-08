import { useId, type PropsWithChildren, type ReactNode } from 'react';
import { Brand, SkipToMain } from './WorkspaceShell';
import './auth-live.css';

export interface AuthLayoutProps extends PropsWithChildren {
  introduction?: ReactNode;
  headerEnd?: ReactNode;
}
export function AuthLayout({ introduction, headerEnd, children }: AuthLayoutProps) {
  const mainId = useId();
  return <div className="cc-live-auth">
    <SkipToMain target={mainId}/>
    <aside className="cc-live-auth-brand">
      <Brand />
      <div className="cc-live-auth-story">
        <span className="cc-live-auth-kicker">CỘNG ĐỒNG · SẺ CHIA · ĐỒNG HÀNH</span>
        <svg viewBox="0 0 100 100" width="88" height="88" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="none" stroke="#83c3a7" strokeDasharray="4 6"/><circle cx="50" cy="50" r="35" fill="#25835f"/><path d="M50 69C7 40 42 24 50 42C58 24 93 40 50 69Z" fill="white"/></svg>
        <h2>Điều tử tế bắt đầu từ một kết nối.</h2>
        <p>Cùng nhau chia sẻ câu chuyện, kết nối nguồn lực và xây dựng một cộng đồng tốt đẹp hơn.</p>
        {introduction && <div>{introduction}</div>}
      </div>
      <small>COMMUNITY CONNECT · V1.2</small>
    </aside>
    <main id={mainId} tabIndex={-1} className="cc-live-auth-main">
      <header className="cc-live-auth-nav"><a href="/">← Trang chủ</a>{headerEnd}</header>
      <div className="cc-live-auth-form">{children}</div>
      <footer className="cc-live-auth-footer"><a href="/feed">Khám phá cộng đồng</a></footer>
    </main>
  </div>;
}
