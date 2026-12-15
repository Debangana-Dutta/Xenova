import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import Character, { createAnimState, seatedHeadDrop } from '../characters/Character';
import { DESIGNS, characterOrDefault } from '../characters/designs';
import { useGreeting } from '../characters/greetings';
import LivingScene from '../scenes/LivingScene';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------------------
 * Path planning on the ground plane.
 *
 * Obstacles are ellipses in world percent: { x, y, rx, ry } where (x, y) is
 * the centre of the object's footprint. A straight segment that passes
 * through an obstacle is bent around it via a point just outside the ellipse,
 * on the side the segment was already passing. Good enough for the sparse
 * props of a garden; it never produces a path through a footprint.
 * ------------------------------------------------------------------------- */
const MARGIN = 1.2; // detour radius, in multiples of the (inflated) ellipse radius
// clearance added to every footprint: about half a body width / a step deep
const CLEAR_X = 1.8; const CLEAR_Y = 0.9;

function pushOut(p, obstacles) {
  // move a point that lies inside a footprint to just outside it
  let q = { ...p };
  for (const o of obstacles) {
    const u = (q.x - o.x) / o.rx; const v = (q.y - o.y) / o.ry;
    const d = Math.hypot(u, v);
    if (d < 1.08) {
      const k = d < 1e-3 ? [0, 1] : [u / d, v / d]; // default: step in front of it
      q = { x: o.x + k[0] * o.rx * 1.12, y: o.y + k[1] * o.ry * 1.12 };
    }
  }
  return q;
}

function firstHit(a, b, obstacles) {
  let best = null;
  for (const o of obstacles) {
    // closest approach of the segment to the ellipse centre, in ellipse space
    const ax = (a.x - o.x) / o.rx; const ay = (a.y - o.y) / o.ry;
    const bx = (b.x - o.x) / o.rx; const by = (b.y - o.y) / o.ry;
    const dx = bx - ax; const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) continue;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
    const cx = ax + dx * t; const cy = ay + dy * t;
    const d = Math.hypot(cx, cy);
    if (d < 1 && t > 0.001 && t < 0.999 && (!best || t < best.t)) {
      // bend towards the side of the centre the segment already passes on
      let nx = cx; let ny = cy;
      if (d < 1e-3) { nx = -dy; ny = dx; }
      const n = Math.hypot(nx, ny);
      best = { t, o, p: { x: o.x + (nx / n) * MARGIN * o.rx, y: o.y + (ny / n) * MARGIN * o.ry } };
    }
  }
  return best;
}

export function planPath(a, b, obstacles, depth = 0) {
  if (!obstacles.length || depth > 4) return [b];
  const hit = firstHit(a, b, obstacles);
  if (!hit) return [b];
  const via = pushOut(hit.p, obstacles.filter((o) => o !== hit.o));
  return [...planPath(a, via, obstacles, depth + 1), ...planPath(via, b, obstacles, depth + 1)];
}

/**
 * A walkable, painted world. The character only moves when the user clicks,
 * taps or uses the arrow keys; it walks at a calm, even pace, turns to face
 * its direction, goes around objects, slows to a stop at the destination and
 * turns back towards the viewer.
 *
 * Coordinates are percentages of the world box (x: 0-100 left-right,
 * y: 0-100 top-bottom; y is the character's feet).
 */
