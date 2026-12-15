"""Focus: Japanese Garden. Terrain backdrop of misty hills, then a painted garden with a reflecting pond."""
import math, os, sys
import numpy as np
import cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import *
from foliage import leafy_tree, leaf_mass  # noqa
import terrain_scene as TS
from scenes import day, night

W, H = 1920, 1080
POND_TOP = 0.64


def pond_shape(ctx):
    ctx.move_to(0, POND_TOP * H + 30)
    ctx.curve_to(400, POND_TOP * H - 10, 900, POND_TOP * H + 20, 1300, POND_TOP * H - 6)
    ctx.curve_to(1600, POND_TOP * H - 20, 1800, POND_TOP * H + 10, W, POND_TOP * H + 30)
    ctx.line_to(W, 0.9 * H); ctx.curve_to(1400, 0.95 * H, 700, 0.88 * H, 0, 0.93 * H); ctx.close_path()


def stone_lantern(ctx, x, y, s, p, lit):
    st = [(0, p['stone'][0]), (1, p['stone'][1])]
    ctx.set_source(lin_grad(x - 40 * s, 0, x + 40 * s, 0, st))
    ctx.rectangle(x - 34 * s, y - 30 * s, 68 * s, 30 * s); ctx.fill()
    ctx.rectangle(x - 12 * s, y - 120 * s, 24 * s, 92 * s); ctx.fill()
    ctx.rectangle(x - 44 * s, y - 140 * s, 88 * s, 22 * s); ctx.fill()
    ctx.rectangle(x - 30 * s, y - 200 * s, 60 * s, 62 * s); ctx.fill()
    set_color(ctx, p['lamp'] if lit else '#3a3530', 0.95 if lit else 0.8); ctx.rectangle(x - 16 * s, y - 188 * s, 32 * s, 36 * s); ctx.fill()
    ctx.move_to(x - 70 * s, y - 200 * s); ctx.curve_to(x - 30 * s, y - 212 * s, x - 10 * s, y - 250 * s, x, y - 262 * s)
    ctx.curve_to(x + 10 * s, y - 250 * s, x + 30 * s, y - 212 * s, x + 70 * s, y - 200 * s); ctx.close_path()
    ctx.set_source(lin_grad(0, y - 262 * s, 0, y - 200 * s, st)); ctx.fill()
    ctx.set_source(rad_grad(x, y - 270 * s, 1, 10 * s, st)); ctx.arc(x, y - 270 * s, 9 * s, 0, 2 * math.pi); ctx.fill()
    if lit:
        ctx.set_source(rad_grad(x, y - 170 * s, 1, 160 * s, [(0, '#ffd9a0', 0.55), (1, '#ffd9a0', 0)])); ctx.arc(x, y - 170 * s, 160 * s, 0, 2 * math.pi); ctx.fill()


def bridge(ctx, p):
    x0, x1, ybase, rise = 820, 1460, POND_TOP * H + 40, 150
    deck = lambda t: ybase - math.sin(math.pi * t) * rise
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    # support posts in the water
    for t in (0.12, 0.3, 0.5, 0.7, 0.88):
        x = x0 + (x1 - x0) * t
        set_color(ctx, p['bridge'][2]); ctx.set_line_width(16); ctx.move_to(x, deck(t)); ctx.line_to(x, ybase + 40); ctx.stroke()
    # deck (arched band)
    ctx.set_source(lin_grad(0, ybase - rise, 0, ybase + 20, [(0, p['bridge'][0]), (1, p['bridge'][1])]))
    ctx.move_to(x0, ybase + 10)
    for i in range(41):
        t = i / 40; ctx.line_to(x0 + (x1 - x0) * t, deck(t))
    for i in range(41):
        t = 1 - i / 40; ctx.line_to(x0 + (x1 - x0) * t, deck(t) + 28)
    ctx.close_path(); ctx.fill()
    # railings with posts and finials
    for off in (-70,):
        set_color(ctx, p['bridge'][0]); ctx.set_line_width(12)
        for i in range(41):
            t = i / 40
            fn = ctx.move_to if i == 0 else ctx.line_to
            fn(x0 + (x1 - x0) * t, deck(t) + off)
        ctx.stroke()
        set_color(ctx, p['bridge'][0]); ctx.set_line_width(7)
        for i in range(41):
            t = i / 40
            fn = ctx.move_to if i == 0 else ctx.line_to
            fn(x0 + (x1 - x0) * t, deck(t) + off * 0.5)
        ctx.stroke()
        for k in range(9):
            t = k / 8; x = x0 + (x1 - x0) * t
            set_color(ctx, p['bridge'][1]); ctx.set_line_width(12); ctx.move_to(x, deck(t)); ctx.line_to(x, deck(t) + off - 8); ctx.stroke()
            set_color(ctx, p['finial']); ctx.arc(x, deck(t) + off - 12, 7, 0, 2 * math.pi); ctx.fill()


