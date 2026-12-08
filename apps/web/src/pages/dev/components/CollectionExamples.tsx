import { useState } from 'react';
import { ConfirmDialog, SearchBar, StatusBadge } from '../../../components/common';
import { DataTable, ListItem, ProgressBar, StatCard, Timeline, type Column, type TableSort } from '../../../components/data-display';
import { Select } from '../../../components/forms';
import { Breadcrumb, NavItem, Pagination, Tabs } from '../../../components/navigation';
import { Avatar, Badge, Button } from '../../../components/ui';
import { Example, row } from './Examples';

export function NavigationExamples() {
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  return <>
    <Example name="NavItem"><nav aria-label="Nhóm mẫu" className={row}><NavItem href="#navigation" icon="map" current>Điều hướng</NavItem><NavItem href="#data" icon="inventory_2">Dữ liệu</NavItem></nav></Example>
    <Example name="Breadcrumb"><Breadcrumb items={[{ label: 'Thiết kế', href: '/dev/design-system' }, { label: 'Thành phần' }]} /></Example>
    <Example name="Tabs"><Tabs label="Danh sách mẫu" value={tab} onChange={setTab} items={[
      { id: 'all', label: 'Tất cả', content: 'Áo ấm, sách và đồ dùng học tập.' }, { id: 'new', label: 'Mới nhận', content: 'Đồ dùng học tập.' },
    ]} /></Example>
    <Example name="Pagination"><Pagination page={page} totalPages={8} onChange={setPage} /><Pagination page={0} totalPages={0} onChange={setPage} /></Example>
  </>;
}

const supplies = [{ id: 'A', name: 'Áo ấm', quantity: 40 }, { id: 'B', name: 'Sách', quantity: 65 }, { id: 'C', name: 'Bút', quantity: 20 }];
const columns: Column<(typeof supplies)[number]>[] = [
  { id: 'name', header: 'Vật phẩm', cell: item => <strong>{item.name}</strong> },
  { id: 'quantity', header: 'Số lượng', sortable: true, cell: item => item.quantity },
];
export function DataExamples() {
  const [mode, setMode] = useState('data');
  const [sort, setSort] = useState<TableSort>();
  const rows = sort ? [...supplies].sort((a,b) => sort.direction === 'ascending' ? a.quantity-b.quantity : b.quantity-a.quantity) : supplies;
  return <>
    <Example name="DataTable" wide><Select label="Trạng thái bảng" value={mode} onChange={e => setMode(e.target.value)}>
      <option value="data">Có dữ liệu</option><option value="loading">Đang tải</option><option value="empty">Trống</option><option value="error">Có lỗi</option></Select>
      <DataTable caption="Vật phẩm tiếp nhận" columns={columns} rows={mode === 'empty' ? [] : rows} rowKey={item => item.id}
        loading={mode === 'loading'} error={mode === 'error' ? 'Lỗi tải danh sách mẫu.' : undefined} onRetry={() => setMode('data')} sort={sort} onSort={setSort} /></Example>
    <Example name="StatCard"><StatCard label="Vật phẩm đã tiếp nhận" value={125} detail="Trong đợt quyên góp mẫu" icon="inventory_2" /></Example>
    <Example name="ProgressBar"><ProgressBar label="Áo ấm đã tiếp nhận" value={40} max={60} /></Example>
    <Example name="Timeline"><Timeline items={[
      { id: '1', title: 'Tiếp nhận vật phẩm', time: '08:30', dateTime: '08:30' },
      { id: '2', title: 'Kiểm đếm hoàn tất', time: '09:15', dateTime: '09:15' },
    ]} /></Example>
    <Example name="ListItem"><ul><ListItem title="Điểm tiếp nhận An Hòa" description="Nhà sinh hoạt khu phố" leading={<Avatar name="An Hòa" size="sm" />} trailing={<Badge tone="success">Đang mở</Badge>} /></ul></Example>
  </>;
}

export function CommonExamples() {
  const [query, setQuery] = useState(''), [term, setTerm] = useState('');
  const [open, setOpen] = useState(false), [confirmed, setConfirmed] = useState(false);
  return <>
    <Example name="SearchBar"><SearchBar label="Tìm vật phẩm mẫu" value={query} onChange={setQuery} onSearch={setTerm} placeholder="Ví dụ: sách" />
      <ul aria-live="polite" className="text-caption">{supplies.filter(item => item.name.toLocaleLowerCase('vi').includes(term.toLocaleLowerCase('vi'))).map(item => <li key={item.id}>{item.name}</li>)}
        {!supplies.some(item => item.name.toLocaleLowerCase('vi').includes(term.toLocaleLowerCase('vi'))) && <li>Không có vật phẩm phù hợp.</li>}</ul></Example>
    <Example name="StatusBadge"><div><StatusBadge status="received" labels={{ received: { tone: 'success', label: 'Đã tiếp nhận' } }} /></div></Example>
    <Example name="ConfirmDialog"><div><Button variant="outline" onClick={() => setOpen(true)}>Gỡ mục mẫu</Button></div>
      <p role="status" className="text-caption">{confirmed ? 'Đã xác nhận gỡ mục mẫu.' : 'Mục mẫu đang hiển thị.'}</p>
      <ConfirmDialog open={open} title="Gỡ mục khỏi danh sách mẫu?" danger confirmLabel="Gỡ mục" onCancel={() => setOpen(false)}
        onConfirm={() => { setConfirmed(true); setOpen(false); }}>Thao tác chỉ áp dụng cho ví dụ này.</ConfirmDialog></Example>
  </>;
}
