// Lightweight canvas particles for living scenes. One canvas per scene, capped
// device pixel ratio, paused when the tab is hidden or motion is paused.

const rand = (a, b) => a + Math.random() * (b - a);

const KINDS = {
  // golden pollen drifting through sunlight
  pollen: { per: 26, make: (w, h) => ({ x: rand(0, w), y: rand(h * 0.2, h), r: rand(0.8, 2.2), vx: rand(-4, 7), vy: rand(-5, 2), p: rand(0, 6.28), a: rand(0.25, 0.7) }),
    step: (o, dt, w, h, t) => { o.x += (o.vx + Math.sin(t * 0.4 + o.p) * 6) * dt; o.y += (o.vy + Math.cos(t * 0.3 + o.p) * 4) * dt; },
    draw: (c, o, t) => { c.globalAlpha = o.a * (0.6 + 0.4 * Math.sin(t * 1.3 + o.p)); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 6.28); c.fill(); } },
  // fireflies: slow wandering, soft pulsing glow
  fireflies: { per: 22, make: (w, h) => ({ x: rand(0, w), y: rand(h * 0.45, h * 0.95), r: rand(1.4, 2.6), vx: rand(-6, 6), vy: rand(-4, 4), p: rand(0, 6.28) }),
    step: (o, dt, w, h, t) => { o.vx += rand(-8, 8) * dt; o.vy += rand(-8, 8) * dt; o.vx *= 0.99; o.vy *= 0.99; o.x += o.vx * dt; o.y += o.vy * dt; },
    draw: (c, o, t) => { const k = Math.max(0, Math.sin(t * 0.9 + o.p)); c.globalAlpha = 0.1 + 0.7 * k * k; const g = c.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r * 4.2); g.addColorStop(0, 'rgba(255,241,170,0.95)'); g.addColorStop(0.22, 'rgba(255,226,130,0.38)'); g.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = g; c.beginPath(); c.arc(o.x, o.y, o.r * 4.2, 0, 6.28); c.fill(); } },
  // cherry blossom petals
  petals: { per: 30, make: (w, h, init) => ({ x: rand(-w * 0.1, w), y: init ? rand(-h, h) : rand(-60, -10), s: rand(4, 9), vx: rand(10, 30), vy: rand(16, 34), rot: rand(0, 6.28), vr: rand(-1.6, 1.6), p: rand(0, 6.28), a: rand(0.65, 0.95) }),
    step: (o, dt, w, h, t) => { o.x += (o.vx + Math.sin(t * 0.8 + o.p) * 18) * dt; o.y += o.vy * dt; o.rot += o.vr * dt; },
    draw: (c, o, t) => { c.globalAlpha = o.a; c.save(); c.translate(o.x, o.y); c.rotate(o.rot); c.scale(1, 0.55 + 0.45 * Math.sin(t * 2 + o.p)); c.fillStyle = '#f8c6d4'; c.beginPath(); c.ellipse(0, 0, o.s, o.s * 0.62, 0, 0, 6.28); c.fill(); c.fillStyle = '#fde4ec'; c.beginPath(); c.ellipse(-o.s * 0.2, -o.s * 0.1, o.s * 0.45, o.s * 0.25, 0, 0, 6.28); c.fill(); c.restore(); } },
  // drifting leaves
  leaves: { per: 10, make: (w, h, init) => ({ x: rand(-w * 0.1, w), y: init ? rand(-h, h) : rand(-60, -10), s: rand(5, 9), vx: rand(8, 26), vy: rand(14, 26), rot: rand(0, 6.28), vr: rand(-1.2, 1.2), p: rand(0, 6.28), col: ['#8bab5e', '#c9a14e', '#a7b86a', '#d58a4a'][Math.floor(rand(0, 4))] }),
    step: (o, dt, w, h, t) => { o.x += (o.vx + Math.sin(t * 0.7 + o.p) * 22) * dt; o.y += o.vy * dt; o.rot += o.vr * dt; },
    draw: (c, o) => { c.globalAlpha = 0.75; c.save(); c.translate(o.x, o.y); c.rotate(o.rot); c.fillStyle = o.col; c.beginPath(); c.moveTo(-o.s, 0); c.quadraticCurveTo(0, -o.s * 0.7, o.s, 0); c.quadraticCurveTo(0, o.s * 0.7, -o.s, 0); c.fill(); c.restore(); } },
  // gentle snowfall
  snow: { per: 70, make: (w, h, init) => ({ x: rand(0, w), y: init ? rand(-h, h) : rand(-20, -4), r: rand(0.8, 2.6), vy: rand(14, 34), p: rand(0, 6.28) }),
    step: (o, dt, w, h, t) => { o.y += o.vy * dt; o.x += Math.sin(t * 0.6 + o.p) * 10 * dt + 4 * dt; },
    draw: (c, o) => { c.globalAlpha = 0.45 + o.r * 0.18; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 6.28); c.fill(); } },
  // dust motes in an indoor light beam
  dust: { per: 24, make: (w, h) => ({ x: rand(w * 0.15, w * 0.85), y: rand(h * 0.1, h * 0.8), r: rand(0.6, 1.6), vx: rand(-3, 3), vy: rand(-3, 2), p: rand(0, 6.28) }),
    step: (o, dt, w, h, t) => { o.x += (o.vx + Math.sin(t * 0.3 + o.p) * 3) * dt; o.y += (o.vy + Math.cos(t * 0.25 + o.p) * 2) * dt; },
    draw: (c, o, t) => { c.globalAlpha = 0.25 + 0.3 * Math.sin(t + o.p) ** 2; c.fillStyle = '#ffe9c2'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 6.28); c.fill(); } },
  // rain streaks seen through glass or outdoors
  rain: { per: 90, make: (w, h, init) => ({ x: rand(-w * 0.1, w * 1.1), y: init ? rand(-h, h) : rand(-h * 0.2, 0), l: rand(10, 22), v: rand(520, 760), a: rand(0.12, 0.3) }),
    step: (o, dt) => { o.y += o.v * dt; o.x -= o.v * 0.12 * dt; },
    draw: (c, o) => { c.globalAlpha = o.a; c.strokeStyle = '#dfeaf2'; c.lineWidth = 1; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + o.l * 0.12, o.y - o.l); c.stroke(); } },
  // twinkling highlight stars (the sky art already has the star field)
  twinkle: { per: 26, make: (w, h) => ({ x: rand(0, w), y: rand(0, h * 0.5), r: rand(0.6, 1.5), p: rand(0, 6.28), f: rand(0.4, 1.3) }),
    step: () => {},
    draw: (c, o, t) => { const k = 0.5 + 0.5 * Math.sin(t * o.f + o.p); c.globalAlpha = 0.15 + 0.75 * k * k; c.fillStyle = '#f4f6ff'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 6.28); c.fill(); } },
  // sun or moon glints on water (region set by `band`)
  glints: { per: 46, make: (w, h, init, band) => ({ x: rand(band.x0 * w, band.x1 * w), y: rand(band.y0 * h, band.y1 * h), l: rand(4, 14), p: rand(0, 6.28), f: rand(1.5, 3.5) }),
    step: () => {},
    draw: (c, o, t) => { const k = Math.max(0, Math.sin(t * o.f + o.p)); c.globalAlpha = k * k * 0.85; c.fillStyle = '#fffaf0'; c.fillRect(o.x - o.l / 2, o.y, o.l, 1.4); } },
};

