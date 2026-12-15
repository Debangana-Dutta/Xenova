import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Lock, Check, Flag } from 'lucide-react';
import { productivityApi as api } from '../services/api';
import { useStudyRoom } from '../study/StudyRoom';
import { useTheme } from '../context/ThemeContext';
import { PageHeader } from '../components/ui';
import GardenWorld, { ITEMS } from '../worlds/GardenWorld';
import MountainWorld, { STOPS } from '../worlds/MountainWorld';
import Character, { createAnimState } from '../characters/Character';
import { CHARACTER_IDS, DESIGNS } from '../characters/designs';
import { useGreeting } from '../characters/greetings';
import { sfx } from '../study/audio';

export { ITEMS };
export const CHARACTERS = CHARACTER_IDS.map((id) => ({ id, name: DESIGNS[id].name, about: DESIGNS[id].about }));

export function useGrowth() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => api.getGrowth({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone })
    .then((r) => setData(r.data)).catch(() => setError(true)), []);
  useEffect(() => { load(); }, [load]);
  return { data, error, load };
}

// A standing companion. `interactive` makes the drawing itself clickable (it
// says hello); inside a card that is already a button, call ref.greet() instead.
export const Portrait = forwardRef(function Portrait({ id, size = 150, still, interactive = false }, ref) {
  const anim = useRef(createAnimState());
  const { bubble, greet } = useGreeting(id, anim);
  useImperativeHandle(ref, () => ({ greet }), [greet]);
  const name = DESIGNS[id]?.name || 'Character';
  return (
    <div className="portrait" style={{ height: size }}>
      <Character id={id} anim={anim} still={still} label={`${name} portrait`} style={{ left: '50%', top: '100%', height: '100%' }}
        bubble={bubble} onActivate={interactive ? () => greet() : undefined} activateLabel={`${name}, your companion. Press to say hello.`} />
    </div>
  );
});

export default function Growth() {
  const { data, error, load } = useGrowth();
  const { prefs } = useStudyRoom();
  const { resolvedTheme } = useTheme();
  const [problem, setProblem] = useState('');
  const [chosen, setWorld] = useState(null);
  const [note, setNote] = useState('Click or tap the ground to walk there. Click anything that sparkles to interact, or your companion to say hello.');
  const portraits = useRef({});
  const world = chosen || data?.world || 'garden';
  const mode = resolvedTheme === 'dark' ? 'night' : 'day';
  const still = !prefs.animate || prefs.atmosphere === 'minimal';

  const save = (request) => request.then(() => { setProblem(''); return load(); }).catch(() => setProblem('That change couldn’t be saved. Your progress is safe; try again in a moment.'));
  const pick = (id) => { setWorld(id); save(api.saveGrowth({ world: id })); };
  if (!data) return <p className="text-mute">{error ? 'Couldn’t load your world.' : 'Loading your world…'}</p>;

  const found = ITEMS.filter((i) => data.discovered[i.id]).length;
  const visited = STOPS.filter((s) => data.discovered[s.id]).length;
  const nextUp = data.achievements.find((a) => !data.earned[a.id]);
  const activities = STOPS.filter((s) => s.done && s.id !== 'm-view' && data.discovered[s.id]);

  return (
    <div className="space-y-6 text-ink">
      <PageHeader title="My Growth World" description="Real study sessions grow your world. Walk around and discover what you’ve earned." />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Choose a world">
        {[['garden', 'Bloom Garden'], ['mountain', 'Mountain Journey']].map(([id, name]) => (
          <button key={id} type="button" aria-pressed={world === id} onClick={() => pick(id)} className={`seg-btn ${world === id ? 'is-on' : ''}`}>{name}</button>
        ))}
        <span className="ml-auto text-xs text-mute">{data.stats.days} study days · {data.stats.hours.toFixed(1)} hours</span>
      </div>

      <div className="world-frame">
        {world === 'mountain'
          ? <MountainWorld key="mountain" data={data} mode={mode} still={still} say={setNote}
              onDiscover={(item) => save(api.discover(item))} onMove={(position) => save(api.saveGrowth({ position }))} />
          : <GardenWorld key="garden" data={data} mode={mode} still={still} say={setNote}
              onDiscover={(item) => save(api.discover(item))} onMove={(garden) => save(api.saveGrowth({ garden }))} />}
      </div>
      <p aria-live="polite" className="world-note">{note}</p>
      {problem && <p role="alert" className="text-sm text-bad">{problem}</p>}

      {world === 'mountain' && activities.length > 0 && (
        <section className="glass p-4" aria-label="Checkpoint activities">
          <h2 className="font-display text-lg font-semibold">Checkpoint activities</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {activities.map((s) => {
              const done = Boolean(data.discovered[`${s.id}-done`]);
              return (
                <button key={s.id} type="button" disabled={done} data-feedback="off" className={done ? 'chip-btn opacity-70' : 'btn-secondary'}
                  onClick={() => { sfx('chime'); save(api.discover(`${s.id}-done`)); setNote(`${s.done}: saved to your discoveries.`); }}>
                  {done ? <Check size={14} /> : <Flag size={14} />}{s.done}{done ? ' · done' : ''}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section aria-label="Choose your character">
        <h2 className="font-display text-xl font-semibold">Your companion</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {CHARACTER_IDS.map((id) => {
            const d = DESIGNS[id];
            const on = data.character === id;
            return (
              <button key={id} type="button" aria-pressed={on} data-feedback="off" className={`char-card ${on ? 'is-on' : ''}`}
                onClick={() => { portraits.current[id]?.greet(); if (!on) save(api.setCharacter(id)); }}>
                <Portrait ref={(el) => { portraits.current[id] = el; }} id={id} size={170} still={still} />
                <span className="mt-2 block font-display text-lg font-semibold">{d.name}</span>
                <span className="block text-xs font-semibold uppercase tracking-wider text-accent">{d.about}</span>
                <span className="mt-1 block text-xs leading-relaxed text-mute">{d.blurb}</span>
                {on && <span className="char-badge"><Check size={12} /> Walking with you</span>}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="glass p-5">
          <h2 className="font-display text-lg font-semibold">Study achievements</h2>
          <p className="text-sm text-mute">Earned only from completed, verified focus sessions. {nextUp && `Next: ${nextUp.name}.`}</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {data.achievements.map((a) => (
              <li key={a.id} className={`flex items-center gap-2 ${data.earned[a.id] ? '' : 'text-mute'}`}>
                {data.earned[a.id] ? <Check size={14} className="text-accent" /> : <Lock size={13} />}
                <span className="flex-1">{a.name}</span>
                <span className="text-xs">{data.earned[a.id] ? new Date(data.earned[a.id]).toLocaleDateString('en-IN') : 'locked'}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="glass p-5">
          <h2 className="font-display text-lg font-semibold">World exploration</h2>
          <p className="text-sm text-mute">Garden: {found} of {ITEMS.length} discovered. Mountain: {visited} of {STOPS.length} checkpoints visited.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {ITEMS.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.name}</span><span className="text-mute">{data.discovered[i.id] ? 'discovered' : data.earned[data.rewards[i.id]] ? 'ready to visit' : 'locked'}</span></li>)}
            {STOPS.map((s) => <li key={s.id} className="flex justify-between gap-2"><span>{s.name}</span><span className="text-mute">{data.discovered[`${s.id}-done`] ? 'explored' : data.discovered[s.id] ? 'visited' : !s.need || data.earned[s.need] ? 'unlocked' : `locked until ${s.need.split('-')[1]} study days`}</span></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
