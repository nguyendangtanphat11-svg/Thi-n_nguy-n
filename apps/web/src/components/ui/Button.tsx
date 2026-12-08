import type { ComponentProps } from 'react';
import { Icon, type IconName } from './Icon';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
}

export function Button({ variant = 'primary', size = 'md', loading, disabled, fullWidth,
  leadingIcon, trailingIcon, children, type = 'button', className = '', ...props }: ButtonProps) {
  return <button {...props} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
    className={`cc-button ${fullWidth ? 'w-full' : ''} ${className}`} data-variant={variant} data-size={size}>
    {loading ? <span aria-hidden="true" className="cc-spinner animate-loading" /> : leadingIcon && <Icon name={leadingIcon} />}
    {loading && <span className="sr-only">Đang xử lý. </span>}{children}
    {trailingIcon && <Icon name={trailingIcon} />}
  </button>;
}

type IconButtonProps = Omit<ButtonProps, 'children' | 'leadingIcon' | 'trailingIcon'> & { icon: IconName; label: string };

export function IconButton({ icon, label, variant = 'ghost', className = '', ...props }: IconButtonProps) {
  return <Button {...props} variant={variant} className={`cc-icon-button ${className}`} aria-label={label}>
    {!props.loading && <Icon name={icon} />}
  </Button>;
}