export function startParticles(canvas, specs, { still = false, density = 1 } = {}) {
  const ctx = canvas.getContext('2d');
  let w = 0; let h = 0; let raf = 0; let last = 0; let running = false;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let pools = [];
  const size = () => {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const area = (w * h) / (1440 * 900);
    pools = specs.map((s) => {
      const k = KINDS[s.kind];
      const n = Math.round(k.per * (s.amount ?? 1) * density * Math.min(1.6, Math.max(0.35, area)));
      return { k, s, items: Array.from({ length: n }, () => k.make(w, h, true, s.band || { x0: 0, x1: 1, y0: 0.55, y1: 1 })) };
    });
  };
  const frame = (now) => {
    const t = now / 1000;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    for (const pool of pools) {
      const { k, s } = pool;
      for (let i = 0; i < pool.items.length; i++) {
        const o = pool.items[i];
        k.step(o, dt, w, h, t);
        if (o.y > h + 30 || o.x > w + 60 || o.x < -80 || o.y < -h * 1.2) pool.items[i] = k.make(w, h, false, s.band || { x0: 0, x1: 1, y0: 0.55, y1: 1 });
        k.draw(ctx, o, t);
      }
    }
    ctx.globalAlpha = 1;
    if (running) raf = requestAnimationFrame(frame);
  };
  const play = () => { if (running || still) return; running = true; last = 0; raf = requestAnimationFrame(frame); };
  const pause = () => { running = false; cancelAnimationFrame(raf); };
  size();
  if (still) frame(performance.now()); else play();
  const ro = new ResizeObserver(() => { size(); if (!running) frame(performance.now()); });
  ro.observe(canvas);
  const vis = () => (document.hidden ? pause() : play());
  document.addEventListener('visibilitychange', vis);
  return () => { pause(); ro.disconnect(); document.removeEventListener('visibilitychange', vis); };
}
