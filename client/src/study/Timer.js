import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { productivityApi } from '../services/api';
import { useToast } from '../context/ToastContext';

const LENGTHS = { focus: 1500, short_break: 300, long_break: 900 };
const fresh = () => ({ mode: 'focus', lengths: LENGTHS, running: false, endAt: null, secondsLeft: LENGTHS.focus, startTime: null, id: null, subject: '', cycles: 0, queue: [] });
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const Ctx = createContext(null);
export const useTimer = () => useContext(Ctx);

function finish(s) {
  const session = { clientId: s.id, duration: s.lengths[s.mode] / 60, sessionType: s.mode, startTime: s.startTime, endTime: new Date(s.endAt).toISOString(), completed: true, subject: s.mode === 'focus' && s.subject ? s.subject : null };
  const cycles = s.cycles + (s.mode === 'focus' ? 1 : 0);
  const mode = s.mode !== 'focus' ? 'focus' : cycles % 4 === 0 ? 'long_break' : 'short_break';
  return { ...s, mode, cycles, running: false, endAt: null, startTime: null, id: null, secondsLeft: s.lengths[mode], queue: [...s.queue, session] };
}

export default function TimerProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const uid = user?._id || user?.id;
  const key = `xenova-timer-${uid}`;
  const [state, setState] = useState(null);
  const [savedCount, setSavedCount] = useState(0);
  const [, setTick] = useState(0);
  const sending = useRef(false);

  useEffect(() => {
    if (!uid) return setState(null);
    const read = (raw) => { try { const s = { ...fresh(), ...JSON.parse(raw) }; return s.running && !s.id ? { ...s, id: newId() } : s; } catch { return fresh(); } };
    setState(read(localStorage.getItem(key)));
    const sync = (e) => e.key === key && e.newValue && setState(read(e.newValue));
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [uid, key]);

  useEffect(() => {
    if (state) try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  }, [state, key]);

  useEffect(() => {
    if (!state?.running) return undefined;
    const check = () => {
      if (Date.now() >= state.endAt) { setState((s) => (s?.running ? finish(s) : s)); toast.success('Timer complete!'); clearInterval(id); }
      else setTick((n) => n + 1);
    };
    const id = setInterval(check, 500);
    return () => clearInterval(id);
  }, [state?.running, state?.endAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Unsaved sessions stay queued and are retried until the server accepts them.
  const next = state?.queue[0];
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!next || sending.current) return;
    sending.current = true;
    const drop = () => setState((s) => s && { ...s, queue: s.queue.filter((q) => q.clientId !== next.clientId) });
    productivityApi.createFocusSession(next)
      .then((r) => { if (r.data?.verified === false) toast.error(`${r.data.reason}. Saved without rewards.`); sending.current = false; drop(); setSavedCount((n) => n + 1); })
      .catch((e) => {
        sending.current = false;
        if (e.response?.status === 400) { toast.error('A session was rejected and not saved'); drop(); }
        else { toast.error('Couldn’t save your session. Retrying.'); setTimeout(() => setRetry((n) => n + 1), 15000); }
      });
  }, [next?.clientId, retry]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = state || fresh();
  const secondsLeft = t.running ? Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000)) : t.secondsLeft;
  const update = (fn) => setState((s) => s && { ...s, ...fn(s) });
  const stopped = { running: false, endAt: null, startTime: null, id: null };
  const value = {
    ...t, secondsLeft, savedCount,
    toggle: () => {
      if (!state) return;
      const id = state.id || newId();
      const action = state.running ? 'pause' : state.startTime ? 'resume' : 'start';
      // Offline is fine: the session is then saved without rewards.
      productivityApi.timerEvent({ clientId: id, action, minutes: state.lengths[state.mode] / 60 }).catch(() => {});
      update((s) => (s.running
      ? { running: false, endAt: null, secondsLeft: Math.max(1, Math.ceil((s.endAt - Date.now()) / 1000)) }
      : { running: true, endAt: Date.now() + s.secondsLeft * 1000, startTime: s.startTime || new Date().toISOString(), id: s.id || id }));
    },
    reset: () => update((s) => ({ ...stopped, secondsLeft: s.lengths[s.mode] })),
    switchMode: (mode) => update((s) => ({ ...stopped, mode, secondsLeft: s.lengths[mode] })),
    setLength: (seconds) => update((s) => ({ lengths: { ...s.lengths, [s.mode]: seconds }, secondsLeft: seconds })),
    setSubject: (subject) => update(() => ({ subject })),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
