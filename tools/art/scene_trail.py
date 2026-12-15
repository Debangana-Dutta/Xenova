"""Mountain Journey world: a 3D mountain whose switchback trail matches client/src/worlds/MountainWorld.js."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import *  # noqa
import terrain_scene as TS
from scenes import day, night

W, H = 1920, 1080
TRAIL = [(7, 91), (20, 86), (31, 80), (43, 84), (54, 74), (68, 70), (82, 67), (70, 57), (52, 52), (40, 45), (55, 40), (72, 36), (62, 29), (52, 22)]


def extra(xx, yy, d):
    # the main peak (summit lands near 52% across, 20% down) plus a broad shoulder for the switchbacks
    # note: with yaw = 90 degrees, world +x appears on the LEFT of the screen
    peak = 270 * np.exp(-(((xx - 1000) / 230) ** 2 + ((yy - 1000) / 220) ** 2))
    shoulder = 125 * np.exp(-(((xx - 925) / 360) ** 2 + ((yy - 830) / 250) ** 2))
    ridge_r = 205 * np.exp(-(((xx - 640) / 250) ** 2 + ((yy - 1060) / 260) ** 2))
    ridge_l = 70 * np.exp(-(((xx - 1420) / 320) ** 2 + ((yy - 1100) / 300) ** 2))
    flat = -np.clip(260 - d, 0, None) * 0.0
    return peak + shoulder + ridge_r + ridge_l + flat


def path_ribbon(ctx, p):
    pts = [(x / 100 * W, y / 100 * H) for x, y in TRAIL]
    def width(y):
        return 4 + 22 * max(0, (y / H - 0.2) / 0.8) ** 1.6
    # shadow edge, then the path, then a highlight line
    for pass_, (col, extra_w, dy, alpha) in enumerate(((p['trail_edge'], 3, 1.5, 0.35), (p['trail'][1], 0, 0, 0.92), (p['trail'][0], -0.6, -0.8, 0.55))):
        set_color(ctx, col, alpha)
        ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        for i in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]
            for k in range(12):
                t0, t1 = k / 12, (k + 1) / 12
                ya, yb = y0 + (y1 - y0) * t0, y0 + (y1 - y0) * t1
                w = width((ya + yb) / 2)
                ctx.set_line_width(max(1.5, w * (1 + extra_w * 0.12) if extra_w >= 0 else w * (1 + extra_w)))
                ctx.move_to(x0 + (x1 - x0) * t0, ya + dy); ctx.line_to(x0 + (x1 - x0) * t1, yb + dy); ctx.stroke()
    # pebbles / footsteps texture
    rng = np.random.default_rng(3)
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        for k in range(30):
            t = rng.random(); x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
            w = width(y)
            set_color(ctx, p['trail_edge'], 0.35)
            ctx.arc(x + rng.uniform(-w, w) * 0.35, y + rng.uniform(-w, w) * 0.15, max(0.6, w * 0.05), 0, 2 * math.pi); ctx.fill()


def waterfall(ctx, p, night_):
    # stream from the cliffs on the right, down under the bridge and out of frame
    fall = [(0.835, 0.455), (0.834, 0.5), (0.832, 0.56), (0.83, 0.6)]
    stream = [(0.83, 0.6), (0.81, 0.63), (0.775, 0.665), (0.755, 0.69), (0.75, 0.73), (0.77, 0.8), (0.81, 0.88), (0.85, 0.97), (0.87, 1.03)]
    # rocky ledge the water falls from
    ctx.set_source(rad_grad(0.835 * W, 0.45 * H, 2, 40, [(0, p['ledge'][0]), (1, p['ledge'][1])]))
    ctx.save(); ctx.translate(0.835 * W, 0.452 * H); ctx.scale(42, 12); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    for (col, wmul, a) in ((p['stream_c'][2], 1.2, 0.85), (p['stream_c'][1], 1.0, 1.0), (p['stream_c'][0], 0.3, 0.7)):
        set_color(ctx, col, a)
        for seg, (base_w, grow) in ((fall, (14, 6)), (stream, (16, 70))):
            for i in range(len(seg) - 1):
                (x0, y0), (x1, y1) = seg[i], seg[i + 1]
                t = i / (len(seg) - 1)
                ctx.set_line_width((base_w + grow * t ** 1.5) * wmul)
                ctx.move_to(x0 * W, y0 * H); ctx.line_to(x1 * W, y1 * H); ctx.stroke()
    # mist at the base of the fall
    ctx.set_source(rad_grad(0.83 * W, 0.6 * H, 2, 60, [(0, '#ffffff', 0.55 if not night_ else 0.25), (1, '#ffffff', 0)]))
    ctx.arc(0.83 * W, 0.6 * H, 60, 0, 2 * math.pi); ctx.fill()


def _seg_dist(px, py, pts):
    best = np.full(px.shape, 1e9)
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1)
        best = np.minimum(best, np.hypot(px - (x0 + t * dx), py - (y0 + t * dy)))
    return best


STREAM_PTS = [(0.83, 0.6), (0.81, 0.63), (0.775, 0.665), (0.755, 0.69), (0.75, 0.73), (0.77, 0.8), (0.81, 0.88), (0.85, 0.97), (0.87, 1.03)]


def tree_mask(sx, sy):
    tp = [(x / 100 * W, y / 100 * H) for x, y in TRAIL]
    sp = [(x * W, y * H) for x, y in STREAM_PTS]
    d1 = _seg_dist(sx, sy, tp)
    d2 = _seg_dist(sx, sy, sp)
    clear = 18 + 50 * np.clip((sy / H - 0.2) / 0.8, 0, 1)
    camp = np.hypot(sx - 0.6 * W, sy - 0.71 * H) < 110
    return ((d1 > clear) & (d2 > clear * 0.8) & ~camp).astype(float)


def decor(ctx, w, hgt, s, p, mode, info):
    night_ = mode == 'night'
    waterfall(ctx, p, night_)
    path_ribbon(ctx, p)


def config():
    return dict(
        seed=61, cam=(1024.0, 60.0, 62.0), yaw=math.pi / 2, fov=math.radians(60), horizon=0.69,
        massifs=[(300, 1700, 380, 0.45), (1750, 1750, 420, 0.6), (1050, 1950, 450, 0.45)], peak=300, foot=40, meadow=14, smooth_h=1.6, gully=5, fine=2,
        foot_from=(300, 700), extra=extra, forest=0.42, forest_near=260, forest_alt=(110, 170), snowline=165, rock_from=60,
        clouds=[(0.12, 300, 520, 150), (0.42, 160, 420, 90), (0.86, 260, 560, 160)], mist=(-140, 40, 0.35),
        tree_z=(200, 1100), tree_h=(9, 15), decor=decor, tree_screen_mask=tree_mask, snow_slope=(2.8, 1.7), framing=[(-50, 1150, 760), (1900, 1150, 700)],
        pal=dict(
            day=day(sun=(1700, 180), sun_dir=(-25, 24), trail=['#efe2c4', '#b89c74'], trail_edge='#7b6247', ledge=('#9a948a', '#5f5a52'), stream_c=['#ffffff', '#9fd3e6', '#5d9fba'],
                    fog=dict(color='#c4d6ea', density=0.0007, height=10, falloff=90, max=0.9)),
            night=night(sun=(360, 150), sun_dir=(155, 30), trail=['#6f788c', '#4f5869'], trail_edge='#2c3240', ledge=('#4a5060', '#262a34'), stream_c=['#d9e4ff', '#5d7ca8', '#2f4a72'])),
    )


if __name__ == '__main__':
    out = sys.argv[1]
    prev = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
    cfg = config()
    h, d = TS.build(cfg)
    os.makedirs(f'{out}/trail', exist_ok=True)
    for mode in sys.argv[3:] or ('day', 'night'):
        L = TS.render_scene(cfg, mode, h, d)
        TS.export_layers(L, cfg['pal'][mode], mode, f'{out}/trail/{mode}', preview=f'{prev}/trail-{mode}.jpg', painted=0.7)
        import cv2
        im = cv2.imread(f'{prev}/trail-{mode}.jpg'); cv2.imwrite(f'{out}/trail/{mode}-thumb.webp', cv2.resize(im, (384, 216)), [cv2.IMWRITE_WEBP_QUALITY, 72])
