// What each companion says when you click them. The first click in a visit is
// an introduction; later clicks cycle through a few short, in-character lines.
import { useCallback, useEffect, useRef, useState } from 'react';
import { feedback } from '../study/feedback';

export const GREETINGS = {
  // warm, encouraging explorer
  haru: [
    'Hello! I’m Haru. Ready to make today a little more productive?',
    'Hi again! One small step at a time. Shall we start?',
    'Good to see you! Let’s grow something good today.',
    'I packed snacks and a plan. Where shall we begin?',
  ],
  // calm, quietly upbeat thinker
  ren: [
    'Hey! I’m Ren. Let’s make some progress together!',
    'Back already? Nice. Let’s keep the streak going.',
    'One focused session, then a break. Deal?',
    'Quiet mind, clear notes. I’m ready when you are.',
  ],
  // gentle, soft-spoken bookworm
  yuki: [
    'Hello! I’m Yuki. I’m happy you’re here!',
    'Oh, hi! Take a slow breath. We can do this calmly.',
    'It’s nice and peaceful here. Want to study together?',
    'I saved you a cosy spot. Let’s read a little.',
  ],
  // bubbly, cheerful maker
  aiko: [
    'Hi there! I’m Aiko. Let’s have a lovely study session!',
    'Yay, you’re back! Let’s make today a happy one.',
    'Hehe, hi! Little goals, big smiles. Shall we begin?',
    'I’ve got my tools ready. Let’s build something great!',
  ],
};

// each companion's hello chime is tuned slightly differently
const PITCH = { haru: 1, ren: 0.9, yuki: 1.12, aiko: 1.06 };
const introduced = new Set();
const GAP_MS = 450; // after a bubble closes, ignore clicks this long

/**
 * Speech bubble plus wave for one character. `greet()` ignores repeat clicks
 * while a bubble is showing, so rapid clicking never restarts it.
 */
export function useGreeting(id, anim) {
  const [bubble, setBubble] = useState(null);
  const busyUntil = useRef(0);
  const count = useRef(0);
  const timers = useRef([]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current = []; }, []);

  const greet = useCallback(({ wave = true } = {}) => {
    const now = performance.now();
    if (now < busyUntil.current) return false;
    const lines = GREETINGS[id] || GREETINGS.haru;
    const first = !introduced.has(id);
    introduced.add(id);
    const text = first ? lines[0] : lines[1 + (count.current++ % (lines.length - 1))];
    const ms = 2400 + text.length * 26;
    busyUntil.current = now + ms + GAP_MS;
    timers.current.forEach(clearTimeout); timers.current = [];
    setBubble({ text, key: now });
    feedback('greet', { pitch: PITCH[id] || 1 });
    const a = anim.current;
    const before = a.expression === 'happy' ? 'smile' : a.expression;
    a.expression = 'happy';
    if (wave) { a.view = 'front'; a.pose = 'wave'; a.poseT = 0; a.lookTarget = [0, -0.05]; }
    timers.current.push(setTimeout(() => {
      if (a.pose === 'wave') { a.pose = 'idle'; a.lookTarget = null; }
      if (a.expression === 'happy') a.expression = before || 'smile';
    }, wave ? 1700 : 1500));
    timers.current.push(setTimeout(() => setBubble(null), ms));
    return true;
  }, [id, anim]);

  return { bubble, greet };
}
