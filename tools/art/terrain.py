"""Heightfield terrain: generation, world-space shading and rendering via libterrain (C)."""
import ctypes, math, os, subprocess
import numpy as np
import cv2
from paint import F, noise, fbm, hexc, mix, smooth, blur

HERE = os.path.dirname(os.path.abspath(__file__))
_LIB = None


def lib():
    global _LIB
    if _LIB is None:
        so = os.environ.get('XENOVA_TERRAIN_SO', os.path.join('/tmp', 'xenova_libterrain.so'))
        if not os.path.exists(so):
            subprocess.check_call(['gcc', '-O3', '-ffast-math', '-shared', '-fPIC', os.path.join(HERE, 'terrain.c'), '-o', so, '-lm'])
        _LIB = ctypes.CDLL(so)
        fp = ctypes.POINTER(ctypes.c_float)
        _LIB.render.argtypes = [fp, fp, ctypes.c_int, fp, fp, ctypes.c_int, ctypes.c_int] + [ctypes.c_float] * 9 + \
            [fp, ctypes.c_float, ctypes.c_float, ctypes.c_float, ctypes.c_float, ctypes.c_float, fp, ctypes.c_void_p]
    return _LIB


def _p(a):
    return a.ctypes.data_as(ctypes.POINTER(ctypes.c_float))


# ------------------------------------------------------------- generation
def ridged(N, cell, seed, octaves=7, offset=1.0, gain=2.1, wrap=True):
    total = np.zeros((N, N), F)
    weight = np.ones((N, N), F)
    amp = 1.0
    norm = 0.0
    for i in range(octaves):
        n = noise(N, N, max(2.0, cell / 2 ** i), seed * 31 + i * 7, wrap) * 2 - 1
        sig = offset - np.abs(n)
        sig = sig * sig * weight
        weight = np.clip(sig * gain, 0, 1)
        total += sig * amp
        norm += amp
        amp *= 0.52
    return total / norm


