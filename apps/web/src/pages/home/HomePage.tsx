import { useState, type ReactNode } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { paths, type RouteId } from '../../routes/paths';
import { allows } from '../../routes/access-policy';
import './home-page.css';

type Glyph = 'heart' | 'people' | 'hands' | 'map' | 'building' | 'search' | 'arrow' | 'shield' | 'spark' | 'chat' | 'person' | 'bell' | 'menu' | 'close';
const drawings: Record<Glyph, ReactNode> = {
  heart: <path d="M20.8 4.9a5.4 5.4 0 0 0-7.6 0L12 6.1l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.5a5.4 5.4 0 0 0 0-7.6Z" />,
  people: <><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 4 5v2"/></>,
  hands: <><path d="m2 13 4-4 5 3m11 1-4-4-5 3-3 3 2 2 4-2M2 13l5 6 3 1m12-7-5 6-3 1M8 4c1-2 4-2 4 1 0-3 4-3 5-1 1 2-2 4-5 6C9 8 7 6 8 4Z"/></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></>,
  building: <><path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-5h6v5M9 9h.01M15 9h.01M9 12h.01M15 12h.01"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  shield: <><path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-6"/></>,
  spark: <><path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z"/></>,
  chat: <path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-4.7A9 9 0 1 1 21 11.5Z"/>,
  person: <><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  bell: <><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5l-2 3Zm5 3h4"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
};
function Icon({ name, className }: { name: Glyph; className?: string }) {
  return <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawings[name]}</svg>;
}

const mainLinks = [
  { id: 'home', label: 'Trang chủ' }, { id: 'feed', label: 'Bảng tin' },
  { id: 'mutualAid', label: 'Tương trợ' }, { id: 'organizations', label: 'Tổ chức' },
  { id: 'map', label: 'Bản đồ' },
] as const;
const modules: ReadonlyArray<{ id: RouteId; icon: Glyph; title: string; description: string; accent: string; phase: string }> = [
  { id: 'feed', icon: 'people', title: 'Bảng tin cộng đồng', description: 'Khám phá câu chuyện, chia sẻ hoạt động và kết nối với những người cùng chung mục tiêu.', accent: 'green', phase: 'Community' },
  { id: 'mutualAid', icon: 'hands', title: 'Trung tâm tương trợ', description: 'Không gian dành cho yêu cầu hỗ trợ, cho tặng vật phẩm và hoạt động tình nguyện.', accent: 'amber', phase: 'Tương trợ' },
  { id: 'organizations', icon: 'building', title: 'Tổ chức thiện nguyện', description: 'Tìm hiểu các tổ chức và định hướng tham gia những chiến dịch vì cộng đồng.', accent: 'blue', phase: 'Tổ chức' },
  { id: 'map', icon: 'map', title: 'Bản đồ cộng đồng', description: 'Khám phá không gian địa lý dành cho các điểm hỗ trợ và thông tin an toàn cộng đồng.', accent: 'teal', phase: 'Bản đồ' },
  { id: 'search', icon: 'search', title: 'Tìm kiếm', description: 'Tìm nội dung và người dùng trong phạm vi thông tin được phép hiển thị.', accent: 'purple', phase: 'Khám phá' },
  { id: 'nova', icon: 'spark', title: 'Trợ lý Nova', description: 'Không gian trợ lý AI được quy hoạch để hỗ trợ khám phá và sử dụng nền tảng.', accent: 'blue', phase: 'Đang phát triển' },
];
const privateLinks = [
  { id: 'profile', label: 'Hồ sơ cá nhân', icon: 'person' },
  { id: 'messages', label: 'Tin nhắn', icon: 'chat' },
  { id: 'notifications', label: 'Thông báo', icon: 'bell' },
  { id: 'moderation', label: 'Kiểm duyệt', icon: 'shield' },
  { id: 'admin', label: 'Quản trị', icon: 'shield' },
] as const;

function Brand() {
  return <a className="cc-home-brand" href={paths.home} aria-label="Community Connect — Trang chủ"><span className="cc-home-logo"><Icon name="heart"/><span /></span><span>Community<span className="cc-home-brand-accent">Connect</span><small>KẾT NỐI YÊU THƯƠNG</small></span></a>;
}

