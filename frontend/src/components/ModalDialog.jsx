import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible modal using the native HTML <dialog> element and showModal().
 * Supports Esc dismissal, backdrop light-dismiss, and automatic focus return.
 */
export default function ModalDialog({
  open,
  onClose,
  titleId,
  title,
  subtitle,
  children,
}) {
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (onClose) onClose();
    };

    const isOutside = (e) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handlePointerDown = (e) => {
      pressedOutsideRef.current = isOutside(e);
    };

    const handlePointerUp = (e) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onClose]);

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId}>
      <div className="babari-bento rounded-[24px] p-6 sm:p-7 shadow-2xl border border-white/90 text-midnight-navy max-h-[88vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-light-outline-variant">
          <div>
            <h1 id={titleId} className="text-lg sm:text-xl font-bold text-midnight-navy">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-light-on-surface-variant mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup dialog"
            className="w-9 h-9 rounded-full bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface-variant flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="pt-5">{children}</div>
      </div>
    </dialog>
  );
}
