import { useCallback, useRef, useState } from 'react';
import WorldStage from './WorldStage';
import LivingScene from '../scenes/LivingScene';
import { sfx } from '../study/audio';

const base = process.env.PUBLIC_URL || '';
const sprite = (n) => `${base}/art/trail/sprites/${n}.webp`;

// The trail, in percent of the world box. Unchanged from earlier versions so
// saved positions (distance along this line) stay valid.
export const TRAIL = [[7, 91], [20, 86], [31, 80], [43, 84], [54, 74], [68, 70], [82, 67], [70, 57], [52, 52], [40, 45], [55, 40], [72, 36], [62, 29], [52, 22]];
export const STOPS = [
  { id: 'm-meadow', at: 0, name: 'Starting meadow', need: null, info: 'The climb begins here.' },
  { id: 'm-forest', at: 2, name: 'Forest trail', need: 'days-3', info: 'Pines shade the path.' },
  { id: 'm-camp', at: 4, name: 'First campsite', need: 'days-7', info: 'Rest by the fire.', done: 'Rest by the fire' },
  { id: 'm-bridge', at: 6, name: 'Mountain bridge', need: 'days-10', info: 'The stream runs below.', done: 'Watch the stream' },
  { id: 'm-snow', at: 8, name: 'Snow region', need: 'days-14', info: 'The air turns crisp.', done: 'Catch a snowflake' },
  { id: 'm-view', at: 11, name: 'High viewpoint', need: 'days-30', info: 'The whole valley opens up.', done: 'Take in the view' },
  { id: 'm-summit', at: 13, name: 'Summit', need: 'days-60', info: 'You reached the top.', done: 'Plant your flag' },
];
const lengths = TRAIL.slice(1).map((p, i) => Math.hypot(p[0] - TRAIL[i][0], p[1] - TRAIL[i][1]));
export const DIST = TRAIL.map((_, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0));
export const pointAt = (s) => {
  let i = 0;
  while (i < lengths.length - 1 && s > DIST[i + 1]) i++;
  const f = Math.max(0, Math.min(1, (s - DIST[i]) / lengths[i]));
  const [a, b] = [TRAIL[i], TRAIL[i + 1]];
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f };
};
const nearest = (x, y) => {
  let best = 0; let bd = Infinity;
  for (let s = 0; s <= DIST[DIST.length - 1]; s += 0.25) { const p = pointAt(s); const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = s; } }
  return best;
};
const sOf = (p) => nearest(p.x, p.y);
export const locationName = (s) => [...STOPS].reverse().find((x) => DIST[x.at] <= s + 3).name;
const depth = (y) => 0.36 + Math.max(0, Math.min(1, (y - 20) / 72)) * 0.64;