function HeroArtwork() {
  return <div className="cc-home-art" aria-hidden="true">
    <div className="cc-home-art-glow" />
    <svg className="cc-home-art-lines" viewBox="0 0 540 430" fill="none" preserveAspectRatio="xMidYMid meet">
      <circle cx="270" cy="215" r="167" stroke="#9cd9bb" strokeOpacity=".55" strokeDasharray="4 9"/>
      <circle cx="270" cy="215" r="126" stroke="#b9e4cb" strokeOpacity=".65"/>
      <path d="M270 215 119 103M270 215 422 119M270 215 116 330M270 215 425 326" stroke="#85ba9e" strokeWidth="2" strokeDasharray="5 7"/>
      <circle cx="119" cy="103" r="5" fill="#47a778"/><circle cx="422" cy="119" r="5" fill="#47a778"/><circle cx="116" cy="330" r="5" fill="#47a778"/><circle cx="425" cy="326" r="5" fill="#47a778"/>
    </svg>
    <div className="cc-home-art-core"><Icon name="heart"/><span>Cùng nhau</span><small>Vì cộng đồng</small></div>
    <div className="cc-home-float cc-home-float--one"><span className="cc-home-float-icon"><Icon name="people"/></span><span><b>Kết nối</b><small>Những tấm lòng</small></span></div>
    <div className="cc-home-float cc-home-float--two"><span className="cc-home-float-icon"><Icon name="hands"/></span><span><b>Sẻ chia</b><small>Điều tử tế</small></span></div>
    <div className="cc-home-float cc-home-float--three"><span className="cc-home-float-icon"><Icon name="map"/></span><span><b>Đồng hành</b><small>Khắp mọi nơi</small></span></div>
    <div className="cc-home-float cc-home-float--four"><span className="cc-home-float-icon"><Icon name="shield"/></span><span><b>Tin cậy</b><small>Quyền riêng tư</small></span></div>
    <div className="cc-home-art-caption"><span/> Một nền tảng, nhiều cách sẻ chia</div>
  </div>;
}

