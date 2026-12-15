import React, { forwardRef, useEffect, useId, useImperativeHandle, useRef } from 'react';
import { RigView } from './Rig';
import { characterOrDefault } from './designs';

// Pivots (viewBox units) for every animated part, per view.
const PIV = {
  front: { legL: [90, 202], legLShin: [90, 262], legLFoot: [90, 300], legR: [110, 202], legRShin: [110, 262], legRFoot: [110, 300],
    armL: [74, 132], armLFore: [68, 178], armR: [126, 132], armRFore: [132, 178], head: [100, 118], hairFront: [100, 40],
    hairBack: [100, 60], cape: [100, 126], hem: [100, 180], body: [100, 330] },
  back: { legL: [90, 202], legLShin: [90, 262], legLFoot: [90, 300], legR: [110, 202], legRShin: [110, 262], legRFoot: [110, 300],
    armL: [126, 132], armLFore: [132, 178], armR: [74, 132], armRFore: [68, 178], head: [100, 118], hairFront: [100, 40],
    hairBack: [100, 60], cape: [100, 126], hem: [100, 180], body: [100, 330] },
  side: { legL: [100, 202], legLShin: [100, 262], legLFoot: [100, 300], legR: [100, 202], legRShin: [100, 262], legRFoot: [100, 300],
    armL: [100, 132], armLFore: [100, 178], armR: [100, 132], armRFore: [100, 178], head: [100, 118], hairFront: [96, 40],
    hairBack: [96, 70], cape: [100, 126], hem: [100, 180], body: [100, 330] },
};
const CAN = { front: [132, 216], back: [132, 216], side: [100, 216] };

const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const rnd = (a, b) => a + Math.random() * (b - a);
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (x) => x * x * (3 - 2 * x);
// Seated, facing us: thighs point at the viewer, so they foreshorten to this
// fraction of their length; the body lowers by exactly what the legs lose,
// which keeps the feet planted on the ground.
const SIT_THIGH = 0.25;
const SIT_DROP_FRONT = 59 * (1 - SIT_THIGH);
const SIT_DROP_SIDE = 48;
/** How far (fraction of the character's height) the head has dropped from sitting. */
export const seatedHeadDrop = (a) => (SIT_DROP_FRONT * smooth(Math.min(1, Math.max(0, a.sitW || 0)))) / 340;

export function createAnimState() {
  return {
    view: 'front', facing: 1, walking: false, speed: 0, wb: 0, phase: 0, stepRate: 1.8,
    pose: 'idle', pb: 0, poseT: 0, expression: 'smile',
    lookTarget: null, lx: 0, ly: 0, saccadeAt: 0, sx: 0, sy: 0,
    turn: 0, turnTarget: 0, tilt: 0, tiltTarget: 0,
    // each companion blinks on its own rhythm, starting at a random moment
    blinkAt: -1, blink: 0, blinkT: -1, double: false, blinkPace: rnd(0.85, 1.2),
    sitW: 0, waveW: 0,
    hair: 0, hairV: 0, cape: 0, capeV: 0, hem: 0, hemV: 0,
    viewShown: 'front', switchT: 1, hop: 0, facingShown: 1, flipT: 0,
  };
}

function spring(s, key, target, dt, k = 38, damp = 6.5) {
  const v = `${key}V`;
  s[v] += ((target - s[key]) * k - s[v] * damp) * dt;
  s[key] += s[v] * dt;
}

/**
 * Animated character. The parent owns `anim` (from createAnimState) and
 * mutates it (view, facing, walking, pose, expression, lookTarget...).
 */
