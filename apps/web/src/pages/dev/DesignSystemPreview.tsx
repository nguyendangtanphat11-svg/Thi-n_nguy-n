import { useEffect, useState } from 'react';
import { DevNavigation } from './DevNavigation';
import { Icon } from '../../components/ui/Icon';
import './design-system.css';

const sections = [
  ['colors', 'Bảng màu'], ['type', 'Kiểu chữ'], ['geometry', 'Khoảng cách & hình khối'],
  ['icons', 'Biểu tượng'], ['controls', 'Nút & ô nhập'], ['status', 'Trạng thái'],
  ['layout', 'Lưới responsive'],
] as const;

const palette = [
  ['primary', 'Primary'], ['primary-dark', 'Primary Dark'], ['secondary', 'Secondary'],
  ['warning', 'Warning'], ['danger', 'Danger'], ['background', 'Background'],
  ['surface', 'Surface'], ['text-primary', 'Text Primary'], ['outline', 'Outline'],
  ['text-secondary', 'Text Secondary'], ['text-muted', 'Text Muted'], ['focus', 'Focus'],
] as const;

const specimens = [
  ['H1', 'text-h1', 'Chung sức'], ['H2', 'text-h2', 'Kết nối cộng đồng'],
  ['H3', 'text-h3', 'Điểm hỗ trợ gần bạn'], ['H4', 'text-h4', 'Mạng lưới tình nguyện'],
  ['H5', 'text-h5', 'Điều phối nguồn lực'], ['H6', 'text-h6', 'Thông tin liên hệ'],
  ['Body lớn', 'text-body-lg', 'Cùng góp sức vì khu phố.'], ['Body', 'text-body', 'Một hành động nhỏ giúp ích cho nhiều người.'],
  ['Caption', 'text-caption', 'Cập nhật từ tổ điều phối'], ['Label', 'text-label', 'Khu vực hỗ trợ'],
  ['Small', 'text-small', 'Đã xác minh'],
] as const;

const symbols = ['groups', 'volunteer_activism', 'verified', 'location_on', 'notifications', 'emergency'] as const;
const statuses = [
  ['success', 'verified', 'Đã xác minh'], ['warning', 'warning', 'Chưa xác minh'],
  ['error', 'emergency', 'Khẩn cấp'], ['info', 'info', 'Đang điều phối'],
] as const;
const color = (name: string) => `var(--color-${name})`;

