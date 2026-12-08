import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { IconButton } from './Button';

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  closeOnEscape?: boolean;
}

export function Modal({ open, title, children, onClose, closeOnEscape = true }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open]);

  return <dialog ref={ref} className="cc-dialog" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); if (closeOnEscape) onClose(); }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
        'button, a[href], input, select, textarea, [tabindex], [contenteditable="true"]',
      )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') && el.checkVisibility());
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}>
    <div className="flex items-center justify-between gap-4">
      <h2 id={titleId} className="text-h4">{title}</h2>
      <IconButton label="Đóng hộp thoại" icon="close" onClick={onClose} />
    </div>
    {open && children}
  </dialog>;
}
