"""Every Xenova terrain landscape, in light (day) and dark (night) versions."""
import math
from paint import hexc

PI = math.pi


def day(**o):
    p = dict(
        sky=[(0, '#3c7bc0'), (0.45, '#7fb3de'), (0.8, '#c7dceb'), (1, '#f3e6cc')], sun=(1700, 250), sun_c='#fff5dc', glow=0.55,
        light=('#ffe7c2', '#93b4dc'), sun_dir=(-14, 15), ambient=0.6,
        grass=('#8db04f', '#c6cc66', '#5f8a3c'), meadow_light='#d8d77a', forest=('#163424', '#3d6b3f'), rock=('#6d6862', '#a69f93'), snow='#f6f6f8',
        fog=dict(color='#c4d6ea', density=0.0009, height=10, falloff=90, max=0.92),
        tree=('#4f7d4a', '#1d3a2b'), rim='#ffe2a8', sun_side=1,
        cloud=dict(lit='#ffffff', mid='#eef1f7', shade='#bcc7dd', deep='#93a2c2', rim='#fffaf0'), csun=(0.8, -0.6),
        mist='#eef2ee', grassfg=[('#3c6631', '#a9c766'), ('#4a7437', '#c2d47c'), ('#30542f', '#93b95c')],
        flowers=['#fbf6ec', '#f6c3d0', '#f4d56c', '#cdbcf0'], rays='#ffe8b8', vign='#13211a',
        grade=dict(lift=(0.01, 0.01, 0.0), gain=(1.03, 1.0, 0.97), sat=1.08),
        water='#4f87a0', wave_hi='#ffffff', wave_amt=0.06, glitter=0.0,
    )
    p.update(o)
    return p


def night(**o):
    p = dict(
        sky=[(0, '#050b1a'), (0.45, '#0d1f3e'), (0.8, '#1d3359'), (1, '#2c4268')], sun=(380, 200), sun_c='#f2f0de', glow=0.25,
        light=('#9fb4e0', '#22355e'), sun_dir=(160, 24), ambient=0.55,
        grass=('#2a4438', '#36524a', '#1f3530'), meadow_light='#3d5c58', forest=('#08140f', '#14281f'), rock=('#2e3646', '#4a5568'), snow='#cfd9ec',
        fog=dict(color='#2a3d60', density=0.0008, height=10, falloff=90, max=0.9),
        tree=('#1b3331', '#08130f'), rim=None, sun_side=-1,
        cloud=dict(lit='#a9b5d2', mid='#4f5f82', shade='#2a3754', deep='#1c2640', rim='#c3cfea'), csun=(-0.7, -0.6),
        mist='#4c6390', grassfg=[('#0a1510', '#2f4d40'), ('#0d1b14', '#3a5a4b'), ('#08120d', '#28433a')],
        flowers=['#c3cfe6', '#9eb1d6', '#e2dfc6'], rays=None, vign='#02050a',
        grade=dict(lift=(0.0, 0.006, 0.02), gain=(0.95, 0.98, 1.05), sat=0.95),
        stars=1700, milky=((480, 0), (1820, 640), 110), moon=26,
        water='#14253f', wave_hi='#9fb4e0', wave_amt=0.05, glitter=0.0, bloom_thr=0.62, bloom=0.25,
    )
    p.update(o)
    return p


VALLEY_MASSIFS = [(600, 1750, 330, 1.0), (1350, 1850, 420, 1.15), (980, 1550, 220, 0.5), (1800, 1650, 300, 0.8), (180, 1500, 260, 0.6)]

