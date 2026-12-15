"""Meadow valley (auth, landing, dashboard): terrain + painted forests, clouds, mist and meadow grass.

Layers exported for the page to animate: sky | clouds (drift) | land | mist (drift) | front.
"""
import sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from paint import *  # noqa
import terrain as T
from landscape import *  # noqa

W, H = 1920, 1080
N = 2048
CAM = (1024.0, 40.0, 50.0)
YAW = math.pi / 2
FOV = math.radians(60)
HOR = 0.6

PAL = {
    'day': dict(
        sky=[(0, '#3c7bc0'), (0.45, '#7fb3de'), (0.8, '#c7dceb'), (1, '#f3e6cc')], sun=(1700, 250), sun_c='#fff5dc', glow=0.55,
        light=('#ffe7c2', '#93b4dc'), sun_dir=(-14, 15), ambient=0.6,
        grass=('#8db04f', '#c6cc66', '#5f8a3c'), meadow_light='#d8d77a', forest=('#163424', '#3d6b3f'), rock=('#6d6862', '#a69f93'), snow='#f6f6f8',
        fog=dict(color='#c4d6ea', density=0.0009, height=10, falloff=90, max=0.92),
        tree=('#4f7d4a', '#1d3a2b'), rim='#ffe2a8',
        cloud=dict(lit='#ffffff', mid='#eef1f7', shade='#bcc7dd', deep='#93a2c2', rim='#fffaf0'), csun=(0.8, -0.6),
        mist='#eef2ee', grassfg=[('#3c6631', '#a9c766'), ('#4a7437', '#c2d47c'), ('#30542f', '#93b95c')],
        flowers=['#fbf6ec', '#f6c3d0', '#f4d56c', '#cdbcf0'], rays='#ffe8b8', vign='#13211a', grade=dict(lift=(0.01, 0.01, 0.0), gain=(1.03, 1.0, 0.97), sat=1.08),
    ),
    'night': dict(
        sky=[(0, '#050b1a'), (0.45, '#0d1f3e'), (0.8, '#1d3359'), (1, '#2c4268')], sun=(380, 200), sun_c='#f2f0de', glow=0.25,
        light=('#9fb4e0', '#22355e'), sun_dir=(160, 24), ambient=0.55,
        grass=('#2a4438', '#36524a', '#1f3530'), meadow_light='#3d5c58', forest=('#08140f', '#14281f'), rock=('#2e3646', '#4a5568'), snow='#cfd9ec',
        fog=dict(color='#2a3d60', density=0.0007, height=10, falloff=90, max=0.9),
        tree=('#1b3331', '#08130f'), rim='#8aa3d6',
        cloud=dict(lit='#a9b5d2', mid='#4f5f82', shade='#2a3754', deep='#1c2640', rim='#c3cfea'), csun=(-0.7, -0.6),
        mist='#4c6390', grassfg=[('#0a1510', '#2f4d40'), ('#0d1b14', '#3a5a4b'), ('#08120d', '#28433a')],
        flowers=['#c3cfe6', '#9eb1d6', '#e2dfc6'], rays='#c9d6ff', vign='#02050a', grade=dict(lift=(0.0, 0.006, 0.02), gain=(0.95, 0.98, 1.05), sat=0.95),
    ),
}

MASSIFS = [(600, 1750, 330, 1.0), (1350, 1850, 420, 1.15), (980, 1550, 220, 0.5), (1800, 1650, 300, 0.8), (180, 1500, 260, 0.6)]


def build_terrain(seed=3):
    h, d = heightfield(N, seed, CAM[1], MASSIFS)
    return h, d


