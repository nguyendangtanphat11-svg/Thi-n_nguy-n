import { useId, useState } from 'react';
import { Icon, IconButton } from '../ui';

export interface FileUploadProps {
  label: string;
  files: readonly File[];
  onChange: (files: File[]) => void;
  accept?: string;
  maxFiles?: number;
  maxBytes?: number;
  disabled?: boolean;
}

function accepts(file: File, accept: string) {
  const rules = accept.toLowerCase().split(',').map(rule => rule.trim()).filter(Boolean);
  const mime = file.type.toLowerCase();
  return !rules.length || rules.some(rule => {
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
    if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1));
    return mime === rule;
  });
}

export function FileUpload({ label, files, onChange, accept = '', maxFiles = 1, maxBytes, disabled }: FileUploadProps) {
  const id = useId();
  const [errors, setErrors] = useState<string[]>([]);
  function add(incoming: FileList) {
    if (disabled) return;
    const next = [...files], issues: string[] = [];
    for (const file of incoming) {
      if (!accepts(file, accept)) issues.push(file.name + ' — định dạng chưa được hỗ trợ.');
      else if (maxBytes !== undefined && file.size > maxBytes) issues.push(file.name + ' — vượt giới hạn dung lượng.');
      else if (next.length >= maxFiles) issues.push(file.name + ' — vượt số lượng tệp cho phép.');
      else next.push(file);
    }
    setErrors(issues);
    if (next.length !== files.length) onChange(next);
  }
  return <div className="grid gap-2">
    <div className="cc-drop" onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'; }}
      onDrop={event => { event.preventDefault(); add(event.dataTransfer.files); }}>
      <Icon name="upload_file" size="lg" />
      <label htmlFor={id} className="font-semibold">{label}</label>
      <p id={id + '-hint'} className="text-caption">Kéo thả hoặc chọn tệp · Tối đa {maxFiles} tệp{maxBytes !== undefined && ` · ${maxBytes.toLocaleString('vi')} byte/tệp`}{accept && ` · ${accept}`}</p>
      <input type="file" id={id} accept={accept} multiple={maxFiles > 1} disabled={disabled}
        aria-describedby={[id + '-hint', errors.length && id + '-errors'].filter(Boolean).join(' ')} aria-invalid={errors.length > 0 || undefined}
        onChange={e => { if (e.target.files) add(e.target.files); e.target.value = ''; }} />
    </div>
    <div role="status" id={id + '-errors'} className="text-caption text-error-ink">{errors.map((message, i) => <p key={i}>{message}</p>)}</div>
    <ul>{files.map((file, i) => <li key={i} className="flex items-center justify-between gap-2">
      <span className="break-all">{file.name}</span><IconButton label={`Bỏ tệp ${file.name}`} icon="close" disabled={disabled}
        onClick={() => { onChange(files.filter((_, index) => index !== i)); setErrors([]); }} />
    </li>)}</ul>
  </div>;
}
