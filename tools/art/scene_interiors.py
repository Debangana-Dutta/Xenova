"""Focus interiors: Cozy Study Room, Forest Cabin, Rainy Window (day and night).

Each exports: sky (the opaque room), rays (light, screen-blended, breathing),
front (foreground details). Window views reuse flattened landscape renders
from build_all.py (pass their folder as the second argument).
"""
import math, os, sys
import numpy as np
import cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import *  # noqa

W, H = 1920, 1080


# The exporter renders each room twice with a constant "view" (black, then
# white) to recover the room as a layer with a transparent window; the real
# outdoor view becomes its own layer so clouds and trees can move outside.
VIEW_FILL = None
LAST_VIEW = {}


def load_view(prev, name, w, h, blur_px=0, grade_fn=None):
    LAST_VIEW.update(name=name, size=(w, h), blur=blur_px, grade=grade_fn)
    if VIEW_FILL is not None:
        return np.full((h, w, 3), VIEW_FILL, F)
    im = cv2.imread(os.path.join(prev, name))[..., ::-1].astype(F) / 255
    im = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    if blur_px:
        im = cv2.GaussianBlur(im, (0, 0), blur_px)
    if grade_fn:
        im = grade_fn(im)
    return im


def paste(img, sub, x, y):
    h, w = sub.shape[:2]
    LAST_VIEW.update(pos=(x, y))
    img[y:y + h, x:x + w] = sub