def paint(mode, h, d, w=W, hgt=H, seed=3):
    p = PAL[mode]
    s = w / W
    night = mode == 'night'
    alb, h2, masks = colorize(h, d, p, seed, forest=0.46, forest_near=330, snowline=300)
    az, el = (math.radians(a) for a in p['sun_dir'])
    col, _ = T.shade(h2, alb, az, el, p['light'][0], p['light'][1], ambient=p['ambient'])
    hor = hgt * HOR
    rgba, dep = T.render(h2, col, w, hgt, cam=CAM, yaw=YAW, fov=FOV, horizon=hor, zmax=1990, step=0.0012,
                         fog=p['fog']['color'], fog_density=p['fog']['density'], fog_height=p['fog']['height'],
                         fog_falloff=p['fog']['falloff'], fog_max=p['fog']['max'])
    sx, sy = p['sun'][0] * s, p['sun'][1] * s
    sky_img = sky(w, hgt, p['sky'], sun=(sx, sy), sun_color=p['sun_c'], glow=p['glow'], horizon=0.62)
    if night:
        stars(sky_img, int(1700 * s * s), seed, int(hgt * 0.62), 0.85, milky=((w * 0.25, 0), (w * 0.95, hgt * 0.6), w * 0.06))
        yy, xx = np.mgrid[0:hgt, 0:w].astype(F)
        dd = np.hypot(xx - sx, yy - sy)
        moon = np.clip(26 * s - dd + 1, 0, 1)
        crater = fbm(hgt, w, 8 * s, 4, 3)
        sky_img = mix(sky_img, hexc('#f4f1e2') * (0.9 + 0.14 * crater[..., None]), moon[..., None])

    # clouds sit behind the mountains, wider than the frame so they can drift
    pad = int(200 * s)
    cw = w + pad
    specs = [(0.12 * cw, 470 * s, 520 * s, 210 * s), (0.42 * cw, 540 * s, 640 * s, 260 * s), (0.78 * cw, 430 * s, 560 * s, 200 * s),
             (0.3 * cw, 190 * s, 300 * s, 80 * s), (0.62 * cw, 140 * s, 380 * s, 95 * s), (0.95 * cw, 260 * s, 260 * s, 80 * s)]
    cl = cumulus(cw, hgt, specs, seed + 1, sun=p['csun'], **p['cloud'])

    land = np.concatenate([rgba[..., :3] * rgba[..., 3:4], rgba[..., 3:4]], axis=2)
    cv = Canvas(w, hgt)
    fog = p['fog']
    scatter_conifers(cv.ctx, h2, masks['forest'], dep, CAM, YAW, FOV, hor, w, hgt, p, seed + 30, fog,
                     spacing=5.0, zrange=(30, 1100), height=(10, 17), sun_side=-1 if night else 1, rim=p['rim'], min_px=2.5)
    trees = cv.rgba()
    land = layer_over_layer(land, trees)

    # foreground meadow grass + flowers + framing pines at the edges
    cv = Canvas(w, hgt)
    rng = np.random.default_rng(seed + 40)
    gc = [(hexc(a), hexc(b)) for a, b in p['grassfg']]
    stroke_texture(cv.ctx, w, hgt * 0.8, hgt, rng, int(6000 * s), [c[1] for c in gc] + [c[0] for c in gc], length=(4 * s, 10 * s), width=(0.8 * s, 1.8 * s), alpha=0.3)
    grass_field(cv.ctx, w, hgt * 0.86, hgt + 10, rng, int(6500 * s), gc, 12 * s, 44 * s, wind=-0.2)
    wildflowers(cv.ctx, w, hgt * 0.88, hgt, rng, int(200 * s), p['flowers'], size=(3 * s, 8 * s))
    grass_field(cv.ctx, w, hgt * 0.95, hgt + 40, rng, int(1200 * s), gc, 46 * s, 120 * s, wind=-0.26)
    front = cv.rgba()
    cvf = Canvas(w, hgt)
    lt, dk = hexc(p['tree'][0]) * 0.8, hexc(p['tree'][1]) * 0.7
    for (x, base, hh) in ((-60, 1160, 900), (110, 1130, 620), (1880, 1170, 940), (1745, 1140, 560)):
        pine(cvf.ctx, x * s, base * s, hh * s, 0.44, lt, dk, -1 if night else 1, rng=rng)
    framing = cvf.rgba()
    framing = np.concatenate([blur(framing[..., :3], 1.6 * s), blur(framing[..., 3:4], 1.6 * s)[..., None]], axis=2)
    front = layer_over_layer(front, framing)

    mist = fog_layer(cw, hgt, hor + 40 * s, 46 * s, p['mist'], 0.42 if not night else 0.38, seed + 50, cell=320 * s)
    return dict(sky=sky_img, clouds=cl, land=land, mist=mist, front=front, depth=dep)


def flatten(L, mode, w=W, hgt=H, drift=100):
    p = PAL[mode]
    s = w / W
    img = L['sky'].copy()
    img = over_premul(img, L['clouds'][:, drift:drift + w])
    img = over_premul(img, L['land'])
    img = over_premul(img, L['mist'][:, drift:drift + w])
    img = over_premul(img, L['front'])
    return finish(img, p, mode, s)


def finish(img, p, mode, s=1.0):
    if mode == 'day':
        T_ = god_rays(img, (p['sun'][0] * s, p['sun'][1] * s), strength=0.22, color=p['rays'], threshold=0.82, length=0.38)
        img = bloom(img, 0.84, 20 * s, 0.3)
    else:
        img = bloom(img, 0.62, 12 * s, 0.25)
    img = grade(img, **p['grade'])
    img = painterly(img, 1.0)
    img = vignette(img, 0.28, p['vign'])
    return grain(img, 0.006, 4)


if __name__ == '__main__':
    out = sys.argv[1]
    h, d = build_terrain()
    for mode in sys.argv[2:] or ('day', 'night'):
        L = paint(mode, h, d)
        save_rgb(flatten(L, mode), f'{out}/valley-{mode}.jpg', 88)