const WorldStage = forwardRef(function WorldStage({
  scene, mode, still, characterId, start, constrain, onArrive, onIdle, onWaypoint, depth, heightPct, objects = [], obstacles = [],
  particles = [], onBackgroundClick, children, label, minWidth = 680, minSpeedPct = 0,
}, ref) {
  const anim = useRef(createAnimState());
  const pos = useRef({ ...start });
  const route = useRef(null); // { pts: [{x, y, tag}], slow }
  const busy = useRef(false);
  const token = useRef(0);
  const box = useRef(null);
  const scroller = useRef(null);
  const charEl = useRef(null);
  const anchor = useRef(null); // follows the character; carries its speech bubble above the scenery
  const boxSize = useRef({ w: 0, h: 0 });
  const arriveCb = useRef(null);
  const lastView = useRef('front');
  const obstaclesRef = useRef(obstacles);
  obstaclesRef.current = obstacles;
  const cbs = useRef({});
  cbs.current = { onIdle, onWaypoint };

  const place = useCallback(() => {
    const el = charEl.current?.el;
    if (!el) return;
    const p = pos.current;
    el.style.left = `${p.x}%`;
    el.style.top = `${p.y}%`;
    el.style.height = `${heightPct * depth(p.y)}%`;
    el.style.zIndex = String(Math.round(p.y * 10));
    const an = anchor.current;
    if (an) { an.style.left = el.style.left; an.style.top = el.style.top; an.style.height = el.style.height; }
  }, [depth, heightPct]);

  // Measure the world with a ResizeObserver. A layout effect is used on
  // purpose: its cleanup runs in the same commit that removes the element,
  // so the observer is gone before the browser reports the removed node's
  // final size. The callback also never touches a ref that may be null.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const read = (w, h) => { boxSize.current = { w, h }; place(); };
    const r = el.getBoundingClientRect();
    read(r.width, r.height);
    const ro = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry || !entry.target.isConnected) return;
      read(entry.contentRect.width, entry.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [place]);

  // A different companion only remounts the character, never the world, so
  // the position and any walk in progress are kept. Place it before paint.
  useLayoutEffect(() => { place(); }, [characterId, place]);

  // Centre the camera on the character once, when the world is wider than
  // the screen; after that the user can scroll freely while idle.
  useLayoutEffect(() => {
    const sc = scroller.current;
    if (sc && sc.scrollWidth > sc.clientWidth + 4) sc.scrollLeft = (pos.current.x / 100) * sc.scrollWidth - sc.clientWidth / 2;
  }, []);

  // movement loop
  useEffect(() => {
    let raf = 0; let last = performance.now(); let idleAt = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { w: W, h: H } = boxSize.current;
      if (!W || !H || !charEl.current) return;
      const a = anim.current;
      const r = route.current;
      anchor.current?.style.setProperty('--head-drop', seatedHeadDrop(a).toFixed(4));
      if (r && r.pts.length) {
        // getting up from a seat first: wait for the stand-up to finish
        if (r.startAt && now < r.startAt) { a.walking = false; return; }
        const p = pos.current;
        const g = r.pts[0];
        const finalLeg = r.pts.length === 1;
        const dx = ((g.x - p.x) / 100) * W; const dy = ((g.y - p.y) / 100) * H;
        const dist = Math.hypot(dx, dy);
        // body height at full scale: the pace is tied to it, with perspective
        // softened so walking into the distance does not crawl
        const hpx = (heightPct / 100) * H;
        const scale = 0.55 + 0.45 * depth(p.y);
        let speed = Math.max(0.5 * hpx * scale, (minSpeedPct / 100) * W) * (r.slow ? 0.8 : 1);
        // ease into the final stop instead of halting abruptly
        const remaining = finalLeg ? dist : dist + r.rest;
        const ease = 0.2 * hpx * scale;
        if (remaining < ease) speed *= Math.max(0.45, remaining / ease);
        a.stepRate = (2 * speed) / (0.62 * hpx * depth(p.y));
        // round corners: switch to the next waypoint a little before reaching it
        const corner = finalLeg ? 1.2 : Math.max(2, 0.12 * hpx);
        if (dist < corner) {
          const reached = r.pts.shift();
          if (reached.tag !== undefined) cbs.current.onWaypoint?.(reached.tag, { ...p });
          if (!r.pts.length) {
            if (finalLeg) { p.x = g.x; p.y = g.y; place(); }
            route.current = null;
            a.walking = false;
            idleAt = now + 380;
            const cb = arriveCb.current; arriveCb.current = null;
            cb?.(true);
          } else {
            r.rest = restOf(r.pts, W, H);
          }
          return;
        }
        // view from the walking direction, with hysteresis so a diagonal
        // walk does not flicker between side and front views
        const horiz = Math.abs(dx) >= (lastView.current === 'side' ? 0.45 : 0.75) * Math.abs(dy);
        // a locked view is for small positioning steps (backing onto a seat)
        const view = r.lockView || (horiz ? 'side' : dy > 0 ? 'front' : 'back');
        lastView.current = view;
        a.view = view;
        if (view === 'side' && !r.lockView) a.facing = dx < 0 ? -1 : 1;
        a.walking = true;
        a.turnTarget = 0;
        const stepLen = Math.min(dist, speed * dt * Math.min(1, a.wb + 0.35));
        p.x += (dx / dist) * stepLen * (100 / W);
        p.y += (dy / dist) * stepLen * (100 / H);
        place();
        // keep the walker in view when the world is wider than the screen
        const sc = scroller.current;
        if (sc && sc.scrollWidth > sc.clientWidth + 4) {
          const want = (p.x / 100) * sc.scrollWidth - sc.clientWidth / 2;
          sc.scrollLeft += (want - sc.scrollLeft) * Math.min(1, dt * 3);
        }
      } else if (idleAt && now > idleAt && !busy.current) {
        idleAt = 0;
        a.view = 'front'; lastView.current = 'front';
        a.turnTarget = 0;
        cbs.current.onIdle?.(pos.current);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [place, depth, heightPct, minSpeedPct]);

  /** Walk through a list of points ([x, y] or {x, y, tag}); resolves true on arrival, false if replaced. */
  const walkPath = useCallback((points, opts = {}) => {
    const obs = obstaclesRef.current.map((o) => ({ ...o, rx: o.rx + CLEAR_X, ry: o.ry + CLEAR_Y }));
    let from = { ...pos.current };
    const pts = [];
    const a = anim.current;
    // still seated (or just standing up): let the stand-up finish before stepping off
    const startAt = a.sitW > 0.12 ? performance.now() + 120 + 420 * a.sitW : 0;
    if (opts.direct) {
      // short, exact positioning steps (onto or off a seat): no path planning
      points.forEach((q) => { const raw = Array.isArray(q) ? { x: q[0], y: q[1] } : q; pts.push({ x: raw.x, y: raw.y, tag: raw.tag }); });
      const { w, h } = boxSize.current;
      route.current = { pts, slow: opts.slow, rest: restOf(pts, w || 1, h || 1), lockView: opts.lockView, startAt };
      if (arriveCb.current) arriveCb.current(false);
      return new Promise((resolve) => { arriveCb.current = resolve; });
    }
    // starting inside a footprint (e.g. sitting on the bench): step straight out first
    const out = pushOut(from, obs);
    if (out.x !== from.x || out.y !== from.y) { pts.push({ x: out.x, y: out.y }); from = out; }
    points.forEach((q, i) => {
      const raw = Array.isArray(q) ? { x: q[0], y: q[1] } : q;
      let t = constrain(raw.x, raw.y, from);
      t = pushOut(t, obs);
      const legs = planPath(from, t, obs).map((l, k, all) => (k === all.length - 1 ? l : { ...constrain(l.x, l.y, from) }));
      legs.forEach((l, k) => pts.push({ x: l.x, y: l.y, tag: k === legs.length - 1 ? (raw.tag ?? (i === points.length - 1 ? undefined : i)) : undefined }));
      from = t;
    });
    const { w, h } = boxSize.current;
    route.current = { pts, slow: opts.slow, rest: restOf(pts, w || 1, h || 1), lockView: opts.lockView, startAt };
    if (arriveCb.current) arriveCb.current(false);
    return new Promise((resolve) => { arriveCb.current = resolve; });
  }, [constrain]);
  const walkTo = useCallback((x, y, opts) => walkPath([[x, y]], opts), [walkPath]);

  const { bubble, greet } = useGreeting(characterId, anim);
  const sayHello = () => {
    const a = anim.current;
    const seated = a.pose === 'sit' || a.sitW > 0.3;
    if (seated || busy.current) { greet({ wave: false }); return; } // never interrupt a rest or an activity
    if (route.current) { route.current = null; a.walking = false; arriveCb.current?.(false); arriveCb.current = null; }
    lastView.current = 'front';
    greet({ wave: true });
  };
  const charName = DESIGNS[characterOrDefault(characterId)].name;

  const api = {
    get pos() { return { ...pos.current }; },
    anim,
    walkTo,
    walkPath,
    async act(steps) {
      // a choreographed interaction; a new click cancels it
      const my = ++token.current;
      busy.current = true;
      try {
        for (const s of steps) {
          if (my !== token.current) return false;
          if (s.walk) {
            const ok = Array.isArray(s.walk[0]) || typeof s.walk[0] === 'object' ? await walkPath(s.walk, s) : await walkTo(s.walk[0], s.walk[1], s);
            if (!ok || my !== token.current) return false;
          }
          if (s.face) { anim.current.view = s.face === 'front' ? 'front' : 'side'; lastView.current = anim.current.view; if (s.face !== 'front') anim.current.facing = s.face === 'left' ? -1 : 1; }
          if (s.look !== undefined) anim.current.lookTarget = s.look;
          if (s.expr) anim.current.expression = s.expr;
          if (s.pose) { anim.current.pose = s.pose; anim.current.poseT = 0; }
          if (s.say) s.say();
          if (s.wait) await wait(s.wait);
        }
        return true;
      } finally {
        if (my === token.current) {
          busy.current = false;
          Object.assign(anim.current, { pose: 'idle', lookTarget: null, expression: 'smile' });
          await wait(250);
          if (my === token.current && !route.current) { anim.current.view = 'front'; lastView.current = 'front'; }
        }
      }
    },
    cancel() { token.current++; busy.current = false; Object.assign(anim.current, { pose: 'idle', lookTarget: null, expression: 'smile' }); },
  };
  useImperativeHandle(ref, () => api);

  // Never leave a pending walk promise behind when the world goes away.
  useEffect(() => () => { token.current++; route.current = null; arriveCb.current?.(false); arriveCb.current = null; }, []);

  const clickGround = (e) => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    api.cancel();
    if (onBackgroundClick?.(x, y, api) === false) return;
    walkTo(x, y).then((ok) => ok && onArrive?.(pos.current));
  };
  const keys = (e) => {
    const step = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
    if (!step || e.target !== e.currentTarget) return;
    e.preventDefault();
    api.cancel();
    walkTo(pos.current.x + step[0], pos.current.y + step[1]).then((ok) => ok && onArrive?.(pos.current));
  };

  return (
    <div ref={scroller} className="world-scroller">
      <div ref={box} className="world-box" data-feedback="off" style={{ minWidth }} tabIndex={0} role="application" onKeyDown={keys}
        aria-label={`${label}. Click or tap the ground to walk there, or use the arrow keys.`}>
        <LivingScene scene={scene} mode={mode} still={still} focal={[50, 50]} particles={particles} className="absolute inset-0" onClick={clickGround} />
        {objects.map((o) => o.render(api))}
        <Character key={characterId} ref={charEl} id={characterId} anim={anim} still={false} label="Your character"
          onActivate={sayHello} activateLabel={`${charName}, your companion. Press to say hello.`} />
        <div ref={anchor} className="xchar-anchor">
          {bubble && <p key={bubble.key} className={`xchar-bubble is-${pos.current.x < 14 ? 'left' : pos.current.x > 86 ? 'right' : 'center'}`} role="status">{bubble.text}</p>}
        </div>
        {children}
      </div>
    </div>
  );
});

// pixel length of a list of waypoints (used to ease into the final stop)
function restOf(pts, W, H) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(((pts[i].x - pts[i - 1].x) / 100) * W, ((pts[i].y - pts[i - 1].y) / 100) * H);
  return s;
}

export default WorldStage;