def wood_texture(w, h, base, dark, seed, vertical=False, plank=None):
    """Wood grain: stretched noise + plank seams."""
    if vertical:
        n = fbm(w, h, 40, seed, 4).T
        n2 = cv2.resize(fbm(max(8, h // 20), w, 6, seed + 1, 3), (w, h))
    else:
        n = cv2.resize(fbm(max(8, h // 1), max(8, w // 14), 8, seed, 4), (w, h))
        n2 = cv2.resize(fbm(max(8, h // 1), max(8, w // 40), 3, seed + 1, 3), (w, h))
    t = np.clip(0.55 * n + 0.45 * n2, 0, 1)
    col = mix(hexc(dark), hexc(base), t[..., None])
    if plank:
        for i in range(0, h if not vertical else w, plank):
            if vertical:
                col[:, i:i + 2] *= 0.6
            else:
                col[i:i + 2] *= 0.6
    return col


def glow(img, cx, cy, r, color, strength, squash=1.0):
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(F)
    d = np.hypot((xx - cx), (yy - cy) / squash) / r
    g = np.exp(-d * d * 2.2) * strength
    img += g[..., None] * hexc(color)
    return g


def shade_rect(img, x0, y0, x1, y1, amt, soft=20):
    m = np.zeros(img.shape[:2], F)
    m[int(y0):int(y1), int(x0):int(x1)] = 1
    m = blur_fast(m, soft)
    img *= (1 - m * amt)[..., None]


def books_row(ctx, x0, x1, base_y, rng, pal, hmin=80, hmax=150, lean_chance=0.08):
    x = x0
    while x < x1 - 14:
        bw = rng.uniform(14, 30)
        bh = rng.uniform(hmin, hmax)
        col = hexc(pal[rng.integers(len(pal))])
        if rng.random() < lean_chance and x + bh * 0.4 < x1:
            ctx.save(); ctx.translate(x + bw, base_y); ctx.rotate(-0.32)
            ctx.set_source(lin_grad(-bw, 0, 0, 0, [(0, col * 0.7), (0.4, col), (1, col * 0.75)])); ctx.rectangle(-bw, -bh, bw, bh); ctx.fill()
            ctx.restore(); x += bh * 0.38 + bw; continue
        ctx.set_source(lin_grad(x, 0, x + bw, 0, [(0, col * 0.72), (0.35, np.clip(col * 1.08, 0, 1)), (1, col * 0.7)]))
        ctx.rectangle(x, base_y - bh, bw, bh); ctx.fill()
        set_color(ctx, np.clip(col * 1.35 + 0.1, 0, 1), 0.85)
        for yy in (base_y - bh + 12, base_y - 16):
            ctx.rectangle(x + 2, yy, bw - 4, 3); ctx.fill()
        if rng.random() < 0.5:
            set_color(ctx, '#f3e6c4', 0.7); ctx.rectangle(x + bw * 0.25, base_y - bh * 0.62, bw * 0.5, bh * 0.16); ctx.fill()
        x += bw + rng.uniform(0, 2)


MOTION = None  # cairo context for room-plant sway weights (set by the exporter)


def plant_pot(ctx, x, y, s, rng, leaf_cols, pot=('#c9785a', '#9a5440'), trailing=False):
    if MOTION is not None:
        MOTION.save(); MOTION.set_operator(cairo.OPERATOR_LIGHTEN)
        g = cairo.RadialGradient(x, y - 80 * s, 10 * s, x, y - 80 * s, 120 * s)
        g.add_color_stop_rgba(0, 0.25, 0.25, 0.25, 1); g.add_color_stop_rgba(0.5, 0.6, 0.6, 0.6, 1); g.add_color_stop_rgba(1, 0, 0, 0, 1)
        MOTION.set_source(g); MOTION.arc(x, y - (80 if not trailing else 20) * s, 120 * s, 0, 2 * math.pi); MOTION.fill(); MOTION.restore()
    ctx.set_source(lin_grad(x - 40 * s, 0, x + 40 * s, 0, [(0, pot[1]), (0.4, pot[0]), (1, pot[1])]))
    ctx.move_to(x - 40 * s, y - 70 * s); ctx.line_to(x + 40 * s, y - 70 * s); ctx.line_to(x + 30 * s, y); ctx.line_to(x - 30 * s, y); ctx.close_path(); ctx.fill()
    set_color(ctx, np.clip(hexc(pot[0]) * 1.15, 0, 1)); ctx.rectangle(x - 44 * s, y - 80 * s, 88 * s, 14 * s); ctx.fill()
    for k in range(int(14 if not trailing else 10)):
        a = rng.uniform(-2.6, -0.5) if not trailing else rng.uniform(-3.0, 0.2)
        L = rng.uniform(50, 110) * s
        bx, by = x + rng.uniform(-14, 14) * s, y - 78 * s
        ex, ey = bx + math.cos(a) * L, by + math.sin(a) * L * (1 if not trailing else -1.4)
        set_color(ctx, '#3f6b3a'); ctx.set_line_width(2.5 * s); ctx.move_to(bx, by); ctx.curve_to(bx, by - 20 * s, ex, ey + 10 * s, ex, ey); ctx.stroke()
        for q in range(3 if not trailing else 6):
            t = (q + 1) / (3 if not trailing else 6)
            lx, ly = bx + (ex - bx) * t, by + (ey - by) * t
            ctx.save(); ctx.translate(lx, ly); ctx.rotate(rng.uniform(0, 6.28))
            col = leaf_cols[rng.integers(len(leaf_cols))]
            ctx.set_source(lin_grad(0, -10 * s, 0, 10 * s, [(0, col), (1, np.clip(hexc(col) * 0.7, 0, 1))]))
            sz = rng.uniform(12, 20) * s
            ctx.move_to(0, 0); ctx.curve_to(sz * 0.4, -sz * 0.6, sz, -sz * 0.4, sz * 1.2, 0); ctx.curve_to(sz, sz * 0.4, sz * 0.4, sz * 0.6, 0, 0); ctx.fill()
            ctx.restore()


def mug(ctx, x, y, s, col='#f1ece2', liquid='#6b4329'):
    ctx.set_source(lin_grad(x - 34 * s, 0, x + 34 * s, 0, [(0, np.clip(hexc(col) * 0.78, 0, 1)), (0.35, col), (1, np.clip(hexc(col) * 0.75, 0, 1))]))
    ctx.move_to(x - 34 * s, y - 80 * s); ctx.line_to(x + 34 * s, y - 80 * s); ctx.line_to(x + 30 * s, y); ctx.curve_to(x + 10 * s, y + 6 * s, x - 10 * s, y + 6 * s, x - 30 * s, y); ctx.close_path(); ctx.fill()
    set_color(ctx, liquid); ctx.save(); ctx.translate(x, y - 78 * s); ctx.scale(31 * s, 8 * s); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.set_line_width(9 * s); set_color(ctx, np.clip(hexc(col) * 0.85, 0, 1)); ctx.arc(x + 38 * s, y - 42 * s, 18 * s, -1.3, 1.3); ctx.stroke()


def desk_lamp(ctx, x, y, s, metal=('#3f5a4a', '#2a3d32'), on=True):
    ctx.set_source(lin_grad(x - 60 * s, 0, x + 60 * s, 0, [(0, metal[1]), (0.5, metal[0]), (1, metal[1])]))
    ctx.save(); ctx.translate(x, y); ctx.scale(60 * s, 14 * s); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.set_line_width(10 * s); set_color(ctx, metal[1]); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(x, y - 6 * s); ctx.line_to(x - 30 * s, y - 170 * s); ctx.line_to(x + 60 * s, y - 250 * s); ctx.stroke()
    ctx.save(); ctx.translate(x + 60 * s, y - 250 * s); ctx.rotate(0.55)
    ctx.set_source(lin_grad(-70 * s, 0, 70 * s, 0, [(0, metal[1]), (0.45, metal[0]), (1, metal[1])]))
    ctx.move_to(-30 * s, -20 * s); ctx.line_to(30 * s, -20 * s); ctx.line_to(70 * s, 50 * s); ctx.line_to(-70 * s, 50 * s); ctx.close_path(); ctx.fill()
    if on:
        set_color(ctx, '#fff3c8'); ctx.save(); ctx.translate(0, 50 * s); ctx.scale(66 * s, 10 * s); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.restore()


def curtains(ctx, x0, x1, y0, y1, col, rng):
    w = x1 - x0
    for side in (0, 1):
        cx = x0 if side == 0 else x1
        sgn = 1 if side == 0 else -1
        for k in range(7):
            fx = cx + sgn * (k / 7) * w * 0.16
            ctx.set_source(lin_grad(fx, 0, fx + sgn * w * 0.04, 0, [(0, np.clip(hexc(col) * 0.8, 0, 1)), (0.5, col), (1, np.clip(hexc(col) * 0.85, 0, 1))]))
            ctx.move_to(fx, y0); ctx.curve_to(fx + sgn * 6, (y0 + y1) / 2, fx - sgn * 10, y1 * 0.95, fx + sgn * 4 - sgn * k * 3, y1)
            ctx.line_to(fx + sgn * (w * 0.04 + 6), y1); ctx.curve_to(fx + sgn * w * 0.05, y1 * 0.9, fx + sgn * w * 0.03, (y0 + y1) / 2, fx + sgn * w * 0.032, y0)
            ctx.close_path(); ctx.fill()
    set_color(ctx, '#6e4f36'); ctx.rectangle(x0 - 40, y0 - 14, w + 80, 12); ctx.fill()


# ======================================================================= study
def study(mode, prev):
    night = mode == 'night'
    img = np.zeros((H, W, 3), F)
    # wall: warm plaster with soft texture, wainscot panelling
    wall = lerp_colors([(0, '#efe3cf' if not night else '#3a3340'), (1, '#e2d2b8' if not night else '#2b2632')], np.linspace(0, 1, H)[:, None].repeat(W, 1))
    wall *= (0.94 + 0.08 * fbm(H, W, 60, 3, 4))[..., None]
    img[:] = wall
    wx0, wy0, wx1, wy1 = 470, 110, 1250, 640
    view = load_view(prev, f'meadow-{mode}.jpg', wx1 - wx0, wy1 - wy0, 0.6)
    paste(img, view, wx0, wy0)
    if not night:
        glow(img, (wx0 + wx1) / 2, (wy0 + wy1) / 2, 520, '#fff1d0', 0.18)
    cv = Canvas(W, H); ctx = cv.ctx; rng = np.random.default_rng(4)
    # window frame + mullions
    frame = [(0, '#c69c70' if not night else '#6b5040'), (1, '#8a6442' if not night else '#3e2c22')]
    ctx.set_source(lin_grad(0, wy0, 0, wy1, frame))
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    ctx.rectangle(wx0 - 30, wy0 - 30, wx1 - wx0 + 60, wy1 - wy0 + 60)
    for (a, b, c, d) in ((wx0, wy0, (wx0 + wx1) / 2 - 8, (wy0 + wy1) / 2 - 8), ((wx0 + wx1) / 2 + 8, wy0, wx1, (wy0 + wy1) / 2 - 8),
                         (wx0, (wy0 + wy1) / 2 + 8, (wx0 + wx1) / 2 - 8, wy1), ((wx0 + wx1) / 2 + 8, (wy0 + wy1) / 2 + 8, wx1, wy1)):
        ctx.rectangle(a, b, c - a, d - b)
    ctx.fill()
    ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
    # sill
    ctx.set_source(lin_grad(0, wy1 + 20, 0, wy1 + 60, frame)); ctx.rectangle(wx0 - 60, wy1 + 24, wx1 - wx0 + 120, 34); ctx.fill()
    plant_pot(ctx, wx0 + 60, wy1 + 26, 0.9, rng, ['#5f9a4f', '#7fb25e', '#4a7d40'])
    plant_pot(ctx, wx1 - 80, wy1 + 26, 0.75, rng, ['#5f9a4f', '#8cbf6a'], pot=('#e6dccb', '#b8ab94'))
    curtains(ctx, wx0 - 70, wx1 + 70, wy0 - 40, wy1 + 120, '#e8d7c0' if not night else '#8a6f76', rng)
    # bookshelf (right)
    bx0, bx1, by0, by1 = 1370, 1860, 60, 870
    ctx.set_source(lin_grad(bx0, 0, bx1, 0, [(0, '#7a5236' if not night else '#3c291e'), (0.5, '#9a6a44' if not night else '#4e3526'), (1, '#6e4a30' if not night else '#33231a')]))
    ctx.rectangle(bx0, by0, bx1 - bx0, by1 - by0); ctx.fill()
    set_color(ctx, '#3d2a1c' if not night else '#1d140e'); ctx.rectangle(bx0 + 22, by0 + 22, bx1 - bx0 - 44, by1 - by0 - 44); ctx.fill()
    pal = ['#a8524a', '#5f7f5a', '#c9a24e', '#4f6390', '#8a6aa0', '#d07f5a', '#3f6f6a', '#e3c9a0', '#7a3f3a', '#5a5a76']
    if night:
        pal = ['#6a3a36', '#3f5440', '#7d6638', '#343f5c', '#56466a', '#7e5040', '#2a4846', '#8a7a64', '#4a2826', '#3a3a4c']
    for r in range(5):
        ybase = by0 + 22 + (r + 1) * (by1 - by0 - 44) / 5 - 10
        ctx.set_source(lin_grad(0, ybase, 0, ybase + 18, [(0, '#9a6a44' if not night else '#4e3526'), (1, '#6e4a30' if not night else '#2d1e15')])); ctx.rectangle(bx0 + 22, ybase, bx1 - bx0 - 44, 18); ctx.fill()
        books_row(ctx, bx0 + 30, bx1 - 30 - (120 if r == 1 else 0), ybase, rng, pal, 90, 135)
        if r == 1: plant_pot(ctx, bx1 - 90, ybase, 0.6, rng, ['#5f9a4f', '#7fb25e'], trailing=True)
    # wainscot + desk
    set_color(ctx, '#d8c6a8' if not night else '#2a232b'); ctx.rectangle(0, 820, W, 260); ctx.fill()
    desk_top = 840
    dk = wood_texture(W, 240, '#b07a4c' if not night else '#5a3a28', '#7a4f30' if not night else '#33200f', 11)
    rgba = cv.rgba()
    img = over_premul(img, rgba)
    img[desk_top:] = dk[:H - desk_top]
    shade_rect(img, 0, desk_top, W, desk_top + 18, -0.25, 3)
    # desk items
    cv = Canvas(W, H); ctx = cv.ctx
    set_color(ctx, '#000', 0.22); ctx.save(); ctx.translate(960, desk_top + 120); ctx.scale(300, 40); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    # open notebook
    for side in (-1, 1):
        N0 = 960
        ctx.set_source(lin_grad(N0, 0, N0 + side * 260, 0, [(0, '#e8dfcc'), (1, '#fbf6ea')]))
        ctx.move_to(N0, desk_top + 60); ctx.curve_to(N0 + side * 80, desk_top + 40, N0 + side * 200, desk_top + 50, N0 + side * 250, desk_top + 46)
        ctx.line_to(N0 + side * 270, desk_top + 150); ctx.curve_to(N0 + side * 200, desk_top + 150, N0 + side * 80, desk_top + 146, N0, desk_top + 168); ctx.close_path(); ctx.fill()
        set_color(ctx, '#9fb2c8', 0.6); ctx.set_line_width(1.6)
        for k in range(6):
            yy = desk_top + 72 + k * 14
            ctx.move_to(960 + side * 24, yy + 4); ctx.line_to(960 + side * 230, yy); ctx.stroke()
    set_color(ctx, '#2d3b55'); ctx.set_line_width(7); ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.move_to(1240, desk_top + 150); ctx.line_to(1330, desk_top + 112); ctx.stroke()
    mug(ctx, 1420, desk_top + 120, 1.0)
    desk_lamp(ctx, 560, desk_top + 120, 1.0, on=True)
    for i, (bw, col) in enumerate(((300, '#a8524a'), (270, '#5f7f5a'), (290, '#c9a24e'))):
        yy = desk_top + 150 - i * 34
        ctx.set_source(lin_grad(0, yy - 30, 0, yy, [(0, np.clip(hexc(col) * 1.1, 0, 1)), (1, np.clip(hexc(col) * 0.7, 0, 1))])); ctx.rectangle(1500 + i * 8, yy - 30, bw, 30); ctx.fill()
        set_color(ctx, '#f3e6c4', 0.9); ctx.rectangle(1500 + i * 8 + bw - 10, yy - 26, 8, 22); ctx.fill()
    front = cv.rgba()
    img = over_premul(img, front)
    # lighting
    rays = np.zeros_like(img)
    if night:
        img *= 0.82
        glow(rays, 640, desk_top + 40, 420, '#ffcf87', 0.55, 0.6)
        glow(rays, 640, desk_top - 80, 900, '#ffb877', 0.18, 0.8)
    else:
        # sunbeam from the window falling onto the desk
        beam = np.zeros((H, W), F)
        poly = np.array([[wx0, wy0], [wx1, wy0], [wx1 + 420, H], [wx0 + 300, H]], np.int32)
        cv2.fillPoly(beam, [poly], 1.0)
        beam = blur_fast(beam, 40) * 0.16
        rays += beam[..., None] * hexc('#fff0c8')
        glow(rays, 640, desk_top + 40, 300, '#fff2c8', 0.12, 0.6)
    img = vignette(img, 0.3, '#1d140e')
    img = paper_texture(img, 0.025, 2)
    return img, rays, front


# ======================================================================= cabin
def cabin(mode, prev):
    night = mode == 'night'
    # log wall
    img = np.zeros((H, W, 3), F)
    rng = np.random.default_rng(7)
    log_h = 70
    for i in range(H // log_h + 1):
        y0 = i * log_h
        row = lerp_colors([(0, '#b78358' if not night else '#5a3c2a'), (0.5, '#9a6a44' if not night else '#46301f'), (1, '#6e4a30' if not night else '#2c1d13')], np.linspace(0, 1, log_h)[:, None].repeat(W, 1))
        n = cv2.resize(fbm(8, max(8, W // 30), 3, i, 3), (W, log_h))
        row *= (0.85 + 0.3 * n)[..., None]
        img[y0:y0 + log_h] = row[:max(0, min(log_h, H - y0))]
    wx0, wy0, wx1, wy1 = 170, 150, 760, 620
    view = load_view(prev, f'pines-{mode}.jpg', wx1 - wx0, wy1 - wy0, 0.8)
    paste(img, view, wx0, wy0)
    cv = Canvas(W, H); ctx = cv.ctx
    frame = [(0, '#7a5236' if not night else '#3c291e'), (1, '#55371f' if not night else '#22170f')]
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); ctx.set_source(lin_grad(0, wy0, 0, wy1, frame))
    ctx.rectangle(wx0 - 34, wy0 - 34, wx1 - wx0 + 68, wy1 - wy0 + 68)
    mx = (wx0 + wx1) / 2
    ctx.rectangle(wx0, wy0, mx - 8 - wx0, wy1 - wy0); ctx.rectangle(mx + 8, wy0, wx1 - mx - 8, wy1 - wy0); ctx.fill()
    ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
    curtains(ctx, wx0 - 60, wx1 + 60, wy0 - 40, wy1 + 60, '#b5655a' if not night else '#5e3a36', rng)
    # stone chimney breast (right): irregular coursed fieldstone with mortar
    OX = -180  # fireplace moved left so the sofa beside it stays in view
    fx0, fx1, fy0, fy1 = 1080 + OX, 1700 + OX, 0, 900
    set_color(ctx, '#6f675d' if not night else '#2c2a2e'); ctx.rectangle(fx0, fy0, fx1 - fx0, fy1 - fy0); ctx.fill()
    pal = ['#a39b8e', '#8f8a80', '#b3a690', '#9c9183', '#8b8f8c', '#a89c8a', '#7f7a72'] if not night else ['#4c4a52', '#45434a', '#524c4c', '#48464c', '#424650', '#4e4a4a', '#3c3a40']
    ctx.save(); ctx.rectangle(fx0, fy0, fx1 - fx0, fy1 - fy0); ctx.clip()
    y = fy0 - 10
    while y < fy1:
        ch = rng.uniform(42, 64); x = fx0 - rng.uniform(10, 70)
        while x < fx1:
            sw = rng.uniform(58, 124) if rng.random() > 0.15 else rng.uniform(34, 50)
            sh = ch - rng.uniform(0, 8)
            j = lambda a: rng.uniform(-a, a)
            pts = [(x + j(4), y + j(4)), (x + sw * 0.5 + j(6), y + j(5)), (x + sw + j(4), y + j(4)), (x + sw + j(5), y + sh * 0.5 + j(5)),
                   (x + sw + j(4), y + sh + j(4)), (x + sw * 0.5 + j(6), y + sh + j(4)), (x + j(4), y + sh + j(4)), (x + j(5), y + sh * 0.5 + j(5))]
            mids = [((pts[k][0] + pts[(k + 1) % 8][0]) / 2, (pts[k][1] + pts[(k + 1) % 8][1]) / 2) for k in range(8)]
            def path():
                ctx.move_to(*mids[-1])
                for k in range(8):
                    ctx.curve_to(pts[k][0], pts[k][1], pts[k][0], pts[k][1], *mids[k])
                ctx.close_path()
            base = hexc(pal[rng.integers(len(pal))]) * rng.uniform(0.9, 1.08)
            path(); ctx.set_source(lin_grad(x, y, x + sw * 0.6, y + sh, [(0, np.clip(base * 1.16, 0, 1)), (0.55, base), (1, base * 0.78)])); ctx.fill()
            # top-left bevel light and bottom shadow give each stone some depth
            path(); ctx.set_source_rgba(1, 1, 1, 0.10 if not night else 0.04); ctx.set_line_width(3); ctx.save(); ctx.translate(-1.5, -1.5); ctx.restore(); ctx.stroke()
            ctx.move_to(*mids[3]); ctx.curve_to(pts[4][0], pts[4][1], pts[4][0], pts[4][1], *mids[4]); ctx.curve_to(pts[5][0], pts[5][1], pts[5][0], pts[5][1], *mids[5])
            ctx.set_source_rgba(0, 0, 0, 0.28); ctx.set_line_width(4); ctx.stroke()
            x += sw + rng.uniform(6, 11)
        y += ch + rng.uniform(6, 10)
    ctx.restore()
    # the breast stands proud of the log wall: side shadows and a soft ceiling shadow
    for (a, b, g) in ((fx0, fx0 + 70, [(0, (0, 0, 0, 0.45)), (1, (0, 0, 0, 0))]), (fx1 - 70, fx1, [(0, (0, 0, 0, 0)), (1, (0, 0, 0, 0.45))])):
        pat = cairo.LinearGradient(a, 0, b, 0)
        for o, c in g: pat.add_color_stop_rgba(o, *c)
        ctx.set_source(pat); ctx.rectangle(a, fy0, b - a, fy1 - fy0); ctx.fill()
    pat = cairo.LinearGradient(0, 0, 0, 260); pat.add_color_stop_rgba(0, 0, 0, 0, 0.35); pat.add_color_stop_rgba(1, 0, 0, 0, 0)
    ctx.set_source(pat); ctx.rectangle(fx0, 0, fx1 - fx0, 260); ctx.fill()
    pat = cairo.LinearGradient(fx1, 0, fx1 + 60, 0); pat.add_color_stop_rgba(0, 0, 0, 0, 0.4); pat.add_color_stop_rgba(1, 0, 0, 0, 0)
    ctx.set_source(pat); ctx.rectangle(fx1, 0, 60, 900); ctx.fill()
    # hearth opening: firebrick back, sooty arch, stone slab
    hx0, hx1, hy0, hy1 = 1200 + OX, 1580 + OX, 560, 900
    def arch():
        ctx.move_to(hx0, hy1); ctx.line_to(hx0, hy0 + 90); ctx.curve_to(hx0, hy0, hx1, hy0, hx1, hy0 + 90); ctx.line_to(hx1, hy1); ctx.close_path()
    arch(); ctx.set_source(lin_grad(0, hy0, 0, hy1, [(0, '#140c09'), (1, '#3a2016' if not night else '#2a160f')])); ctx.fill()
    ctx.save(); arch(); ctx.clip()
    for r in range(9):
        yb = hy1 - 40 - r * 34
        off = 0 if r % 2 else 38
        for c in range(-1, 6):
            xb = hx0 + 40 + c * 76 + off
            col = hexc('#6a3424' if not night else '#4a2418') * rng.uniform(0.7, 1.0) * (0.25 + 0.4 * (1 - r / 9))
            set_color(ctx, '#000', 0); ctx.set_source_rgb(*col); ctx.rectangle(xb, yb, 70, 28); ctx.fill()
    pat = cairo.LinearGradient(0, hy0, 0, hy1 - 60); pat.add_color_stop_rgba(0, 0.03, 0.02, 0.02, 0.95); pat.add_color_stop_rgba(1, 0.03, 0.02, 0.02, 0.1)
    ctx.set_source(pat); ctx.rectangle(hx0, hy0, hx1 - hx0, hy1 - hy0); ctx.fill()
    for (a, b) in ((hx0, hx0 + 60), (hx1, hx1 - 60)):
        pat = cairo.LinearGradient(a, 0, b, 0); pat.add_color_stop_rgba(0, 0, 0, 0, 0.6); pat.add_color_stop_rgba(1, 0, 0, 0, 0)
        ctx.set_source(pat); ctx.rectangle(min(a, b), hy0, 60, hy1 - hy0); ctx.fill()
    ctx.restore()
    arch(); ctx.set_source_rgba(0.08, 0.06, 0.05, 0.7); ctx.set_line_width(10); ctx.stroke()
    ctx.set_source(lin_grad(0, 880, 0, 912, [(0, '#b2a896' if not night else '#57524e'), (1, '#7d766c' if not night else '#36322f')])); ctx.rectangle(hx0 - 70, 880, hx1 - hx0 + 140, 32); ctx.fill()
    # iron grate
    set_color(ctx, '#1b1817'); ctx.set_line_width(7)
    for k in range(7):
        ctx.move_to(1268 + OX + k * 40, 878); ctx.line_to(1268 + OX + k * 40, 842); ctx.stroke()
    ctx.move_to(1256 + OX, 846); ctx.line_to(1524 + OX, 846); ctx.stroke()
    # candles and a small jar on the mantel (beam is pasted after compositing)
    for (x, h_, col) in ((1110 + OX, 90, '#efe2c4'), (1160 + OX, 62, '#e7d6b2'), (1628 + OX, 74, '#efe2c4')):
        ctx.set_source(lin_grad(x, 0, x + 30, 0, [(0, hexc(col) * 0.82), (0.5, hexc(col)), (1, hexc(col) * 0.78)])); ctx.rectangle(x, 490 - h_, 30, h_); ctx.fill()
        set_color(ctx, '#2a1d14'); ctx.rectangle(x + 13, 490 - h_ - 10, 3, 10); ctx.fill()
    ctx.set_source(lin_grad(1210 + OX, 0, 1270 + OX, 0, [(0, '#3f6a5a'), (0.5, '#6f9a86'), (1, '#355a4c')])); ctx.rectangle(1210 + OX, 430, 56, 60); ctx.fill()
    set_color(ctx, '#5a3a25'); ctx.rectangle(1206 + OX, 420, 64, 12); ctx.fill()
    # logs in the hearth
    for (x0, y0, x1, y1) in ((1270 + OX, 880, 1510 + OX, 850), (1290 + OX, 850, 1490 + OX, 880), (1320 + OX, 860, 1460 + OX, 820)):
        ctx.set_source(lin_grad(x0, 0, x1, 0, [(0, '#3a2416'), (0.5, '#6e4a30'), (1, '#3a2416')])); ctx.set_line_width(36); ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.move_to(x0, y0); ctx.line_to(x1, y1); ctx.stroke()
    # floor + rug
    room = cv.rgba()
    img = over_premul(img, room)
    tex = cv2.resize(fbm(64, 110, 10, 21, 5), (fx1 - fx0, fy1 - fy0))  # stone texture
    img[fy0:fy1, fx0:fx1] *= (0.86 + 0.28 * tex)[..., None]
    beam = wood_texture(fx1 - fx0 + 80, 46, '#7a5236' if not night else '#3e2a1c', '#4a301e' if not night else '#22160e', 9)
    beam[:4] *= 1.25; beam[-8:] *= 0.55
    img[490:536, fx0 - 40:fx1 + 40] = beam
    img[536:556, fx0 - 30:fx1 + 30] *= np.linspace(0.55, 1, 20)[:, None, None]
    floor = wood_texture(W, H - 900, '#8a5a38' if not night else '#3e2818', '#5e3c24' if not night else '#24170e', 5, plank=None)
    img[900:] = floor
    cv = Canvas(W, H); ctx = cv.ctx
    RX = 1290  # rug under the hearth and the sofa
    ctx.set_source(rad_grad(RX, 995, 10, 560, [(0, '#c46a5a' if not night else '#6a3a34'), (0.8, '#a8524a' if not night else '#56302b'), (1, '#7a3a34' if not night else '#3a201c')]))
    ctx.save(); ctx.translate(RX, 995); ctx.scale(600, 78); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    set_color(ctx, '#e8c99a' if not night else '#8a7050', 0.6); ctx.set_line_width(4)
    for r in (0.86, 0.62):
        ctx.save(); ctx.translate(RX, 995); ctx.scale(600 * r, 78 * r); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.stroke()
    # small side table with a lantern, by the window
    ctx.set_source(lin_grad(0, 840, 0, 1000, [(0, '#7a5236'), (1, '#4a3020')])); ctx.rectangle(790, 850, 110, 150); ctx.fill()
    set_color(ctx, '#5e3e28'); ctx.rectangle(782, 842, 126, 14); ctx.fill()
    set_color(ctx, '#2d2a28'); ctx.rectangle(818, 750, 54, 92); ctx.fill()
    set_color(ctx, '#ffd38a' if night else '#f3e2b0'); ctx.rectangle(827, 764, 36, 64); ctx.fill()
    set_color(ctx, '#2d2a28'); ctx.set_line_width(4); ctx.arc(845, 744, 14, math.pi, 2 * math.pi); ctx.stroke()
    # log basket by the hearth
    log_basket(ctx, 1235 + 100, 975, night)
    # the sofa, its cushions and the knitted throw
    sofa(ctx, 1545, 1885, 968, night, rng)
    front = cv.rgba()
    img = over_premul(img, front)
    rays = np.zeros_like(img)
    if night:
        img *= 0.7
        glow(rays, 1210, 800, 560, '#ff9a4a', 0.34, 0.8)
        glow(rays, 845, 790, 200, '#ffcf87', 0.26)
    else:
        glow(rays, 1210, 800, 460, '#ffa95a', 0.2, 0.8)
        glow(rays, (wx0 + wx1) / 2, (wy0 + wy1) / 2, 700, '#eef4ff', 0.12)
    img = vignette(img, 0.34, '#120a06')
    return img, rays, front



def log_basket(ctx, cx, base, night):
    """A woven basket of split logs beside the hearth."""
    w = 120
    ctx.set_source(lin_grad(0, base - 70, 0, base, [(0, '#8a6440' if not night else '#4a3524'), (1, '#5a3e26' if not night else '#2c1f15')]))
    ctx.move_to(cx - w / 2, base - 66); ctx.line_to(cx + w / 2, base - 66); ctx.line_to(cx + w / 2 - 10, base); ctx.line_to(cx - w / 2 + 10, base); ctx.close_path(); ctx.fill()
    set_color(ctx, '#3a2818' if not night else '#1c140d', 0.55); ctx.set_line_width(2)
    for k in range(5):
        y = base - 60 + k * 13
        ctx.move_to(cx - w / 2 + 3 + k * 2, y); ctx.line_to(cx + w / 2 - 3 - k * 2, y); ctx.stroke()
    for (x, y, r) in ((cx - 30, base - 78, 22), (cx + 8, base - 84, 24), (cx + 40, base - 74, 20), (cx - 8, base - 100, 20)):
        ctx.set_source(rad_grad(x, y, 2, r, [(0, '#e2b483' if not night else '#8a6a4c'), (0.55, '#a87850' if not night else '#5e4430'), (1, '#5a3a25' if not night else '#2e1f15')]))
        ctx.arc(x, y, r, 0, 2 * math.pi); ctx.fill()
        set_color(ctx, '#6b4529' if not night else '#3a281a', 0.6); ctx.set_line_width(1.2); ctx.arc(x, y, r * 0.55, 0, 2 * math.pi); ctx.stroke()


def _rrect(ctx, x0, y0, x1, y1, r):
    ctx.new_sub_path()
    ctx.arc(x1 - r, y0 + r, r, -math.pi / 2, 0); ctx.arc(x1 - r, y1 - r, r, 0, math.pi / 2)
    ctx.arc(x0 + r, y1 - r, r, math.pi / 2, math.pi); ctx.arc(x0 + r, y0 + r, r, math.pi, 1.5 * math.pi); ctx.close_path()


def sofa(ctx, x0, x1, floor, night, rng):
    """A soft, tufted sage loveseat facing the room, warmed on its left by the fire,
    with a mustard and a cream cushion and a cable-knit throw over the right arm."""
    fab = [hexc(c) for c in (('#93b39a', '#6f8f78', '#4e6a56', '#3b5444') if not night else ('#4b6656', '#3a5244', '#283a30', '#1c2a22'))]
    lite, base, dark, deep = fab
    mid = (x0 + x1) / 2
    # contact shadow
    ctx.set_source(rad_grad(mid, floor, 4, (x1 - x0) * 0.6, [(0, '#000', 0.42), (1, '#000', 0.0)]))
    ctx.save(); ctx.translate(mid, floor); ctx.scale(1, 0.09); ctx.arc(0, 0, (x1 - x0) * 0.6, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    # legs
    for lx in (x0 + 26, x1 - 26, x0 + 90, x1 - 90):
        ctx.set_source(lin_grad(lx - 8, 0, lx + 8, 0, [(0, '#4a3020'), (0.5, '#7a5236'), (1, '#3e2818')]))
        ctx.move_to(lx - 8, floor - 44); ctx.line_to(lx + 8, floor - 44); ctx.line_to(lx + 5, floor - 4); ctx.line_to(lx - 5, floor - 4); ctx.close_path(); ctx.fill()
    # back with a softly rounded top
    ctx.new_path()
    ctx.move_to(x0 + 24, floor - 120); ctx.line_to(x0 + 30, floor - 280)
    ctx.curve_to(x0 + 34, floor - 316, x0 + 70, floor - 322, mid, floor - 322)
    ctx.curve_to(x1 - 70, floor - 322, x1 - 34, floor - 316, x1 - 30, floor - 280)
    ctx.line_to(x1 - 24, floor - 120); ctx.close_path()
    ctx.set_source(lin_grad(0, floor - 322, 0, floor - 120, [(0, lite), (0.45, base), (1, dark)])); ctx.fill()
    # tufting: one row of buttons high on the back, with soft pleats between
    # them (kept above the scatter cushions so no button peeks over an edge)
    ty = floor - 292
    cols = [x0 + 96 + i * (x1 - x0 - 192) / 3 for i in range(4)]
    set_color(ctx, deep, 0.3); ctx.set_line_width(2)
    for i in range(3):
        ctx.move_to(cols[i] + 5, ty + 1); ctx.curve_to(cols[i] + 18, ty + 9, cols[i + 1] - 18, ty + 9, cols[i + 1] - 5, ty + 1); ctx.stroke()
    for x in cols:
        set_color(ctx, deep, 0.22); ctx.set_line_width(1.6)
        ctx.move_to(x, ty + 6); ctx.curve_to(x - 2, ty + 16, x + 1, ty + 24, x, ty + 30); ctx.stroke()
        ctx.set_source(rad_grad(x - 1, ty - 1, 0.5, 6, [(0, lite), (0.4, dark), (1, deep)])); ctx.arc(x, ty, 4.5, 0, 2 * math.pi); ctx.fill()
    # piping along the top of the back
    set_color(ctx, deep, 0.8); ctx.set_line_width(3)
    ctx.move_to(x0 + 30, floor - 280); ctx.curve_to(x0 + 34, floor - 316, x0 + 70, floor - 322, mid, floor - 322)
    ctx.curve_to(x1 - 70, floor - 322, x1 - 34, floor - 316, x1 - 30, floor - 280); ctx.stroke()
    set_color(ctx, lite, 0.5); ctx.set_line_width(2)
    ctx.move_to(x0 + 60, floor - 314); ctx.curve_to(x0 + 120, floor - 320, mid, floor - 320, mid + 40, floor - 320); ctx.stroke()
    # seat cushions: top surface and front face
    sx0, sx1 = x0 + 62, x1 - 62
    sm = (sx0 + sx1) / 2
    # a solid seat base behind the two cushions so no gap shows between them
    # (two bands that match the cushions' own shading, so the corners where the
    # cushions meet blend in instead of leaving a dark notch)
    ctx.set_source(lin_grad(0, floor - 168, 0, floor - 122, [(0, lite), (1, base)])); _rrect(ctx, sx0 + 10, floor - 166, sx1 - 10, floor - 120, 10); ctx.fill()
    ctx.set_source(lin_grad(0, floor - 130, 0, floor - 82, [(0, base), (1, dark)])); _rrect(ctx, sx0 + 10, floor - 128, sx1 - 10, floor - 84, 10); ctx.fill()
    for (a, b_) in ((sx0, sm - 1), (sm + 1, sx1)):
        _rrect(ctx, a, floor - 168, b_, floor - 122, 16)
        ctx.set_source(lin_grad(0, floor - 168, 0, floor - 122, [(0, lite), (1, base)])); ctx.fill()
        _rrect(ctx, a, floor - 130, b_, floor - 82, 14)
        ctx.set_source(lin_grad(0, floor - 130, 0, floor - 82, [(0, base), (1, dark)])); ctx.fill()
        set_color(ctx, deep, 0.55); ctx.set_line_width(2.2)
        ctx.move_to(a + 12, floor - 128); ctx.curve_to(a + 40, floor - 124, b_ - 40, floor - 124, b_ - 12, floor - 128); ctx.stroke()
    # one soft seam where the two cushions press together
    ctx.set_source(lin_grad(sm - 5, 0, sm + 5, 0, [(0, dark, 0.0), (0.5, dark, 0.55), (1, dark, 0.0)]))
    ctx.rectangle(sm - 5, floor - 164, 10, 80); ctx.fill()
    # base rail
    ctx.set_source(lin_grad(0, floor - 84, 0, floor - 44, [(0, dark), (1, deep)])); _rrect(ctx, x0 + 8, floor - 86, x1 - 8, floor - 44, 10); ctx.fill()
    # rolled arms
    for (ax, side) in ((x0, -1), (x1, 1)):
        a0, a1 = (ax, ax + 70) if side < 0 else (ax - 70, ax)
        ctx.set_source(lin_grad(a0, 0, a1, 0, [(0, base if side < 0 else dark), (1, dark if side < 0 else base)]))
        _rrect(ctx, a0, floor - 216, a1, floor - 50, 18); ctx.fill()
        cx = (a0 + a1) / 2
        ctx.set_source(rad_grad(cx - 8, floor - 226, 4, 46, [(0, lite), (0.7, base), (1, dark)]))
        ctx.save(); ctx.translate(cx, floor - 214); ctx.scale(44, 26); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
        set_color(ctx, deep, 0.6); ctx.set_line_width(2.5)
        ctx.save(); ctx.translate(cx + side * 6, floor - 206); ctx.scale(16, 12); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.stroke()
    # firelight warming the side facing the hearth (only on the sofa itself)
    def silhouette():
        ctx.new_path()
        ctx.move_to(x0 + 24, floor - 120); ctx.line_to(x0 + 30, floor - 280)
        ctx.curve_to(x0 + 34, floor - 316, x0 + 70, floor - 322, mid, floor - 322)
        ctx.curve_to(x1 - 70, floor - 322, x1 - 34, floor - 316, x1 - 30, floor - 280)
        ctx.line_to(x1 - 24, floor - 120); ctx.close_path()
        _rrect(ctx, x0, floor - 240, x0 + 70, floor - 50, 18); _rrect(ctx, x1 - 70, floor - 240, x1, floor - 50, 18)
        _rrect(ctx, x0 + 8, floor - 170, x1 - 8, floor - 44, 12)
    ctx.save(); silhouette(); ctx.clip()
    pat = cairo.LinearGradient(x0, 0, x0 + 190, 0)
    warm = (1.0, 0.62, 0.3) if not night else (1.0, 0.55, 0.25)
    pat.add_color_stop_rgba(0, *warm, 0.24 if not night else 0.32); pat.add_color_stop_rgba(1, *warm, 0.0)
    ctx.set_source(pat); ctx.rectangle(x0, floor - 330, 190, 300); ctx.fill()
    ctx.restore()
    # cushions
    def cushion(cx, cy, w, h, ang, cols, motif):
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang)
        ctx.new_path(); ctx.move_to(-w / 2, -h / 2 + 8)
        ctx.curve_to(-w / 2 + 6, -h / 2 - 4, w / 2 - 6, -h / 2 - 4, w / 2, -h / 2 + 8)
        ctx.curve_to(w / 2 + 6, -h / 6, w / 2 + 6, h / 6, w / 2, h / 2 - 6)
        ctx.curve_to(w / 2 - 6, h / 2 + 5, -w / 2 + 6, h / 2 + 5, -w / 2, h / 2 - 6)
        ctx.curve_to(-w / 2 - 6, h / 6, -w / 2 - 6, -h / 6, -w / 2, -h / 2 + 8); ctx.close_path()
        ctx.set_source(rad_grad(-w * 0.18, -h * 0.2, 4, w * 0.75, [(0, cols[0]), (0.6, cols[1]), (1, cols[2])])); ctx.fill()
        set_color(ctx, cols[3], 0.7); ctx.set_line_width(1.6); ctx.set_dash([4, 4])
        _rrect(ctx, -w / 2 + 9, -h / 2 + 9, w / 2 - 9, h / 2 - 9, 10); ctx.stroke(); ctx.set_dash([])
        if motif == 'leaf':
            set_color(ctx, cols[3], 0.8); ctx.set_line_width(2)
            ctx.move_to(-12, 10); ctx.curve_to(-4, -4, 6, -10, 14, -12); ctx.stroke()
            for k in range(3):
                t = 0.25 + k * 0.25; px, py = -12 + 26 * t, 10 - 22 * t
                ctx.save(); ctx.translate(px, py); ctx.rotate(-0.9); ctx.scale(7, 3.2); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
        set_color(ctx, '#000', 0.12); ctx.set_line_width(3)
        ctx.move_to(-w * 0.25, h * 0.1); ctx.curve_to(-w * 0.05, h * 0.2, w * 0.1, h * 0.05, w * 0.28, h * 0.18); ctx.stroke()
        ctx.restore()
    mustard = [hexc(c) for c in (('#f0c35e', '#d9a441', '#b07f28', '#fff1c8') if not night else ('#a8843e', '#8a6a2c', '#5e4719', '#d9c48e'))]
    cream = [hexc(c) for c in (('#fbf4e6', '#ece0c8', '#cdbb98', '#7f9a76') if not night else ('#b9ad98', '#9c907b', '#6f6553', '#4e6650'))]
    cushion(x0 + 112, floor - 212, 90, 80, -0.2, mustard, None)
    cushion(x0 + 182, floor - 202, 78, 72, 0.12, cream, 'leaf')
    # cable-knit throw draped over the right arm and onto the seat
    kn = [hexc(c) for c in (('#f6ecd6', '#e8d9b8', '#c9b48e', '#a58e66') if not night else ('#b3a68c', '#9c8e74', '#786b55', '#5a4f3e'))]
    tx = x1
    def throw():
        ctx.new_path()
        ctx.move_to(tx - 140, floor - 294)
        ctx.curve_to(tx - 104, floor - 304, tx - 56, floor - 300, tx - 30, floor - 280)
        ctx.curve_to(tx - 4, floor - 262, tx + 14, floor - 236, tx + 10, floor - 206)
        ctx.curve_to(tx + 16, floor - 150, tx + 22, floor - 96, tx + 20, floor - 40)
        ctx.line_to(tx - 30, floor - 30)
        ctx.curve_to(tx - 46, floor - 70, tx - 60, floor - 110, tx - 70, floor - 150)
        ctx.curve_to(tx - 96, floor - 140, tx - 128, floor - 138, tx - 158, floor - 150)
        ctx.curve_to(tx - 170, floor - 190, tx - 164, floor - 250, tx - 140, floor - 294)
        ctx.close_path()
    throw()
    ctx.set_source(lin_grad(tx - 200, floor - 300, tx + 20, floor - 40, [(0, kn[0]), (0.5, kn[1]), (1, kn[2])])); ctx.fill_preserve()
    ctx.save(); ctx.clip()
    # knit texture: columns of small chevrons, with cable braids every few columns
    for i, cx in enumerate(np.arange(tx - 210, tx + 30, 13)):
        cable = i % 4 == 1
        set_color(ctx, kn[3], 0.32 if cable else 0.2); ctx.set_line_width(1.6 if cable else 1.1)
        for y in np.arange(floor - 310, floor - 20, 9 if not cable else 12):
            yy = y + (cx - tx) * 0.12
            ctx.move_to(cx - 4, yy); ctx.line_to(cx, yy + 4); ctx.line_to(cx + 4, yy); ctx.stroke()
            if cable:
                ctx.move_to(cx - 5, yy + 6); ctx.curve_to(cx - 2, yy + 2, cx + 2, yy + 10, cx + 5, yy + 6); ctx.stroke()
    # folds: soft shadows and highlights following the drape
    for (pts, a) in ((((tx - 124, floor - 286), (tx - 104, floor - 220), (tx - 92, floor - 160)), 0.22),
                     (((tx - 20, floor - 262), (tx - 2, floor - 180), (tx - 4, floor - 60)), 0.26),
                     (((tx - 60, floor - 150), (tx - 40, floor - 100), (tx - 26, floor - 40)), 0.2)):
        set_color(ctx, kn[3], a); ctx.set_line_width(16); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.move_to(*pts[0]); ctx.curve_to(*pts[0], *pts[1], *pts[2]); ctx.stroke()
        set_color(ctx, '#ffffff', 0.18 if not night else 0.08); ctx.set_line_width(5)
        ctx.move_to(pts[0][0] + 10, pts[0][1]); ctx.curve_to(pts[0][0] + 10, pts[0][1], pts[1][0] + 10, pts[1][1], pts[2][0] + 10, pts[2][1]); ctx.stroke()
    ctx.restore()
    set_color(ctx, kn[3], 0.75); ctx.set_line_width(2); throw(); ctx.stroke()
    # fringe along the hanging edge
    set_color(ctx, kn[1]); ctx.set_line_width(2.2); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for k in range(12):
        x = tx - 28 + k * 4.2; y = floor - 32 - k * 0.8
        ctx.move_to(x, y); ctx.line_to(x + rng.uniform(-1.5, 1.5), y + rng.uniform(12, 18)); ctx.stroke()


# ======================================================================= rainy window
def rainwin(mode, prev):
    night = mode == 'night'
    def rainy(im):
        g = im.mean(axis=2, keepdims=True)
        im = mix(im, g, 0.45)
        im = mix(im, hexc('#9fb0b8' if not night else '#26323e'), 0.35)
        return im
    img = np.zeros((H, W, 3), F)
    wall = lerp_colors([(0, '#d9c9b0' if not night else '#2e2a30'), (1, '#c4b294' if not night else '#211e24')], np.linspace(0, 1, H)[:, None].repeat(W, 1))
    img[:] = wall
    wx0, wy0, wx1, wy1 = 230, 60, 1690, 800
    view = load_view(prev, f'lake-{mode}.jpg', wx1 - wx0, wy1 - wy0, 7, rainy)
    paste(img, view, wx0, wy0)
    # condensation haze, thicker at the bottom of the glass
    yy = np.arange(H, dtype=F)[:, None]
    fogm = np.clip((yy - wy0) / (wy1 - wy0), 0, 1) ** 1.6 * 0.35
    fogm = np.where((yy > wy0) & (yy < wy1), fogm, 0) * np.ones((1, W), F)
    fogm[:, :wx0] = 0; fogm[:, wx1:] = 0
    img = mix(img, hexc('#e8eef0' if not night else '#3a4652'), fogm[..., None])
    cv = Canvas(W, H); ctx = cv.ctx; rng = np.random.default_rng(9)
    frame = [(0, '#f0e9dc' if not night else '#4a4448'), (1, '#cfc4b0' if not night else '#2e2a2e')]
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); ctx.set_source(lin_grad(0, wy0, 0, wy1, frame))
    ctx.rectangle(wx0 - 40, wy0 - 40, wx1 - wx0 + 80, wy1 - wy0 + 80)
    cols = [wx0, wx0 + (wx1 - wx0) / 3, wx0 + 2 * (wx1 - wx0) / 3, wx1]
    for i in range(3):
        a = cols[i] + (10 if i else 0); b = cols[i + 1] - (10 if i < 2 else 0)
        ctx.rectangle(a, wy0, b - a, (wy0 + wy1) / 2 - 8 - wy0)
        ctx.rectangle(a, (wy0 + wy1) / 2 + 8, b - a, wy1 - (wy0 + wy1) / 2 - 8)
    ctx.fill(); ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
    # deep sill with cushions, tea, books and a candle
    ctx.set_source(lin_grad(0, wy1 + 40, 0, H, [(0, '#e4dccb' if not night else '#3a3436'), (1, '#c9bda5' if not night else '#262224')])); ctx.rectangle(0, wy1 + 40, W, H - wy1 - 40); ctx.fill()
    for (x, w_, col) in ((360, 420, '#c9785a'), (1340, 380, '#8fa88a')):
        c = hexc(col) if not night else hexc(col) * 0.5
        ctx.set_source(rad_grad(x + w_ / 2, wy1 + 120, 20, w_ * 0.7, [(0, np.clip(c * 1.15, 0, 1)), (1, c * 0.75)]))
        ctx.save(); ctx.translate(x + w_ / 2, wy1 + 150); ctx.scale(w_ / 2, 90); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    mug(ctx, 960, wy1 + 200, 1.1, col='#f4efe6' if not night else '#b9b2a6')
    for i, (bw, col) in enumerate(((330, '#4f6390'), (300, '#a8524a'))):
        yy_ = wy1 + 220 - i * 36
        c = hexc(col) if not night else hexc(col) * 0.55
        ctx.set_source(lin_grad(0, yy_ - 32, 0, yy_, [(0, np.clip(c * 1.1, 0, 1)), (1, c * 0.7)])); ctx.rectangle(1100 + i * 10, yy_ - 32, bw, 32); ctx.fill()
    # candle
    ctx.set_source(lin_grad(780, 0, 840, 0, [(0, '#e8dcc4'), (0.5, '#fbf3e2'), (1, '#d8caae')])); ctx.rectangle(785, wy1 + 90, 50, 120); ctx.fill()
    set_color(ctx, '#ffcf6a'); ctx.save(); ctx.translate(810, wy1 + 74); ctx.scale(8, 18); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    plant_pot(ctx, 520, wy1 + 110, 0.8, rng, ['#5f9a4f', '#7fb25e', '#4a7d40'])
    front = cv.rgba()
    img = over_premul(img, front)
    rays = np.zeros_like(img)
    if night:
        glow(rays, 810, wy1 + 70, 380, '#ffc477', 0.55)
        glow(rays, 960, H, 900, '#ffb877', 0.15, 0.6)
    else:
        glow(rays, 810, wy1 + 70, 240, '#ffd99a', 0.25)
    img = vignette(img, 0.3, '#0e0c10')
    return img, rays, front


SCENES = {'study': study, 'cabin': cabin, 'rainwin': rainwin}

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'public', 'art')
OUTDOOR = {'study': 'meadow', 'cabin': 'pines', 'rainwin': 'lake'}
WIDE = 2120


def _read(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(F) / 255
    if im.shape[2] == 4:
        return np.concatenate([im[..., 2::-1], im[..., 3:4]], axis=2)
    return im[..., ::-1]


def _over(dst, src):
    a = src[..., 3:4]
    return dst * (1 - a) + src[..., :3] * a


def outdoor_layers(name, mode, view):
    """Sky (the outdoor view in the window) and a clouds band, both taken from
    the outdoor scene's own layers, cropped and scaled exactly like the window."""
    src = OUTDOOR[name]
    base = f'{ART}/{src}/{mode}'
    sky_ = _read(f'{base}-sky.webp')
    sky_ = cv2.resize(sky_, (W, H), interpolation=cv2.INTER_LINEAR)
    for layer in ('land', 'mist', 'front'):
        pth = f'{base}-{layer}.webp'
        if os.path.exists(pth):
            lay = _read(pth)
            if lay.shape[1] != W:   # wide layers: take the centre
                lay = cv2.resize(lay, (WIDE, H), interpolation=cv2.INTER_LINEAR)[:, (WIDE - W) // 2:(WIDE - W) // 2 + W]
            sky_ = _over(sky_, lay)
    w, h = view['size']; x0, y0 = view['pos']
    # cover-crop the outdoor frame to the window's aspect (centred slightly low)
    ar = w / h
    cw, ch = (W, int(W / ar)) if W / H < ar else (int(H * ar), H)
    cx0, cy0 = (W - cw) // 2, int((H - ch) * 0.6)
    def fit(im):
        im = cv2.resize(im[cy0:cy0 + ch, cx0:cx0 + cw], (w, h), interpolation=cv2.INTER_AREA)
        if view['blur']:
            im = cv2.GaussianBlur(im, (0, 0), view['blur'])
        return im
    v = fit(sky_)
    if view['grade']:
        v = view['grade'](v)
    sky_layer = np.zeros((H, W, 3), F)
    sky_layer[y0:y0 + h, x0:x0 + w] = v
    # clouds: same crop rows and scale, tiled across the wide clouds layer
    clouds = None
    cpath = f'{base}-clouds.webp'
    if os.path.exists(cpath):
        cl = cv2.resize(_read(cpath), (WIDE, H), interpolation=cv2.INTER_LINEAR)
        k = w / cw
        band = cv2.resize(cl[cy0:cy0 + ch], (int(WIDE * k), h), interpolation=cv2.INTER_AREA)
        if view['blur']:
            band = cv2.GaussianBlur(band, (0, 0), view['blur'])
        if view['grade']:
            band[..., :3] = view['grade'](band[..., :3])
        clouds = np.zeros((H, WIDE, 4), F)
        x = 0
        while x < WIDE:
            seg = band[:, :min(band.shape[1], WIDE - x)]
            clouds[y0:y0 + h, x:x + seg.shape[1]] = seg
            x += seg.shape[1]
    # outdoor sway (trees, grass) and water, mapped into the window
    m = _read(f'{ART}/{src}/motion.webp')
    m = cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)
    mm = cv2.resize(m[cy0:cy0 + ch, cx0:cx0 + cw], (w, h), interpolation=cv2.INTER_AREA)
    motion = np.zeros((H, W, 3), F)
    motion[y0:y0 + h, x0:x0 + w, 0] = np.maximum(mm[..., 0], mm[..., 2])
    motion[y0:y0 + h, x0:x0 + w, 1] = mm[..., 1]
    return sky_layer, clouds, motion


def export_interior(name, out, prev):
    global VIEW_FILL, MOTION
    os.makedirs(f'{out}/{name}', exist_ok=True)
    room_motion = None
    for mode in ('day', 'night'):
        # 1) room over a black view and over a white view -> room layer with a transparent window
        VIEW_FILL = 0.0
        mc = Canvas(W, H); MOTION = mc.ctx
        dark, rays, _ = SCENES[name](mode, prev)
        MOTION = None
        if mode == 'day':
            room_motion = mc.rgba()[..., 0]
        VIEW_FILL = 1.0
        light, _, _ = SCENES[name](mode, prev)
        VIEW_FILL = None
        view = dict(LAST_VIEW)
        trans = np.clip((light - dark).mean(axis=2), 0, 1)        # how much of the view shows through
        alpha = 1.0 - trans
        room_rgb = np.clip(dark / np.maximum(alpha, 1e-3)[..., None], 0, 1)
        room = np.concatenate([room_rgb, alpha[..., None]], axis=2)
        # 2) the outdoor view and its clouds, from the outdoor scene's own layers
        sky_layer, clouds, motion = outdoor_layers(name, mode, view)
        save_rgb(sky_layer, f'{out}/{name}/{mode}-sky.webp', 82)
        save_rgba(np.concatenate([room[..., :3] * room[..., 3:4], room[..., 3:4]], axis=2), f'{out}/{name}/{mode}-land.webp', 84)
        if clouds is not None:
            save_rgba(np.concatenate([clouds[..., :3] * clouds[..., 3:4], clouds[..., 3:4]], axis=2), f'{out}/{name}/{mode}-clouds.webp', 78, size=(WIDE * 3 // 4, H * 3 // 4))
        save_rgb(np.clip(rays * 1.4, 0, 1), f'{out}/{name}/{mode}-rays.webp', 70, size=(W // 2, H // 2))
        if mode == 'day':
            motion[..., 2] = np.maximum(motion[..., 2], room_motion)
            TS_export_motion(motion, f'{out}/{name}/motion.webp')
        # preview and thumbnail: the full composite
        comp = sky_layer.copy()
        if clouds is not None:
            comp = _over(comp, clouds[:, (WIDE - W) // 2:(WIDE - W) // 2 + W])
        comp = comp * (1 - room[..., 3:4]) + room[..., :3] * room[..., 3:4]
        comp = np.clip(comp + rays, 0, 1)
        save_rgb(comp, f'{prev}/{name}-{mode}.jpg', 84)
        cv2.imwrite(f'{out}/{name}/{mode}-thumb.webp', cv2.resize(cv2.imread(f'{prev}/{name}-{mode}.jpg'), (384, 216)), [cv2.IMWRITE_WEBP_QUALITY, 72])
    for stale in ('day-front.webp', 'night-front.webp'):
        if os.path.exists(f'{out}/{name}/{stale}'):
            os.remove(f'{out}/{name}/{stale}')


def TS_export_motion(motion, path):
    import terrain_scene as TS
    TS.export_motion(motion, path)


if __name__ == '__main__':
    out, prev = sys.argv[1], sys.argv[2]
    for name in sys.argv[3:] or SCENES:
        export_interior(name, out, prev)
        print(name, flush=True)
