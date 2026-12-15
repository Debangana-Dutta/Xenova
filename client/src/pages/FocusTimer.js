import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Coffee, BrainCircuit, Timer, Flame, CheckCircle2, History, Maximize2, Minimize2,
  Volume2, VolumeX, Eye, EyeOff, PanelTop, ChevronDown, Wind,
  Lamp, Flower2, Snowflake, CloudRain, Moon, Sun } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { productivityApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { useChartTheme } from '../utils/chartTheme';
import { Card, CardHeader, EmptyState, IconTile, Skeleton } from '../components/ui';
import { useTimer } from '../study/Timer';
import { useStudyRoom } from '../study/StudyRoom';
import { sfx, engine } from '../study/audio';
import GlassTooltip from '../components/GlassTooltip';
import FocusScene from '../focus/FocusScene';
import { FOCUS_SCENES, SCENE_IDS } from '../focus/scenes';
import { thumbUrl } from '../scenes/LivingScene';


// One quiet, literal icon per scene effect (lamp, petals, fire, snow, rain, moon, sun).
const EFFECT_ICONS = { lamp: Lamp, petals: Flower2, fire: Flame, snow: Snowflake, rain: CloudRain, moon: Moon, waves: Sun };
const MODE_LABELS = { focus: 'Focus session', short_break: 'Short break', long_break: 'Long break' };
const MODES = ['focus', 'short_break', 'long_break'];
const MODE_TAB_LABELS = { focus: 'Focus', short_break: 'Short break', long_break: 'Long break' };
const RADIUS = 118;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const formatTime = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const formatMinutes = (minutes) => {
  const m = Math.round(minutes || 0);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
};

const FocusTimer = () => {
  const toast = useToast();
  const chart = useChartTheme();
  const { resolvedTheme } = useTheme();
  const room = useStudyRoom();
  const { prefs, set, playing, start, pause, choose } = room;
  const { mode, lengths, secondsLeft, running, subject, setSubject, cycles: cyclesCompleted, savedCount, toggle: toggleRunning,
    reset: resetTimer, switchMode, setLength, startTime } = useTimer();
  const [sessions, setSessions] = useState([]);
  const [todaysMinutes, setTodaysMinutes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [toggles, setToggles] = useState({});
  const [curtains, setCurtains] = useState(false);
  const [thunder, setThunder] = useState(false);
  const [full, setFull] = useState(false);
  const [hideUI, setHideUI] = useState(false);
  const [idle, setIdle] = useState(false);
  const stage = useRef(null);
  const sceneId = FOCUS_SCENES[prefs.scene] ? prefs.scene : 'study';
  const scene = FOCUS_SCENES[sceneId];
  const sceneMode = resolvedTheme === 'dark' ? 'night' : 'day';
  const still = !prefs.animate || prefs.atmosphere === 'minimal';

  useEffect(() => { productivityApi.getSubjects().then((r) => setSubjects(r.data.subjects)).catch(() => {}); }, []);
  const loadSummary = useCallback(async () => { try { const { data } = await productivityApi.getSummary(); setSummary(data); } catch { /* stats stay empty */ } }, []);
  const loadSessions = useCallback(async () => {
    try {
      const { data } = await productivityApi.getFocusSessions();
      setSessions(data.sessions);
      const todayKey = new Date().toDateString();
      setTodaysMinutes(data.sessions.filter((s) => s.sessionType === 'focus' && s.completed && new Date(s.startTime).toDateString() === todayKey).reduce((sum, s) => sum + s.duration, 0));
    } catch { toast.error('Could not load your focus history'); } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { loadSessions(); loadSummary(); }, [loadSessions, loadSummary, savedCount]);
  // a soft chime when a session is saved (only if the user enabled sound)
  const firstSave = useRef(savedCount);
  useEffect(() => { if (savedCount !== firstSave.current) sfx('complete'); }, [savedCount]);

  useEffect(() => {
    if (!running) return undefined;
    document.title = `${formatTime(secondsLeft)} ${MODE_LABELS[mode]} - Xenova`;
    return () => { document.title = 'Xenova'; };
  }, [running, secondsLeft, mode]);

  // fullscreen
  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === stage.current);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else stage.current?.requestFullscreen?.().catch(() => toast.error('Fullscreen isn’t available in this browser.'));
  };
  // While a session runs, the controls fade after a few quiet seconds.
  useEffect(() => {
    if (!running) { setIdle(false); return undefined; }
    let id = setTimeout(() => setIdle(true), 5000);
    const wake = () => { setIdle(false); clearTimeout(id); id = setTimeout(() => setIdle(true), 5000); };
    window.addEventListener('pointermove', wake); window.addEventListener('keydown', wake); window.addEventListener('pointerdown', wake);
    return () => { clearTimeout(id); window.removeEventListener('pointermove', wake); window.removeEventListener('keydown', wake); window.removeEventListener('pointerdown', wake); };
  }, [running]);

  // Distant thunder: a soft roll every 40-70 seconds while the rain ambience plays.
  useEffect(() => {
    if (!thunder || sceneId !== 'rain') return undefined;
    let id;
    const next = () => { id = setTimeout(() => { engine.ambientOneShot('thunder'); stage.current?.classList.add('thunder-glow'); setTimeout(() => stage.current?.classList.remove('thunder-glow'), 3500); next(); }, 40000 + Math.random() * 30000); };
    next();
    return () => clearTimeout(id);
  }, [thunder, sceneId]);

  const chooseScene = (id) => {
    set({ scene: id });
    setCurtains(false);
    setThunder(false);
    const amb = FOCUS_SCENES[id].ambience;
    if (playing.ambience) choose('ambience', amb); else set({ ambience: amb });
  };
  const sceneOn = toggles[sceneId] !== false;
  const EffectIcon = EFFECT_ICONS[scene.toggle.id] || Sun;
  const total = lengths[mode];
  const progress = 1 - secondsLeft / total;
  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const modeIndex = MODES.indexOf(mode);
  const cycleInSet = cyclesCompleted % 4;
  const weekly = summary?.weeklyStats || [];
  const hasWeekly = weekly.some((d) => d.minutes > 0);
  const axisTick = { fontSize: 12, fill: chart.axis };

  return (
    <div className="focus-page">
      <section ref={stage} data-stage className={`focus-stage ${idle ? 'is-idle' : ''} ${hideUI ? 'ui-hidden' : ''}`} aria-label={`${scene.name} focus environment`}>
        <div key={sceneId} className="focus-scene-wrap" style={prefs.brightness === 100 ? undefined : { filter: `brightness(${prefs.brightness}%)` }}>
          <FocusScene id={sceneId} mode={sceneMode} still={still} toggles={toggles} curtains={curtains} density={prefs.atmosphere === 'immersive' ? 1.4 : 1} />
        </div>

        <div className="focus-ui">
          {/* top bar: scene name and controls */}
          <div className="focus-top">
            <div className="focus-title">
              <span className="font-display text-lg font-semibold">{scene.name}</span>
              <span className="text-xs opacity-85">{running ? MODE_LABELS[mode] : 'Ready when you are'}</span>
              <a href="#focus-stats" className="focus-more" onClick={(e) => { e.preventDefault(); document.getElementById('focus-stats')?.scrollIntoView({ behavior: 'smooth' }); }}>
                History and stats <ChevronDown size={13} />
              </a>
            </div>
            <div className="focus-tools" role="toolbar" aria-label="Environment controls">
              <button type="button" className="glass-chip" aria-pressed={sceneOn} onClick={() => setToggles({ ...toggles, [sceneId]: !sceneOn })}>
                <EffectIcon size={14} />{scene.toggle.label}: {sceneOn ? 'on' : 'off'}
              </button>
              {scene.thunder && <button type="button" className="glass-chip" aria-pressed={thunder} aria-label="Distant thunder" onClick={() => setThunder(!thunder)}>Thunder: {thunder ? 'on' : 'off'}</button>}
              {scene.indoor && <button type="button" className="glass-chip" aria-pressed={curtains} aria-label={curtains ? 'Open curtains' : 'Close curtains'} title={curtains ? 'Open curtains' : 'Close curtains'} onClick={() => setCurtains(!curtains)}><PanelTop size={14} /><span className="chip-text">{curtains ? 'Open curtains' : 'Close curtains'}</span></button>}
              <button type="button" className="glass-chip" aria-pressed={playing.ambience} onClick={() => (playing.ambience ? pause('ambience') : start('ambience', scene.ambience))}>
                {playing.ambience ? <Pause size={14} /> : <Play size={14} />}{playing.ambience ? 'Pause sound' : 'Play sound'}
              </button>
              <label className="glass-chip">
                <button type="button" className="contents" aria-label={prefs.muted ? 'Unmute' : 'Mute'} onClick={() => set({ muted: !prefs.muted })}>{prefs.muted || !prefs.soundOn ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
                <input type="range" min="0" max="100" value={prefs.ambienceVolume} onChange={(e) => set({ ambienceVolume: +e.target.value })} className="range w-20" aria-label="Ambience volume" />
              </label>
              <button type="button" className="glass-chip has-tip" aria-pressed={prefs.animate} aria-describedby="motion-tip" onClick={() => set({ animate: !prefs.animate })}>
                <Wind size={14} />Motion: {prefs.animate ? 'on' : 'off'}
                <span id="motion-tip" role="tooltip" className="chip-tip">{prefs.animate ? 'Scene is moving: trees, clouds, water and light. Turn off for a still picture.' : 'Scene is a still picture. Turn on to let trees, clouds, water and light move.'} Timer and sound keep running either way.</span>
              </button>
              <button type="button" className="glass-chip" onClick={() => setHideUI(true)} aria-label="Hide controls" title="Hide controls"><EyeOff size={14} /><span className="chip-text">Hide</span></button>
              <button type="button" className="glass-chip is-strong" onClick={toggleFull} aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'} title={full ? 'Exit fullscreen' : 'Fullscreen'}>
                {full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}<span className="chip-text">{full ? 'Exit fullscreen' : 'Fullscreen'}</span>
              </button>
            </div>
          </div>

          {/* timer */}
          <div className="focus-timer" role="region" aria-label="Timer">
            <div role="tablist" aria-label="Timer mode" className="relative grid w-full grid-cols-3 rounded-xl bg-black/10 p-1 dark:bg-white/5">
              <span aria-hidden="true" className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-white/70 shadow transition-transform duration-300 ease-out dark:bg-white/15" style={{ transform: `translateX(${modeIndex * 100}%)` }} />
              {MODES.map((m) => (
                <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchMode(m)} className={`relative z-10 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${mode === m ? 'text-ink' : 'text-ink/75 hover:text-ink'}`}>{MODE_TAB_LABELS[m]}</button>
              ))}
            </div>
            <div className="timer-ring relative my-4 flex items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 260 260" aria-hidden="true">
                <circle cx="130" cy="130" r={RADIUS} stroke="rgb(var(--line) / 0.12)" strokeWidth="7" fill="none" />
                <circle cx="130" cy="130" r={RADIUS} stroke="rgb(var(--brand))" strokeWidth="7" fill="none" strokeLinecap="round" strokeDasharray={CIRCUMFERENCE} strokeDashoffset={dashOffset} style={{ transition: 'stroke-dashoffset 1s linear' }} />
              </svg>
              <div className="absolute flex flex-col items-center" role="timer" aria-live="off">
                {mode === 'focus' ? <BrainCircuit size={18} className="mb-1 text-accent" /> : <Coffee size={18} className="mb-1 text-aqua" />}
                <span className="timer-digits font-mono font-medium leading-none tabular-nums text-ink">{formatTime(secondsLeft)}</span>
                <span className="mt-1.5 text-xs font-medium text-mute">{MODE_LABELS[mode]}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={resetTimer} className="round-ghost" aria-label="Reset timer" title="Reset"><RotateCcw size={17} /></button>
              <button onClick={toggleRunning} className="timer-start btn-primary h-12 min-w-[8rem] rounded-full px-7 text-base" aria-label={running ? 'Pause timer' : startTime ? 'Resume timer' : 'Start timer'}>
                {running ? <Pause size={18} /> : <Play size={18} className="translate-x-px" />}{running ? 'Pause' : startTime ? 'Resume' : 'Start'}
              </button>
              <span className="h-10 w-10" aria-hidden="true" />
            </div>
            <div className="timer-cycle mt-4 flex gap-1.5" role="img" aria-label={`${cycleInSet} of 4 focus sessions done before a long break`}>
              {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 w-7 rounded-full ${i < cycleInSet ? 'bg-brand' : 'bg-line/15'}`} />)}
            </div>
            <div className="timer-fields mt-4 grid w-full grid-cols-2 gap-2 text-xs">
              <label className="text-mute">Minutes
                <input type="number" min="1" max="240" list="timer-presets" disabled={running || Boolean(startTime)} value={lengths[mode] / 60 || ''}
                  onChange={(e) => setLength(Math.min(240, Math.max(1, Math.round(+e.target.value) || 1)) * 60)} className="input mt-1 py-1.5" />
              </label>
              <datalist id="timer-presets">{[5, 15, 25, 30, 45, 60, 90].map((n) => <option key={n} value={n} />)}</datalist>
              <label className="text-mute">Studying
                <select value={subject} onChange={(e) => setSubject(e.target.value)} className="input mt-1 py-1.5">
                  <option value="">No subject</option>
                  {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </label>
            </div>
          </div>

          {/* scene dock */}
          <div className="focus-dock" role="group" aria-label="Environment">
            {SCENE_IDS.map((key) => (
              <button key={key} type="button" aria-pressed={key === sceneId} onClick={() => chooseScene(key)} className={`dock-item ${key === sceneId ? 'is-on' : ''}`}>
                <img src={thumbUrl(FOCUS_SCENES[key].art, sceneMode)} alt="" loading="lazy" />
                <span>{FOCUS_SCENES[key].name}</span>
              </button>
            ))}
          </div>
        </div>
        {hideUI && <button type="button" className="glass-chip show-ui" onClick={() => setHideUI(false)}><Eye size={14} />Show controls</button>}
      </section>

      <div id="focus-stats" className="focus-below space-y-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="flex max-h-[520px] flex-col p-6 lg:col-span-1">
            <CardHeader title="Session history" subtitle="Most recent first" />
            {loading ? <div className="space-y-2.5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
              : sessions.length === 0 ? <EmptyState compact icon={History} title="No sessions yet" message="Start your first focus block." />
                : (
                  <ul className="-mr-2 space-y-2 overflow-y-auto pr-2">
                    {sessions.map((s) => (
                      <li key={s._id} className="flex items-center justify-between rounded-xl border border-line/10 bg-line/5 px-3.5 py-3">
                        <div className="flex items-center gap-3">
                          <IconTile icon={s.sessionType === 'focus' ? BrainCircuit : Coffee} tone={s.sessionType === 'focus' ? 'brand' : 'aqua'} size={16} className="!h-8 !w-8" />
                          <div>
                            <p className="text-[13px] font-semibold text-ink">{MODE_LABELS[s.sessionType]}{s.manual ? ' · not verified' : ''}</p>
                            <p className="num text-xs text-mute">{new Date(s.startTime).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                          </div>
                        </div>
                        <span className="num text-sm font-bold text-ink">{s.duration}m</span>
                      </li>
                    ))}
                  </ul>
                )}
          </Card>
          <div className="grid grid-cols-2 gap-4 lg:col-span-2">
            {[
              { icon: Timer, tone: 'brand', label: 'Focus today', value: formatMinutes(todaysMinutes), sub: 'Completed focus time' },
              { icon: CheckCircle2, tone: 'aqua', label: 'Sessions today', value: summary?.todaysCompletedSessions ?? 0, sub: 'Finished focus blocks' },
              { icon: Flame, tone: 'warn', label: 'Current streak', value: `${summary?.currentStreak ?? 0} ${summary?.currentStreak === 1 ? 'day' : 'days'}`, sub: 'Focus or activity daily' },
              { icon: BrainCircuit, tone: 'brand', label: 'All-time sessions', value: summary?.totalFocusSessions ?? 0, sub: 'Completed focus sessions' },
            ].map(({ icon, tone, label, value, sub }) => (
              <Card key={label} className="p-5">
                <div className="flex items-center gap-3"><IconTile icon={icon} tone={tone} /><p className="text-[13px] font-medium text-mute">{label}</p></div>
                <p className="num mt-3 text-[26px] font-bold leading-9 text-ink">{value}</p>
                <p className="mt-0.5 text-xs text-mute">{sub}</p>
              </Card>
            ))}
          </div>
        </div>
        <Card className="p-6">
          <CardHeader title="This week" subtitle="Minutes of completed focus sessions, last 7 days" />
          {!summary ? <Skeleton className="h-52 w-full" /> : !hasWeekly ? (
            <div className="flex h-52 items-center justify-center"><EmptyState compact icon={Timer} title="No focus time this week" message="Finish a Pomodoro and it will chart here." /></div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} stroke={chart.grid} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
                  <YAxis tickLine={false} axisLine={false} tick={axisTick} width={44} />
                  <Tooltip cursor={{ fill: chart.cursor }} content={<GlassTooltip format={(v) => formatMinutes(v)} />} />
                  <Bar dataKey="minutes" name="Focus" fill={chart.focus} radius={[6, 6, 0, 0]} maxBarSize={36} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default FocusTimer;