export function HomePage() {
  const { auth, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const signedIn = auth.status === 'authenticated';
  const loading = auth.status === 'loading';
  const permitted = (id: RouteId) => allows({ id, params: {}, pathname: paths[id] }, auth);
  const visiblePrivate = signedIn ? privateLinks.filter(link => permitted(link.id)) : [];
  const primaryHref = signedIn && permitted('moderation') ? paths.moderation : paths.feed;
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true); setSignOutError('');
    try { await logout(); }
    catch { setSignOutError('Chưa thể đăng xuất. Vui lòng thử lại.'); }
    finally { setSigningOut(false); }
  }

  return <div className="cc-home">
    <a className="cc-home-skip" href="#cc-home-main">Đến nội dung chính</a>
    <header className="cc-home-header">
      <div className="cc-home-wrap cc-home-header-inner">
        <Brand/>
        <button className="cc-home-menu-button" type="button" aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={menuOpen} aria-controls="cc-home-nav" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'}/></button>
        <div id="cc-home-nav" className={`cc-home-nav-panel${menuOpen ? ' is-open' : ''}`}>
          <nav aria-label="Điều hướng chính" className="cc-home-nav">
            {mainLinks.map(link => <a key={link.id} href={paths[link.id]} aria-current={link.id === 'home' ? 'page' : undefined}>{link.label}</a>)}
          </nav>
          <div className="cc-home-header-actions">
            <a href={paths.search} className="cc-home-icon-link" aria-label="Tìm kiếm"><Icon name="search"/></a>
            {loading ? <span className="cc-home-session" role="status">Đang tải phiên…</span> : signedIn ? <>
              <a href={permitted('profile') ? paths.profile : primaryHref} className="cc-home-btn cc-home-btn--outline"><Icon name="person"/> Tài khoản</a>
              <button type="button" className="cc-home-btn cc-home-btn--primary" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>
            </> : <><a className="cc-home-btn cc-home-btn--outline" href={paths.login}>Đăng nhập</a><a className="cc-home-btn cc-home-btn--primary" href={paths.register}>Tham gia ngay</a></>}
          </div>
        </div>
      </div>
    </header>
    <main id="cc-home-main" tabIndex={-1}>
      <section className="cc-home-hero" aria-labelledby="cc-home-title">
        <div className="cc-home-wrap cc-home-hero-grid">
          <div className="cc-home-hero-copy">
            <div className="cc-home-kicker"><span/><span>VÌ MỘT CỘNG ĐỒNG TỐT ĐẸP HƠN</span></div>
            <h1 id="cc-home-title">Kết nối những<br className="cc-home-desktop-break"/> tấm lòng.<br/><em>Lan tỏa yêu thương.</em></h1>
            <p>Community Connect hướng đến một không gian để mọi người kết nối, sẻ chia và đồng hành trong những hành động có ý nghĩa. Bắt đầu từ những điều nhỏ bé, tạo nên thay đổi tích cực.</p>
            <div className="cc-home-hero-actions">
              <a className="cc-home-btn cc-home-btn--primary cc-home-btn--large" href={primaryHref}>{signedIn && permitted('moderation') ? 'Vào khu kiểm duyệt' : 'Khám phá cộng đồng'}<Icon name="arrow"/></a>
              <a className="cc-home-btn cc-home-btn--outline cc-home-btn--large" href="#cc-home-modules">Tìm hiểu nền tảng</a>
            </div>
            <div className="cc-home-trust"><Icon name="shield"/><span>Kết nối có trách nhiệm · Tôn trọng quyền riêng tư</span></div>
            {signOutError && <p role="alert" className="cc-home-error">{signOutError}</p>}
          </div>
          <HeroArtwork/>
        </div>
      </section>
      {visiblePrivate.length > 0 && <section className="cc-home-wrap cc-home-quick" aria-labelledby="cc-home-quick-heading">
        <h2 id="cc-home-quick-heading">Lối tắt của bạn</h2>
        <div className="cc-home-quick-links">{visiblePrivate.map(link => <a key={link.id} href={paths[link.id]}><Icon name={link.icon}/>{link.label}<Icon name="arrow"/></a>)}</div>
      </section>}
      <section id="cc-home-modules" className="cc-home-wrap cc-home-modules" aria-labelledby="cc-home-modules-title">
        <div className="cc-home-section-head"><div><span className="cc-home-overline">KHÁM PHÁ NỀN TẢNG</span><h2 id="cc-home-modules-title">Một cộng đồng.<br/> Nhiều cách kết nối.</h2></div><p>Chọn một khu vực để chuyển đến trang tương ứng. Các chức năng đang được hoàn thiện theo từng giai đoạn của dự án.</p></div>
        <div className="cc-home-module-grid">{modules.map(item => <a key={item.id} href={paths[item.id]} className={`cc-home-module cc-home-module--${item.accent}`}>
          <div className="cc-home-module-top"><span className="cc-home-module-icon"><Icon name={item.icon}/></span><span className="cc-home-module-tag">{item.phase}</span></div>
          <h3>{item.title}</h3><p>{item.description}</p><span className="cc-home-module-cta">Khám phá <Icon name="arrow"/></span>
        </a>)}</div>
      </section>
      <section className="cc-home-wrap cc-home-join-wrap" aria-labelledby="cc-home-join-title"><div className="cc-home-join"><div><span className="cc-home-overline">HÀNH ĐỘNG TỪ HÔM NAY</span><h2 id="cc-home-join-title">Mỗi sự sẻ chia đều có ý nghĩa.</h2><p>{signedIn ? 'Khám phá thêm những hoạt động và câu chuyện trong cộng đồng.' : 'Tạo tài khoản để bắt đầu hành trình kết nối cùng Community Connect.'}</p></div><a href={signedIn ? paths.feed : paths.register} className="cc-home-btn cc-home-btn--light cc-home-btn--large">{signedIn ? 'Đến bảng tin' : 'Tạo tài khoản'}<Icon name="arrow"/></a></div></section>
    </main>
    <footer className="cc-home-footer"><div className="cc-home-wrap cc-home-footer-grid"><div><Brand/><p>Nền tảng kết nối cộng đồng và thiện nguyện.</p></div><div><h2>Khám phá</h2><a href={paths.feed}>Bảng tin</a><a href={paths.mutualAid}>Tương trợ</a><a href={paths.organizations}>Tổ chức</a><a href={paths.map}>Bản đồ</a></div><div><h2>Tài khoản</h2>{signedIn ? <>{permitted('profile') && <a href={paths.profile}>Hồ sơ cá nhân</a>}<a href={paths.privacy}>Quyền riêng tư</a></> : <><a href={paths.login}>Đăng nhập</a><a href={paths.register}>Đăng ký</a></>}<a href={signedIn && permitted('moderation') ? paths.moderation : paths.admin}>Khu vực quản trị</a></div></div><div className="cc-home-wrap cc-home-footer-bottom"><span>© {new Date().getFullYear()} Community Connect</span><span>V1.2 · Phiên bản đang phát triển</span></div></footer>
  </div>;
}
