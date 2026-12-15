// Gentle interaction feedback: tiny synthesised sounds and, on phones and
// tablets that support it, a light vibration.
//
// Rules this module keeps:
//  - Sound plays only when the user has allowed sound AND "Gentle interaction
//    sounds" is on AND nothing is muted (engine.allowEffects).
//  - One voice at a time: a new sound softly cuts the previous one, and taps
//    closer together than THROTTLE_MS are dropped, so rapid clicking never
//    stacks up into noise.
//  - Haptics use navigator.vibrate only where a touch screen is the primary
//    pointer. Desktop browsers may expose vibrate() but have no motor, so we
//    never treat them as supported.
//  - Sounds are generated once per audio context (no files to download).
import { engine } from './audio';

const THROTTLE_MS = 70;
const LEVEL = 0.45; // overall loudness inside the effects bus

// One note: a sine "pluck" with an optional bell-like overtone.
function note(data, sr, { at = 0, f0, f1 = f0, glide = 0.04, tau = 0.03, amp = 0.5, over = 0.18, overRatio = 2.76 }) {
  const start = Math.floor(at * sr);
  const len = Math.min(data.length - start, Math.floor((tau * 7 + 0.01) * sr));
  let phase = 0; let phase2 = 0;
  for (let i = 0; i < len; i += 1) {
    const t = i / sr;
    const f = f1 + (f0 - f1) * Math.exp(-t / Math.max(glide, 1e-3));
    phase += (2 * Math.PI * f) / sr; phase2 += (2 * Math.PI * f * overRatio) / sr;
    const attack = Math.min(1, t / 0.003);
    const env = attack * Math.exp(-t / tau);
    data[start + i] += amp * env * (Math.sin(phase) + over * Math.exp(-t / (tau * 0.45)) * Math.sin(phase2));
  }
}

const RECIPES = {
  // a soft wooden tap for ordinary buttons and links
  tap: { dur: 0.12, notes: [{ f0: 640, f1: 430, glide: 0.018, tau: 0.016, amp: 0.55, over: 0.22 }] },
  // a lighter tick for tabs, radio options and selects
  select: { dur: 0.1, notes: [{ f0: 930, f1: 800, glide: 0.02, tau: 0.012, amp: 0.38, over: 0.12 }] },
  // two rising / falling notes for switches
  on: { dur: 0.24, notes: [{ f0: 587, tau: 0.026, amp: 0.4 }, { at: 0.055, f0: 784, tau: 0.034, amp: 0.4 }] },
  off: { dur: 0.24, notes: [{ f0: 698, tau: 0.026, amp: 0.36 }, { at: 0.055, f0: 523, tau: 0.03, amp: 0.36 }] },
  // panels and menus opening
  open: { dur: 0.22, notes: [{ f0: 520, f1: 700, glide: 0.05, tau: 0.04, amp: 0.36, over: 0.1 }] },
  // something was saved
  confirm: { dur: 0.8, notes: [{ f0: 784, tau: 0.1, amp: 0.28, over: 0.22, overRatio: 2 }, { at: 0.075, f0: 1047, tau: 0.13, amp: 0.26, over: 0.2, overRatio: 2 }] },
  // a character says hello
  greet: { dur: 0.6, notes: [{ f0: 659, tau: 0.04, amp: 0.3, over: 0.25, overRatio: 2 }, { at: 0.075, f0: 831, tau: 0.04, amp: 0.3, over: 0.25, overRatio: 2 }, { at: 0.15, f0: 988, tau: 0.07, amp: 0.3, over: 0.25, overRatio: 2 }] },
};

const HAPTICS = { tap: 6, select: 5, on: 10, off: 8, open: 8, confirm: [10, 50, 14], greet: [8, 40, 8] };
const PRIORITY = { tap: 0, select: 0, on: 1, off: 1, open: 0, confirm: 2, greet: 2 };

let cache = { ctx: null, buffers: {} };
let voice = null;
let lastAt = 0;
let lastPriority = 0;

export const feedbackState = { haptics: true };

export function hapticsSupported() {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
      && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  } catch { return false; }
}