def warp(field, amount, cell, seed):
    N = field.shape[0]
    dx = (fbm(N, N, cell, seed, 4, wrap=True) - 0.5) * amount
    dy = (fbm(N, N, cell, seed + 1, 4, wrap=True) - 0.5) * amount
    xx, yy = np.meshgrid(np.arange(N, dtype=F), np.arange(N, dtype=F))
    return cv2.remap(field, (xx + dx).astype(F), (yy + dy).astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def thermal_erode(h, iters=20, talus=0.9, rate=0.25):
    for _ in range(iters):
        acc = np.zeros_like(h)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            nb = np.roll(h, (dy, dx), (0, 1))
            d = h - nb
            move = np.where(d > talus, (d - talus) * rate * 0.25, 0)
            acc -= move
            acc += np.roll(move, (-dy, -dx), (0, 1))
        h = h + acc
    return h


def gullies(h, amount, seed):
    """Fake hydraulic erosion: carve slope-aligned channels into steep areas."""
    N = h.shape[0]
    gy, gx = np.gradient(blur(h, 3))
    slope = np.hypot(gx, gy)
    n = fbm(N, N, 9, seed, 3, wrap=True)
    ch = 1 - np.abs(2 * n - 1)
    ch = ch ** 3
    return h - ch * amount * smooth(0.6, 1.6, slope)


# ---------------------------------------------------------------- shading
def shadow_map(h, sun_az, sun_el, scale=1.0):
    """1 = lit, 0 = in cast shadow. Sun azimuth in radians (direction light travels *from*)."""
    N = h.shape[0]
    deg = math.degrees(sun_az)
    # rotate so the sun shines along +x
    M = cv2.getRotationMatrix2D((N / 2, N / 2), deg, 1.0)
    rot = cv2.warpAffine(h, M, (N, N), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    t = math.tan(sun_el) / scale
    xs = np.arange(N, dtype=F)[None, :]
    run = np.maximum.accumulate(rot + xs * t, axis=1)
    lit = (rot + xs * t >= run - 0.5).astype(F)
    lit = cv2.GaussianBlur(lit, (0, 0), 1.2)
    Mi = cv2.getRotationMatrix2D((N / 2, N / 2), -deg, 1.0)
    back = cv2.warpAffine(lit, Mi, (N, N), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return np.clip(back, 0, 1)


def shade(h, albedo, sun_az, sun_el, sun_rgb, sky_rgb, ambient=0.45, ao_amt=0.6, z_scale=1.0, shadow_soft=1.0, shadows=True):
    gy, gx = np.gradient(h * z_scale)
    nx, ny, nz = -gx, -gy, np.ones_like(h)
    inv = 1 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx * inv, ny * inv, nz * inv
    L = np.array([math.cos(sun_az) * math.cos(sun_el), math.sin(sun_az) * math.cos(sun_el), math.sin(sun_el)], F)
    # light comes FROM the sun direction: sun_az is where the sun sits as seen from the terrain
    diff = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    sh = shadow_map(h * z_scale, math.atan2(-L[1], -L[0]), sun_el) if shadows else np.ones_like(h)
    if shadow_soft:
        sh = blur(sh, shadow_soft)
    sky = 0.55 + 0.45 * nz
    ao = np.clip(1 + (h - blur(h, 6)) * 0.08 + (h - blur(h, 24)) * 0.03, 0.4, 1.2)
    ao = 1 - (1 - ao) * ao_amt
    light = diff[..., None] * sh[..., None] * hexc(sun_rgb) + (sky * ambient * ao)[..., None] * hexc(sky_rgb)
    return albedo * light, dict(diff=diff, shadow=sh, nz=nz, slope=np.sqrt(gx * gx + gy * gy))


def render(hm, col, W, H, cam, yaw, fov, horizon, zmin=1, zmax=6000, step=0.0018, fog='#c9d6e4', fog_density=0.0006,
           fog_height=0.0, fog_falloff=60.0, fog_max=0.95, water_level=None, water='#3a6f86', ss=2, zstart=None):
    """Returns (rgba straight alpha float32 HxWx4, depth HxW; negative depth = water)."""
    L = lib()
    if zstart is not None:
        zs_keep = np.ascontiguousarray(np.repeat(zstart, ss).astype(F))
    Ws, Hs = W * ss, H * ss
    out = np.zeros((Hs, Ws, 4), F)
    dep = np.zeros((Hs, Ws), F)
    hm = np.ascontiguousarray(hm, F)
    col = np.ascontiguousarray(col, F)
    fogc = np.ascontiguousarray(hexc(fog), F)
    wc = np.ascontiguousarray(hexc(water), F)
    L.render(_p(hm), _p(col), hm.shape[0], _p(out), _p(dep), Ws, Hs,
             cam[0], cam[1], cam[2], yaw, fov, horizon * ss, zmin, zmax, step,
             _p(fogc), fog_density, fog_height, fog_falloff, fog_max,
             water_level if water_level is not None else -1e9, _p(wc),
             None if zstart is None else zs_keep.ctypes.data)
    if ss > 1:
        prem = out.copy()
        prem[..., :3] *= prem[..., 3:4]
        prem = cv2.resize(prem, (W, H), interpolation=cv2.INTER_AREA)
        a = prem[..., 3:4]
        rgb = np.where(a > 1e-5, prem[..., :3] / np.maximum(a, 1e-5), 0)
        out = np.concatenate([rgb, a], axis=2)
        dep = cv2.resize(dep, (W, H), interpolation=cv2.INTER_NEAREST)
    return out, dep


def project(cam, yaw, fov, horizon, W, wx, wy, wz):
    """World point -> (screen x, screen y, depth)."""
    fx, fy = math.cos(yaw), math.sin(yaw)
    rx, ry = -fy, fx
    dx, dy = wx - cam[0], wy - cam[1]
    z = dx * fx + dy * fy
    u = dx * rx + dy * ry
    t = math.tan(fov / 2)
    focal = (W / 2) / t
    sx = W / 2 + u * focal / np.maximum(z, 1e-3)
    sy = horizon - (wz - cam[2]) * focal / np.maximum(z, 1e-3)
    return sx, sy, z


def sample_h(hm, x, y):
    N = hm.shape[0]
    x = np.clip(x, 0, N - 1.001)
    y = np.clip(y, 0, N - 1.001)
    ix, iy = x.astype(int), y.astype(int)
    fx, fy = x - ix, y - iy
    return (hm[iy, ix] * (1 - fx) * (1 - fy) + hm[iy, ix + 1] * fx * (1 - fy) + hm[iy + 1, ix] * (1 - fx) * fy + hm[iy + 1, ix + 1] * fx * fy)
