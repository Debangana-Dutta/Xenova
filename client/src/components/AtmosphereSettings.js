import { useStudyRoom } from '../study/StudyRoom';
import { AMBIENCES, MUSIC } from '../study/audio';
import { setOverride, useMotionOverride, useSystemReducedMotion } from '../scenes/motionPolicy';
import { hapticsSupported } from '../study/feedback';

// Atmosphere, motion and sound preferences (saved to the account).
export default function AtmosphereSettings() {
  const { prefs, set, setSoundOn } = useStudyRoom();
  const systemReduced = useSystemReducedMotion();
  const override = useMotionOverride();
  return (
    <section className="glass grid gap-6 p-6 text-sm text-ink lg:grid-cols-2" aria-labelledby="atmo-title">
      <div className="space-y-4">
        <div>
          <h2 id="atmo-title" className="text-[15px] font-semibold">Atmosphere and motion</h2>
          <p className="mt-0.5 text-xs text-mute">How much the living landscapes move: swaying trees, drifting clouds, shimmering water and light.</p>
        </div>
        <label className="flex items-center justify-between gap-4">
          <span>Atmosphere level</span>
          <select aria-label="Atmosphere level" value={prefs.atmosphere} onChange={(e) => set({ atmosphere: e.target.value })} className="input w-40 py-2">
            {[['minimal', 'Minimal (still)'], ['natural', 'Natural'], ['immersive', 'Immersive']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="flex items-center justify-between gap-4">
          <span><strong className="block font-semibold">Scene motion</strong><span className="text-xs text-mute">When off, backgrounds become still pictures. Timer and sound are unaffected.</span></span>
          <input type="checkbox" className="switch" checked={prefs.animate} onChange={(e) => set({ animate: e.target.checked })} aria-label="Scene motion" />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>
            <strong className="block font-semibold">Animate even with reduced motion</strong>
            <span className="text-xs text-mute">
              {systemReduced
                ? 'Your device asks apps to reduce motion, so scenes are still unless you turn this on.'
                : 'Your device does not ask for reduced motion right now, so this changes nothing yet.'}
            </span>
          </span>
          <input type="checkbox" className="switch" checked={override} onChange={(e) => setOverride(e.target.checked)} aria-label="Animate even with reduced motion" />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>Focus scene brightness</span>
          <input type="range" min="60" max="120" value={prefs.brightness} onChange={(e) => set({ brightness: +e.target.value })} className="range w-40" aria-label="Focus scene brightness" />
        </label>
      </div>
      <div className="space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold">Sound</h2>
          <p className="mt-0.5 text-xs text-mute">Off by default. Nothing plays until you press play.</p>
        </div>
        <label className="flex items-center justify-between gap-4">
          <span><strong className="block font-semibold">Allow sound</strong><span className="text-xs text-mute">Ambience, music and gentle interaction sounds.</span></span>
          <input type="checkbox" className="switch" checked={prefs.soundOn} onChange={(e) => setSoundOn(e.target.checked)} aria-label="Allow sound" />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>Gentle interaction sounds</span>
          <input type="checkbox" className="switch" disabled={!prefs.soundOn} checked={prefs.effects} onChange={(e) => set({ effects: e.target.checked })} aria-label="Gentle interaction sounds" />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>
            <strong className="block font-semibold">Haptic feedback</strong>
            <span className="text-xs text-mute">
              {hapticsSupported()
                ? 'A light tap of vibration when you press buttons and switches.'
                : 'This device can’t vibrate (most computers and iPhones), so this only applies on supported phones and tablets.'}
            </span>
          </span>
          <input type="checkbox" className="switch" checked={prefs.haptics !== false} onChange={(e) => set({ haptics: e.target.checked })} aria-label="Haptic feedback" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-mute">Default ambience
            <select value={prefs.ambience} onChange={(e) => set({ ambience: e.target.value })} className="input mt-1 py-2">{AMBIENCES.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </label>
          <label className="text-xs text-mute">Music
            <select value={prefs.music} onChange={(e) => set({ music: e.target.value })} className="input mt-1 py-2">{MUSIC.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </label>
          <label className="text-xs text-mute">Ambience volume · {prefs.ambienceVolume}
            <input type="range" min="0" max="100" value={prefs.ambienceVolume} onChange={(e) => set({ ambienceVolume: +e.target.value })} className="range mt-2 w-full" />
          </label>
          <label className="text-xs text-mute">Music volume · {prefs.musicVolume}
            <input type="range" min="0" max="100" value={prefs.musicVolume} onChange={(e) => set({ musicVolume: +e.target.value })} className="range mt-2 w-full" />
          </label>
        </div>
      </div>
    </section>
  );
}