function buffer(ctx, kind) {
  if (cache.ctx !== ctx) cache = { ctx, buffers: {} };
  if (!cache.buffers[kind]) {
    const r = RECIPES[kind];
    const sr = ctx.sampleRate;
    const buf = ctx.createBuffer(1, Math.ceil(r.dur * sr), sr);
    const data = buf.getChannelData(0);
    for (const n of r.notes) note(data, sr, n);
    // tiny fade-out so the tail never clicks
    const fade = Math.floor(0.008 * sr);
    for (let i = 0; i < fade; i += 1) data[data.length - 1 - i] *= i / fade;
    cache.buffers[kind] = buf;
  }
  return cache.buffers[kind];
}

/**
 * Play one feedback cue. `pitch` slightly retunes it (characters use this so
 * each companion's hello sounds a little different).
 */
export function feedback(kind, { pitch = 1 } = {}) {
  if (!RECIPES[kind]) return { sound: false, haptic: false };
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const p = PRIORITY[kind] ?? 0;
  if (now - lastAt < THROTTLE_MS && p <= lastPriority) return { sound: false, haptic: false, throttled: true };
  lastAt = now; lastPriority = p;

  let sound = false;
  if (engine.allowEffects) {
    const ctx = engine.ensure();
    if (ctx) {
      try {
        const t = ctx.currentTime;
        if (voice) {
          voice.gain.gain.cancelScheduledValues(t);
          voice.gain.gain.setTargetAtTime(0, t, 0.006);
          voice.src.stop(t + 0.03);
        }
        const src = ctx.createBufferSource();
        src.buffer = buffer(ctx, kind);
        src.playbackRate.value = pitch;
        const gain = ctx.createGain();
        gain.gain.value = LEVEL;
        src.connect(gain).connect(engine.bus.sfx);
        src.start(t + 0.002);
        const v = { src, gain };
        src.onended = () => { if (voice === v) voice = null; };
        voice = v;
        sound = true;
      } catch { sound = false; }
    }
  }

  let haptic = false;
  if (feedbackState.haptics && hapticsSupported()) {
    try { haptic = navigator.vibrate(HAPTICS[kind]) === true; } catch { haptic = false; }
  }

  try { window.dispatchEvent(new CustomEvent('xenova:feedback', { detail: { kind, sound, haptic } })); } catch { /* old browsers */ }
  return { sound, haptic };
}

// ---------------------------------------------------------------------------
// One listener for the whole app, so every button, tab and switch responds the
// same way without each component having to remember to call feedback().
const INTERACTIVE = 'button, a[href], [role="button"], [role="tab"], [role="radio"], [role="switch"], [role="option"], [role="menuitem"], summary, input[type="checkbox"], input[type="radio"]';

export function kindFor(el) {
  const role = el.getAttribute('role');
  const type = el.tagName === 'INPUT' ? el.type : '';
  if (type === 'checkbox' || role === 'switch') return el.checked ?? el.getAttribute('aria-checked') !== 'true' ? 'on' : 'off';
  if (type === 'radio' || role === 'tab' || role === 'radio' || role === 'option' || role === 'menuitem') return 'select';
  // capture phase: the click handler hasn't run yet, so aria-* still holds the old state
  if (el.hasAttribute('aria-pressed')) return el.getAttribute('aria-pressed') === 'true' ? 'off' : 'on';
  if (el.hasAttribute('aria-expanded')) return el.getAttribute('aria-expanded') === 'true' ? 'tap' : 'open';
  return 'tap';
}

export function installFeedback(root = document) {
  const onClick = (e) => {
    if (!(e.target instanceof Element)) return;
    const el = e.target.closest(INTERACTIVE);
    if (!el || el.closest('[data-feedback="off"]')) return;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    feedback(kindFor(el));
  };
  // dropdowns: a light tick once a new option is chosen
  const onChange = (e) => {
    const el = e.target;
    if (el instanceof HTMLSelectElement && !el.closest('[data-feedback="off"]')) feedback('select');
  };
  root.addEventListener('click', onClick, true);
  root.addEventListener('change', onChange, true);
  return () => { root.removeEventListener('click', onClick, true); root.removeEventListener('change', onChange, true); };
}
