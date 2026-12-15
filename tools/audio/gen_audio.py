"""Generate Xenova's calm ambience loops, music beds and soft interaction sounds.

Everything is synthesised here (no samples), so there are no third-party audio
licences. Loops are seamless (crossfaded at the seam) and loudness-normalised
so no environment is louder than another.

python3 gen_audio.py <out_dir>
"""
import os, subprocess, sys
import numpy as np
from scipy import signal

SR = 44100
rng = np.random.default_rng(7)


# ------------------------------------------------------------- primitives
def white(n):
    return rng.standard_normal(n).astype(np.float64)


def pink(n):
    b = [0.049922035, -0.095993537, 0.050612699, -0.004408786]
    a = [1, -2.494956002, 2.017265875, -0.522189400]
    return signal.lfilter(b, a, white(n)) * 3.5


def brown(n):
    x = np.cumsum(white(n)) * 0.02
    return signal.lfilter([1, -1], [1, -0.995], x)


def smooth_env(n, rate_hz, lo=0.0, hi=1.0, seed=None):
    """Slow random envelope between lo and hi (cubic interpolated)."""
    r = np.random.default_rng(seed)
    pts = max(4, int(n / SR * rate_hz) + 4)
    v = r.random(pts)
    x = np.linspace(0, pts - 3, n)
    i = np.floor(x).astype(int)
    f = x - i
    p0, p1, p2, p3 = v[i], v[i + 1], v[i + 2], v[np.minimum(i + 3, pts - 1)]
    out = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))
    out = (out - out.min()) / (out.max() - out.min() + 1e-9)
    return lo + (hi - lo) * out


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], btype='band', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, btype='low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, btype='high', fs=SR, output='sos'), x)


def varlp(x, cutoff, block=512):
    """One-pole low-pass with a time-varying cutoff (Hz array, one value per sample)."""
    out = np.empty_like(x)
    z = np.zeros(1)
    for s in range(0, len(x), block):
        fc = float(np.mean(cutoff[s:s + block]))
        a = np.exp(-2 * np.pi * fc / SR)
        y, z = signal.lfilter([1 - a], [1, -a], x[s:s + block], zi=z)
        out[s:s + block] = y
    return out


def reverb(x, seconds=2.4, mix=0.25, damp=3000):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = white(n) * np.exp(-t * 6.0 / seconds)
    ir = lp(ir, damp)
    ir /= np.sqrt(np.sum(ir ** 2))
    wet = signal.fftconvolve(x, ir)[:len(x)]
    return x * (1 - mix) + wet * mix


def stereo(l, r=None, width=0.6):
    if r is None:
        d = int(0.011 * SR)
        r = np.concatenate([l[-d:], l[:-d]])
    m = (l + r) / 2
    s = (l - r) / 2 * width
    return np.stack([m + s, m - s], axis=1)


def seamless(x, loop_s, fade_s=4.0):
    L, F = int(loop_s * SR), int(fade_s * SR)
    assert len(x) >= L + F
    t = np.linspace(0, np.pi / 2, F)
    out = x[:L].copy()
    out[:F] = x[:F] * np.sin(t)[:, None] ** 1 + x[L:L + F] * np.cos(t)[:, None]
    return out


def normalise(x, rms_db=-30.0, peak_db=-9.0):
    rms = np.sqrt(np.mean(x ** 2))
    x = x * (10 ** (rms_db / 20) / (rms + 1e-12))
    pk = np.max(np.abs(x))
    lim = 10 ** (peak_db / 20)
    if pk > lim:  # soft limiter rather than clipping
        x = np.tanh(x / lim * 0.9) * lim / np.tanh(0.9)
    return x


