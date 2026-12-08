import { useState } from 'react';
import { Checkbox, FileUpload, FormField, Input, PasswordInput, Radio, Select, Textarea } from '../../../components/forms';
import { Example } from './Examples';

export function FormExamples() {
  const [area, setArea] = useState('');
  const [touched, setTouched] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  return <>
    <Example name="Input"><Input label="Tên khu vực" required placeholder="Nhập tên khu vực" value={area} onBlur={() => setTouched(true)}
      onChange={e => setArea(e.target.value)} helperText="Dùng tên phường hoặc xã." error={touched && area.trim().length < 2 ? 'Nhập ít nhất hai ký tự.' : undefined} />
      <Input label="Mã điểm" value="TN-01" readOnly /><Input label="Mã lưu trữ" disabled /></Example>
    <Example name="PasswordInput"><PasswordInput label="Mật khẩu mẫu" autoComplete="off" placeholder="Nhập để thử hiển thị" /></Example>
    <Example name="Textarea"><Textarea label="Ghi chú" placeholder="Mô tả vật phẩm" maxLength={240} helperText="Tối đa 240 ký tự." /></Example>
    <Example name="Select"><Select label="Loại vật phẩm"><option>Áo ấm</option><option>Sách</option><option>Thực phẩm</option></Select></Example>
    <Example name="Checkbox"><Checkbox label="Nhận thông báo" defaultChecked /><Checkbox label="Đã khóa tùy chọn" disabled /></Example>
    <Example name="Radio"><fieldset><legend className="text-caption font-semibold">Cách tiếp nhận</legend>
      <div className="grid"><Radio label="Tại điểm tập kết" name="delivery" defaultChecked /><Radio label="Theo lịch hẹn" name="delivery" /></div></fieldset></Example>
    <Example name="FormField"><FormField label="Ngày tiếp nhận" helperText="Chọn ngày trên lịch.">{control => <input type="date" className="cc-control" {...control} />}</FormField></Example>
    <Example name="FileUpload"><FileUpload label="Tệp minh họa" files={files} onChange={setFiles} maxFiles={2} maxBytes={1024} accept=".txt,text/plain" />
      <p className="text-caption text-text-muted">Tệp được giữ trong trình duyệt. Khi tích hợp tải lên, backend phải kiểm tra lại tệp.</p></Example>
  </>;
}
