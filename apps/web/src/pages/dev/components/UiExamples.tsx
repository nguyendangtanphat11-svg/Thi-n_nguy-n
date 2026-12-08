import { useState } from 'react';
import { Avatar, Badge, Button, Card, Dropdown, Icon, IconButton, Modal, Tooltip, iconNames } from '../../../components/ui';
import { Example, messages, row, tones } from './Examples';
import avatar from './avatar.png';

export function UiExamples() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState('Chưa chọn thao tác.');
  const [saved, setSaved] = useState(false);
  return <>
    <Example name="Button" wide><div className={row}>{(['primary','secondary','outline','ghost','danger'] as const).map((variant,i) =>
      <Button key={variant} variant={variant} leadingIcon={i === 0 ? 'check' : undefined} trailingIcon={i === 1 ? 'arrow_forward' : undefined}
        onClick={() => setResult('Đã thử ' + variant)}>{['Hỗ trợ ngay','Theo dõi','Chi tiết','Bỏ qua','Gỡ mục'][i]}</Button>)}</div>
      <div className={row}>{(['sm','md','lg'] as const).map(size => <Button key={size} variant="outline" size={size} onClick={() => setResult(size)}>{size}</Button>)}
        <Button loading>Đang lưu</Button><Button disabled>Vô hiệu</Button></div>
      <Button variant="secondary" fullWidth onClick={() => setResult('Toàn chiều rộng')}>Toàn chiều rộng</Button><p role="status" className="text-caption">{result}</p>
    </Example>
    <Example name="IconButton"><div><IconButton icon="notifications" label="Theo dõi thông báo" variant={saved ? 'primary' : 'secondary'} aria-pressed={saved} onClick={() => setSaved(!saved)} /></div></Example>
    <Example name="Card"><Card><p className="font-semibold">Điểm tiếp nhận vật phẩm</p><p className="text-caption text-text-muted">Nhà sinh hoạt cộng đồng</p></Card></Example>
    <Example name="Badge"><div className={row}>{tones.map(tone => <Badge key={tone} tone={tone}>{messages[tone]}</Badge>)}</div></Example>
    <Example name="Avatar"><div className={row}><Avatar name="An" src={avatar} size="lg" /><Avatar name="Nguyễn Minh An" /><Avatar name="" size="sm" /></div></Example>
    <Example name="Modal"><div><Button variant="outline" onClick={() => setOpen(true)}>Xem hướng dẫn</Button></div>
      <Modal title="Hướng dẫn tiếp nhận" open={open} onClose={() => setOpen(false)}><p className="my-3">Kiểm tra số lượng và tình trạng vật phẩm khi tiếp nhận.</p>
        <Button onClick={() => setOpen(false)}>Đã hiểu</Button></Modal></Example>
    <Example name="Dropdown"><div><Dropdown label="Tùy chọn hiển thị" items={[
      { id: 'all', label: 'Tất cả mục', onSelect: () => setResult('Tất cả mục') },
      { id: 'pinned', label: 'Mục đã ghim', onSelect: () => setResult('Mục đã ghim') },
      { id: 'archived', label: 'Đã lưu trữ', disabled: true, onSelect: () => {} },
    ]} /></div><p className="text-caption">{result}</p></Example>
    <Example name="Tooltip"><div><Tooltip text="Thông tin đã được đối chiếu.">{props =>
      <IconButton icon="help" label="Giải thích huy hiệu" {...props} />}</Tooltip></div></Example>
    <Example name="Icon" wide><div className="grid grid-cols-3 gap-x-2 gap-y-4 tablet:grid-cols-5">{iconNames.map(name =>
      <div key={name} className="grid justify-items-center gap-1 text-center text-primary-dark">
        <Icon name={name} size="lg" /><code className="text-small break-all text-text-muted">{name}</code>
      </div>)}</div></Example>
  </>;
}
