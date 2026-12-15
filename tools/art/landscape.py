"""Shared landscape building: heightfields, colouring, perspective tree scattering."""
import math
import numpy as np
import cv2
from paint import *  # noqa
import terrain as T


def grid(N):
    yy, xx = np.mgrid[0:N, 0:N].astype(F)
    return xx, yy


def bump(xx, yy, N, x0, y0, r, a, ry=None, wrap=True):
    dx = np.abs(xx - x0)
    if wrap:
        dx = np.minimum(dx, N - dx)
    return a * np.exp(-((dx / r) ** 2 + ((yy - y0) / (ry or r * 0.8)) ** 2))


def heightfield(N, seed, cam_y, massifs, peak=420, foot=95, foot_from=(260, 650), meadow=26, meadow_from=(30, 260),
                big_cell=520, extra=None, erode=25, gully=22, fine=4):
    xx, yy = grid(N)
    d = yy - cam_y
    env = np.zeros((N, N), F)
    for (x0, y0, r, a) in massifs:
        env += bump(xx, yy, N, x0, y0, r, a)
    env = np.minimum(env, 1.35)
    big = T.ridged(N, big_cell, seed, 5, gain=1.6)
    big = T.warp(big, 180, 500, seed + 1)
    big = blur(big, 2.2)
    h = peak * env * (0.4 + 0.75 * big)
    ft = blur(T.ridged(N, 300, seed + 2, 5, gain=1.6), 1.5)
    ft = T.warp(ft, 80, 300, seed + 3)
    h += ft * foot * smooth(foot_from[0], foot_from[1], d) * (1 - 0.6 * smooth(1000, 1400, d))
    h += (fbm(N, N, 160, seed + 4, 4, wrap=True) - 0.5) * meadow * smooth(meadow_from[0], meadow_from[1], d)
    if extra is not None:
        h += extra(xx, yy, d)
    h = T.thermal_erode(h, erode, 1.4, 0.35)
    if gully:
        h = T.gullies(h, gully, seed + 5)
    h += (fbm(N, N, 30, seed + 6, 3, wrap=True) - 0.5) * fine * smooth(350, 700, d)
    return h, d


def colorize(h, d, pal, seed, forest=0.5, forest_near=200, forest_far=None, snowline=300, rock_from=80,
             forest_alt=(300, 420), meadow_tex=1.0, snow_slope=(2.4, 1.3)):
    N = h.shape[0]
    gy, gx = np.gradient(h)
    slope = np.hypot(gx, gy)
    nz = fbm(N, N, 40, seed + 21, 4, wrap=True)
    g0, g1, g2 = (hexc(c) for c in pal['grass'])
    grass = mix(g0, g1, nz[..., None])
    grass = mix(grass, g2, (smooth(0.3, 0.9, slope) * 0.6)[..., None])
    patches = smooth(0.45, 0.7, fbm(N, N, 90, seed + 26, 4, wrap=True))
    grass = mix(grass, hexc(pal.get('meadow_light', pal['grass'][1])), (patches * 0.35 * meadow_tex)[..., None])
    fm = fbm(N, N, 110, seed + 22, 5, wrap=True)
    thr = 1 - forest
    fmask = smooth(thr - 0.05, thr + 0.05, fm + 0.08 * smooth(10, 40, h) - 0.9 * smooth(*forest_alt, h))
    fmask *= smooth(1.5, 0.9, slope) * smooth(forest_near, forest_near + 130, d)
    if forest_far is not None:
        fmask *= 1 - smooth(forest_far, forest_far + 200, d)
    canopy = np.clip(fbm(N, N, 2.5, seed + 23, 2, wrap=True), 0, 1)
    f0, f1 = hexc(pal['forest'][0]), hexc(pal['forest'][1])
    forest_c = mix(f0, f1, (canopy ** 1.5)[..., None])
    alb = mix(grass, forest_c, fmask[..., None])
    rock = mix(hexc(pal['rock'][0]), hexc(pal['rock'][1]), fbm(N, N, 14, seed + 24, 3, wrap=True)[..., None])
    rmask = smooth(0.9, 1.7, slope) * smooth(rock_from, rock_from + 120, h)
    alb = mix(alb, rock, rmask[..., None])
    sl = snowline + (fbm(N, N, 90, seed + 25, 4, wrap=True) - 0.5) * 160
    smask = smooth(sl - 25, sl + 25, h) * smooth(snow_slope[0], snow_slope[1], slope)
    alb = mix(alb, hexc(pal['snow']), smask[..., None])
    h2 = h + fmask * canopy * 6
    return alb, h2, dict(forest=fmask, slope=slope, snow=smask, rock=rmask)


