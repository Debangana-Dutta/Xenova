// Calm audio engine.
//
// Nothing makes a sound until the user turns sound on with a click (this is
// also what browsers require before audio may start). Ambience and music are
// long, seamless, loudness-matched loops generated for Xenova
// (tools/audio/gen_audio.py), so there are no third-party audio licences.

const base = process.env.PUBLIC_URL || '';

export const AMBIENCES = [
  { id: 'forest', name: 'Forest breeze' },
  { id: 'stream', name: 'Garden stream' },
  { id: 'fire', name: 'Fireside' },
  { id: 'wind', name: 'Mountain air' },
  { id: 'rain', name: 'Gentle rain' },
  { id: 'night', name: 'Quiet night' },
  { id: 'ocean', name: 'Soft waves' },
  { id: 'library', name: 'Study room' },
];
export const MUSIC = [
  { id: 'piano', name: 'Soft piano' },
  { id: 'pad', name: 'Calm pad' },
];
// Older saved preferences used other ids.
export const AMBIENCE_ALIASES = { crickets: 'night', cafe: 'library' };
export const normaliseAmbience = (id) => (AMBIENCES.some((a) => a.id === id) ? id : AMBIENCE_ALIASES[id] || 'forest');

const SFX_GAIN = { pour: 0.8, bloom: 0.7, chime: 0.7, complete: 0.8, rustle: 0.6, thunder: 0.9 };
// Slider 0-100 -> gain. A gentle curve; 35 (the default) is quiet.
export const volumeToGain = (v) => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.6) * 1.8;

class Engine {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.loading = new Map();
    this.now = { ambience: null, music: null };
    this.allowEffects = false;
    // levels chosen before the audio context exists are applied when it starts
    this.levels = {};
    this.muted = false;
  }

  ensure() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.bus = {};
      for (const b of ['ambience', 'music', 'sfx']) {
        const g = this.ctx.createGain();
        g.gain.value = this.levels[b] ?? 0.5;
        g.connect(this.master);
        this.bus[b] = g;
      }
      this.master.gain.value = this.muted ? 0 : 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  get running() { return Boolean(this.ctx && this.ctx.state === 'running'); }

  load(url) {
    if (this.buffers.has(url)) return Promise.resolve(this.buffers.get(url));
    if (this.loading.has(url)) return this.loading.get(url);
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`audio ${r.status}`); return r.arrayBuffer(); })
      .then((ab) => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
      .then((buf) => { this.buffers.set(url, buf); this.loading.delete(url); return buf; })
      .catch((e) => { this.loading.delete(url); throw e; });
    this.loading.set(url, p);
    return p;
  }

  // Start (or crossfade to) a looping track on a bus. Only one track per bus.
  async play(bus, id, fade = 2.5) {
    if (!this.ensure()) return false;
    const url = `${base}/audio/${bus === 'music' ? 'music' : 'amb'}-${id}.mp3`;
    const cur = this.now[bus];
    if (cur && cur.id === id && !cur.stopping) return true;
    const token = Symbol(id);
    this.now[bus] = { id, token, pending: true };
    const buf = await this.load(url);
    if (this.now[bus]?.token !== token) return false; // superseded while loading
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + fade);
    src.connect(g).connect(this.bus[bus]);
    src.start(t, Math.random() * Math.max(0, buf.duration - 1));
    if (cur && cur.src) this.fadeOut(cur, fade);
    this.now[bus] = { id, token, src, g };
    return true;
  }

  fadeOut(track, fade = 1.6) {
    if (!track || !track.src || track.stopping) return;
    track.stopping = true;
    const t = this.ctx.currentTime;
    track.g.gain.cancelScheduledValues(t);
    track.g.gain.setValueAtTime(track.g.gain.value, t);
    track.g.gain.linearRampToValueAtTime(0, t + fade);
    try { track.src.stop(t + fade + 0.05); } catch { /* already stopped */ }
  }

  stop(bus, fade = 1.6) {
    const cur = this.now[bus];
    this.now[bus] = null;
    if (cur && cur.src) this.fadeOut(cur, fade);
  }

  setVolume(bus, v) {
    this.levels[bus] = volumeToGain(v);
    if (!this.ctx) return;
    this.bus[bus].gain.setTargetAtTime(volumeToGain(v), this.ctx.currentTime, 0.12);
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.12);
  }

  // Ambient one-shots (like distant thunder) follow the ambience permission, not the effects switch.
  async ambientOneShot(name) {
    if (!this.now.ambience) return;
    this.allowEffects ? this.sfx(name) : this.sfx(name, true);
  }

  async sfx(name, force = false) {
    if (!this.allowEffects && !force) return;
    if (!this.ensure()) return;
    try {
      const buf = await this.load(`${base}/audio/sfx-${name}.mp3`);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.value = SFX_GAIN[name] ?? 0.6;
      src.connect(g).connect(this.bus.sfx);
      src.start();
    } catch { /* a missing sound is never an error the user needs to see */ }
  }

  shutdown() {
    this.stop('ambience', 0.4); this.stop('music', 0.4);
  }
}

export const engine = new Engine();
export const sfx = (name) => engine.sfx(name);
