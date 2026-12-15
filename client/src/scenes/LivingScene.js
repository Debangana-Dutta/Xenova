import { useEffect, useRef, useState } from 'react';
import manifest from './art-manifest.json';
import { startParticles } from './particles';
import { startLiving } from './livingGL';
import { useReducedMotion } from './motionPolicy';

const base = process.env.PUBLIC_URL || '';
export const artUrl = (scene, mode, layer) => `${base}/art/${scene}/${mode}-${layer}.webp`;
export const thumbUrl = (scene, mode) => artUrl(scene, mode, 'thumb');

// Cloud and mist layers are rendered wider than the frame (1920 + 200 px) so
// they can drift without revealing an edge.
const WIDE = 2120 / 1920;
// Interiors: the outdoor view is the 'sky' layer and the room is 'land'.
const INTERIORS = new Set(['study', 'cabin', 'rainwin']);
const glSupported = (() => {
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl')); } catch { return false; }
})();

function Layer({ src, className = '', style, onLoad }) {
  const [ready, setReady] = useState(false);
  return (
    <img src={src} alt="" aria-hidden="true" draggable="false" decoding="async"
      onLoad={() => { setReady(true); onLoad?.(); }}
      className={`ls-layer ${ready ? 'is-ready' : ''} ${className}`} style={style} />
  );
}

/**
 * A painted, layered landscape that fills its container (object-fit: cover
 * semantics, with a focal point so narrow screens crop rather than shrink).
 */
export default function LivingScene({ scene, mode = 'day', still = false, focal = [50, 55], particles = [], density = 1,
  className = '', children, rays = true, sway = true, extraLayers = null, onClick, raysMode = 'breathe', fps = 30 }) {
  const reduced = useReducedMotion();
  const frozen = still || reduced;
  const canvas = useRef(null);
  const glCanvas = useRef(null);
  const living = useRef(null);
  const [gl, setGl] = useState(glSupported ? 'pending' : 'off');
  const layers = manifest[scene]?.[mode] || [];
  const has = (l) => layers.includes(l);
  const key = JSON.stringify(particles);

  useEffect(() => {
    if (!canvas.current || !particles.length) return undefined;
    return startParticles(canvas.current, particles, { still: frozen, density });
  }, [key, frozen, density]); // eslint-disable-line react-hooks/exhaustive-deps

  // WebGL compositor: one canvas with swaying foliage, rippling water and
  // drifting clouds. Falls back to the image layers if it is unavailable.
  useEffect(() => {
    if (!glSupported || !glCanvas.current || !layers.length) { setGl('off'); return undefined; }
    setGl('pending');
    const urls = {};
    for (const l of ['sky', 'clouds', 'land', 'mist', 'rays', 'front']) if (layers.includes(l)) urls[l] = artUrl(scene, mode, l);
    const ctrl = startLiving(glCanvas.current, {
      urls, motionUrl: manifest[scene]?.motion ? `${base}/art/${scene}/motion.webp` : null,
      interior: INTERIORS.has(scene), night: mode === 'night', rays, raysMode, frozen, fps,
      onReady: () => setGl('ready'), onFail: () => setGl('off'),
    });
    living.current = ctrl;
    return () => { ctrl.destroy(); living.current = null; };
  }, [scene, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { living.current?.update({ frozen, rays, raysMode }); }, [frozen, rays, raysMode]);
  // nothing to animate while the scene is scrolled out of view
  const root = useRef(null);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      living.current?.update({ offscreen: !e.isIntersecting });
    });
    io.observe(el);
    return () => io.disconnect();
  }, [gl]);
  const glReady = gl === 'ready';

  return (
    <div ref={root} className={`living-scene ${className}`} data-still={frozen} data-mode={mode} data-living={glReady ? 'gl' : 'img'} onClick={onClick}
      style={{ '--fx': focal[0] / 100, '--fy': focal[1] / 100 }}>
      <div className="ls-cover" key={`${scene}-${mode}`}>
        {gl !== 'off' && <canvas ref={glCanvas} className={`ls-gl ${glReady ? 'is-ready' : ''}`} aria-hidden="true" />}
        {glReady && extraLayers}
        {!glReady && (<>
        {has('sky') && <Layer src={artUrl(scene, mode, 'sky')} className="ls-sky" />}
        {has('clouds') && (
          <div className="ls-wide ls-drift-a" style={{ width: `${WIDE * 100}%`, left: `${-(WIDE - 1) * 50}%` }}>
            <Layer src={artUrl(scene, mode, 'clouds')} />
          </div>
        )}
        {has('land') && <Layer src={artUrl(scene, mode, 'land')} />}
        {!glReady && extraLayers}
        {has('mist') && (
          <div className="ls-wide ls-drift-b" style={{ width: `${WIDE * 100}%`, left: `${-(WIDE - 1) * 50}%` }}>
            <Layer src={artUrl(scene, mode, 'mist')} className="ls-mist" />
          </div>
        )}
        {rays && has('rays') && <Layer src={artUrl(scene, mode, 'rays')} className="ls-rays" />}
        {has('front') && <Layer src={artUrl(scene, mode, 'front')} className={sway ? 'ls-sway' : ''} />}
        </>)}
      </div>
      {particles.length > 0 && <canvas ref={canvas} className="ls-particles" aria-hidden="true" />}
      {children}
    </div>
  );
}