export default function MountainWorld({ data, mode, still, onDiscover, onMove, say }) {
  const [view, setView] = useState(null);
  const [hover, setHover] = useState('');
  const sRef = useRef(Math.max(0, data.position || 0));
  const unlocked = useCallback((stop) => !stop.need || Boolean(data.earned[stop.need]), [data.earned]);
  const firstLocked = STOPS.find((x) => !unlocked(x));
  const limit = firstLocked ? Math.max(0, DIST[firstLocked.at] - 4) : DIST[DIST.length - 1];
  sRef.current = Math.min(limit, sRef.current);

  const constrain = useCallback((x, y) => ({ x, y }), []);
  // Walk along the trail to distance `target` in one continuous movement
  // (the corners are rounded by WorldStage). Progress is saved at each bend,
  // at most every 1.5 s, and again on arrival, so leaving mid-walk keeps it.
  const lastSave = useRef(0);
  const along = useCallback((api, target, then = []) => {
    const goal = Math.min(limit, Math.max(0, target));
    const from = sOf(api.pos);
    const steps = [];
    const dir = goal > from ? 1 : -1;
    DIST.forEach((d, i) => { if ((dir > 0 && d > from + 0.3 && d < goal - 0.3) || (dir < 0 && d < from - 0.3 && d > goal + 0.3)) steps.push(i); });
    if (dir < 0) steps.reverse();
    const pts = [...steps.map((i) => ({ x: TRAIL[i][0], y: TRAIL[i][1], tag: DIST[i] })), { ...pointAt(goal), tag: goal }];
    const save = { say: () => { sRef.current = goal; onMove(Math.round(goal * 10) / 10); } };
    return api.act([{ walk: pts }, save, ...then]);
  }, [limit, onMove]);
  const onWaypoint = useCallback((s) => {
    sRef.current = s;
    const now = performance.now();
    if (now - lastSave.current > 1500) { lastSave.current = now; onMove(Math.round(s * 10) / 10); }
  }, [onMove]);

  const arrive = useCallback((api, stop) => {
    say(`${stop.name}. ${stop.info}`);
    if (stop.id === 'm-view') {
      return api.act([{ face: 'front', pose: 'look', expr: 'curious', look: [0.3, -0.8], wait: 900 },
        { say: () => { const first = !data.discovered['m-view-done']; sfx('chime'); setView({ first }); if (!data.discovered['m-view']) onDiscover('m-view'); if (first) onDiscover('m-view-done'); } }]);
    }
    if (data.discovered[stop.id]) return api.act([{ face: 'front', expr: 'smile', pose: 'look', wait: 900 }]);
    return api.act([{ face: 'front', expr: 'happy', pose: 'cheer', wait: 100, say: () => { sfx('chime'); onDiscover(stop.id); } }, { wait: 1200 }]);
  }, [data.discovered, onDiscover, say]);

  const goStop = (api, stop) => {
    if (!unlocked(stop)) {
      say(`${stop.name} opens at ${stop.need.split('-')[1]} study days.`);
      return along(api, limit, [{ face: 'front', pose: 'look', expr: 'curious', wait: 1200 }]);
    }
    return along(api, DIST[stop.at]).then((ok) => ok && arrive(api, stop));
  };

  const sign = (i) => { const n = STOPS[i + 1]; say(n ? `Sign: ${n.name} is next. ${unlocked(n) ? 'The way is open.' : `It opens at ${n.need.split('-')[1]} study days.`}` : 'Sign: this is the summit.'); };
  const props = [
    { id: 'camp', name: 'Campsite', x: 61.5, y: 72.5, w: 9, h: 9, img: 'tent', act: (api) => (unlocked(STOPS[2]) ? along(api, DIST[4] + 4, [{ face: 'front', pose: 'rest', expr: 'calm', wait: 300, say: () => say('Resting by the campfire. The fire crackles softly.') }, { wait: 2800 }]) : goStop(api, STOPS[2])) },
    { id: 'fire', name: 'Campfire', x: 65, y: 72.4, w: 4.2, h: 4, img: 'campfire', fire: true, act: (api) => (unlocked(STOPS[2]) ? along(api, DIST[4] + 6, [{ face: 'right', pose: 'look', expr: 'smile', look: [0.6, 0.6], wait: 300, say: () => say('You warm your hands at the fire.') }, { wait: 2000 }]) : goStop(api, STOPS[2])) },
    { id: 'bridge', name: 'Wooden bridge', x: 75.5, y: 71.5, w: 11, h: 7, img: 'bridge', act: (api) => (unlocked(STOPS[3]) ? along(api, (DIST[5] + DIST[6]) / 2, [{ face: 'front', pose: 'look', expr: 'curious', look: [0.4, 0.9], wait: 300, say: () => say('You watch the stream rush under the bridge.') }, { wait: 2000 }]) : goStop(api, STOPS[3])) },
    { id: 'cabin', name: 'Mountain cabin', x: 65.5, y: 34.5, w: 7, h: 9, img: 'cabin', act: (api) => (unlocked(STOPS[5]) ? along(api, DIST[11] + 4, [{ face: 'left', pose: 'cheer', expr: 'happy', wait: 300, say: () => say('You knock on the cabin door. A warm light glows inside.') }, { wait: 1300 }]) : goStop(api, STOPS[5])) },
  ];

  const objects = [
    ...props.map((o) => ({ render: (api) => (
      <button key={o.id} type="button" aria-label={o.name} title={o.name} className="world-obj"
        onMouseEnter={() => setHover(o.id)} onMouseLeave={() => setHover('')} onFocus={() => setHover(o.id)} onBlur={() => setHover('')}
        onClick={(e) => { e.stopPropagation(); api.cancel(); o.act(api); }}
        style={{ left: `${o.x}%`, top: `${o.y}%`, width: `${o.w}%`, height: `${o.h}%`, zIndex: Math.round(o.y * 10) }}>
        <img src={sprite(o.img)} alt="" draggable="false" className="world-sprite" />
        {o.fire && <span className="campfire-flames" aria-hidden="true"><i /><i /><i /></span>}
        <span className={`world-chip ${hover === o.id ? 'is-on' : ''}`}>{o.name}</span>
        <span className="world-spark" aria-hidden="true" />
      </button>) })),
    ...STOPS.map((stop, i) => ({ render: (api) => {
      const [x, y] = TRAIL[stop.at];
      const on = unlocked(stop); const reached = Boolean(data.discovered[stop.id]);
      return (
        <div key={stop.id}>
          <button type="button" className="world-obj" aria-label={`Signboard near ${stop.name}`} title="Read the sign"
            onClick={(e) => { e.stopPropagation(); sign(i); }} style={{ left: `${x + 2.4}%`, top: `${y - 0.6}%`, width: '2.4%', height: `${5 * depth(y)}%`, zIndex: Math.round(y * 10) - 2 }}>
            <img src={sprite('sign')} alt="" draggable="false" className="world-sprite" />
          </button>
          <span className="trail-flag" aria-hidden="true" style={{ left: `${x - 1.6}%`, top: `${y - 0.4}%`, height: `${5.5 * depth(y)}%`, zIndex: Math.round(y * 10) - 3 }}>
            <img src={sprite(reached ? 'flag-reached' : 'flag-open')} alt="" draggable="false" className={on ? '' : 'sprite-locked'} />
          </span>
          <button type="button" aria-label={on ? stop.name : `${stop.name}, locked`} title={stop.name}
            onClick={(e) => { e.stopPropagation(); api.cancel(); goStop(api, stop); }}
            className={`trail-label ${on ? '' : 'is-locked'} ${reached ? 'is-reached' : ''}`} style={{ left: `${Math.max(9, Math.min(91, x))}%`, top: `${y + 3.2}%` }}>
            {!on && <span aria-hidden="true">🔒 </span>}{stop.name}
          </button>
        </div>
      );
    } })),
  ];

  const start = pointAt(sRef.current);
  return (
    <>
      <WorldStage label="Mountain Journey" scene="trail" mode={mode} still={still} characterId={data.character}
        start={start} constrain={constrain} depth={depth} heightPct={17} minSpeedPct={4.6} objects={objects} onWaypoint={onWaypoint}
        particles={mode === 'night' ? [{ kind: 'fireflies', amount: 0.6 }, { kind: 'twinkle', amount: 0.5 }] : [{ kind: 'pollen', amount: 0.4 }]}
        onBackgroundClick={(x, y, api) => {
          const target = nearest(x, y);
          if (target > limit + 0.6) say(`The way is closed for now. ${firstLocked.name} opens at ${firstLocked.need.split('-')[1]} study days.`);
          along(api, target).then((ok) => {
            if (!ok) return;
            const stop = STOPS.find((st) => unlocked(st) && Math.abs(DIST[st.at] - sOf(api.pos)) < 2.5);
            if (stop) arrive(api, stop);
          });
          return false;
        }}>
        <div className="waterfall-flow" aria-hidden="true" />
        {view && (
          <div role="dialog" aria-label="Viewpoint" className="panorama" onClick={(e) => e.stopPropagation()}>
            <LivingScene scene="alpine" mode={mode} still={still} className="absolute inset-0" particles={[{ kind: 'pollen', amount: 0.4 }]} />
            <div className="panorama-card">
              <span><strong className="block font-display text-lg">{view.first ? 'Viewpoint explored' : 'The view from the high trail'}</strong>{view.first ? 'Saved to your discoveries.' : 'Already in your discoveries.'}</span>
              <button type="button" className="btn-primary" onClick={() => setView(null)}>Back to the trail</button>
            </div>
          </div>
        )}
      </WorldStage>
    </>
  );
}