def cloud_pine(ctx, x, y, h, rng, cols, trunk):
    """Japanese black pine: a leaning trunk carrying flat, cloud-pruned pads."""
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    pts = [(x, y)]
    cx, cy = x, y
    for k in range(5):
        cx += rng.uniform(-0.18, 0.08) * h; cy -= h * 0.19
        pts.append((cx, cy))
    ctx.set_source(lin_grad(x - 30, 0, x + 30, 0, [(0, trunk[0]), (0.5, trunk[1]), (1, trunk[0])]))
    for i in range(len(pts) - 1):
        ctx.set_line_width(h * 0.07 * (1 - i / 6)); ctx.move_to(*pts[i]); ctx.line_to(*pts[i + 1]); ctx.stroke()
    pads = []
    for i, (px, py) in enumerate(pts[1:]):
        for side in (-1, 1):
            if rng.random() < 0.75:
                ex = px + side * h * rng.uniform(0.18, 0.36); ey = py + rng.uniform(-0.05, 0.05) * h
                set_color(ctx, trunk[0]); ctx.set_line_width(h * 0.022); ctx.move_to(px, py); ctx.line_to(ex, ey); ctx.stroke()
                pads.append((ey, ex, h * rng.uniform(0.13, 0.2)))
    pads.append((pts[-1][1] - h * 0.04, pts[-1][0], h * 0.18))
    pads.sort()
    for (py, px, r) in pads:
        leaf_mass(ctx, [(px, py, 1.0)], rng, cols, sun=(0.6, -0.8), size=(r, r), leaf=max(3.0, r * 0.07), flatten=0.42)


def garden(ctx, w, hgt, s, p, mode, info):
    night_ = mode == 'night'
    rng = np.random.default_rng(31)
    # far bank: moss and clipped azalea mounds
    ctx.set_source(lin_grad(0, POND_TOP * H - 120, 0, POND_TOP * H + 40, [(0, p['moss'][0]), (1, p['moss'][1])]))
    ctx.move_to(0, POND_TOP * H - 70)
    for x in range(0, W + 40, 40):
        ctx.line_to(x, POND_TOP * H - 70 + math.sin(x * 0.006) * 16)
    ctx.line_to(W, POND_TOP * H + 60); ctx.line_to(0, POND_TOP * H + 60); ctx.close_path(); ctx.fill()
    pts = [(rng.uniform(0, W), POND_TOP * H - rng.uniform(10, 60), rng.uniform(0.6, 1.0)) for _ in range(40)]
    pts.sort(key=lambda t: t[1])
    for (x, y, sc) in pts:
        cols = p['azalea'] if rng.random() < 0.35 else p['shrub']
        leaf_mass(ctx, [(x, y, sc)], rng, cols, sun=(0.6, -0.8), size=(46, 46), leaf=4.5, flatten=0.56)
    # trees behind the pond
    leafy_tree(ctx, 330, POND_TOP * H - 40, 560, rng, p['maple'], trunk=('#3a2a22', '#6e5242'), crown=(1.05, 0.58), kind='maple', lean=-0.05)
    leafy_tree(ctx, 1620, POND_TOP * H - 50, 620, rng, p['sakura'], trunk=('#3a2a2a', '#6e5252'), crown=(1.05, 0.6), kind='blossom', lean=0.05)
    cloud_pine(ctx, 1080, POND_TOP * H - 60, 420, rng, p['pine'], ('#3a2e26', '#6b5646'))
    stone_lantern(ctx, 610, POND_TOP * H - 20, 0.9, p, night_)
    stone_lantern(ctx, 1830, POND_TOP * H - 10, 0.7, p, night_)


