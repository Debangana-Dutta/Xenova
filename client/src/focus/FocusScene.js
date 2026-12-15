import { useEffect, useRef, useState } from 'react';
import LivingScene from '../scenes/LivingScene';
import { FOCUS_SCENES } from './scenes';

// Raindrops on glass: still beads plus a few drops that slowly slide and leave a trail.
function GlassRain({ rect, still, on }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return undefined;
    const ctx = c.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0; let h = 0; let raf = 0; let last = 0;
    let beads = []; let sliders = [];
    const bead = () => ({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() ** 3 * 3.2 });
    const slider = () => ({ x: Math.random() * w, y: -10 - Math.random() * h * 0.5, r: 2.4 + Math.random() * 2.4, v: 10 + Math.random() * 26, trail: [] });
    const size = () => {
      const r = c.getBoundingClientRect(); w = r.width; h = r.height;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((w * h) / 2600);
      beads = Array.from({ length: n }, bead); sliders = Array.from({ length: Math.max(4, Math.round(n / 40)) }, slider);
    };
    const drop = (x, y, r) => {
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.35, 'rgba(220,232,240,0.28)'); g.addColorStop(0.85, 'rgba(30,40,50,0.22)'); g.addColorStop(1, 'rgba(30,40,50,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.12, 0, 0, 6.283); ctx.fill();
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      ctx.clearRect(0, 0, w, h);
      for (const b of beads) drop(b.x, b.y, b.r);
      for (let i = 0; i < sliders.length; i++) {
        const s = sliders[i];
        if (!still) { s.y += s.v * dt * (0.6 + 0.4 * Math.sin(now / 700 + i)); s.x += Math.sin(now / 900 + i) * 3 * dt; }
        s.trail.push([s.x, s.y]); if (s.trail.length > 60) s.trail.shift();
        ctx.strokeStyle = 'rgba(220,235,245,0.16)'; ctx.lineWidth = s.r * 0.9; ctx.lineCap = 'round'; ctx.beginPath();
        s.trail.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        drop(s.x, s.y, s.r);
        if (s.y > h + 10) sliders[i] = slider();
      }
      if (!still) raf = requestAnimationFrame(frame);
    };
    size(); raf = requestAnimationFrame(frame);
    const ro = new ResizeObserver(() => { size(); if (still) frame(performance.now()); });
    ro.observe(c);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [still]);
  return <canvas ref={ref} className="glass-rain" style={{ left: `${rect[0]}%`, top: `${rect[1]}%`, width: `${rect[2] - rect[0]}%`, height: `${rect[3] - rect[1]}%`, opacity: on ? 1 : 0 }} aria-hidden="true" />;
}

export default function FocusScene({ id, mode, still, toggles, curtains, density = 1 }) {
  const s = FOCUS_SCENES[id];
  const on = toggles[id] !== false;
  const [ripples, setRipples] = useState([]);
  const particles = [...(s.particles[mode] || []), ...(on && s.toggleParticles ? s.toggleParticles : [])];
  if (id === 'japanese' && !on) particles.splice(0, particles.length, ...particles.filter((p) => p.kind !== 'petals'));
  if (id === 'rain' && on) particles.push({ kind: 'rain', amount: 0.6 });
  const click = (e) => {
    if (!s.pond) return;
    const r = (e.currentTarget.querySelector('.ls-cover') || e.currentTarget).getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100; const y = ((e.clientY - r.top) / r.height) * 100;
    if (y > s.pond + 2 && y < 90) setRipples((list) => [...list.slice(-5), { x, y, k: Date.now() }]);
  };
  // `rays` carries the light of the scene: the lamp, the fire glow or the sunbeam.
  const rays = id === 'study' ? on : true;
  return (
    <LivingScene scene={s.art} mode={mode} still={still} focal={s.focal} particles={particles} density={density}
      rays={rays} raysMode={id === 'cabin' ? (on ? 'flicker' : 'dim') : 'breathe'}
      className={`absolute inset-0 focus-scene scene-${id} ${on ? 'feature-on' : 'feature-off'}`} onClick={click}
      extraLayers={(
        <>
          {s.glass && <GlassRain rect={s.window} still={still} on={on} />}
          {s.window && (
            <div className={`curtains ${curtains ? 'is-closed' : ''}`} aria-hidden="true"
              style={{ left: `${s.window[0] - 3}%`, top: `${s.window[1] - 2}%`, width: `${s.window[2] - s.window[0] + 6}%`, height: `${s.window[3] - s.window[1] + 4}%` }}>
              <i /><i />
            </div>
          )}
          {s.fire && on && <span className="hearth-fire" aria-hidden="true" style={{ left: `${s.fire[0]}%`, top: `${s.fire[1]}%` }}><i /><i /><i /><i /><i /><i /></span>}
          {s.fire && on && !still && <span className="hearth-embers" aria-hidden="true" style={{ left: `${s.fire[0]}%`, top: `${s.fire[1]}%` }}>{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</span>}
          {s.steam && <span className="mug-steam" aria-hidden="true" style={{ left: `${s.steam[0]}%`, top: `${s.steam[1]}%` }}><i /><i /><i /></span>}
          {s.moon && on && <span className="moon-glow" aria-hidden="true" style={{ left: `${s.moon[0]}%`, top: `${s.moon[1]}%` }} />}
          {s.moon && <span className="shooting-star" aria-hidden="true" />}
          {ripples.map((r) => <span key={r.k} className="pond-ripple" style={{ left: `${r.x}%`, top: `${r.y}%` }} aria-hidden="true" />)}
        </>
      )} />
  );
}
