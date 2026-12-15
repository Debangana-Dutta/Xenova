import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Headphones, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { productivityApi as api } from '../services/api';
import { saveAtmosphere } from './atmosphereStore';
import { AMBIENCES, MUSIC, engine, normaliseAmbience } from './audio';
import { feedbackState, installFeedback } from './feedback';

// soundOn: the user's explicit permission for any sound at all (off by default).
// Playback itself never starts on page load; it starts only from a click.
const DEFAULTS = {
  scene: 'study', atmosphere: 'natural', brightness: 100, animate: true,
  music: 'piano', ambience: 'library', musicVolume: 22, ambienceVolume: 35, loop: true, favourites: [],
  soundOn: false, muted: false, effects: true, haptics: true,
};
const Ctx = createContext(null);
export const useStudyRoom = () => useContext(Ctx);

export default function StudyRoom({ children }) {
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [playing, setPlaying] = useState({ music: false, ambience: false });
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [host, setHost] = useState(() => document.body);
  const dirty = useRef(false);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    const move = () => setHost(document.fullscreenElement || document.body);
    document.addEventListener('fullscreenchange', move);
    return () => document.removeEventListener('fullscreenchange', move);
  }, []);

  const set = useCallback((patch) => { dirty.current = true; setPrefs((p) => ({ ...p, ...patch })); }, []);
  useEffect(() => { if (dirty.current || prefs !== DEFAULTS) saveAtmosphere(prefs); }, [prefs]);
  useEffect(() => {
    api.getPreferences().then((r) => {
      if (dirty.current) return;
      const saved = { ...DEFAULTS, ...r.data.preferences };
      saved.ambience = normaliseAmbience(saved.ambience);
      setPrefs(saved);
    }).catch(() => setMessage('Saved preferences couldn’t be loaded.')).finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!dirty.current) return undefined;
    const id = setTimeout(() => api.savePreferences(prefs).catch(() => setMessage('Preferences couldn’t be saved.')), 600);
    return () => clearTimeout(id);
  }, [prefs]);

  // keep the engine in step with preferences
  useEffect(() => { engine.allowEffects = prefs.soundOn && prefs.effects && !prefs.muted; }, [prefs.soundOn, prefs.effects, prefs.muted]);
  useEffect(() => { engine.setVolume('ambience', prefs.ambienceVolume); engine.setVolume('sfx', Math.max(prefs.ambienceVolume, 30)); }, [prefs.ambienceVolume]);
  useEffect(() => { engine.setVolume('music', prefs.musicVolume); }, [prefs.musicVolume]);
  useEffect(() => { engine.setMuted(prefs.muted); }, [prefs.muted]);
  useEffect(() => { feedbackState.haptics = prefs.haptics !== false; }, [prefs.haptics]);
  useEffect(() => installFeedback(document), []);

  // Called from clicks only.
  const start = useCallback((bus, id) => {
    const p = prefsRef.current;
    const track = id || p[bus];
    if (!engine.ensure()) { setMessage('This browser can’t play audio.'); return; }
    engine.setVolume('ambience', p.ambienceVolume); engine.setVolume('music', p.musicVolume); engine.setMuted(p.muted);
    if (!p.soundOn) set({ soundOn: true });
    engine.allowEffects = p.effects && !p.muted;
    engine.play(bus, track).catch(() => setMessage('That sound couldn’t be loaded.'));
    setPlaying((s) => ({ ...s, [bus]: true }));
    if (track !== p[bus]) set({ [bus]: track });
  }, [set]);
  const pause = useCallback((bus) => { engine.stop(bus); setPlaying((s) => ({ ...s, [bus]: false })); }, []);
  // Changing the track crossfades only if that bus is already playing.
  const choose = useCallback((bus, id) => {
    set({ [bus]: id });
    if (engine.now[bus]) engine.play(bus, id).catch(() => {});
  }, [set]);
  const setSoundOn = useCallback((on) => {
    if (on) { engine.ensure(); set({ soundOn: true, muted: false }); engine.allowEffects = prefsRef.current.effects; }
    else { engine.shutdown(); setPlaying({ music: false, ambience: false }); set({ soundOn: false }); engine.allowEffects = false; }
  }, [set]);
  useEffect(() => () => { engine.shutdown(); engine.allowEffects = false; }, []);

  const value = { prefs, set, playing, start, pause, choose, setSoundOn, loaded };
  const any = playing.music || playing.ambience;
  return (
    <Ctx.Provider value={value}>
      {children}
      {createPortal(
        <div className="sound-dock fixed bottom-4 right-4 z-40 text-sm text-ink">
          {open && (
            <section aria-label="Sound" className="sound-panel mb-2 w-[300px] space-y-4 p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Sound</h2>
                <button type="button" className="icon-btn h-8 w-8" aria-label="Close sound panel" onClick={() => setOpen(false)}><X size={16} /></button>
              </div>
              <label className="flex items-center justify-between gap-3">
                <span><strong className="block font-semibold">Sound</strong><span className="text-xs text-mute">Off until you turn it on.</span></span>
                <input type="checkbox" className="switch" checked={prefs.soundOn} onChange={(e) => setSoundOn(e.target.checked)} />
              </label>
              {[['ambience', 'Ambience', AMBIENCES, 'ambienceVolume'], ['music', 'Music', MUSIC, 'musicVolume']].map(([bus, title, list, vol]) => (
                <div key={bus} className={`space-y-2 ${prefs.soundOn ? '' : 'opacity-50'}`}>
                  <div className="flex items-center gap-2">
                    <button type="button" disabled={!prefs.soundOn} aria-label={playing[bus] ? `Pause ${title.toLowerCase()}` : `Play ${title.toLowerCase()}`}
                      className="round-btn" onClick={() => (playing[bus] ? pause(bus) : start(bus))}>
                      {playing[bus] ? <Pause size={15} /> : <Play size={15} className="translate-x-px" />}
                    </button>
                    <label className="flex-1 text-xs font-semibold text-mute">{title}
                      <select disabled={!prefs.soundOn} value={prefs[bus]} onChange={(e) => choose(bus, e.target.value)} className="input mt-1 py-1.5">
                        {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-mute">Volume
                    <input type="range" min="0" max="100" value={prefs[vol]} disabled={!prefs.soundOn} onChange={(e) => set({ [vol]: +e.target.value })} className="range flex-1" aria-label={`${title} volume`} />
                    <span className="w-7 text-right tabular-nums">{prefs[vol]}</span>
                  </label>
                </div>
              ))}
              <div className={`flex flex-wrap items-center gap-2 ${prefs.soundOn ? '' : 'opacity-50'}`}>
                <button type="button" disabled={!prefs.soundOn} aria-pressed={prefs.muted} className="chip-btn" onClick={() => set({ muted: !prefs.muted })}>
                  {prefs.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}{prefs.muted ? 'Unmute' : 'Mute'}
                </button>
                <label className="chip-btn cursor-pointer"><input type="checkbox" checked={prefs.effects} disabled={!prefs.soundOn} onChange={(e) => set({ effects: e.target.checked })} />Gentle interaction sounds</label>
              </div>
              <p className="text-xs text-mute">Calm, generated sounds. Every environment also works in silence.</p>
              {message && <p role="alert" className="text-xs">{message}</p>}
            </section>
          )}
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="sound-pill ml-auto flex items-center gap-2">
            <Headphones size={15} /><span className="sound-pill-label">{!prefs.soundOn ? 'Sound off' : prefs.muted ? 'Muted' : any ? 'Playing' : 'Sound'}</span>
            {any && !prefs.muted && <span className="eq" aria-hidden="true"><i /><i /><i /></span>}
          </button>
        </div>, host)}
    </Ctx.Provider>
  );
}