const Character = forwardRef(function Character({ id, anim, still = false, className = '', style, label, onActivate, activateLabel, bubble, bubbleAlign = 'center' }, ref) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const parts = useRef(new Map());
  const box = useRef(null);
  const views = useRef({});
  const cid = characterOrDefault(id);
  const reg = (name) => (el) => { if (el) parts.current.set(name, el); else parts.current.delete(name); };
  useImperativeHandle(ref, () => ({ el: box.current }));

  useEffect(() => {
    let raf = 0; let last = performance.now();
    const set = (view, name, tf) => { const el = parts.current.get(`${view}:${name}`); if (el) el.setAttribute('transform', tf); };
    const rot = (view, name, a, extra = '') => { const p = PIV[view][name]; set(view, name, `${extra}rotate(${a.toFixed(2)} ${p[0]} ${p[1]})`); };
    const op = (view, name, v) => { const el = parts.current.get(`${view}:${name}`); if (el) el.setAttribute('opacity', v); };
    const frame = (now) => {
      const s = anim.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      s.poseT += dt;
      s.wb = approach(s.wb, s.walking ? 1 : 0, 9, dt);
      if (s.walking) s.phase += dt * Math.PI * s.stepRate;
      else s.phase = approach(s.phase, Math.round(s.phase / Math.PI) * Math.PI, 8, dt);
      s.pb = approach(s.pb, s.pose === 'idle' ? 0 : 1, 7, dt);
      // sitting down / standing up and waving blend in and out on their own,
      // so the body eases back instead of snapping when the pose ends
      s.sitW = approach(s.sitW, s.pose === 'sit' ? 1 : 0, 4.2, dt);
      s.waveW = approach(s.waveW, s.pose === 'wave' ? 1 : 0, 8, dt);
      const ss = smooth(Math.min(1, Math.max(0, s.sitW)));
      const ww = smooth(Math.min(1, Math.max(0, s.waveW)));
      // view switching with a short turning squash
      // turning round while walking sideways passes briefly through the
      // front view instead of mirroring the drawing in place
      if (s.facing !== s.facingShown) {
        if (s.view === 'side' && s.viewShown === 'side') { s.flipT = 0.15; s.switchT = 0; }
        s.facingShown = s.facing;
      }
      if (s.flipT > 0) s.flipT -= dt;
      const shown = s.flipT > 0 ? 'front' : s.view;
      if (shown !== s.viewShown) { s.viewShown = shown; if (s.flipT <= 0) s.switchT = 0; }
      s.switchT = Math.min(1, s.switchT + dt / 0.22);
      const squash = 1 - 0.14 * Math.sin(Math.PI * s.switchT);
      for (const v of ['front', 'side', 'back']) {
        const el = views.current[v];
        if (el) {
          const on = v === s.viewShown;
          el.style.opacity = on ? '1' : '0';
          // only the drawing you can see responds to clicks
          if (el.classList.contains('is-shown') !== on) el.classList.toggle('is-shown', on);
        }
      }
      if (box.current) box.current.style.setProperty('--squash', squash.toFixed(3));
      if (views.current.side) views.current.side.style.transform = `scaleX(${s.facingShown})`;

      // gaze: explicit target, otherwise small idle saccades
      if (t > s.saccadeAt) { s.sx = rnd(-0.5, 0.5); s.sy = rnd(-0.25, 0.3); s.saccadeAt = t + rnd(1.2, 3.8); }
      const gx = s.lookTarget ? s.lookTarget[0] : s.sx;
      const gy = s.lookTarget ? s.lookTarget[1] : s.sy;
      s.lx = approach(s.lx, gx, 14, dt); s.ly = approach(s.ly, gy, 14, dt);
      s.turn = approach(s.turn, s.turnTarget, 4, dt);
      s.tilt = approach(s.tilt, s.tiltTarget, 5, dt);
      // blinking: quick close, brief hold, slower soft opening; now and then
      // a double blink. Intervals are random per character, so companions
      // never blink in step with each other.
      if (s.blinkAt < 0) s.blinkAt = t + rnd(0.6, 4.2);
      if (s.blinkT < 0 && t > s.blinkAt) {
        s.blinkT = 0;
        // the second half of a double blink never starts another double
        if (s.secondOfDouble) { s.secondOfDouble = false; s.double = false; } else s.double = Math.random() < 0.16;
      }
      if (s.blinkT >= 0) {
        s.blinkT += dt;
        const k = s.blinkT / 0.2;
        s.blink = k < 0.36 ? (k / 0.36) ** 2 : k < 0.48 ? 1 : Math.max(0, (1 - (k - 0.48) / 0.52) ** 3);
        if (k >= 1) {
          s.blink = 0; s.blinkT = -1;
          if (s.double) { s.double = false; s.secondOfDouble = true; s.blinkAt = t + 0.14; } else s.blinkAt = t + rnd(2.4, 6.4) * s.blinkPace;
        }
      }
      const wb = s.wb; const ph = s.phase;
      const breath = Math.sin(t * (s.pose === 'rest' ? 1.1 : 1.7));
      const v = s.viewShown;
      // secondary motion targets
      const walkSway = Math.sin(ph * 2) * wb;
      spring(s, 'hair', (v === 'side' ? 5 * wb : 0) + walkSway * 2.2 + Math.sin(t * 0.9) * 0.8, dt, 30, 5);
      spring(s, 'cape', (v === 'side' ? 9 * wb : 0) + Math.sin(ph * 2 + 0.8) * 3 * wb + Math.sin(t * 0.7) * 0.6, dt, 26, 4.5);
      spring(s, 'hem', Math.sin(ph * 2 + 0.4) * 2.4 * wb + Math.sin(t * 1.1) * 0.3, dt, 40, 6);
      s.hop = approach(s.hop, s.pose === 'cheer' ? Math.max(0, Math.sin(s.poseT * 7)) * 10 : 0, 16, dt);
      const pose = s.pose; const pb = s.pb;

      // ---- body
      const bob = -2.2 * wb * (0.5 + 0.5 * Math.cos(ph * 2)) - breath * 0.5 * (1 - wb) - s.hop + (v === 'side' ? SIT_DROP_SIDE : SIT_DROP_FRONT) * ss;
      const lean = v === 'side' ? 2.5 * wb + (pose === 'water' ? 4 * pb : 0) : Math.sin(ph) * 1.2 * wb;
      const shiftX = v === 'side' ? 0 : Math.sin(ph) * 1.4 * wb;
      set(v, 'body', `translate(${shiftX.toFixed(2)} ${bob.toFixed(2)}) rotate(${lean.toFixed(2)} 100 330)`);
      // lets a speech bubble sit just above the head, even when seated
      if (box.current) box.current.style.setProperty('--head-drop', (bob / 340).toFixed(4));

      // ---- legs
      if (v === 'side') {
        const A = 24;
        let l = A * Math.sin(ph) * wb; let r = -l;
        let ls = Math.max(0, Math.sin(ph - 1.1)) * 34 * wb + 3 * wb; let rs = Math.max(0, Math.sin(ph + Math.PI - 1.1)) * 34 * wb + 3 * wb;
        // seated in profile: thighs forward along the seat, shins hanging down
        l = mix(l, 80, ss); r = mix(r, 76, ss); ls = mix(ls, 82, ss); rs = mix(rs, 78, ss);
        rot(v, 'legL', -l); rot(v, 'legR', -r); rot(v, 'legLShin', ls); rot(v, 'legRShin', rs);
        rot(v, 'legLFoot', (l - ls) * 0.35); rot(v, 'legRFoot', (r - rs) * 0.35);
      } else {
        const up = (k) => Math.max(0, Math.sin(ph + k)) * wb;
        // seated: thigh squashed towards the hip, shin un-squashed about the
        // knee so it keeps its true length, knee caps faded in
        const k = 1 - (1 - SIT_THIGH) * ss;
        const thigh = (x) => (ss > 0.001 ? ` translate(${x} 202) scale(1 ${k.toFixed(4)}) translate(${-x} -202)` : '');
        const shin = (x) => (ss > 0.001 ? ` translate(${x} 261) scale(1 ${(1 / k).toFixed(4)}) translate(${-x} -261)` : '');
        set(v, 'legL', `translate(0 ${(-5 * up(0)).toFixed(2)})${thigh(90)}`);
        set(v, 'legR', `translate(0 ${(-5 * up(Math.PI)).toFixed(2)})${thigh(110)}`);
        set(v, 'legLShin', `translate(0 ${(-2 * up(0)).toFixed(2)})${shin(90)}`);
        set(v, 'legRShin', `translate(0 ${(-2 * up(Math.PI)).toFixed(2)})${shin(110)}`);
        const knee = v === 'front' ? Math.min(1, ss * 1.6).toFixed(3) : '0';
        op(v, 'legLKnee', knee); op(v, 'legRKnee', knee);
        // skirt / tunic hem folds over the lap
        set(v, 'lap', ss > 0.001 ? `translate(0 200) scale(1 ${(1 - 0.5 * ss).toFixed(4)}) translate(0 -200)` : '');
      }

      // ---- arms
      let aL; let aR; let fL; let fR;
      if (v === 'side') {
        aL = -20 * Math.sin(ph) * wb + breath * 0.8 * (1 - wb); aR = -aL; fL = -10 - 6 * wb; fR = -10 - 6 * wb;
        if (pose === 'water') { aL = -72 * pb + Math.sin(s.poseT * 2) * 2; fL = -24 * pb; }
        if (pose === 'read' || pose === 'look') { aL = -12 * pb; fL = -60 * pb; }
        aL = mix(aL, -34, ss); fL = mix(fL, -20, ss); aR = mix(aR, -30, ss); fR = mix(fR, -20, ss);
        aL = mix(aL, -142, ww); fL = mix(fL, -18 + Math.sin(s.poseT * 9) * 16, ww);
        rot(v, 'armL', aL); rot(v, 'armR', aR); rot(v, 'armLFore', fL); rot(v, 'armRFore', fR);
      } else {
        const sw = 7 * Math.sin(ph) * wb;
        aL = 4 + sw + breath * 1.0; aR = -4 + sw - breath * 1.0; fL = 0; fR = 0;
        if (pose === 'cheer') { aL = 4 + 146 * pb; aR = -4 - 146 * pb; fL = 20 * pb; fR = -20 * pb; }
        if (pose === 'water') { aR = -32 * pb; fR = -40 * pb; }
        if (pose === 'look') { aR = -6 - 16 * pb; fR = -110 * pb; }
        if (pose === 'rest') { aL = 2; aR = -2; fL = -30 * pb; fR = 30 * pb; }
        // seated: upper arms relaxed, hands resting together in the lap
        aL = mix(aL, 4, ss); aR = mix(aR, -4, ss); fL = mix(fL, -40, ss); fR = mix(fR, 40, ss);
        // a friendly wave with the hand on the viewer's right
        aR = mix(aR, -128, ww); fR = mix(fR, -22 + Math.sin(s.poseT * 9.5) * 22, ww);
        if (v === 'back') { [aL, aR] = [-aR, -aL]; [fL, fR] = [-fR, -fL]; }
        rot(v, 'armL', aL); rot(v, 'armR', aR); rot(v, 'armLFore', fL); rot(v, 'armRFore', fR);
      }
      // watering can
      const holdV = v === 'back' ? 'back' : v;
      const can = parts.current.get(`${holdV}:can`);
      if (can) {
        const showing = pose === 'water' && pb > 0.3;
        can.setAttribute('opacity', showing ? '1' : '0');
        const pour = pose === 'water' ? Math.min(1, Math.max(0, (s.poseT - 0.6) / 0.5)) * 38 : 0;
        const [cx, cy] = CAN[holdV];
        can.setAttribute('transform', `translate(${cx} ${cy}) rotate(${(v === 'side' ? 60 + pour : pour * 0.5).toFixed(1)})`);
      }

      // ---- head, face, hair
      let tilt = s.tilt + Math.sin(t * 0.6) * 1.2 * (1 - wb);
      if (pose === 'water') tilt += 9 * pb;
      if (pose === 'look') tilt += -7 * pb;
      if (pose === 'read') tilt += -4 * pb;
      if (v === 'front' && pose === 'cheer') tilt += Math.sin(s.poseT * 7) * 3;
      tilt += (v === 'front' ? 5 : 0) * ww + Math.sin(s.poseT * 4.7) * 1.6 * ww;
      rot(v, 'head', tilt, `translate(0 ${(-breath * 0.35).toFixed(2)}) `);
      const turnX = v === 'front' ? s.turn * 5 : 0;
      set(v, 'face', `translate(${turnX.toFixed(2)} 0)`);
      rot(v, 'hairFront', s.hair * 0.6 + (v === 'side' ? -s.hair * 0.4 : 0), `translate(${(turnX * 0.45).toFixed(2)} 0) `);
      rot(v, 'hairBack', s.hair, `translate(${(-turnX * 0.35).toFixed(2)} 0) `);
      if (v === 'side') rot(v, 'cape', s.cape);
      // a long cloak bunches up behind a seated character instead of reaching the ground
      else set(v, 'cape', `rotate(${s.cape.toFixed(2)} 100 126)${ss > 0.001 ? ` translate(100 126) scale(1 ${(1 - 0.42 * ss).toFixed(4)}) translate(-100 -126)` : ''}`);
      rot(v, 'hem', s.hem);

      // ---- eyes and expression
      const expr = s.expression;
      const happy = expr === 'happy'; const shut = expr === 'calm';
      for (const side of v === 'side' ? [1] : [-1, 1]) {
        op(v, `eyeOpen${side}`, happy || shut ? '0' : '1');
        op(v, `eyeHappy${side}`, happy ? '1' : '0');
        op(v, `eyeShut${side}`, shut ? '1' : '0');
        const ix = v === 'side' ? Math.max(-0.6, s.lx) * 1.6 : s.lx * 2.6;
        set(v, `iris${side}`, `translate(${ix.toFixed(2)} ${(s.ly * 2.4).toFixed(2)})`);
        const lid = expr === 'curious' ? s.blink * 0.95 : Math.max(s.blink, 0.08 + (pose === 'water' ? 0.25 : 0));
        const lidTop = v === 'side' ? -12 : -13;
        set(v, `lid${side}`, `translate(0 ${lidTop}) scale(1 ${lid.toFixed(3)}) translate(0 ${-lidTop})`);
        set(v, `lash${side}`, `translate(0 ${(lid * (v === 'side' ? 13 : 15)).toFixed(2)}) scale(1 ${(1 - lid * 0.35).toFixed(3)})`);
      }
      const browY = expr === 'curious' ? -2.4 : happy ? -1.2 : 0;
      set(v, 'browL', `translate(0 ${browY})`);
      set(v, 'browR', `translate(0 ${browY})`);
      op(v, 'mouthSmile', expr === 'smile' || expr === 'neutral' ? '1' : '0');
      op(v, 'mouthOpen', happy ? '1' : '0');
      op(v, 'mouthO', expr === 'curious' ? '1' : '0');
      op(v, 'mouthCalm', shut ? '1' : '0');
      if (!stillRef.current) raf = requestAnimationFrame(frame);
    };
    const stillRef = { current: still };
    raf = requestAnimationFrame(frame);
    const vis = () => { if (!document.hidden && !stillRef.current) { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf); };
    document.addEventListener('visibilitychange', vis);
    return () => { stillRef.current = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); };
  }, [anim, still, cid]);

  const interactive = typeof onActivate === 'function';
  const activate = (e) => { e.stopPropagation(); onActivate(); };
  const keyActivate = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onActivate(); } };
  return (
    <div ref={box} className={`xchar ${interactive ? 'is-interactive' : ''} ${className}`} style={style}
      role={interactive ? undefined : 'img'} aria-label={interactive ? undefined : label || 'Your character'}>
      <div className="xchar-inner" {...(interactive ? { role: 'button', tabIndex: 0, 'aria-label': activateLabel || label, onClick: activate, onKeyDown: keyActivate } : {})}>
        {['back', 'side', 'front'].map((v) => (
          <div key={v} ref={(el) => { views.current[v] = el; }} className={`xchar-view ${v === 'front' ? 'is-shown' : ''}`} style={{ opacity: v === 'front' ? 1 : 0 }}>
            <RigView id={cid} view={v} uid={uid} reg={reg} />
          </div>
        ))}
      </div>
      {bubble && <p key={bubble.key} className={`xchar-bubble is-${bubbleAlign}`} role="status">{bubble.text}</p>}
    </div>
  );
});

export default Character;
