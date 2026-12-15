import { useCallback, useMemo, useRef, useState } from 'react';
import WorldStage from './WorldStage';
import { sfx } from '../study/audio';

const base = process.env.PUBLIC_URL || '';
const sprite = (n) => `${base}/art/garden/sprites/${n}.webp`;

// Shared with tools/art/scene_garden.py (percent of the world box).
export const ITEMS = [
  { id: 'seed', name: 'First seed', x: 16, y: 80, h: 12, sprite: 'plant-seed' },
  { id: 'sprout', name: 'Sprout', x: 30, y: 68, h: 14, sprite: 'plant-sprout' },
  { id: 'flower', name: 'First bloom', x: 44, y: 83, h: 22, sprite: 'plant-flower' },
  { id: 'rare', name: 'Golden flower', x: 56, y: 67, h: 20, sprite: 'plant-rare' },
  { id: 'fountain', name: 'Grove fountain', x: 80, y: 69, h: 26, sprite: 'fountain', wide: true },
  { id: 'blossom', name: 'Blossom tree', x: 89, y: 92, h: 66, sprite: 'sakura', wide: true },
];
const GATE = { x: 67.6, y: 79 };
// where the companion stands before sitting, and the seated foot position
const BENCH_FRONT = { x: 24, y: 72.4 };
const BENCH_SEAT = { x: 24, y: 70.35 };
const fenceX = (y) => 66.5 + Math.max(0, (y - 54) / 46) * 4.7;
const depth = (y) => 0.6 + Math.max(0, Math.min(1, (y - 58) / 40)) * 0.42;
const inGrove = (x, y) => x > fenceX(y);
// Ground footprints the character walks around: {x, y} centre, rx/ry radii (percent).
const OBSTACLES = [
  { id: 'oak', x: 5, y: 65.5, rx: 3, ry: 1.6 },
  { id: 'bench', x: 24, y: 69.4, rx: 7.6, ry: 1.4 },
  { id: 'sign', x: 38, y: 69.6, rx: 1.4, ry: 0.9 },
  { id: 'seed', x: 16, y: 79.2, rx: 4.2, ry: 1.6 },
  { id: 'sprout', x: 30, y: 67.4, rx: 3.6, ry: 1.3 },
  { id: 'flower', x: 44, y: 82.2, rx: 4.4, ry: 1.7 },
  { id: 'rare', x: 56, y: 66.4, rx: 3.6, ry: 1.3 },
  { id: 'fountain', x: 80, y: 68.4, rx: 4.5, ry: 1.8 },
  { id: 'blossom', x: 89, y: 91.4, rx: 2.2, ry: 1.2 },
  { id: 'bed', x: 36, y: 98.6, rx: 10, ry: 1.6 },
  { id: 'lantern-1', x: 72, y: 61.6, rx: 1.2, ry: 0.7 },
  { id: 'lantern-2', x: 95, y: 65.6, rx: 1.2, ry: 0.7 },
  { id: 'lantern-3', x: 74, y: 89.6, rx: 1.6, ry: 0.8 },
];