def chirp_bird(dur=0.35, f0=3200, f1=4200, vib=18):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f0 + (f1 - f0) * np.sin(np.pi * t / dur) + 120 * np.sin(2 * np.pi * vib * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.sin(np.pi * t / dur) ** 2
    return np.sin(ph) * env


def place(track, snd, at, gain):
    i = int(at * SR)
    if i >= len(track):
        return
    j = min(len(track), i + len(snd))
    track[i:j] += snd[:j - i] * gain


# ------------------------------------------------------------- ambiences
def wind_bed(n, seed, base=380, depth=260, level=1.0, gust_rate=0.06):
    env = smooth_env(n, gust_rate, 0.35, 1.0, seed)
    cut = base + depth * smooth_env(n, gust_rate * 1.4, 0, 1, seed + 1)
    x = varlp(pink(n), cut)
    leaves = bp(white(n), 1800, 6000) * smooth_env(n, 0.15, 0.0, 1.0, seed + 2) ** 2 * 0.08
    return (x * env + leaves * env) * level


def distant_birds(n, seed, every=(18, 40), gain=0.03):
    t = np.zeros(n)
    r = np.random.default_rng(seed)
    at = r.uniform(4, 10)
    while at < n / SR - 2:
        call = np.concatenate([chirp_bird(r.uniform(0.18, 0.32), r.uniform(2600, 3400), r.uniform(3600, 4400)), np.zeros(int(0.12 * SR)),
                               chirp_bird(r.uniform(0.14, 0.26), r.uniform(2900, 3600), r.uniform(3800, 4600))])
        place(t, call, at, gain * r.uniform(0.6, 1.0))
        at += r.uniform(*every)
    return reverb(lp(t, 5000), 2.8, 0.55, 4200)


def stream(n, seed):
    a = bp(white(n), 500, 2400) * smooth_env(n, 3.5, 0.5, 1.0, seed) * 0.35
    b = bp(white(n), 1800, 5200) * smooth_env(n, 6.0, 0.2, 1.0, seed + 1) ** 2 * 0.12
    c = lp(brown(n), 300) * 0.6
    # small bubbling droplets
    d = np.zeros(n)
    r = np.random.default_rng(seed + 3)
    for at in np.cumsum(r.exponential(0.12, int(n / SR / 0.12))):
        if at * SR >= n - SR: break
        f = r.uniform(600, 1500); dur = r.uniform(0.02, 0.06)
        tt = np.arange(int(dur * SR)) / SR
        place(d, np.sin(2 * np.pi * (f + 2000 * tt) * tt) * np.exp(-tt * 70), at, r.uniform(0.005, 0.02))
    return a + b + c + d


def rain(n, seed, level=1.0):
    hiss = hp(pink(n), 900) * 0.5
    patter = np.zeros(n)
    r = np.random.default_rng(seed)
    times = np.cumsum(r.exponential(0.004, int(n / SR / 0.004)))
    for at in times:
        i = int(at * SR)
        if i >= n - 200: break
        patter[i] += r.uniform(-1, 1) * r.uniform(0.2, 1.0)
    patter = bp(patter, 1500, 7000) * 1.6
    body = lp(brown(n), 500) * 0.9
    env = smooth_env(n, 0.05, 0.8, 1.0, seed + 2)
    return (hiss + patter + body) * env * level


def waves(n, seed):
    out = lp(brown(n), 400) * 0.5
    r = np.random.default_rng(seed)
    at = 0.0
    while at < n / SR:
        dur = r.uniform(6.5, 10.0)
        m = int(dur * SR)
        t = np.arange(m) / SR
        attack = r.uniform(2.2, 3.4)
        env = np.where(t < attack, np.sin(np.pi / 2 * t / attack) ** 2, np.exp(-(t - attack) / r.uniform(1.6, 2.6)))
        cut = 300 + 1500 * env ** 1.5
        wv = varlp(pink(m), cut) * env * r.uniform(0.8, 1.1)
        wash = bp(white(m), 1500, 5000) * np.clip(env - 0.55, 0, 1) ** 2 * 0.25
        place(out, wv + wash, at, 1.0)
        at += r.uniform(5.5, 9.5)
    return out


def fire(n, seed):
    rumble = lp(brown(n), 180) * smooth_env(n, 0.8, 0.6, 1.0, seed) * 1.2
    crack = np.zeros(n)
    r = np.random.default_rng(seed + 1)
    at = 0.0
    while at < n / SR - 0.5:
        at += r.exponential(0.32)
        dur = r.uniform(0.003, 0.018)
        m = max(8, int(dur * SR))
        burst = white(m) * np.exp(-np.arange(m) / (m / 4))
        place(crack, burst, at, r.uniform(0.02, 0.12) ** 1.4)
    crack = bp(crack, 900, 4500) * 1.6
    hiss = bp(white(n), 2500, 6000) * 0.015
    return rumble + crack + hiss


def crickets(n, seed, gain=0.012):
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    out = np.zeros(n)
    for k in range(3):
        f = r.uniform(4200, 5200)
        rate = r.uniform(2.2, 3.4)
        pulse = (0.5 + 0.5 * np.sin(2 * np.pi * rate * t + r.uniform(0, 6))) ** 8
        trill = (0.5 + 0.5 * np.sin(2 * np.pi * 32 * t)) ** 2
        env = smooth_env(n, 0.04, 0.2, 1.0, seed + k)
        out += np.sin(2 * np.pi * f * t) * pulse * trill * env
    return lp(out, 6000) * gain


def room(n, seed):
    return lp(brown(n), 140) * 0.6 + hp(lp(pink(n), 900), 120) * 0.05


AMBIENCES = {
    'forest': lambda n: wind_bed(n, 1, 420, 300, 1.0) + distant_birds(n, 2, (20, 45), 0.025),
    'stream': lambda n: stream(n, 3) * 0.8 + wind_bed(n, 4, 360, 200, 0.35) + distant_birds(n, 5, (28, 55), 0.018),
    'fire': lambda n: fire(n, 6) + wind_bed(n, 7, 260, 120, 0.25),
    'wind': lambda n: wind_bed(n, 8, 330, 380, 1.0, 0.045) + distant_birds(n, 9, (35, 60), 0.014),
    'rain': lambda n: rain(n, 10) + room(n, 11) * 0.5,
    'night': lambda n: wind_bed(n, 12, 260, 140, 0.45) + crickets(n, 13) + room(n, 14) * 0.3,
    'ocean': lambda n: waves(n, 15) + wind_bed(n, 16, 300, 160, 0.25),
    'library': lambda n: room(n, 17) + rain(n, 18, 0.18),
}


# ------------------------------------------------------------- music beds
def tone(freq, dur, amp, partials=((1, 1.0), (2, 0.18), (3, 0.06)), attack=0.02, decay=2.5):
    m = int(dur * SR)
    t = np.arange(m) / SR
    out = np.zeros(m)
    for k, a in partials:
        out += np.sin(2 * np.pi * freq * k * t * (1 + 0.0004 * k)) * a * np.exp(-t * k * 1.0 / decay)
    env = np.minimum(1, t / attack)
    return out * env * amp


def note(m):
    return 440 * 2 ** ((m - 69) / 12)


def piano_bed(n):
    out = np.zeros(n)
    r = np.random.default_rng(21)
    scale = [60, 62, 64, 67, 69, 72, 74, 76]  # C major pentatonic + extensions
    chords = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]]
    at = 0.5; bar = 0
    while at < n / SR - 6:
        if bar % 2 == 0:
            for mnote in chords[(bar // 2) % 4]:
                place(out, tone(note(mnote), 7, 0.10, attack=0.04, decay=3.5), at, 1)
        for _ in range(r.integers(2, 4)):
            place(out, tone(note(int(r.choice(scale))), 5, 0.16, attack=0.01, decay=2.2), at + r.uniform(0, 3.2), 1)
        at += 4.0; bar += 1
    return reverb(lp(out, 3500), 3.2, 0.45, 3000)


def pad_bed(n):
    out = np.zeros(n)
    chords = [[48, 55, 59, 64], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 55, 62]]
    at = 0.0; i = 0
    while at < n / SR:
        m = int(9.5 * SR)
        t = np.arange(m) / SR
        env = np.minimum(1, t / 3.0) * np.minimum(1, (9.5 - t) / 3.0)
        c = np.zeros(m)
        for mn in chords[i % 4]:
            f = note(mn)
            for det in (-0.12, 0.12):
                c += np.sin(2 * np.pi * f * (1 + det / 100) * t) * 0.05 + np.sin(2 * np.pi * 2 * f * t) * 0.008
        place(out, c * env, at, 1)
        at += 8.0; i += 1
    return reverb(lp(out, 2200), 3.5, 0.5, 2200)


# ------------------------------------------------------------- effects
def sfx_pour():
    n = int(2.4 * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / 0.25) * np.minimum(1, (2.4 - t) / 0.8)
    x = bp(white(n), 700, 3000) * smooth_env(n, 9, 0.3, 1.0, 31) * env * 0.4
    return reverb(x, 1.2, 0.3)


def sfx_bloom():
    n = int(2.6 * SR); out = np.zeros(n)
    place(out, tone(note(79), 2.4, 0.22, partials=((1, 1), (2.76, 0.18), (5.4, 0.05)), attack=0.01, decay=1.2), 0.0, 1)
    place(out, tone(note(84), 2.0, 0.18, partials=((1, 1), (2.76, 0.18), (5.4, 0.05)), attack=0.01, decay=1.1), 0.18, 1)
    return reverb(out, 2.2, 0.4)


def sfx_chime():
    n = int(3.0 * SR); out = np.zeros(n)
    for i, m in enumerate((72, 76, 79)):
        place(out, tone(note(m), 2.4, 0.16, partials=((1, 1), (2.76, 0.15), (5.4, 0.04)), attack=0.01, decay=1.0), i * 0.16, 1)
    return reverb(out, 2.4, 0.45)


def sfx_complete():
    n = int(4.0 * SR); out = np.zeros(n)
    for i, m in enumerate((67, 72, 76)):
        place(out, tone(note(m), 3.4, 0.15, partials=((1, 1), (2.0, 0.2), (3.0, 0.05)), attack=0.02, decay=1.6), i * 0.35, 1)
    return reverb(out, 3.0, 0.5)


def sfx_rustle():
    n = int(1.4 * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / 0.15) * np.exp(-np.maximum(0, t - 0.3) * 3)
    return bp(white(n), 1500, 6500) * smooth_env(n, 22, 0.1, 1.0, 41) ** 2 * env * 0.3


def sfx_thunder():
    # a soft, distant roll: slow swell, deep low-pass, no crack
    n = int(7.0 * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / 2.2) ** 2 * np.exp(-np.maximum(0, t - 2.2) / 1.6)
    x = lp(brown(n), 140) * env * smooth_env(n, 3, 0.6, 1.0, 51)
    return reverb(x, 3.0, 0.5, 800)


def sfx_step():
    n = int(0.12 * SR); t = np.arange(n) / SR
    return lp(white(n), 900) * np.exp(-t * 45) * 0.3


def export(x, path, kbps=96):
    if x.ndim == 1:
        x = stereo(x)
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    raw = path + '.raw'
    pcm.tofile(raw)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', raw,
                    '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', path], check=True)
    os.remove(raw)