export default function DesignSystemPreview() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [action, setAction] = useState('');
  const [area, setArea] = useState('?');
  const areaInvalid = area.trim().length < 2;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Hệ thống thiết kế | Community Connect';
    const theme = getComputedStyle(document.documentElement);
    setValues(Object.fromEntries(palette.map(([key]) => [
      key, theme.getPropertyValue(`--color-${key}`).trim().toUpperCase(),
    ])));
    return () => { document.title = previousTitle; };
  }, []);

  return (
    <div className="ds">
      <a className="ds-skip" href="#content">Đến nội dung chính</a>
      <header className="ds-header">
        <div className="ds-wrap flex flex-wrap items-center gap-x-3">
          <span className="ds-mark"><Icon name="volunteer_activism" size="lg" /></span>
          <a href="/" className="font-bold text-primary-dark">Community Connect</a>
          <DevNavigation />
        </div>
      </header>
      <div className="ds-wrap ds-layout">
        <nav aria-label="Mục lục" className="ds-nav">
          <p className="text-label text-text-muted">Trên trang này</p>
          <ul>{sections.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ul>
        </nav>
        <main id="content" tabIndex={-1} className="min-w-0">
          <div className="ds-intro">
            <p className="text-label text-primary">Community Connect · V1.1</p>
            <h1>Hệ thống thiết kế</h1>
            <p className="text-body-lg text-text-secondary">Bảng tham chiếu màu sắc, kiểu chữ và trạng thái tương tác cho giao diện cộng đồng.</p>
          </div>

          <section id="colors">
            <h2>Bảng màu</h2>
            <div className="ds-palette">{palette.map(([key, label]) => (
              <div key={key} className="ds-swatch">
                <div className="ds-paint" style={{ backgroundColor: color(key) }} />
                <div className="ds-swatch-label"><strong>{label}</strong><code>{values[key]}</code></div>
              </div>
            ))}</div>
          </section>

          <section id="type">
            <h2>Kiểu chữ</h2>
            <p>Be Vietnam Pro · Regular, Medium, SemiBold và Bold</p>
            <div className="ds-card">{specimens.map(([name, style, sample]) => (
              <div className="ds-type-row" key={name}>
                <span className="text-label text-text-muted">{name}</span>
                <span className={style}>{sample}</span>
              </div>
            ))}</div>
          </section>

          <section id="geometry">
            <h2>Khoảng cách &amp; hình khối</h2>
            <div className="ds-card ds-stack">
              <h3>Khoảng cách</h3>
              <div className="ds-examples">{['xs', 'sm', 'md', 'lg', 'xl'].map((size, i) => (
                <div key={size}><div className="ds-space" style={{ width: `var(--spacing-space-${size})` }} />
                  <code>{size} · {[4, 8, 16, 24, 40][i]} px</code>
                </div>
              ))}</div>
              <h3>Bo góc</h3>
              <div className="ds-examples">{['sm', 'base', 'md', 'lg', 'xl', 'pill'].map((size) => (
                <div key={size}><div className="ds-radius" style={{ borderRadius: `var(--radius-${size})` }} /><code>{size}</code></div>
              ))}</div>
              <h3>Đổ bóng</h3>
              <div className="ds-examples">{['card', 'panel', 'emergency'].map((level) => (
                <div className="ds-elevation" key={level} style={{ boxShadow: `var(--shadow-${level})` }}><code>{level}</code></div>
              ))}</div>
            </div>
          </section>

          <section id="icons">
            <h2>Biểu tượng</h2>
            <p>Material Symbols Outlined · 16, 20 và 24 px · nét 400, kế thừa màu chữ.</p>
            <div className="ds-card ds-icons">{symbols.map((name) => (
              <div key={name}><Icon name={name} size="lg" /><code>{name}</code></div>
            ))}</div>
          </section>

          <section id="controls">
            <h2>Nút &amp; ô nhập</h2>
            <p>Dùng phím Tab để xem viền focus. Các thao tác chỉ diễn ra trong bảng mẫu.</p>
            <div className="ds-card ds-stack">
              <h3>Biến thể nút</h3>
              <div className="ds-actions">{['Chính', 'Phụ', 'Khẩn cấp', 'Viền', 'Vô hiệu'].map((label, i) => (
                <button type="button" key={label} className={`ds-button ds-${['primary', 'secondary', 'urgent', 'ghost', 'off'][i]}`}
                  disabled={i === 4} onClick={() => setAction(label)}>{label}</button>
              ))}</div>
              <p role="status" className="text-caption text-text-secondary">{action ? `Đã thử nút “${action}”.` : 'Chọn một nút để thử.'}</p>
              <h3>Trạng thái ô nhập</h3>
              <div className="ds-fields">
                <label>Mặc định<input placeholder="Nhập tên khu vực" /></label>
                <label>Focus mẫu<input className="ds-focus-sample" defaultValue="Phường Hòa Bình" /></label>
                <div><label>Kiểm tra tên khu vực<input aria-invalid={areaInvalid} aria-describedby={areaInvalid ? 'field-error' : undefined}
                  value={area} onChange={(event) => setArea(event.target.value)} /></label>
                  {areaInvalid && <p id="field-error" className="text-caption text-error-ink">Tên khu vực cần ít nhất hai ký tự.</p>}</div>
                <label>Vô hiệu<input disabled value="Chưa thể chỉnh sửa" /></label>
              </div>
            </div>
          </section>

          <section id="status">
            <h2>Trạng thái</h2>
            <div className="ds-card ds-stack">
              <div className="ds-actions">{statuses.map(([tone, icon, label]) => (
                <span key={tone} className="ds-chip" style={{
                  color: color(`${tone}-ink`), backgroundColor: color(`${tone}-bg`), borderColor: color(`${tone}-border`),
                }}><Icon name={icon} size="sm" />{label}</span>
              ))}</div>
              <div className="flex items-center gap-2 text-caption"><span className="ds-spinner animate-loading" aria-hidden="true" />Đang tải dữ liệu mẫu</div>
            </div>
          </section>

          <section id="layout">
            <h2>Lưới responsive</h2>
            <div className="ds-card ds-stack">
              <div className="ds-grid-demo" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i} />)}</div>
              <ul className="ds-breakpoints">
                <li><strong>Điện thoại</strong> Dưới 640 px · 4 cột</li>
                <li><strong>Máy tính bảng</strong> 640–1024 px · 8 cột</li>
                <li><strong>Máy tính</strong> Từ 1025 px · 12 cột</li>
              </ul>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