def fog_factor(z, hworld, density, fog_height, falloff, fmax):
    hf = np.exp(-np.maximum(hworld - fog_height, 0) / falloff)
    return np.clip(1 - np.exp(-z * density * (0.35 + 0.65 * hf)), 0, fmax)


def scatter_conifers(ctx, hm, fmask, depth, cam, yaw, fov, horizon, W, H, pal, seed, fog, spacing=6.0,
                     zrange=(40, 900), height=(9, 16), sun_side=1, rim=None, width=0.42, min_px=3.0, density_mask=None,
                     tree_fn=None, screen_mask=None):
    """Paint conifers on forested terrain in perspective. Returns list of (sx, sy, z, h_px)."""
    rng = np.random.default_rng(seed)
    N = hm.shape[0]
    fwd = np.array([math.cos(yaw), math.sin(yaw)])
    right = np.array([-fwd[1], fwd[0]])
    t = math.tan(fov / 2)
    z0, z1 = zrange
    area = 0.5 * (z1 ** 2 - z0 ** 2) * 2 * t
    n = int(area / (spacing ** 2))
    # uniform samples in the frustum wedge
    u = rng.random(n)
    z = np.sqrt(z0 ** 2 + u * (z1 ** 2 - z0 ** 2))
    lat = (rng.random(n) * 2 - 1) * t * z * 1.05
    wx = cam[0] + fwd[0] * z + right[0] * lat
    wy = cam[1] + fwd[1] * z + right[1] * lat
    ix = np.mod(wx, N - 1).astype(int)
    iy = np.clip(wy, 0, N - 1).astype(int)
    m = fmask[iy, ix]
    if density_mask is not None:
        m = m * density_mask(wx, wy, z)
    keep = rng.random(n) < m
    wx, wy, z = wx[keep], wy[keep], z[keep]
    wxm = np.mod(wx, N - 1)
    hz = T.sample_h(hm, wxm, wy)
    sx, sy, zz = T.project(cam, yaw, fov, horizon, W, wx, wy, hz)
    th = rng.uniform(*height, len(z))
    focal = (W / 2) / t
    hpx = th * focal / zz
    ok = (sx > -40) & (sx < W + 40) & (sy > 0) & (sy < H + 60) & (hpx >= min_px)
    # depth test at the base
    sxi = np.clip(sx.astype(int), 0, W - 1)
    syi = np.clip((sy - 1).astype(int), 0, H - 1)
    dmap = np.abs(depth[syi, sxi])
    ok &= (dmap == 0) | (dmap > zz * 0.93)
    if screen_mask is not None:
        ok &= screen_mask(sx, sy) > rng.random(len(sx))
    idx = np.where(ok)[0]
    idx = idx[np.argsort(-zz[idx])]
    lit0, dark0 = hexc(pal['tree'][0]), hexc(pal['tree'][1])
    fogc = hexc(fog['color'])
    out = []
    for i in idx:
        f = float(fog_factor(zz[i], hz[i], fog['density'], fog['height'], fog['falloff'], fog['max']))
        v = rng.normal(0, 0.03)
        lc = np.clip(mix(lit0 + v, fogc, f), 0, 1)
        dc = np.clip(mix(dark0 + v * 0.5, fogc, f), 0, 1)
        rc = None if rim is None else mix(hexc(rim), fogc, f)
        if tree_fn:
            tree_fn(ctx, sx[i], sy[i] + 1, hpx[i], lc, dc, rng, f)
        elif hpx[i] < 9:
            conifer(ctx, sx[i], sy[i] + 1, hpx[i], width * rng.uniform(0.8, 1.2), lc, dc, sun_side, rng=rng, trunk=dc, rim=rc)
        else:
            pine(ctx, sx[i], sy[i] + 1, hpx[i], width * rng.uniform(0.85, 1.15), lc, dc, sun_side, rng=rng)
        out.append((sx[i], sy[i], zz[i], hpx[i]))
    return out


def painterly(img, strength=1.0):
    """Edge-preserving smoothing for a painted (not rendered) look."""
    u8 = to_u8(img)
    sm = cv2.edgePreservingFilter(u8, flags=cv2.RECURS_FILTER, sigma_s=12 * strength, sigma_r=0.18)
    return mix(img, sm.astype(F) / 255, 0.65)
