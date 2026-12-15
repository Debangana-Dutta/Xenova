import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import usePresence from '../hooks/usePresence';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Glass dialog with enter/exit transitions, Escape to close, focus trap and
// focus restoration. `hideHeader` lets ConfirmDialog supply its own layout.
const Modal = ({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  hideHeader = false,
  align = 'sheet',
}) => {
  const { mounted, closing } = usePresence(open, 180);
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus the first field (or the panel) once it has mounted.
    const focusTimer = setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const first = panel.querySelector('input, textarea, select, [data-autofocus]');
      (first || panel).focus({ preventScroll: true });
    }, 30);

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const items = panelRef.current.querySelectorAll(FOCUSABLE);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus({ preventScroll: true });
    };
  }, [open]);

  if (!mounted) return null;

  const position =
    align === 'center'
      ? 'items-center p-4'
      : 'items-end p-0 sm:items-center sm:p-4';
  const radius = align === 'center' ? 'rounded-2xl' : 'rounded-t-3xl sm:rounded-2xl';

  return createPortal(
    <div className={`fixed inset-0 z-[60] flex justify-center ${position}`}>
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm ${closing ? 'animate-fade-out' : 'animate-fade-in'}`}
        onClick={() => onCloseRef.current()}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`glass glass-strong relative max-h-[92vh] w-full ${maxWidth} overflow-y-auto p-6 outline-none ${radius} ${
          closing ? 'animate-pop-out' : 'animate-pop-in'
        }`}
      >
        {!hideHeader && (
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-ink">{title}</h2>
            <button onClick={() => onCloseRef.current()} className="icon-btn -mr-2" aria-label="Close dialog">
              <X size={18} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