def foreground(ctx, w, hgt, s, p, mode, rng):
    # near bank: raked gravel with ripple lines, stepping stones, moss and a maple branch
    ctx.set_source(lin_grad(0, 0.9 * H, 0, H, [(0, p['gravel'][0]), (1, p['gravel'][1])]))
    ctx.move_to(0, 0.93 * H); ctx.curve_to(700, 0.88 * H, 1400, 0.95 * H, W, 0.9 * H); ctx.line_to(W, H); ctx.line_to(0, H); ctx.close_path(); ctx.fill()
    set_color(ctx, p['gravel'][2], 0.55); ctx.set_line_width(2)
    for k in range(7):
        y0 = 0.935 * H + k * 11
        ctx.move_to(0, y0)
        for x in range(0, W + 40, 40):
            ctx.line_to(x, y0 - math.sin(x / W * math.pi) * 22 + k * 0.6)
        ctx.stroke()
    for (x, y, r) in ((260, 1010, 70), (520, 1040, 60), (1500, 1030, 66), (1760, 1000, 54)):
        ctx.set_source(rad_grad(x - r * 0.3, y - r * 0.3, 2, r * 1.2, [(0, p['stone'][0]), (1, p['stone'][1])]))
        ctx.save(); ctx.translate(x, y); ctx.scale(r, r * 0.42); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    # maple branch hanging into the top-left corner
    rng2 = np.random.default_rng(77)
    set_color(ctx, '#2e2420'); ctx.set_line_width(14); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(-20, 80); ctx.curve_to(160, 60, 300, 120, 470, 90); ctx.stroke()
    pts = [(rng2.uniform(-20, 520), rng2.uniform(-40, 170), rng2.uniform(0.5, 0.9)) for _ in range(26)]
    pts.sort(key=lambda t: t[1])
    leaf_mass(ctx, pts, rng2, p['maple'], sun=(0.6, -0.8), size=(36, 60), leaf=7)


def config():
    common = dict(seed=88, cam=(1024.0, 30.0, 70.0), yaw=math.pi / 2, fov=math.radians(62), horizon=0.46,
                  massifs=[(500, 1300, 420, 0.7), (1200, 1450, 460, 0.85), (1750, 1350, 400, 0.65)], peak=280, foot=80, meadow=16,
                  forest=0.7, forest_near=100, snowline=900, mist=(60, 70, 0.6), tree_z=(60, 900),
                  clouds=[(0.2, 260, 480, 110), (0.7, 220, 560, 120)], decor=garden, foreground=foreground)
    dp = day(sky=[(0, '#7aa4cc'), (0.5, '#b4cfe0'), (1, '#f3e7da')], sun=(1500, 160), sun_dir=(-20, 28), mist='#f4f1ee',
             fog=dict(color='#dde6ea', density=0.0016, height=30, falloff=60, max=0.95),
             moss=('#6f9a4f', '#4f7a3f'), shrub=('#2f5a34', '#4f8a45', '#7fb45d', '#c6e08a'), azalea=('#a8406a', '#d8648c', '#f08cb0', '#ffd0e0'),
             maple=('#8a2e24', '#c24a32', '#e8743e', '#ffb070'), sakura=('#c0607e', '#e891ab', '#f7c3d3', '#fff0f5'),
             pine=('#1f3a2a', '#2f5638', '#4f7d4a', '#9cc27a'), stone=('#c9c3b4', '#8e887a'), lamp='#f3e2b0',
             bridge=('#d4553f', '#a8382c', '#5a2a22'), finial='#e9c46a', gravel=('#e8e2d2', '#cfc7b3', '#b5ac96'),
             water_c='#4f8a8f')
    np_ = night(sun=(1450, 150), sun_dir=(-30, 30), mist='#5a6f96', fog=dict(color='#25365a', density=0.0016, height=30, falloff=60, max=0.95),
                moss=('#1f3a32', '#142a22'), shrub=('#0c1a14', '#16291f', '#26403a', '#486660'), azalea=('#3e2034', '#5a2e48', '#7a4466', '#a87090'),
                maple=('#2e1414', '#4a1e1a', '#6e3326', '#9a5a44'), sakura=('#3e2a40', '#5e4664', '#8a7090', '#b9a6c4'),
                pine=('#0a1610', '#132a1e', '#20402e', '#3e6050'), stone=('#6b6f78', '#3e424a'), lamp='#ffd38a',
                bridge=('#7a2e2a', '#5a201e', '#2a1412'), finial='#b8963e', gravel=('#5a5e66', '#454951', '#363940'),
                water_c='#16283e')
    return dict(common, pal=dict(day=dp, night=np_))