export default function GardenWorld({ data, mode, still, onDiscover, onMove, say }) {
  const stage = useRef(null);
  const [wet, setWet] = useState('');
  const [grown, setGrown] = useState('');
  const [leaves, setLeaves] = useState(0);
  const [hover, setHover] = useState('');
  const open = Boolean(data.earned[data.rewards.grove]);
  const need = useCallback((id) => data.achievements.find((a) => a.id === data.rewards[id])?.name, [data]);
  const unlocked = (id) => Boolean(data.earned[data.rewards[id]]);

  const constrain = useCallback((x, y) => {
    let cx = Math.min(97, Math.max(3, x));
    let cy = Math.min(98, Math.max(60, y));
    if (!open && inGrove(cx, cy)) cx = fenceX(cy) - 2.2;
    return { x: cx, y: cy };
  }, [open]);

  // One continuous walk: through the gate when the target is on the other
  // side of the fence, then to the target. WorldStage bends the path around
  // object footprints (OBSTACLES).
  const route = useCallback((api, x, y, then = []) => {
    const from = api.pos;
    const crossing = open && inGrove(from.x, from.y) !== inGrove(x, y);
    const side = inGrove(from.x, from.y) ? -1 : 1;
    const pts = [...(crossing ? [[GATE.x - side * 2.5, GATE.y - 4], [GATE.x + side * 2.5, GATE.y - 4]] : []), [x, y]];
    const save = { say: () => onMove({ x: Math.round(api.pos.x * 10) / 10, y: Math.round(api.pos.y * 10) / 10 }) };
    return api.act([{ walk: pts }, save, ...then]);
  }, [open, onMove]);

  const water = useCallback((api, item) => {
    const found = Boolean(data.discovered[item.id]);
    say(`${found ? 'Watering' : 'Discovering'} the ${item.name.toLowerCase()}…`);
    const standX = item.x - (item.wide ? 9 : 7.5);
    return route(api, standX, item.y + 1.6, [
      { face: 'right', look: [0.7, 0.9], expr: 'smile', wait: 260 },
      { pose: 'water', wait: 450, say: () => { setWet(item.id); sfx('pour'); } },
      { wait: 2200 },
      { pose: 'idle', say: () => setWet(''), wait: 200 },
      ...(found ? [{ expr: 'happy', face: 'front', look: null, wait: 900, say: () => say(`The ${item.name.toLowerCase()} looks happy.`) }]
        : [{ expr: 'happy', face: 'front', look: null, wait: 200, say: () => { setGrown(item.id); onDiscover(item.id); sfx('bloom'); say(`${item.name} is growing! Added to your discoveries.`); } }, { pose: 'cheer', wait: 1100 }]),
    ]);
  }, [data.discovered, onDiscover, route, say]);

  const visit = useCallback((api, item) => {
    if (!unlocked(item.id)) {
      say(`${item.name} is still a seed of an idea. It unlocks with “${need(item.id)}”.`);
      const behindFence = !open && inGrove(item.x, item.y);
      const t = behindFence ? { x: GATE.x - 5, y: GATE.y + 2 } : constrain(item.x - 6, item.y + 2);
      return route(api, t.x, t.y, [{ face: 'right', expr: 'curious', look: [0.6, 0.5], pose: 'look', wait: 1300 }]);
    }
    return water(api, item);
  }, [constrain, need, route, say, water]); // eslint-disable-line react-hooks/exhaustive-deps

  const props = useMemo(() => [
    { id: 'oak', name: 'Old oak', x: 5, y: 66, w: 18, h: 52, stand: [12, 70], act: (api) => route(api, 12, 70, [
      { face: 'left', look: [-0.6, -0.9], expr: 'curious', pose: 'look', wait: 400, say: () => { setLeaves((n) => n + 1); sfx('rustle'); say('Leaves drift down from the old oak.'); } },
      { expr: 'happy', wait: 1500 }]) },
    // Walk up to the bench, turn round, step back onto the seat and sit
    // facing the garden; after a rest, stand and step off again. The seated
    // spot puts the hips on the seat plank (seat top about 64% of the world
    // height for this sprite) with the feet on the grass in front of it.
    { id: 'bench', name: 'Garden bench', x: 24, y: 70, w: 15, h: 13, sprite: 'bench', act: (api) => route(api, BENCH_FRONT.x, BENCH_FRONT.y, [
      { face: 'front', look: [0, 0.1], wait: 160 },
      { walk: [[BENCH_SEAT.x, BENCH_SEAT.y]], direct: true, lockView: 'front', slow: true },
      { pose: 'sit', expr: 'smile', look: null, wait: 700, say: () => say('A quiet rest on the bench.') },
      { expr: 'calm', wait: 1600 }, { expr: 'smile', look: [0.5, -0.3], wait: 1800 }, { look: null, wait: 600 },
      { pose: 'idle', wait: 650 },
      { walk: [[BENCH_FRONT.x, BENCH_FRONT.y]], direct: true, lockView: 'front', slow: true }]) },
    { id: 'sign', name: 'Signpost', x: 38, y: 70, w: 6, h: 17, sprite: 'signpost', act: (api) => route(api, 34.5, 71, [
      { face: 'right', pose: 'read', expr: 'curious', look: [0.7, -0.6], wait: 300, say: () => {
        const n = ITEMS.find((i) => !unlocked(i.id));
        say(n ? `The sign reads: next to grow is the ${n.name.toLowerCase()}, after “${need(n.id)}”.` : 'The sign reads: everything here has grown.');
      } }, { wait: 2200 }]) },
    { id: 'bed', name: 'Flower bed', x: 36, y: 99.5, w: 22, h: 10, sprite: 'flowerbed', act: (api) => route(api, 29, 95, [
      { face: 'right', pose: 'water', look: [0.8, 0.9], wait: 400, say: () => { say('You stop to tend the flower bed.'); setWet('bed'); sfx('pour'); } }, { wait: 2000 }, { pose: 'idle', say: () => setWet(''), expr: 'happy', wait: 600 }]) },
  ], [need, route, say]); // eslint-disable-line react-hooks/exhaustive-deps

  const objects = [
    ...props.map((o) => ({ render: (api) => (
      <button key={o.id} type="button" aria-label={o.name} title={o.name}
        className={`world-obj ${o.sprite ? '' : 'world-obj-area'} ${o.id === 'oak' && leaves ? 'is-shaking' : ''}`}
        onMouseEnter={() => setHover(o.id)} onMouseLeave={() => setHover('')} onFocus={() => setHover(o.id)} onBlur={() => setHover('')}
        onClick={(e) => { e.stopPropagation(); api.cancel(); o.act(api); }}
        style={{ left: `${o.x}%`, top: `${o.y}%`, width: `${o.w}%`, height: `${o.h}%`, zIndex: Math.round(o.y * 10) }}>
        {o.sprite && <img src={sprite(o.sprite)} alt="" draggable="false" className={`world-sprite ${wet === o.id ? 'is-wet' : ''}`} />}
        <span className={`world-chip ${hover === o.id ? 'is-on' : ''}`}>{o.name}</span>
        <span className="world-spark" aria-hidden="true" />
      </button>) })),
    ...ITEMS.map((item) => ({ render: (api) => {
      const on = unlocked(item.id); const found = Boolean(data.discovered[item.id]);
      return (
        <button key={item.id} type="button" aria-label={on ? `${item.name}${found ? '' : ', ready to grow'}` : `${item.name}, locked`} title={item.name}
          className={`world-obj ${on ? '' : 'is-locked'}`}
          onMouseEnter={() => setHover(item.id)} onMouseLeave={() => setHover('')} onFocus={() => setHover(item.id)} onBlur={() => setHover('')}
          onClick={(e) => { e.stopPropagation(); api.cancel(); visit(api, item); }}
          style={{ left: `${item.x}%`, top: `${item.y}%`, width: `${item.wide && on ? item.h * 0.75 : 11}%`, height: `${item.wide && !on ? 14 : item.h}%`, zIndex: Math.round(item.y * 10) }}>
          {on || item.wide ? (
            <img src={sprite(item.sprite)} alt="" draggable="false"
              className={`world-sprite plant ${found || grown === item.id ? '' : on ? 'plant-bud' : 'plant-sapling'} ${wet === item.id ? 'is-wet' : ''} ${grown === item.id ? 'plant-grow' : ''} ${on ? '' : 'sprite-locked'}`} />
          ) : <span className="plot-marker" aria-hidden="true" />}
          {wet === item.id && <span className="water-drops" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</span>}
          <span className={`world-chip ${hover === item.id ? 'is-on' : ''}`}>{on ? item.name : `${item.name} · ${need(item.id)}`}</span>
          {on && !found && <span className="world-spark is-ready" aria-hidden="true" />}
        </button>
      );
    } })),
    { render: (api) => (
      <button key="gate" type="button" aria-label={open ? 'Grove gate, open' : 'Grove gate, locked'} title="Grove gate"
        className="world-obj" onMouseEnter={() => setHover('gate')} onMouseLeave={() => setHover('')}
        onClick={(e) => { e.stopPropagation(); api.cancel();
          if (open) { say('The gate to the secret grove stands open.'); route(api, GATE.x + 4, GATE.y - 2); }
          else { say(`The grove gate opens with “${need('grove')}”.`); route(api, GATE.x - 4, GATE.y - 2.5, [{ face: 'right', pose: 'look', expr: 'curious', look: [0.7, 0], wait: 1200 }]); } }}
        style={{ left: `${GATE.x}%`, top: `${GATE.y}%`, width: '9%', height: '22%', zIndex: Math.round(GATE.y * 10) - 30 }}>
        <img src={sprite(open ? 'gate-open' : 'gate-closed')} alt="" draggable="false" className="world-sprite" />
        <span className={`world-chip ${hover === 'gate' ? 'is-on' : ''}`}>{open ? 'Grove gate' : `Grove gate · ${need('grove')}`}</span>
        <span className="world-spark" aria-hidden="true" />
      </button>) },
  ];

  const particles = mode === 'night' ? [{ kind: 'fireflies', amount: 1.2 }] : [{ kind: 'pollen', amount: 0.6 }, { kind: 'petals', amount: 0.25 }];
  const start = data.garden ? { x: data.garden.x, y: Math.max(60, data.garden.y) } : { x: 10, y: 90 };
  if (!open && inGrove(start.x, start.y)) start.x = fenceX(start.y) - 2.2;

  return (
    <WorldStage ref={stage} label="Bloom Garden" scene="garden" mode={mode} still={still} characterId={data.character}
      start={start} constrain={constrain} depth={depth} heightPct={30} objects={objects} obstacles={OBSTACLES} particles={particles}
      onArrive={(p) => onMove({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })}
      onBackgroundClick={(x, y, api) => {
        const t = constrain(x, y);
        if (!open && inGrove(x, Math.max(60, y))) say(`The grove is fenced for now. It opens with “${need('grove')}”.`);
        else if (y < 58) say('That part of the garden is behind the hedge.');
        route(api, t.x, t.y);
        return false;
      }}>
      {!open && <div className="grove-veil" aria-hidden="true" />}
      {leaves > 0 && <div key={leaves} className="leaf-fall" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</div>}
      <Butterflies onPick={(api, x, y) => {}} />
    </WorldStage>
  );
}

function Butterflies() {
  return [0, 1, 2].map((i) => (
    <span key={i} className="world-butterfly" aria-hidden="true" style={{ '--i': i, left: `${20 + i * 26}%`, top: `${44 + (i % 2) * 10}%` }}>
      <svg viewBox="-20 -16 40 32" width="28" height="22"><g className="bf-wings">
        {[1, -1].map((s) => <path key={s} transform={`scale(${s} 1)`} d="M1 -2C8 -18 22 -14 18 -3C16 2 8 2 3 1C14 3 16 14 8 14C3 13 1 6 1 2Z" fill={['#f4a9bd', '#b9a7f2', '#f6c453'][i]} stroke="#5a4250" strokeWidth="1" />)}
      </g><path d="M0 -6V8" stroke="#5a4250" strokeWidth="1.6" /></svg>
    </span>
  ));
}
