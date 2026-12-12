import type { AuthState } from '../routes/auth-state';
import { canOpenSiteLink, SiteBrand } from './SharedHeader';
import { siteNavigation } from './site-layout-contract';

export function SharedFooter({auth}:{auth:AuthState}) {
  const signed = auth.status==='authenticated';
  return <footer className="ccv2-footer"><div className="ccv2-container ccv2-footer-grid">
    <div><SiteBrand/><p>Nền tảng kết nối cộng đồng và thiện nguyện.</p></div>
    <div><h2>Khám phá</h2><nav aria-label="Khám phá nền tảng">{siteNavigation.filter(item=>!signed||canOpenSiteLink(item.href,auth)).map(item=><a key={item.id} href={item.href}>{item.label}</a>)}</nav></div>
    <div><h2>Tài khoản</h2><nav aria-label="Quản lý tài khoản">{signed ? <>
      {canOpenSiteLink('/profile',auth)&&<a href="/profile">Trang cá nhân</a>}
      {canOpenSiteLink('/registrations',auth)&&<a href="/registrations">Hoạt động của tôi</a>}
      {canOpenSiteLink('/settings/privacy',auth)&&<a href="/settings/privacy">Cài đặt &amp; quyền riêng tư</a>}
      {canOpenSiteLink('/admin',auth)&&<a href="/admin">Quản trị</a>}
    </>:<><a href="/login">Đăng nhập</a><a href="/register">Đăng ký</a></>}</nav></div>
  </div><div className="ccv2-container ccv2-footer-bottom"><span>© {new Date().getFullYear()} Community Connect</span><span>Community Connect V2.0</span></div></footer>;
}