SCENES = {
    # Login / register / landing
    'valley': dict(
        seed=3, cam=(1024.0, 40.0, 50.0), yaw=PI / 2, fov=math.radians(60), horizon=0.6, massifs=VALLEY_MASSIFS,
        forest=0.46, forest_near=330, snowline=300,
        clouds=[(0.12, 470, 520, 210), (0.42, 540, 640, 260), (0.78, 430, 560, 200), (0.3, 190, 300, 80), (0.62, 140, 380, 95), (0.95, 260, 260, 80)],
        framing=[(-60, 1160, 900), (110, 1130, 620), (1880, 1170, 940), (1745, 1140, 560)], mist=(40, 46, 0.42),
        pal=dict(day=day(), night=night()),
    ),
    # Dashboard: a bright morning meadow
    'meadow': dict(
        seed=21, cam=(700.0, 30.0, 34.0), yaw=PI / 2 + 0.15, fov=math.radians(64), horizon=0.56,
        massifs=[(400, 1700, 380, 0.9), (1000, 1850, 420, 1.1), (1500, 1750, 360, 0.95)], peak=380, foot=70, meadow=34,
        forest=0.36, forest_near=420, snowline=270,
        clouds=[(0.18, 420, 560, 170), (0.55, 380, 700, 190), (0.88, 330, 420, 140), (0.4, 150, 340, 70), (0.75, 120, 300, 60)],
        framing=[(1860, 1160, 820)], mist=(30, 40, 0.35),
        pal=dict(day=day(sun=(320, 170), sun_dir=(200, 22), sun_c='#fff8e6', light=('#fff1d6', '#9dbde4'), csun=(-0.8, -0.6),
                         sky=[(0, '#4a8ccc'), (0.5, '#8cc0e4'), (0.85, '#d3e6ef'), (1, '#f6efd9')], sun_side=-1,
                         grass=('#93b653', '#cfd36e', '#68923f'), meadow_light='#e4dd84'),
                 night=night(sun=(1500, 170), sun_dir=(-20, 26), csun=(0.7, -0.6), sun_side=1)),
    ),
    # Finance: a calm mountain lake at dawn, elegant and cool
    'lake': dict(
        seed=34, cam=(1024.0, 30.0, 30.0), yaw=PI / 2, fov=math.radians(58), horizon=0.52, water=6.0, ripple=7, refl_blur=2.0,
        massifs=[(620, 1500, 360, 1.0), (1420, 1600, 420, 1.1), (1020, 1800, 300, 0.7)], peak=400, foot=80,
        extra=lambda xx, yy, d: -48 * __import__('numpy').exp(-(((xx - 1024) / 520) ** 2 + ((yy - 560) / 380) ** 2)),
        forest=0.55, forest_near=200, snowline=290, meadow=18,
        clouds=[(0.2, 360, 520, 120), (0.6, 300, 640, 130), (0.9, 380, 360, 90)],
        framing=[(-40, 1150, 760), (1900, 1150, 820)], mist=(10, 30, 0.5), tree_z=(30, 1300),
        foreground=None,
        pal=dict(day=day(sky=[(0, '#6f97c4'), (0.5, '#a9c4dc'), (0.85, '#e6dfe2'), (1, '#f7e3cf')], sun=(980, 330), sun_c='#fff1de',
                         glow=0.5, sun_dir=(70, 12), light=('#ffe2c8', '#a8bfdc'), csun=(0.1, -0.9),
                         cloud=dict(lit='#fff8f2', mid='#ecdfe4', shade='#b9bdd3', deep='#9aa1bf', rim='#fff2e6'),
                         fog=dict(color='#d4dbe6', density=0.0011, height=12, falloff=80, max=0.92), mist='#f2f1f2',
                         water='#6f93ad', glitter=0.35, glitter_w=50, grade=dict(lift=(0.015, 0.012, 0.02), gain=(1.0, 0.99, 1.0), sat=0.9)),
                 night=night(sun=(980, 210), sun_dir=(90, 26), glitter=0.25, glitter_w=40, glitter_c='#e9edf8', mist='#5a6f96')),
    ),
    # Calendar: a cosy forest glade with warm light
    'grove': dict(
        seed=55, cam=(1024.0, 30.0, 26.0), yaw=PI / 2, fov=math.radians(64), horizon=0.55,
        massifs=[(700, 1500, 380, 0.7), (1400, 1600, 420, 0.8)], peak=300, foot=70, meadow=16,
        forest=0.72, forest_near=150, snowline=900, tree_h=(11, 19), tree_spacing=4.2,
        clouds=[(0.3, 330, 500, 120), (0.75, 280, 460, 110)],
        framing=[(-80, 1180, 1000), (90, 1150, 760), (230, 1140, 520), (1900, 1180, 1050), (1760, 1150, 720), (1650, 1140, 460)],
        mist=(60, 60, 0.45),
        pal=dict(day=day(sun=(1150, 300), sun_dir=(75, 16), glow=0.65, rays='#ffe2a6', ray_amt=0.35, ray_thr=0.78,
                         light=('#ffdcae', '#8fb0d0'), csun=(0.2, -0.9), mist='#f6ecd6',
                         grade=dict(lift=(0.02, 0.012, 0.0), gain=(1.04, 1.0, 0.94), sat=1.05)),
                 night=night(sun=(1100, 200), sun_dir=(85, 26), mist='#3f5578')),
    ),
    # Settings and secondary pages: layered misty pine ridges
    'pines': dict(
        seed=77, cam=(1024.0, 20.0, 120.0), yaw=PI / 2, fov=math.radians(56), horizon=0.42,
        massifs=[(500, 900, 400, 0.6), (1100, 1200, 500, 0.75), (1600, 1000, 380, 0.65), (900, 1700, 500, 0.9)], peak=330, foot=140,
        foot_from=(40, 300), meadow=10, forest=0.92, forest_near=60, forest_alt=(330, 420), snowline=900, tree_z=(40, 900),
        clouds=[(0.25, 300, 600, 110), (0.7, 250, 560, 100)], mist=(120, 90, 0.55), foreground=None,
        pal=dict(day=day(sky=[(0, '#7fa3c4'), (0.5, '#b4cbd9'), (1, '#e9ece4')], sun=(1500, 220), glow=0.45, sun_dir=(30, 20),
                         fog=dict(color='#d3dfe2', density=0.0024, height=60, falloff=60, max=0.96), mist='#eef1ee',
                         tree=('#5e8366', '#26453a'), grade=dict(lift=(0.02, 0.02, 0.02), gain=(1.0, 1.0, 1.0), sat=0.85)),
                 night=night(fog=dict(color='#22324c', density=0.0024, height=60, falloff=60, max=0.96), mist='#3a4d6e',
                             stars=900, milky=None)),
    ),
    # Focus: Mountain Retreat
    'alpine': dict(
        seed=91, cam=(1024.0, 60.0, 70.0), yaw=PI / 2, fov=math.radians(60), horizon=0.62, water=10.0, ripple=8,
        massifs=[(520, 1400, 300, 1.1), (1150, 1500, 380, 1.3), (1700, 1350, 320, 1.0), (850, 1900, 400, 0.9)], peak=520, foot=110,
        extra=lambda xx, yy, d: -60 * __import__('numpy').exp(-(((xx - 1000) / 420) ** 2 + ((yy - 700) / 260) ** 2)),
        forest=0.55, forest_near=200, snowline=260, rock_from=60,
        clouds=[(0.15, 380, 560, 170), (0.5, 330, 720, 200), (0.85, 360, 520, 160), (0.35, 140, 300, 60)],
        framing=[(-40, 1160, 900), (1880, 1160, 960)], mist=(-60, 50, 0.5), foreground=None,
        pal=dict(day=day(sun=(1550, 200), sun_dir=(-10, 20), water='#5d8ea8', glitter=0.15,
                         fog=dict(color='#c9d8ea', density=0.0008, height=10, falloff=90, max=0.9)),
                 night=night(sun=(420, 160), sun_dir=(165, 28), glitter=0.2, glitter_c='#e1e8f8')),
    ),
    # Focus: Starry Night (light mode = blue hour)
    'starry': dict(
        seed=13, cam=(1024.0, 30.0, 34.0), yaw=PI / 2, fov=math.radians(66), horizon=0.6, water=4.0, ripple=5, refl_blur=1.5,
        massifs=[(600, 1500, 400, 0.55), (1400, 1650, 460, 0.7)], peak=260, foot=60, meadow=14,
        extra=lambda xx, yy, d: -30 * __import__('numpy').exp(-(((xx - 1150) / 600) ** 2 + ((yy - 420) / 260) ** 2)),
        forest=0.6, forest_near=160, snowline=900, mist=(10, 26, 0.3),
        pal=dict(day=night(sky=[(0, '#1b2b55'), (0.5, '#3d5287'), (0.85, '#8c8fb8'), (1, '#e3b9a6')], sun=(1500, 180), glow=0.3,
                           sun_dir=(-30, 10), light=('#d9b8c8', '#4a5f92'), ambient=0.65, stars=700, milky=None, moon=20,
                           fog=dict(color='#7d7ea8', density=0.001, height=10, falloff=90, max=0.9), water='#3a4c7c', mist='#9a9cc4',
                           grass=('#3c5a52', '#4c6a5e', '#2c463f'), grade=dict(lift=(0.01, 0.01, 0.03), gain=(1.0, 0.98, 1.04), sat=1.0)),
                 night=night(stars=2600, milky=((300, 0), (1700, 700), 130), sun=(1500, 160), sun_dir=(-30, 30), moon=22, glitter=0.12, glitter_c='#e9edf8')),
    ),
    # Focus: Ocean Sanctuary
    'ocean': dict(
        seed=47, cam=(1024.0, 10.0, 56.0), yaw=PI / 2, fov=math.radians(62), horizon=0.5, water=40.0, ripple=22, refl_blur=6, foam=5.0, swell=1.6, wave_stretch=10,
        massifs=[(420, 1500, 220, 0.75), (1500, 1300, 160, 0.55), (1880, 1700, 250, 0.6), (900, 1950, 200, 0.4)], peak=220, foot=0, meadow=0,
        extra=lambda xx, yy, d: (lambda np: 47 * np.exp(-(((xx - 1024) / 2400) ** 2 + ((yy - 40) / 150) ** 2)) + 70 * np.exp(-(((xx - 150) / 300) ** 2 + ((yy - 300) / 260) ** 2)) + 30 * np.exp(-(((xx - 1950) / 260) ** 2 + ((yy - 250) / 180) ** 2)) + (np.where(d > 90, 0, 0) ))(__import__('numpy')),
        forest=0.5, forest_near=150, snowline=900, rock_from=20, mist=(-10, 24, 0.25),
        clouds=[(0.12, 470, 540, 160), (0.45, 420, 700, 190), (0.82, 450, 560, 170), (0.3, 170, 320, 70), (0.7, 130, 380, 80)],
        albedo_fn='ocean',
        pal=dict(day=day(sky=[(0, '#3f86c9'), (0.5, '#86bfe6'), (0.85, '#cfe6f0'), (1, '#f4ecd8')], sun=(1380, 300), sun_dir=(60, 12), glow=0.6,
                         water='#226d8e', shallow='#4fb3bc', foam_c='#f6faf8', glitter=0.5, glitter_w=70, wave_amt=0.14, refl=0.5,
                         grass=('#c9b98a', '#dccba0', '#a99b6e'), meadow_light='#e8d9ad',
                         grassfg=[('#7d7a4a', '#d6cf94'), ('#8a8655', '#e2dba4'), ('#6c6a40', '#c5bd82')], flowers=None,
                         fog=dict(color='#cfe0ec', density=0.0007, height=10, falloff=90, max=0.9)),
                 night=night(sun=(1380, 210), sun_dir=(70, 24), refl=0.45, wave_amt=0.1, water='#0f2340', shallow='#1d4a5e', foam_c='#9fb6cc', glitter=0.45,
                             glitter_w=55, glitter_c='#eef0f8', grass=('#4e5a5e', '#5c686a', '#3d474b'), flowers=None)),
    ),
}


