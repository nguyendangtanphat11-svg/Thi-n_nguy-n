import { useId, type ReactNode } from 'react';

export interface FieldProps {
  id?: string;
  label: string;
  helperText?: string;
  error?: string;
  required?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: React.AriaAttributes['aria-invalid'];
}

export type FieldControl = Pick<FieldProps, 'required' | 'aria-invalid' | 'aria-describedby'> & { id: string };

export function FormField({ id, label, helperText, error, required, children, 'aria-describedby': describedBy,
  'aria-invalid': invalid }: FieldProps & { children: (control: FieldControl) => ReactNode }) {
  const generated = useId();
  const fieldId = id ?? generated;
  const descriptions = [describedBy, helperText && fieldId + '-hint', error && fieldId + '-error'].filter(Boolean).join(' ');
  return <div className="cc-field">
    <label htmlFor={fieldId}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {children({ id: fieldId, required, 'aria-describedby': descriptions || undefined, 'aria-invalid': error ? true : invalid })}
    {helperText && <p className="text-caption text-text-muted" id={fieldId + '-hint'}>{helperText}</p>}
    {error && <p className="text-caption text-error-ink" id={fieldId + '-error'}>{error}</p>}
  </div>;
}