if __name__ == '__main__':
    out = sys.argv[1]
    only = sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    LOOP, FADE = 64.0, 4.0
    n = int((LOOP + FADE) * SR)
    for name, fn in AMBIENCES.items():
        if only and name not in only: continue
        x = fn(n)
        x = stereo(x, None, 0.7)
        x = seamless(x, LOOP, FADE)
        x = normalise(x, -30.0, -12.0)
        export(x, f'{out}/amb-{name}.mp3', 96)
        print('ambience', name, flush=True)
    for name, fn in (('piano', piano_bed), ('pad', pad_bed)):
        if only and name not in only: continue
        x = stereo(fn(n), None, 0.8)
        x = seamless(x, LOOP, FADE)
        x = normalise(x, -31.0, -12.0)
        export(x, f'{out}/music-{name}.mp3', 96)
        print('music', name, flush=True)
    for name, fn in (('pour', sfx_pour), ('bloom', sfx_bloom), ('chime', sfx_chime), ('complete', sfx_complete), ('rustle', sfx_rustle), ('thunder', sfx_thunder)):
        if only and name not in only: continue
        x = normalise(fn(), -36.0 if name in ("pour", "rustle") else -40.0 if name == "thunder" else -33.0, -16.0)
        export(x, f'{out}/sfx-{name}.mp3', 80)
        print('sfx', name, flush=True)