def _ocean_albedo(alb, h, d, masks, p):
    import numpy as np
    from paint import smooth, mix, fbm
    wl = 40.0
    sand = mix(hexc('#e9dcb8'), hexc('#d6c497'), fbm(h.shape[0], h.shape[1], 20, 5, 3, wrap=True)[..., None])
    green = mix(hexc(p['grass_land'][0]), hexc(p['grass_land'][1]), fbm(h.shape[0], h.shape[1], 40, 6, 4, wrap=True)[..., None])
    wet = smooth(wl + 1.5, wl - 0.5, h)
    a = mix(green, sand, smooth(wl + 14, wl + 6, h)[..., None])
    a = mix(a, a * 0.72, wet[..., None])
    forest = masks['forest'][..., None] * smooth(wl + 12, wl + 25, h)[..., None]
    return mix(a, alb, forest)


def _ocean_front(ctx, w, hgt, s, p, mode, rng):
    import numpy as np
    from paint import grass_field
    gc = [(hexc(a), hexc(b)) for a, b in p['grassfg']]
    import math
    from paint import set_color, rad_grad
    # weathered rocks on the sand
    for (x, y, r) in ((0.08, 0.97, 70), (0.15, 1.0, 46), (0.9, 0.985, 80), (0.83, 1.01, 40)):
        cx, cy, rr = x * w, y * hgt, r * s
        ctx.set_source(rad_grad(cx - rr * 0.3, cy - rr * 0.5, rr * 0.1, rr * 1.2, [(0, p['rock_hi']), (0.6, p['rock_mid']), (1, p['rock_lo'])]))
        ctx.save(); ctx.translate(cx, cy); ctx.scale(rr, rr * 0.62)
        ctx.move_to(-1, 0.4); ctx.curve_to(-1.05, -0.5, -0.4, -1.0, 0.15, -0.95); ctx.curve_to(0.8, -0.9, 1.1, -0.2, 1.0, 0.4); ctx.close_path()
        ctx.restore(); ctx.fill()
    for (x0, x1, n) in ((0, 0.2, 500), (0.84, 1.0, 420)):
        grass_field(ctx, w, hgt * 0.92, hgt + 30, rng, int(n * s), gc, 30 * s, 120 * s, wind=-0.4, x_range=(x0 * w, x1 * w))


SCENES['ocean']['albedo_fn'] = _ocean_albedo
SCENES['ocean']['foreground'] = _ocean_front
SCENES['ocean']['pal']['day']['grass_land'] = ('#7fa451', '#a9bf62')
SCENES['ocean']['pal']['day'].update(rock_hi='#b9ab98', rock_mid='#857865', rock_lo='#4d453c')
SCENES['ocean']['pal']['night'].update(rock_hi='#5d6676', rock_mid='#394150', rock_lo='#1b2029')
SCENES['ocean']['pal']['night']['grass_land'] = ('#24403a', '#2f4c44')
