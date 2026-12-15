// Whether scenes may move when the operating system asks apps to reduce
// motion (Windows "Animation effects" off, macOS/iOS "Reduce motion").
// Default: follow the system. The user can allow gentle scene motion in
// Settings; the choice is kept on this device.
import { useEffect, useState } from 'react';

const KEY = 'xenova-motion-override';
const EVENT = 'xenova:motion-override';
export const readOverride = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setOverride = (on) => {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: on }));
};

export function useSystemReducedMotion() {
  const query = () => (typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null);
  const [reduced, setReduced] = useState(() => query()?.matches ?? false);
  useEffect(() => {
    const q = query();
    if (!q) return undefined;
    const on = (e) => setReduced(e.matches);
    q.addEventListener?.('change', on);
    return () => q.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

export function useMotionOverride() {
  const [on, setOn] = useState(readOverride);
  useEffect(() => {
    const f = (e) => setOn(Boolean(e.detail));
    window.addEventListener(EVENT, f);
    return () => window.removeEventListener(EVENT, f);
  }, []);
  return on;
}

/** True when scenes should stay still because the system asks for less motion. */
export function useReducedMotion() {
  const reduced = useSystemReducedMotion();
  const override = useMotionOverride();
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduced && !override);
    document.documentElement.classList.toggle('motion-allowed', override);
  }, [reduced, override]);
  return reduced && !override;
}
