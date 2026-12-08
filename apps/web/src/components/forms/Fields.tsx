import { useState, type ComponentProps } from 'react';
import { IconButton } from '../ui';
import { FormField, type FieldProps } from './FormField';

type FieldInput = FieldProps & ComponentProps<'input'>;
type FieldTextarea = FieldProps & ComponentProps<'textarea'>;
type FieldSelect = FieldProps & ComponentProps<'select'>;

function splitField<T extends FieldProps>({ id, label, helperText, error, required, 'aria-describedby': describedBy, 'aria-invalid': invalid, ...rest }: T) {
  return { field: { id, label, helperText, error, required, 'aria-describedby': describedBy, 'aria-invalid': invalid }, rest };
}

export function Input(props: FieldInput) {
  const { field, rest: { className = '', ...native } } = splitField(props);
  return <FormField {...field}>{control => <input {...native} {...control} className={`cc-control ${className}`} />}</FormField>;
}

export function PasswordInput(props: Omit<FieldInput, 'type'>) {
  const [visible, setVisible] = useState(false);
  const { field, rest: { className = '', ...native } } = splitField(props);
  return <FormField {...field}>{control => <div className="cc-password">
    <input {...native} {...control} type={visible ? 'text' : 'password'} className={`cc-control ${className}`} />
    <IconButton icon={visible ? 'visibility_off' : 'visibility'} disabled={native.disabled}
      label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-controls={control.id} onClick={() => setVisible(!visible)} />
  </div>}</FormField>;
}

export function Textarea(props: FieldTextarea) {
  const { field, rest: { className = '', ...native } } = splitField(props);
  return <FormField {...field}>{control => <textarea rows={3} {...native} {...control} className={`cc-control ${className}`} />}</FormField>;
}

export function Select(props: FieldSelect) {
  const { field, rest: { className = '', ...native } } = splitField(props);
  return <FormField {...field}>{control => <select {...native} {...control} className={`cc-control ${className}`} />}</FormField>;
}

type ChoiceProps = Omit<ComponentProps<'input'>, 'type' | 'children'> & { label: string };
export function Checkbox({ label, ...props }: ChoiceProps) {
  return <label className="cc-choice"><input {...props} type="checkbox" />{label}</label>;
}
export function Radio({ label, ...props }: ChoiceProps) {
  return <label className="cc-choice"><input {...props} type="radio" />{label}</label>;
}
