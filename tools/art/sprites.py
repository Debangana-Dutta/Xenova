"""Painted sprites for the Growth Worlds (transparent WebP, drawn at 2x display size)."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import *
from foliage import leafy_tree, leaf_mass  # noqa

LEAF_G = ('#2f5a34', '#4f8a45', '#7fb45d', '#c6e08a')
SAKURA = ('#c0607e', '#e891ab', '#f7c3d3', '#fff0f5')


def save(cv, path, q=86):
    save_rgba(cv.rgba(), path, q)


def shadow(ctx, x, y, rx, ry, a=0.22):
    ctx.set_source(rad_grad(x, y, 0, rx, [(0, '#1b2a1c', a), (1, '#1b2a1c', 0)]))
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.arc(0, 0, rx, 0, 2 * math.pi); ctx.restore(); ctx.fill()


def leaf(ctx, x, y, ang, L, col, vein='#dff0c0'):
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
    ctx.set_source(lin_grad(0, -L * 0.3, 0, L * 0.3, [(0, col[1]), (1, col[0])]))
    ctx.move_to(0, 0); ctx.curve_to(L * 0.3, -L * 0.38, L * 0.75, -L * 0.3, L, 0); ctx.curve_to(L * 0.75, L * 0.3, L * 0.3, L * 0.36, 0, 0); ctx.fill()
    set_color(ctx, vein, 0.6); ctx.set_line_width(max(0.8, L * 0.035)); ctx.move_to(L * 0.05, 0); ctx.line_to(L * 0.9, 0); ctx.stroke()
    ctx.restore()


def flower_head(ctx, x, y, r, petals, cols, center='#f6c94e', rot=0.0):
    for k in range(petals):
        a = rot + k / petals * 2 * math.pi
        ctx.save(); ctx.translate(x, y); ctx.rotate(a)
        ctx.set_source(lin_grad(0, 0, r, 0, [(0, cols[0]), (1, cols[1])]))
        ctx.move_to(0, 0); ctx.curve_to(r * 0.35, -r * 0.55, r * 0.95, -r * 0.42, r, 0); ctx.curve_to(r * 0.95, r * 0.42, r * 0.35, r * 0.55, 0, 0); ctx.fill()
        set_color(ctx, cols[2], 0.5); ctx.set_line_width(r * 0.04); ctx.move_to(r * 0.15, 0); ctx.line_to(r * 0.7, 0); ctx.stroke()
        ctx.restore()
    ctx.set_source(rad_grad(x - r * 0.08, y - r * 0.08, 0, r * 0.3, [(0, '#fff3b0'), (1, center)]))
    ctx.arc(x, y, r * 0.26, 0, 2 * math.pi); ctx.fill()
    set_color(ctx, '#a86f1f', 0.8)
    for k in range(9):
        a = k * 2.4
        ctx.arc(x + math.cos(a) * r * 0.14, y + math.sin(a) * r * 0.14, r * 0.035, 0, 2 * math.pi); ctx.fill()


def plant(kind, path):
    W, H = 320, 420
    cv = Canvas(W, H); ctx = cv.ctx; rng = np.random.default_rng(len(kind))
    bx, by = W / 2, H - 30
    shadow(ctx, bx, by + 6, 90, 18, 0.18)
    stem_col = '#3f7a3e'
    if kind == 'seed':
        set_color(ctx, '#5b4030'); ctx.save(); ctx.translate(bx, by); ctx.scale(60, 16); ctx.arc(0, 0, 1, math.pi, 2 * math.pi); ctx.restore(); ctx.fill()
        ctx.set_source(lin_grad(0, by - 40, 0, by, [(0, '#6fae4e'), (1, '#3f7a3e')]))
        ctx.set_line_width(6); ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.move_to(bx, by - 6); ctx.curve_to(bx - 2, by - 24, bx + 4, by - 34, bx + 2, by - 44); ctx.stroke()
        leaf(ctx, bx + 2, by - 42, -2.6, 34, ('#4f8a45', '#8fc464'))
        leaf(ctx, bx + 2, by - 42, -0.5, 30, ('#4f8a45', '#8fc464'))
    elif kind == 'sprout':
        ctx.set_line_width(8); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.set_source(lin_grad(0, by - 150, 0, by, [(0, '#6fae4e'), (1, '#3f7a3e')]))
        ctx.move_to(bx, by - 4); ctx.curve_to(bx - 10, by - 60, bx + 10, by - 110, bx, by - 150); ctx.stroke()
        for (yy, ang, L) in ((-50, -2.7, 70), (-62, -0.4, 74), (-100, -2.4, 62), (-112, -0.7, 60), (-146, -1.9, 46), (-148, -1.2, 44)):
            leaf(ctx, bx + (2 if ang > -1.5 else -2), by + yy, ang, L, LEAF_G[1:3])
    else:
        top = {'flower': 250, 'rare': 300}[kind]
        ctx.set_line_width(9); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.set_source(lin_grad(0, by - top, 0, by, [(0, '#6fae4e'), (1, '#3a6f38')]))
        ctx.move_to(bx, by - 4); ctx.curve_to(bx - 14, by - top * 0.4, bx + 14, by - top * 0.75, bx, by - top); ctx.stroke()
        for k in range(6):
            yy = -40 - k * (top - 80) / 6
            leaf(ctx, bx + (-3 if k % 2 else 3), by + yy, -2.7 + (k % 2) * 2.2 + rng.uniform(-0.2, 0.2), 80 - k * 6, LEAF_G[1:3])
        if kind == 'flower':
            flower_head(ctx, bx, by - top, 62, 6, ('#f6a9bd', '#fbd4df', '#ffffff'), rot=0.3)
            flower_head(ctx, bx - 70, by - top * 0.62, 36, 6, ('#f6a9bd', '#fbd4df', '#ffffff'), rot=0.8)
            flower_head(ctx, bx + 72, by - top * 0.55, 30, 6, ('#f6a9bd', '#fbd4df', '#ffffff'), rot=0.1)
        else:
            ctx.set_source(rad_grad(bx, by - top, 0, 140, [(0, '#fff1b0', 0.55), (1, '#fff1b0', 0)]))
            ctx.arc(bx, by - top, 140, 0, 2 * math.pi); ctx.fill()
            flower_head(ctx, bx, by - top, 74, 9, ('#f3c54b', '#fff0a8', '#ffffff'), center='#e88f2a', rot=0.2)
            flower_head(ctx, bx, by - top, 44, 9, ('#ffd86e', '#fff6c8', '#ffffff'), center='#e88f2a', rot=0.55)
    save(cv, path)


def fountain(path):
    W, H = 640, 620
    cv = Canvas(W, H); ctx = cv.ctx
    cx, by = W / 2, H - 40
    shadow(ctx, cx, by, 280, 40, 0.25)
    stone = [(0, '#efeae0'), (0.55, '#cfc6b4'), (1, '#9d937f')]
    # basin
    ctx.set_source(lin_grad(cx - 260, 0, cx + 260, 0, stone))
    ctx.move_to(cx - 260, by - 120); ctx.curve_to(cx - 250, by - 20, cx + 250, by - 20, cx + 260, by - 120)
    ctx.line_to(cx + 250, by - 20); ctx.curve_to(cx + 200, by + 12, cx - 200, by + 12, cx - 250, by - 20); ctx.close_path(); ctx.fill()
    ctx.set_source(lin_grad(0, by - 150, 0, by - 90, [(0, '#f4efe4'), (1, '#c1b8a4')]))
    ctx.save(); ctx.translate(cx, by - 120); ctx.scale(262, 46); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.set_source(lin_grad(0, by - 150, 0, by - 90, [(0, '#8cc8da'), (0.6, '#5a9fb8'), (1, '#3f7f98')]))
    ctx.save(); ctx.translate(cx, by - 118); ctx.scale(234, 36); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    set_color(ctx, '#ffffff', 0.5); ctx.set_line_width(3)
    for r in (0.3, 0.55, 0.8):
        ctx.save(); ctx.translate(cx, by - 118); ctx.scale(234 * r, 36 * r); ctx.arc(0, 0, 1, 0.3, 2.6); ctx.restore(); ctx.stroke()
    # pedestal + upper bowl
    ctx.set_source(lin_grad(cx - 40, 0, cx + 40, 0, stone))
    ctx.move_to(cx - 34, by - 120); ctx.curve_to(cx - 20, by - 200, cx - 22, by - 260, cx - 30, by - 300)
    ctx.line_to(cx + 30, by - 300); ctx.curve_to(cx + 22, by - 260, cx + 20, by - 200, cx + 34, by - 120); ctx.close_path(); ctx.fill()
    ctx.set_source(lin_grad(cx - 140, 0, cx + 140, 0, stone))
    ctx.move_to(cx - 140, by - 330); ctx.curve_to(cx - 120, by - 280, cx + 120, by - 280, cx + 140, by - 330); ctx.close_path(); ctx.fill()
    ctx.set_source(lin_grad(0, by - 350, 0, by - 315, [(0, '#8cc8da'), (1, '#4f8fa8')]))
    ctx.save(); ctx.translate(cx, by - 330); ctx.scale(130, 20); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.set_source(lin_grad(cx - 20, 0, cx + 20, 0, stone))
    ctx.rectangle(cx - 12, by - 420, 24, 92); ctx.fill()
    ctx.set_source(rad_grad(cx - 6, by - 436, 2, 30, stone)); ctx.arc(cx, by - 430, 24, 0, 2 * math.pi); ctx.fill()
    # carved rim detail
    set_color(ctx, '#9d937f', 0.6); ctx.set_line_width(2)
    for k in range(-9, 10):
        x = cx + k * 26
        ctx.move_to(x, by - 98 + abs(k) * 1.5); ctx.line_to(x, by - 40 + abs(k) * 2); ctx.stroke()
    # ivy at the base
    rng = np.random.default_rng(4)
    pts = [(cx + rng.uniform(-260, 260), by - rng.uniform(0, 40), rng.uniform(0.4, 0.8)) for _ in range(26)]
    pts.sort(key=lambda t: t[1])
    leaf_mass(ctx, pts, rng, LEAF_G, sun=(0.7, -0.7), size=(16, 28), leaf=5)
    save(cv, path)


def sakura(path):
    W, H = 900, 1000
    cv = Canvas(W, H); ctx = cv.ctx; rng = np.random.default_rng(9)
    shadow(ctx, W / 2, H - 40, 360, 50, 0.22)
    leafy_tree(ctx, W / 2, H - 40, 900, rng, SAKURA, trunk=('#4a3434', '#7a5a52'), sun=(0.7, -0.7), crown=(0.95, 0.64),
               kind='blossom', accent=['#6f9a55', '#4e7a40'], flower='#fff6fa')
    save(cv, path)


def bench(path):
    W, H = 520, 320
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 22, 230, 24, 0.25)
    wood = [(0, '#c69c70'), (0.5, '#a8805a'), (1, '#7a5a3e')]
    iron = '#3d3a3a'
    ctx.set_line_width(10); set_color(ctx, iron)
    for x in (70, W - 70):
        ctx.move_to(x, H - 30); ctx.line_to(x + 10, H - 140); ctx.line_to(x - 6, H - 260); ctx.stroke()
        ctx.move_to(x - 30, H - 30); ctx.curve_to(x - 20, H - 80, x, H - 120, x + 40, H - 132); ctx.stroke()
    for i, y in enumerate((H - 250, H - 215, H - 180)):
        ctx.set_source(lin_grad(0, y, 0, y + 26, wood)); ctx.rectangle(40, y, W - 80, 24); ctx.fill()
        set_color(ctx, '#6e4f36', 0.5); ctx.set_line_width(1.5); ctx.move_to(50, y + 10); ctx.line_to(W - 50, y + 12); ctx.stroke()
    ctx.set_source(lin_grad(0, H - 150, 0, H - 118, wood)); ctx.rectangle(24, H - 150, W - 48, 30); ctx.fill()
    ctx.set_source(lin_grad(0, H - 120, 0, H - 104, [(0, '#7a5a3e'), (1, '#5a4030')])); ctx.rectangle(24, H - 120, W - 48, 14); ctx.fill()
    save(cv, path)


def signpost(path):
    W, H = 300, 440
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 20, 90, 16, 0.25)
    ctx.set_source(lin_grad(W / 2 - 14, 0, W / 2 + 14, 0, [(0, '#5e4330'), (0.5, '#8a6448'), (1, '#5e4330')]))
    ctx.rectangle(W / 2 - 12, 90, 24, H - 110); ctx.fill()
    for (y, d, txt_w) in ((110, 1, 180), (200, -1, 150)):
        ctx.set_source(lin_grad(0, y, 0, y + 60, [(0, '#d7b088'), (1, '#a77e57')]))
        x0 = W / 2 - (20 if d > 0 else txt_w - 20)
        ctx.move_to(x0, y); ctx.line_to(x0 + txt_w - 30 if d > 0 else x0 + txt_w, y)
        if d > 0: ctx.line_to(x0 + txt_w, y + 30); ctx.line_to(x0 + txt_w - 30, y + 60)
        else: ctx.line_to(x0 + txt_w, y + 60)
        ctx.line_to(x0 if d > 0 else x0 + 30, y + 60)
        if d < 0: ctx.line_to(x0, y + 30)
        ctx.close_path(); ctx.fill()
        set_color(ctx, '#6e4f36', 0.7); ctx.set_line_width(4)
        for k in range(3): ctx.move_to(x0 + 24 + k * 34, y + 30); ctx.line_to(x0 + 46 + k * 34, y + 30)
        ctx.stroke()
    rng = np.random.default_rng(2)
    pts = [(W / 2 + rng.uniform(-60, 60), H - 30 - rng.uniform(0, 30), rng.uniform(0.5, 0.8)) for _ in range(10)]
    leaf_mass(ctx, pts, rng, LEAF_G, size=(14, 22), leaf=5)
    wildflowers(ctx, W, H - 60, H - 20, rng, 10, ['#f6c3d0', '#ffffff', '#cdbcf0'], size=(6, 10))
    save(cv, path)


def gate(path, open_=False):
    W, H = 360, 520
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 20, 160, 18, 0.25)
    wood = [(0, '#7a5a3e'), (0.5, '#a8805a'), (1, '#7a5a3e')]
    # arch of roses
    ctx.set_line_width(22); ctx.set_source(lin_grad(0, 0, W, 0, wood))
    ctx.move_to(40, H - 20); ctx.line_to(40, 170); ctx.curve_to(40, 40, W - 40, 40, W - 40, 170); ctx.line_to(W - 40, H - 20); ctx.stroke()
    rng = np.random.default_rng(6)
    for _ in range(80):
        t = rng.random()
        if t < 0.33: x, y = 40 + rng.uniform(-14, 14), 170 + (H - 200) * rng.random()
        elif t < 0.66: x, y = W - 40 + rng.uniform(-14, 14), 170 + (H - 200) * rng.random()
        else:
            a = rng.uniform(math.pi, 2 * math.pi); x, y = W / 2 + math.cos(a) * (W / 2 - 40) + rng.uniform(-10, 10), 170 + math.sin(a) * 120 + rng.uniform(-10, 10)
        set_color(ctx, LEAF_G[1 + rng.integers(2)], 0.95); ctx.arc(x, y, rng.uniform(7, 13), 0, 2 * math.pi); ctx.fill()
        if rng.random() < 0.45:
            set_color(ctx, ['#f26d8a', '#ffd1dc', '#ffffff'][rng.integers(3)]); ctx.arc(x + 3, y - 2, rng.uniform(4, 7), 0, 2 * math.pi); ctx.fill()
    # gate leaves
    for side in (-1, 1):
        x0 = W / 2
        if open_:
            ctx.save(); ctx.translate(W / 2 + side * (W / 2 - 52), 0); ctx.scale(0.28, 1); ctx.translate(-(W / 2 + side * (W / 2 - 52)), 0)
        ctx.set_source(lin_grad(0, 220, 0, H - 30, [(0, '#b88a5c'), (1, '#8a6442')]))
        xa, xb = (52, W / 2 - 4) if side < 0 else (W / 2 + 4, W - 52)
        ctx.move_to(xa, H - 40); ctx.line_to(xa, 240); ctx.curve_to(xa + 20, 215, xb - 20, 215, xb, 230); ctx.line_to(xb, H - 40); ctx.close_path(); ctx.fill()
        set_color(ctx, '#6e4f36', 0.8); ctx.set_line_width(3)
        for k in range(5):
            x = xa + (xb - xa) * (k + 0.5) / 5
            ctx.move_to(x, 236); ctx.line_to(x, H - 44); ctx.stroke()
        ctx.set_line_width(8); set_color(ctx, '#6e4f36')
        ctx.move_to(xa, 300); ctx.line_to(xb, 300); ctx.move_to(xa, H - 90); ctx.line_to(xb, H - 90); ctx.stroke()
        if open_:
            ctx.restore()
    if not open_:
        set_color(ctx, '#3d3a3a'); ctx.arc(W / 2, 330, 12, 0, 2 * math.pi); ctx.fill()
        ctx.set_line_width(5); ctx.arc(W / 2, 312, 10, math.pi, 2 * math.pi); ctx.stroke()
    save(cv, path)


def flowerbed(path):
    W, H = 700, 300
    cv = Canvas(W, H); ctx = cv.ctx; rng = np.random.default_rng(12)
    shadow(ctx, W / 2, H - 40, 320, 34, 0.2)
    ctx.set_source(lin_grad(0, H - 120, 0, H - 20, [(0, '#6b4a34'), (1, '#4a3324')]))
    ctx.save(); ctx.translate(W / 2, H - 70); ctx.scale(320, 60); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    pts = [(W / 2 + rng.uniform(-290, 290), H - 70 + rng.uniform(-40, 40), rng.uniform(0.5, 0.9)) for _ in range(40)]
    pts.sort(key=lambda t: t[1])
    leaf_mass(ctx, pts, rng, LEAF_G, size=(20, 34), leaf=5)
    for _ in range(46):
        x, y = W / 2 + rng.uniform(-280, 280), H - 80 + rng.uniform(-50, 30)
        cols = [('#f6a9bd', '#fbd4df', '#fff'), ('#ffffff', '#f4f0ff', '#fff'), ('#b8a3e8', '#ddd0fb', '#fff'), ('#f6d36b', '#fff0a8', '#fff')][rng.integers(4)]
        flower_head(ctx, x, y, rng.uniform(9, 16), 5, cols, rot=rng.uniform(0, 3))
    for k in range(26):  # edging stones
        a = k / 26 * 2 * math.pi
        ctx.set_source(rad_grad(W / 2 + math.cos(a) * 322 - 4, H - 70 + math.sin(a) * 62 - 4, 1, 16, [(0, '#efe6d3'), (1, '#a69878')]))
        ctx.save(); ctx.translate(W / 2 + math.cos(a) * 322, H - 70 + math.sin(a) * 62); ctx.scale(1, 0.6); ctx.arc(0, 0, 14, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    save(cv, path)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for k in ('seed', 'sprout', 'flower', 'rare'):
        plant(k, f'{out}/plant-{k}.webp')
    fountain(f'{out}/fountain.webp')
    sakura(f'{out}/sakura.webp')
    bench(f'{out}/bench.webp')
    signpost(f'{out}/signpost.webp')
    gate(f'{out}/gate-closed.webp')
    gate(f'{out}/gate-open.webp', True)
    flowerbed(f'{out}/flowerbed.webp')


def tent(path):
    W, H = 520, 380
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 24, 230, 26, 0.25)
    ctx.set_source(lin_grad(80, 0, 440, 0, [(0, '#c96a4e'), (0.5, '#e58f6f'), (1, '#b45a40')]))
    ctx.move_to(60, H - 30); ctx.line_to(250, 60); ctx.line_to(460, H - 30); ctx.close_path(); ctx.fill()
    ctx.set_source(lin_grad(0, 60, 0, H, [(0, '#7a3f34'), (1, '#4b2621')]))
    ctx.move_to(200, H - 30); ctx.line_to(250, 120); ctx.line_to(300, H - 30); ctx.close_path(); ctx.fill()
    set_color(ctx, '#f3d6b8', 0.8); ctx.set_line_width(3); ctx.move_to(250, 60); ctx.line_to(250, 40); ctx.stroke()
    ctx.move_to(60, H - 30); ctx.line_to(30, H - 20); ctx.move_to(460, H - 30); ctx.line_to(492, H - 20); ctx.stroke()
    save(cv, path)


def campfire(path):
    W, H = 260, 200
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 30, 110, 20, 0.3)
    for k in range(9):
        a = k / 9 * 2 * math.pi
        ctx.set_source(rad_grad(W / 2 + math.cos(a) * 80 - 4, H - 40 + math.sin(a) * 22 - 4, 1, 20, [(0, '#a8a196'), (1, '#5f5a52')]))
        ctx.save(); ctx.translate(W / 2 + math.cos(a) * 80, H - 40 + math.sin(a) * 22); ctx.scale(1, 0.7); ctx.arc(0, 0, 18, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for (x0, y0, x1, y1) in ((70, H - 32, 190, H - 58), (70, H - 58, 190, H - 32), (90, H - 30, 170, H - 66)):
        ctx.set_source(lin_grad(x0, 0, x1, 0, [(0, '#5a3a25'), (0.5, '#8a5a38'), (1, '#5a3a25')]))
        ctx.set_line_width(16); ctx.move_to(x0, y0); ctx.line_to(x1, y1); ctx.stroke()
    save(cv, path)


def cabin(path):
    W, H = 560, 480
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 26, 250, 30, 0.28)
    for i in range(8):  # log walls
        y = H - 60 - i * 26
        ctx.set_source(lin_grad(0, y - 13, 0, y + 13, [(0, '#c08a5e'), (0.5, '#9a6a44'), (1, '#6e4a30')]))
        ctx.rectangle(80, y - 13, W - 160, 26); ctx.fill()
        set_color(ctx, '#5a3a25'); ctx.arc(80, y, 13, 0, 2 * math.pi); ctx.fill(); ctx.arc(W - 80, y, 13, 0, 2 * math.pi); ctx.fill()
        set_color(ctx, '#d9a777'); ctx.arc(80, y, 8, 0, 2 * math.pi); ctx.fill(); ctx.arc(W - 80, y, 8, 0, 2 * math.pi); ctx.fill()
    ctx.set_source(lin_grad(0, 40, 0, 200, [(0, '#5e4a5a'), (1, '#3e2f3a')]))
    ctx.move_to(40, 268); ctx.line_to(W / 2, 60); ctx.line_to(W - 40, 268); ctx.close_path(); ctx.fill()
    set_color(ctx, '#f6f8fb'); ctx.move_to(70, 250); ctx.line_to(W / 2, 74); ctx.line_to(W - 70, 250); ctx.line_to(W - 90, 238); ctx.line_to(W / 2, 96); ctx.line_to(90, 238); ctx.close_path(); ctx.fill()
    ctx.set_source(lin_grad(0, 300, 0, H - 40, [(0, '#5a3a25'), (1, '#3c2618')])); ctx.rectangle(W / 2 - 40, H - 160, 80, 120); ctx.fill()
    for x in (150, W - 210):
        ctx.set_source(rad_grad(x + 30, 330, 2, 60, [(0, '#fff2c2'), (1, '#f0b860')])); ctx.rectangle(x, 300, 60, 56); ctx.fill()
        set_color(ctx, '#5a3a25'); ctx.set_line_width(6); ctx.rectangle(x, 300, 60, 56); ctx.stroke(); ctx.move_to(x + 30, 300); ctx.line_to(x + 30, 356); ctx.move_to(x, 328); ctx.line_to(x + 60, 328); ctx.stroke()
    ctx.set_source(lin_grad(W - 170, 0, W - 130, 0, [(0, '#6d6a66'), (1, '#9a948a')])); ctx.rectangle(W - 170, 90, 40, 110); ctx.fill()
    save(cv, path)


def bridge(path):
    W, H = 520, 260
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 40, 220, 24, 0.25)
    for i in range(12):
        x = 50 + i * 36
        y = H - 80 - math.sin(i / 11 * math.pi) * 34
        ctx.set_source(lin_grad(0, y - 10, 0, y + 22, [(0, '#d2a679'), (1, '#8a6442')]))
        ctx.rectangle(x, y - 8, 32, 26); ctx.fill()
    set_color(ctx, '#6e4f36'); ctx.set_line_width(7)
    for off in (-56, -92):
        ctx.move_to(44, H - 80 + off * 0.0 - 40)
        for i in range(13):
            ctx.line_to(46 + i * 36, H - 80 - math.sin(i / 12 * math.pi) * 34 + off)
        ctx.stroke()
    for i in range(0, 13, 3):
        x = 46 + i * 36; y = H - 80 - math.sin(i / 12 * math.pi) * 34
        ctx.set_line_width(9); ctx.move_to(x, y + 10); ctx.line_to(x, y - 96); ctx.stroke()
    save(cv, path)


def signboard(path):
    W, H = 200, 260
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, W / 2, H - 16, 60, 10, 0.25)
    ctx.set_source(lin_grad(90, 0, 110, 0, [(0, '#5e4330'), (0.5, '#8a6448'), (1, '#5e4330')])); ctx.rectangle(91, 90, 18, H - 104); ctx.fill()
    ctx.set_source(lin_grad(0, 40, 0, 130, [(0, '#d7b088'), (1, '#a77e57')]))
    ctx.move_to(24, 44); ctx.line_to(176, 40); ctx.line_to(180, 126); ctx.line_to(20, 130); ctx.close_path(); ctx.fill()
    set_color(ctx, '#6e4f36', 0.7); ctx.set_line_width(4)
    for k in range(3): ctx.move_to(44, 66 + k * 20); ctx.line_to(156 - k * 18, 64 + k * 20)
    ctx.stroke()
    save(cv, path)


def flag(path, color):
    W, H = 160, 260
    cv = Canvas(W, H); ctx = cv.ctx
    shadow(ctx, 50, H - 12, 30, 8, 0.25)
    ctx.set_source(lin_grad(44, 0, 56, 0, [(0, '#5e4330'), (1, '#a8805a')])); ctx.rectangle(46, 20, 9, H - 30); ctx.fill()
    ctx.set_source(lin_grad(56, 30, 150, 80, [(0, color[0]), (1, color[1])]))
    ctx.move_to(55, 26); ctx.curve_to(90, 18, 120, 40, 150, 34); ctx.line_to(140, 66); ctx.line_to(150, 98); ctx.curve_to(120, 104, 90, 84, 55, 92); ctx.close_path(); ctx.fill()
    save(cv, path)


def mountain_sprites(out):
    os.makedirs(out, exist_ok=True)
    tent(f'{out}/tent.webp'); campfire(f'{out}/campfire.webp'); cabin(f'{out}/cabin.webp'); bridge(f'{out}/bridge.webp')
    signboard(f'{out}/sign.webp'); flag(f'{out}/flag-reached.webp', ('#e5645f', '#f39a73')); flag(f'{out}/flag-open.webp', ('#f2e2c2', '#d9c49c'))
