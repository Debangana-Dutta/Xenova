import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStudyRoom } from '../study/StudyRoom';
import { EVENT, readAtmosphere, saveAtmosphere } from '../study/atmosphereStore';
import { Pause, Play } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import LivingScene from '../scenes/LivingScene';

// Each page gets its own painted landscape (light = day, dark = night).
const PAGES = [
  [/^\/(login|register)?$/, 'valley', [38, 58]],
  [/^\/dashboard/, 'meadow', [55, 55]],
  [/^\/finance/, 'lake', [50, 50]],
  [/^\/calendar/, 'grove', [50, 55]],
  [/^\/growth/, 'valley', [50, 55]],
  [/./, 'pines', [50, 45]],
];

const PARTICLES = {
  valley: { day: [{ kind: 'pollen' }], night: [{ kind: 'fireflies' }, { kind: 'twinkle', amount: 0.6 }] },
  meadow: { day: [{ kind: 'pollen', amount: 0.7 }], night: [{ kind: 'fireflies', amount: 0.7 }] },
  lake: { day: [{ kind: 'glints', amount: 0.6, band: { x0: 0.42, x1: 0.62, y0: 0.62, y1: 0.98 } }], night: [{ kind: 'glints', amount: 0.5, band: { x0: 0.44, x1: 0.6, y0: 0.62, y1: 0.98 } }] },
  grove: { day: [{ kind: 'pollen', amount: 0.6 }, { kind: 'leaves', amount: 0.5 }], night: [{ kind: 'fireflies', amount: 0.8 }] },
  pines: { day: [], night: [{ kind: 'twinkle', amount: 0.4 }] },
};

export function sceneForPath(pathname) {
  const hit = PAGES.find(([re]) => re.test(pathname));
  return { scene: hit[1], focal: hit[2] };
}

export default function AmbientBackground({ pauseButton = true }) {
  const room = useStudyRoom();
  const { pathname } = useLocation();
  const { resolvedTheme } = useTheme();
  const [local, setLocal] = useState(readAtmosphere);
  const [hidden, setHidden] = useState(document.hidden);
  const { atmosphere, animate } = room ? room.prefs : local;
  useEffect(() => {
    const watch = () => setHidden(document.hidden);
    const follow = (e) => setLocal(e.detail);
    document.addEventListener('visibilitychange', watch);
    window.addEventListener(EVENT, follow);
    return () => { document.removeEventListener('visibilitychange', watch); window.removeEventListener(EVENT, follow); };
  }, []);

  // The Focus page paints its own full-screen environment.
  if (pathname.startsWith('/focus')) return null;
  const variant = ['/', '/login', '/register'].includes(pathname) ? 'auth' : 'app';
  const { scene, focal } = sceneForPath(pathname);
  const mode = resolvedTheme === 'dark' ? 'night' : 'day';
  const minimal = atmosphere === 'minimal';
  const still = !animate || minimal || hidden;
  const particles = minimal ? [] : PARTICLES[scene]?.[mode] || [];
  const toggle = () => { const next = { ...local, animate: !local.animate }; setLocal(next); saveAtmosphere(next); };

  return (
    <>
      <div aria-hidden="true" className={`atm atm-${variant} pointer-events-none fixed inset-0 -z-10`} data-atmosphere={atmosphere} data-paused={still}>
        <LivingScene scene={scene} mode={mode} still={still} focal={focal} particles={particles}
          density={atmosphere === 'immersive' ? 1.5 : 1} className="absolute inset-0" />
        <div className="atm-veil absolute inset-0" />
      </div>
      {!room && pauseButton && (
        <button type="button" onClick={toggle} aria-pressed={!animate}
          className="fixed bottom-3 left-3 z-20 rounded-full border border-white/30 bg-white/70 px-3 py-1.5 text-xs font-medium text-[#1e3a2c] shadow-sm backdrop-blur-md transition hover:bg-white/90 dark:border-white/10 dark:bg-[#0d1b18]/70 dark:text-[#e6f2ea]">
          {animate ? 'Pause motion' : 'Resume motion'}
        </button>
      )}
    </>
  );
}

// Pause/resume control for signed-out pages that place it in their own header.
export function MotionToggle({ className = '' }) {
  const [local, setLocal] = useState(readAtmosphere);
  useEffect(() => {
    const follow = (e) => setLocal(e.detail);
    window.addEventListener(EVENT, follow);
    return () => window.removeEventListener(EVENT, follow);
  }, []);
  const label = local.animate ? 'Pause motion' : 'Resume motion';
  return (
    <button type="button" onClick={() => saveAtmosphere({ ...local, animate: !local.animate })} aria-pressed={!local.animate}
      aria-label={label} title={label} className={`float-btn ${className}`}>
      {local.animate ? <Pause size={16} /> : <Play size={16} />}
    </button>
  );
}
