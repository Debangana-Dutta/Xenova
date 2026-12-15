"""Bloom Garden world: terrain backdrop + a painted garden in perspective.

Screen-space layout (percent of 1920x1080) is shared with client/src/worlds/garden.js.
"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import *
from foliage import leafy_tree, leaf_mass  # noqa
import terrain_scene as TS
from scenes import day, night

W, H = 1920, 1080
HEDGE_Y = 0.535          # back hedge line (percent of height)
GROVE_X = 0.665          # the grove fence
PATH = [(2, 102), (10, 93), (19, 85), (29, 79), (40, 75.5), (51, 74), (61, 73.5), (68, 73), (74, 72.2), (78.5, 71.2)]
BEDS = {'seed': (16, 80), 'sprout': (30, 68), 'flower': (44, 83), 'rare': (56, 67)}


def depth_k(y):
    """0 at the back hedge, 1 at the bottom edge."""
    return np.clip((y - HEDGE_Y * H) / (H - HEDGE_Y * H), 0, 1)


def path_poly(scale=1.0):
    pts = [(x / 100 * W, y / 100 * H) for x, y in PATH]
    left, right = [], []
    for i, (x, y) in enumerate(pts):
        a = pts[max(0, i - 1)]; b = pts[min(len(pts) - 1, i + 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        n = math.hypot(tx, ty) or 1
        nx, ny = -ty / n, tx / n
        wdt = (10 + 80 * float(depth_k(y)) ** 1.3) * scale
        left.append((x + nx * wdt, y + ny * wdt * 0.55))
        right.append((x - nx * wdt, y - ny * wdt * 0.55))
    return left, right


def garden_ground(ctx, w, hgt, s, p, mode, info):
    night_ = mode == 'night'
    rng = np.random.default_rng(5)
    hy = HEDGE_Y * H
    # --- lawn base (gradient + texture painted as many soft dabs)
    ctx.set_source(lin_grad(0, hy - 20, 0, H, [(0, p['lawn'][0]), (0.5, p['lawn'][1]), (1, p['lawn'][2])]))
    ctx.rectangle(0, hy - 30, W, H)
    ctx.fill()
    for _ in range(2600):
        y = rng.uniform(hy, H)
        k = float(depth_k(y))
        x = rng.uniform(0, W)
        r = (6 + 40 * k) * rng.uniform(0.5, 1.4)
        col = p['lawn_dabs'][rng.integers(len(p['lawn_dabs']))]
        set_color(ctx, col, 0.10 + 0.08 * rng.random())
        ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.35); ctx.arc(0, 0, r, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    # dappled light and soft cast shadows from the trees behind
    for _ in range(70):
        y = rng.uniform(hy, H); k = float(depth_k(y)); x = rng.uniform(0, W)
        r = (30 + 160 * k) * rng.uniform(0.6, 1.4)
        # soft-edged pools of shade (a radial fade, not a flat disc)
        a = 0.1 if night_ else 0.17
        ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.28)
        ctx.set_source(rad_grad(0, 0, r * 0.1, r, [(0, p['lawn_shadow'], a), (0.6, p['lawn_shadow'], a * 0.6), (1, p['lawn_shadow'], 0.0)]))
        ctx.arc(0, 0, r, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    for _ in range(40):
        y = rng.uniform(hy + 40, H); k = float(depth_k(y)); x = rng.uniform(0, W)
        r = (20 + 120 * k) * rng.uniform(0.6, 1.3)
        a = 0.05 if night_ else 0.14
        ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.3)
        ctx.set_source(rad_grad(0, 0, r * 0.1, r, [(0, p['lawn_light'], a), (0.55, p['lawn_light'], a * 0.55), (1, p['lawn_light'], 0.0)]))
        ctx.arc(0, 0, r, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    # mowing stripes, very subtle
    for i in range(14):
        y0 = hy + (H - hy) * (i / 14) ** 1.6
        y1 = hy + (H - hy) * ((i + 1) / 14) ** 1.6
        if i % 2:
            set_color(ctx, p['stripe'], 0.06)
            ctx.rectangle(0, y0, W, y1 - y0); ctx.fill()
    # --- path: base ribbon then flagstones
    L, R = path_poly()
    ctx.set_source(lin_grad(0, hy, 0, H, [(0, p['path'][0]), (1, p['path'][1])]))
    ctx.move_to(*L[0])
    for pt in L[1:]: ctx.line_to(*pt)
    for pt in reversed(R): ctx.line_to(*pt)
    ctx.close_path(); ctx.fill()
    pts = [(x / 100 * W, y / 100 * H) for x, y in PATH]
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        segs = 6
        for j in range(segs):
            t = (j + rng.uniform(0.2, 0.8)) / segs
            x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
            k = float(depth_k(y))
            for side in (-0.42, 0.42):
                sx = x + side * (9 + 70 * k ** 1.3) * rng.uniform(0.5, 1.0)
                rw = (6 + 34 * k ** 1.25) * rng.uniform(0.7, 1.15); rh = rw * 0.34
                ctx.set_source(rad_grad(sx - rw * 0.3, y - rh * 0.4, rw * 0.1, rw * 1.1, [(0, p['stone'][0]), (0.7, p['stone'][1]), (1, p['stone'][2])]))
                ctx.save(); ctx.translate(sx, y); ctx.rotate(rng.uniform(-0.2, 0.2)); ctx.scale(rw, rh)
                n = 7; ctx.move_to(1, 0)
                for q in range(1, n):
                    ang = q / n * 2 * math.pi; rr = rng.uniform(0.82, 1.08)
                    ctx.line_to(math.cos(ang) * rr, math.sin(ang) * rr)
                ctx.close_path(); ctx.restore(); ctx.fill()
    # --- soil beds for the plants
    for name, (bx, by) in BEDS.items():
        x, y = bx / 100 * W, by / 100 * H
        k = float(depth_k(y)); rw = 40 + 70 * k; rh = rw * 0.33
        set_color(ctx, '#000', 0.18)
        ctx.save(); ctx.translate(x, y + 3); ctx.scale(rw * 1.12, rh * 1.15); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
        ctx.set_source(rad_grad(x, y - rh * 0.3, 1, rw, [(0, p['soil'][0]), (1, p['soil'][1])]))
        ctx.save(); ctx.translate(x, y); ctx.scale(rw, rh); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
        ctx.set_line_width(3 + 6 * k)
        set_color(ctx, p['wood'][1]); ctx.save(); ctx.translate(x, y); ctx.scale(rw, rh); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.stroke()
        ctx.set_line_width(1 + 2 * k)
        set_color(ctx, p['wood'][2]); ctx.save(); ctx.translate(x, y - 1.5 - 2 * k); ctx.scale(rw, rh); ctx.arc(math.pi, 2 * math.pi, 1, 0, 0) if False else ctx.arc(0, 0, 1, math.pi * 1.05, math.pi * 1.95); ctx.restore(); ctx.stroke()
        for _ in range(int(30 + 60 * k)):  # crumbly soil texture
            ang = rng.uniform(0, 2 * math.pi); rr = math.sqrt(rng.random()) * 0.85
            set_color(ctx, np.clip(hexc(p['soil'][rng.integers(2)]) * rng.uniform(0.8, 1.3), 0, 1), 0.8)
            ctx.arc(x + math.cos(ang) * rw * rr, y + math.sin(ang) * rh * rr, 0.8 + 1.8 * k, 0, 2 * math.pi); ctx.fill()
    # --- background trees + back hedge + perennial border
    trees = [(0.16, 0.5, 330, 'tree'), (0.28, 0.505, 250, 'blossom'), (0.42, 0.495, 300, 'tree'), (0.53, 0.505, 210, 'tree'),
             (0.64, 0.5, 280, 'blossom'), (0.79, 0.495, 360, 'tree'), (0.93, 0.5, 300, 'tree')]
    for (tx, ty, th, kind) in trees:
        cols = p['blossom'] if kind == 'blossom' else p['trees']
        leafy_tree(ctx, tx * W, ty * H, th, rng, cols, trunk=p['bark'], sun=p['sunv'], crown=(0.95, 0.66),
                   kind='blossom' if kind == 'blossom' else 'broad', accent=p['trees'][1:3] if kind == 'blossom' else None, lean=rng.uniform(-0.08, 0.08))
    # hedge: a long trimmed shape with clump texture
    ctx.set_source(lin_grad(0, hy - 70, 0, hy + 20, [(0, p['hedge'][2]), (0.4, p['hedge'][1]), (1, p['hedge'][0])]))
    ctx.move_to(0, hy + 18)
    for i in range(0, W + 40, 40):
        ctx.line_to(i, hy - 58 + math.sin(i * 0.013) * 5 + rng.uniform(-3, 3))
    ctx.line_to(W, hy + 18); ctx.close_path(); ctx.fill()
    pts = [(rng.uniform(0, W), hy - rng.uniform(10, 50), rng.uniform(0.5, 0.9)) for _ in range(130)]
    pts.sort(key=lambda t: t[1])
    leaf_mass(ctx, pts, rng, p['hedge_clumps'], sun=p['sunv'], size=(16, 26), leaf=4.2, flatten=0.75)
    # perennial border in front of the hedge
    for _ in range(650):
        x = rng.uniform(0, W); y = hy + rng.uniform(-6, 26)
        col = p['perennials'][rng.integers(len(p['perennials']))]
        set_color(ctx, p['hedge'][0], 0.8); ctx.set_line_width(1.2)
        ctx.move_to(x, y + 8); ctx.line_to(x + rng.uniform(-2, 2), y - rng.uniform(4, 16)); ctx.stroke()
        set_color(ctx, col, 0.92)
        yy = y - rng.uniform(8, 20)
        if rng.random() < 0.4:   # lavender spikes
            for k in range(4):
                ctx.arc(x, yy + k * 2.4, 1.6, 0, 2 * math.pi); ctx.fill()
        else:
            ctx.arc(x, yy, rng.uniform(1.8, 3.4), 0, 2 * math.pi); ctx.fill()
    # --- ancient oak at the left edge (interactive: leaves fall when clicked)
    leafy_tree(ctx, 0.05 * W, 0.665 * H, 640, rng, p['oak'], trunk=p['bark'], sun=p['sunv'], crown=(1.0, 0.64), lean=0.06)
    # --- grove: a lusher floor beyond the fence, plus stone lanterns
    ctx.set_source(lin_grad(GROVE_X * W, 0, W, 0, [(0, (0, 0, 0), 0.0), (0.2, p['grove_tint'], 0.16), (1, p['grove_tint'], 0.22)]))
    ctx.rectangle(GROVE_X * W, hy, W, H - hy); ctx.fill()
    for (lx, ly) in ((0.72, 0.62), (0.95, 0.66), (0.74, 0.9)):
        x, y = lx * W, ly * H
        k = float(depth_k(y)); sz = 30 + 70 * k
        set_color(ctx, '#000', 0.2)
        ctx.save(); ctx.translate(x, y + 2); ctx.scale(sz * 0.5, sz * 0.12); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
        ctx.set_source(lin_grad(x - sz * 0.3, 0, x + sz * 0.3, 0, [(0, p['lantern'][1]), (0.6, p['lantern'][0]), (1, p['lantern'][1])]))
        ctx.rectangle(x - sz * 0.1, y - sz * 0.55, sz * 0.2, sz * 0.55); ctx.fill()
        ctx.rectangle(x - sz * 0.22, y - sz * 0.62, sz * 0.44, sz * 0.08); ctx.fill()
        ctx.rectangle(x - sz * 0.17, y - sz * 0.86, sz * 0.34, sz * 0.24); ctx.fill()
        set_color(ctx, p['lamp'], 0.95 if night_ else 0.45)
        ctx.rectangle(x - sz * 0.1, y - sz * 0.82, sz * 0.2, sz * 0.15); ctx.fill()
        ctx.move_to(x - sz * 0.34, y - sz * 0.86); ctx.line_to(x, y - sz * 1.08); ctx.line_to(x + sz * 0.34, y - sz * 0.86); ctx.close_path()
        set_color(ctx, p['lantern'][1]); ctx.fill()
        if night_:
            ctx.set_source(rad_grad(x, y - sz * 0.75, 1, sz * 2.0, [(0, '#ffd9a0', 0.32), (0.4, '#ffd9a0', 0.12), (1, '#ffd9a0', 0.0)]))
            ctx.arc(x, y - sz * 0.75, sz * 2.0, 0, 2 * math.pi); ctx.fill()
    # --- the grove fence (posts get bigger towards the viewer); the gate sprite sits on top
    fx0 = GROVE_X * W
    for i in range(16):
        t = i / 15
        y = hy + 6 + (H - hy) * t ** 1.15
        x = fx0 + 90 * t
        if 0.665 * H < y < 0.79 * H:
            continue  # gate opening
        k = float(depth_k(y)); ph = 26 + 120 * k; pw = 4 + 10 * k
        ctx.set_source(lin_grad(x - pw, 0, x + pw, 0, [(0, p['wood'][1]), (0.5, p['wood'][0]), (1, p['wood'][2])]))
        ctx.rectangle(x - pw / 2, y - ph, pw, ph); ctx.fill()
        set_color(ctx, p['wood'][2]); ctx.rectangle(x - pw * 0.7, y - ph - pw * 0.3, pw * 1.4, pw * 0.6); ctx.fill()
    for rail in (0.35, 0.72):
        set_color(ctx, p['wood'][1]); ctx.set_line_width(5)
        started = False
        for i in range(60):
            t = i / 59
            y = hy + 6 + (H - hy) * t ** 1.15
            if 0.665 * H < y < 0.79 * H:
                if started: ctx.stroke(); started = False
                continue
            k = float(depth_k(y)); ph = 26 + 120 * k
            x = fx0 + 90 * t
            ctx.set_line_width(2 + 6 * k)
            if not started: ctx.move_to(x, y - ph * rail); started = True
            else: ctx.line_to(x, y - ph * rail)
        if started: ctx.stroke()
    # climbing roses on the fence
    for _ in range(120):
        t = rng.random(); y = hy + 6 + (H - hy) * t ** 1.15
        if 0.665 * H < y < 0.79 * H: continue
        k = float(depth_k(y)); x = fx0 + 90 * t + rng.uniform(-14, 14) * (0.3 + k)
        set_color(ctx, p['hedge'][1], 0.9); ctx.arc(x, y - rng.uniform(0.2, 0.8) * (26 + 120 * k), 3 + 6 * k, 0, 2 * math.pi); ctx.fill()
        set_color(ctx, p['roses'][rng.integers(len(p['roses']))]); ctx.arc(x + 2, y - rng.uniform(0.3, 0.8) * (26 + 120 * k), 1.6 + 3.5 * k, 0, 2 * math.pi); ctx.fill()


def garden_front(ctx, w, hgt, s, p, mode, rng):
    # a flower border along the bottom edge and soft grass at the corners
    gc = [(hexc(a), hexc(b)) for a, b in p['grassfg']]
    grass_field(ctx, W, H * 0.955, H + 30, rng, 900, gc, 30, 80, wind=-0.25)
    wildflowers(ctx, W, H * 0.965, H, rng, 160, p['flowers'], size=(5, 10))


def config():
    common = dict(
        seed=101, cam=(1024.0, 30.0, 90.0), yaw=math.pi / 2, fov=math.radians(62), horizon=0.43,
        massifs=[(500, 1500, 420, 0.65), (1200, 1650, 480, 0.8), (1800, 1500, 380, 0.6)], peak=300, foot=90, meadow=20,
        forest=0.6, forest_near=120, snowline=900, tree_z=(30, 900),
        clouds=[(0.15, 280, 500, 140), (0.5, 240, 640, 150), (0.85, 290, 480, 130), (0.35, 110, 260, 60)],
        mist=(30, 40, 0.35), decor=garden_ground, foreground=garden_front,
    )
    dp = day(sun=(1550, 150), sun_dir=(-30, 28), sunv=(0.8, -0.6),
             lawn=['#b9cc7c', '#93b65c', '#6e9845'], lawn_dabs=['#c9d98e', '#7fa651', '#a7c46d', '#5e8a3f'], stripe='#ffffff', lawn_shadow='#3c6a3a', lawn_light='#f4f0b8',
             path=['#d9cbb0', '#b9a888'], stone=['#efe6d3', '#cfc2a6', '#a69878'], soil=['#7a5a40', '#4e3828'],
             trees=('#2f5236', '#4e7f49', '#7fae5f', '#c8e08a'), blossom=('#b5607c', '#e58fa8', '#f6bfd0', '#fde6ee'),
             oak=('#2a4a30', '#456f3e', '#73a253', '#bcd682'), bark=('#4a3a2e', '#7a604a'),
             hedge=('#2f5634', '#3f6f40', '#6a9a55'), hedge_clumps=('#2c5231', '#3e6d3e', '#5f914f', '#9cc271'),
             perennials=['#b8a3e8', '#f2b6c9', '#ffffff', '#f6d36b', '#9f8be0'], roses=['#f26d8a', '#ffd1dc', '#ffffff'],
             wood=['#a8805a', '#7a5a3e', '#c69c70'], grove_tint='#2f6b3c', lantern=['#c9c3b4', '#8e887a'], lamp='#ffe2a3')
    np_ = night(sun=(420, 140), sun_dir=(150, 30), sunv=(-0.7, -0.6),
                lawn=['#2d4a44', '#22392f', '#162820'], lawn_dabs=['#35554b', '#1c3128', '#2a4439', '#14241c'], stripe='#9fb4e0', lawn_shadow='#0a1612', lawn_light='#8fa6c8',
                path=['#5a6470', '#414955'], stone=['#7a8494', '#5a6372', '#3c4350'], soil=['#3a2d26', '#211812'],
                trees=('#0c1814', '#172b24', '#2a443d', '#4b6a6a'), blossom=('#4b3550', '#7a5d82', '#a98bb0', '#d3c3de'),
                oak=('#0a1511', '#15281f', '#26403a', '#48665f'), bark=('#1c1714', '#3a302a'),
                hedge=('#0f1f19', '#183129', '#2b4a40'), hedge_clumps=('#0e1c17', '#182f27', '#28463c', '#45665d'),
                perennials=['#8f86c4', '#b49ab8', '#c9d0e6', '#d9c88f'], roses=['#a8607a', '#c7a3b4', '#d6dbe8'],
                wood=['#4d4038', '#352b25', '#5f5047'], grove_tint='#1a3a3a', lantern=['#6b6f78', '#454952'], lamp='#ffd38a')
    return dict(common, pal=dict(day=dp, night=np_))


if __name__ == '__main__':
    out = sys.argv[1]
    prev = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
    cfg = config()
    h, d = TS.build(cfg)
    os.makedirs(f'{out}/garden', exist_ok=True)
    for mode in ('day', 'night'):
        L = TS.render_scene(cfg, mode, h, d)
        TS.export_layers(L, cfg['pal'][mode], mode, f'{out}/garden/{mode}', preview=f'{prev}/garden-{mode}.jpg', painted=0.6)
        import cv2
        im = cv2.imread(f'{prev}/garden-{mode}.jpg'); cv2.imwrite(f'{out}/garden/{mode}-thumb.webp', cv2.resize(im, (384, 216)), [cv2.IMWRITE_WEBP_QUALITY, 72])
