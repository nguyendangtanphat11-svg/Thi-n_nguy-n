import { useEffect, useState } from 'react';
import { Input } from '../../components/forms';
import { Badge, Card, Icon, Modal } from '../../components/ui';
import { ListItem, StatCard } from '../../components/data-display';
import { AuthLayout } from '../../layouts/AuthLayout';
import { CommunityLayout } from '../../layouts/CommunityLayout';
import { OrganizationLayout } from '../../layouts/OrganizationLayout';
import { AdminLayout } from '../../layouts/AdminLayout';
import { DevNavigation } from './DevNavigation';
import { layoutExample, type Space } from './layoutExamples';
import './layout-showcase.css';

const spaces = { community: 'Cộng đồng', organization: 'Tổ chức', admin: 'Quản trị', auth: 'Xác thực' };
const organizations = [{ id: 'an-hoa', name: 'Nhóm thiện nguyện An Hòa' }, { id: 'mua-xanh', name: 'Câu lạc bộ Mùa Xanh' }];
const activities = [
  { name: 'Tiếp nhận áo ấm', place: 'Nhà văn hóa An Hòa', time: '08:30' },
  { name: 'Phân loại sách giáo khoa', place: 'Thư viện cộng đồng', time: '09:15' },
  { name: 'Bàn giao đồ dùng học tập', place: 'Điểm hẹn Mùa Xanh', time: '14:00' },
];

function SampleWorkspace({ space }: { space: Space }) {
  const [hash, setHash] = useState(location.hash);
  const [org, setOrg] = useState(organizations[0]!);
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState<'account' | 'search' | null>(null);
  const [term, setTerm] = useState('');
  useEffect(() => {
    const update = () => setHash(location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  const { active, navigation } = layoutExample(space, hash);
  const userMenu = { label: 'Minh An', items: [{ id: 'account', label: 'Thông tin người dùng', onSelect: () => setPanel('account') }] };
  const breadcrumb = [{ label: spaces[space], href: '?layout=' + space }, { label: active[1] }];
  const searchResults = activities.filter(item => item.name.toLocaleLowerCase('vi').includes(term.toLocaleLowerCase('vi')));
  const content = <>
    <div className="lp-heading"><h1>{active[1]}</h1><p>{active[3]}</p></div>
    {space !== 'community' && <div className="lp-stats">
      <StatCard icon="folder_open" label={space === 'admin' ? 'Hồ sơ chờ đối chiếu' : 'Đợt tiếp nhận'} value={3} />
      <StatCard icon="check_circle" label={space === 'admin' ? 'Đã kiểm tra' : 'Lượt bàn giao'} value={8} />
    </div>}
    <Card><h2 className="text-h4">{space === 'admin' ? 'Hoạt động cần đối chiếu' : 'Lịch hoạt động'}</h2>
      <ul className="mt-3 divide-y divide-border">{activities.map(item => <ListItem key={item.name} title={item.name}
        description={item.place} leading={<Icon name="schedule" />} trailing={<time>{item.time}</time>} />)}</ul>
    </Card>
    <Modal open={panel !== null} onClose={() => setPanel(null)} title={panel === 'search' ? 'Kết quả tìm kiếm mẫu' : 'Thông tin người dùng'}>
      {panel === 'search' ? <ul>{searchResults.length ? searchResults.map(item => <li key={item.name}>{item.name}</li>) : <li>Không tìm thấy hoạt động.</li>}</ul>
        : <p>Minh An · Người dùng minh họa của thư viện bố cục.</p>}
    </Modal>
  </>;
  if (space === 'organization') return <OrganizationLayout navigation={navigation} userMenu={userMenu} breadcrumb={breadcrumb}
    organization={org} organizations={organizations} onOrganizationChange={id => { const next = organizations.find(item => item.id === id); if (next) setOrg(next); }}>
    {content}</OrganizationLayout>;
  if (space === 'admin') return <AdminLayout navigation={navigation} userMenu={userMenu} breadcrumb={breadcrumb}>{content}</AdminLayout>;
  return <CommunityLayout navigation={navigation} userMenu={userMenu}
    search={{ label: 'Tìm trong cộng đồng', placeholder: 'Tìm hoạt động cộng đồng', value: query, onChange: setQuery,
      onSearch: value => { setTerm(value); setPanel('search'); } }}
    onNotifications={() => { location.hash = 'notices'; }} onMessages={() => { location.hash = 'messages'; }}
    rightSidebar={<Card><h2 className="text-h5">Điểm tiếp nhận</h2><p className="my-3 text-caption">Nhà văn hóa An Hòa</p><Badge tone="success" icon="location_on">Đang mở cửa</Badge></Card>}>
    {content}</CommunityLayout>;
}

export default function LayoutShowcase() {
  const requested = new URLSearchParams(location.search).get('layout');
  const space = requested === 'auth' || requested === 'organization' || requested === 'admin' ? requested : 'community';
  useEffect(() => {
    const previous = document.title;
    document.title = spaces[space] + ' · Bố cục | Community Connect';
    return () => { document.title = previous; };
  }, [space]);
  return <div className="lp-showcase">
    <div className="lp-toolbar">
      <nav aria-label="Chọn bố cục mẫu">{Object.entries(spaces).map(([key, name]) =>
        <a key={key} href={'?layout=' + key} aria-current={key === space ? 'page' : undefined}>{name}</a>)}</nav>
      <DevNavigation />
    </div>
    {space === 'auth' ? <AuthLayout introduction={<>
      <Icon name="volunteer_activism" size="lg" /><h2 className="mt-5 text-h3">Gắn kết xóm giềng</h2>
      <p className="mt-3">Cùng chia sẻ nguồn lực và hỗ trợ những người cần giúp đỡ trong cộng đồng.</p></>}>
      <h1 className="text-h3">Vùng biểu mẫu</h1><p className="my-4 text-caption text-text-secondary">Ví dụ bố trí một trường có nhãn trong không gian xác thực.</p>
      <Input label="Tên hiển thị mẫu" value="Minh An" readOnly />
    </AuthLayout> : <SampleWorkspace space={space} />}
  </div>;
}
