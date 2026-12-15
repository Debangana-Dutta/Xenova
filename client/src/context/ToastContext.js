import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';
import { feedback } from '../study/feedback';

const ToastContext = createContext(null);

const DURATION = 4000;
const EXIT_MS = 200;

const STYLES = {
  success: { icon: CheckCircle2, tone: 'text-ok', bar: 'bg-ok' },
  error: { icon: XCircle, tone: 'text-bad', bar: 'bg-bad' },
  info: { icon: Info, tone: 'text-aqua', bar: 'bg-aqua' },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const remove = useCallback((id) => {
    // Play the exit animation first, then drop the toast.
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), EXIT_MS);
  }, []);

  const push = useCallback(
    (message, type = 'success') => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, type, leaving: false }]);
      setTimeout(() => remove(id), DURATION);
    },
    [remove]
  );

  // Stable identity: pages list `toast` in hook dependency arrays, so a new
  // object on every render would re-trigger their data fetching.
  const toast = useMemo(
    () => ({
      success: (msg) => { feedback('confirm'); push(msg, 'success'); },
      error: (msg) => push(msg, 'error'),
      info: (msg) => push(msg, 'info'),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const { icon: Icon, tone, bar } = STYLES[t.type];
          return (
            <div
              key={t.id}
              className={`glass glass-strong pointer-events-auto relative w-full overflow-hidden ${
                t.leaving ? 'animate-slide-out' : 'animate-slide-in'
              }`}
            >
              <div className="flex items-start gap-3 p-4">
                <Icon size={19} className={`mt-px shrink-0 ${tone}`} />
                <p className="flex-1 text-sm font-medium leading-snug text-ink">{t.message}</p>
                <button
                  onClick={() => remove(t.id)}
                  className="-mr-1 -mt-1 rounded-md p-1 text-mute transition hover:text-ink"
                  aria-label="Dismiss notification"
                >
                  <X size={14} />
                </button>
              </div>
              <span
                className={`absolute bottom-0 left-0 h-0.5 w-full origin-left opacity-70 ${bar}`}
                style={{ animation: `shrink ${DURATION}ms linear forwards` }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
};