def add_pond(L, p, mode):
    """Reflect everything above the pond's shoreline into the pond, with ripples."""
    land = L['land']
    comp = over_premul(L['sky'].copy(), L['land'])
    m = Canvas(W, H); pond_shape(m.ctx); set_color(m.ctx, '#fff'); m.ctx.fill()
    mask = m.rgba()[..., 3]
    if L.get('motion') is not None:
        L['motion'][..., 1] = np.maximum(L['motion'][..., 1], mask)
    top = int(POND_TOP * H) - 12
    rows = np.arange(H)
    src = np.clip(2 * top - rows, 0, H - 1)
    refl = comp[src]
    yy = rows[:, None].astype(F)
    near = np.clip((yy - top) / (H - top), 0, 1)
    nx = (fbm(H, W, 18, 5, 3) - 0.5) * 14 * (0.2 + 2 * near)
    refl = cv2.remap(refl, (np.arange(W, dtype=F)[None, :] + nx).astype(F), np.repeat(yy, W, 1).astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    refl = cv2.GaussianBlur(refl, (0, 0), sigmaX=1.0, sigmaY=2.5)
    water = mix(hexc(p['water_c']), refl, (0.55 + 0.3 * (1 - near))[..., None])
    lines = np.clip((cv2.resize(fbm(H, W // 6, 5, 7, 3), (W, H)) - 0.62) * 5, 0, 1) * (0.1 + 0.4 * near)
    water += lines[..., None] * (0.08 if mode == 'day' else 0.04)
    # lily pads
    cv = Canvas(W, H); rng = np.random.default_rng(3)
    for _ in range(16):
        x, y = rng.uniform(80, W - 80), rng.uniform(POND_TOP * H + 40, 0.88 * H)
        r = 14 + 26 * (y - POND_TOP * H) / (0.3 * H)
        set_color(cv.ctx, p['shrub'][1]); cv.ctx.save(); cv.ctx.translate(x, y); cv.ctx.scale(r, r * 0.35)
        cv.ctx.move_to(0, 0); cv.ctx.arc(0, 0, 1, 0.3, 2 * math.pi - 0.1); cv.ctx.close_path(); cv.ctx.restore(); cv.ctx.fill()
        if rng.random() < 0.35:
            set_color(cv.ctx, '#f7d9e6' if mode == 'day' else '#b9a6c4'); cv.ctx.arc(x + r * 0.2, y - r * 0.12, r * 0.22, 0, 2 * math.pi); cv.ctx.fill()
    pads = cv.rgba()
    wl = np.concatenate([water * mask[..., None], mask[..., None]], axis=2)
    L['land'] = layer_over_layer(layer_over_layer(land, wl), pads * mask[..., None])
    # bridge drawn over the pond (and reflected)
    cb = Canvas(W, H); bridge(cb.ctx, p); br = cb.rgba()
    br_ref = br[np.clip(2 * (int(POND_TOP * H) + 40) - rows, 0, H - 1)] * 0.55 * mask[..., None]
    L['land'] = layer_over_layer(layer_over_layer(L['land'], br_ref), br)
    if L.get('motion') is not None:   # the bridge itself stays still; its reflection may ripple
        L['motion'][..., 1] *= 1.0 - np.clip(br[..., 3] * 1.5, 0, 1)
    return L


if __name__ == '__main__':
    out = sys.argv[1]; prev = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
    cfg = config()
    h, d = TS.build(cfg)
    os.makedirs(f'{out}/japanese', exist_ok=True)
    for mode in ('day', 'night'):
        L = TS.render_scene(cfg, mode, h, d)
        L = add_pond(L, cfg['pal'][mode], mode)
        TS.export_layers(L, cfg['pal'][mode], mode, f'{out}/japanese/{mode}', preview=f'{prev}/japanese-{mode}.jpg', painted=0.6)
        cv2.imwrite(f'{out}/japanese/{mode}-thumb.webp', cv2.resize(cv2.imread(f'{prev}/japanese-{mode}.jpg'), (384, 216)), [cv2.IMWRITE_WEBP_QUALITY, 72])
