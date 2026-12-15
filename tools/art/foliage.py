"""Natural foliage for the painted scenes.

Replaces the old "scalloped clump" crowns (rings of circles, which read as
balloons) with trees grown from a branching skeleton and dressed with
thousands of individual leaves:

* a tapered trunk splits into limbs, which split again; branch tips and
  points along the outer limbs carry leaf clusters, so the crown's outline is
  ragged and has real gaps where branches and sky show through;
* each leaf is lit from a 3D crown volume: the sun side is bright, the far
  side and the inside of the crown fall into shade, leaves on the sunlit rim
  catch highlights;
* clusters behind the branches are drawn first, then the branches, then the
  clusters in front, so limbs disappear into the foliage naturally.

Leaves are batched per depth band and colour level, so a crown of a few
thousand leaves costs a handful of cairo fills.
"""
import math
import numpy as np
import cairocffi as cairo
from paint import hexc

F = np.float32

# When set to a cairo context (same size as the scene), trees and bushes also
# paint their sway weight into it: 0 at the trunk fork, rising to 1 at the
# crown top. The weight map drives the wind animation in the app.
MOTION = None


def _motion_disc(x, y, r, w):
    if MOTION is None:
        return
    MOTION.save()
    MOTION.set_operator(cairo.OPERATOR_LIGHTEN)
    MOTION.set_source_rgba(w, w, w, 1.0)
    MOTION.new_path(); MOTION.arc(x, y, r, 0, 2 * math.pi); MOTION.fill()
    MOTION.restore()


def _ramp(cols, s):
    """Colour along a dark -> mid -> light -> highlight ramp, s in [0, 1]."""
    c = [hexc(x) if isinstance(x, str) else np.asarray(x, F) for x in cols]
    s = min(max(float(s), 0.0), 0.999) * (len(c) - 1)
    i = int(s); f = s - i
    return c[i] * (1 - f) + c[i + 1] * f


def _leaf_path(ctx, x, y, L, ang, w):
    """Append an almond-shaped leaf (length L, relative width w) to the path."""
    ca, sa = math.cos(ang), math.sin(ang)
    def p(u, v):
        return x + u * ca - v * sa, y + u * sa + v * ca
    ctx.move_to(*p(-0.5 * L, 0))
    ctx.curve_to(*p(-0.18 * L, -w * L), *p(0.22 * L, -w * 0.85 * L), *p(0.5 * L, 0))
    ctx.curve_to(*p(0.22 * L, w * 0.85 * L), *p(-0.18 * L, w * L), *p(-0.5 * L, 0))
    ctx.close_path()


class LeafBatch:
    """Collect leaves, then paint them back-to-front in a few fills."""
    LEVELS = 28

    def __init__(self, cols, bands=6):
        self.cols = cols
        self.bands = bands
        self.items = [[[] for _ in range(self.LEVELS)] for _ in range(bands)]
        self.extra = [[] for _ in range(bands)]  # (colour, alpha, leaf) for accent leaves
        self.blobs = [[] for _ in range(bands)]  # shaded underlayer per cluster: (x, y, rx, ry, shade)

    def blob(self, band, x, y, rx, ry, shade):
        self.blobs[min(self.bands - 1, max(0, band))].append((x, y, rx, ry, shade))

    def add(self, band, shade, leaf, color=None, alpha=1.0):
        band = min(self.bands - 1, max(0, band))
        if color is not None:
            self.extra[band].append((color, alpha, leaf))
        else:
            self.items[band][min(self.LEVELS - 1, max(0, int(shade * self.LEVELS)))].append(leaf)

    def paint(self, ctx, bands=None):
        for b in (range(self.bands) if bands is None else bands):
            for (x, y, rx, ry, sh) in self.blobs[b]:
                c0 = _ramp(self.cols, sh); c1 = _ramp(self.cols, max(0.0, sh - 0.18))
                g = cairo.RadialGradient(x - rx * 0.25, y - ry * 0.3, rx * 0.1, x, y, max(rx, ry))
                g.add_color_stop_rgba(0, *[float(v) for v in c0], 1.0); g.add_color_stop_rgba(0.75, *[float(v) for v in c1], 1.0)
                g.add_color_stop_rgba(1, *[float(v) for v in c1], 0.0)
                ctx.new_path(); ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore()
                ctx.set_source(g); ctx.fill()
            for lvl, leaves in enumerate(self.items[b]):
                if not leaves:
                    continue
                c = _ramp(self.cols, (lvl + 0.5) / self.LEVELS)
                ctx.new_path()
                for lf in leaves:
                    _leaf_path(ctx, *lf)
                ctx.set_source_rgba(float(c[0]), float(c[1]), float(c[2]), 1.0)
                ctx.fill()
            for (c, a, lf) in self.extra[b]:
                ctx.new_path(); _leaf_path(ctx, *lf)
                ctx.set_source_rgba(float(c[0]), float(c[1]), float(c[2]), a)
                ctx.fill()


def _segment(ctx, x0, y0, x1, y1, w0, w1, c_dark, c_lit, sun):
    """A tapered branch segment shaded across its width towards the sun."""
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / L, dx / L
    lit_side = 1 if (nx * sun[0] + ny * sun[1]) > 0 else -1
    g = cairo.LinearGradient(x0 - nx * w0, y0 - ny * w0, x0 + nx * w0, y0 + ny * w0)
    a, b = (c_dark, c_lit) if lit_side > 0 else (c_lit, c_dark)
    g.add_color_stop_rgb(0, *[float(v) for v in a]); g.add_color_stop_rgb(0.62, *[float(v) for v in (c_dark * 0.5 + c_lit * 0.5)])
    g.add_color_stop_rgb(1, *[float(v) for v in b])
    ctx.set_source(g)
    ctx.new_path()
    ctx.move_to(x0 + nx * w0 / 2, y0 + ny * w0 / 2)
    ctx.line_to(x1 + nx * w1 / 2, y1 + ny * w1 / 2)
    ctx.line_to(x1 - nx * w1 / 2, y1 - ny * w1 / 2)
    ctx.line_to(x0 - nx * w0 / 2, y0 - ny * w0 / 2)
    ctx.close_path(); ctx.fill()
    ctx.new_path(); ctx.arc(x1, y1, w1 / 2, 0, 2 * math.pi)
    ctx.set_source_rgb(*[float(v) for v in (c_dark * 0.55 + c_lit * 0.45)]); ctx.fill()


def leafy_tree(ctx, x, y, h, rng, colors, trunk=('#3d3029', '#6b5546'), sun=(0.7, -0.7), crown=(0.85, 0.62),
               lean=0.0, leaf=None, kind='broad', density=1.0, flower=None, accent=None, gaps=0.12):
    """Paint a tree whose trunk base is at (x, y), total height h.

    colors: 4 foliage colours dark -> highlight. crown: (width, height) as a
    fraction of h. kind: 'broad' (deciduous), 'blossom' (rounder petals with a
    few green leaves; pass `accent` greens), 'maple' (pointier leaves).
    """
    cw, ch = h * crown[0], h * crown[1]
    top = y - h
    ccx, ccy = x + lean * h * 0.25, top + ch * 0.52
    L = leaf or max(2.8, h * 0.0165)
    tr0, tr1 = (hexc(c) if isinstance(c, str) else np.asarray(c, F) for c in trunk)
    sun_n = np.array([sun[0], sun[1], 0.75], F); sun_n /= np.linalg.norm(sun_n)

    # ---- skeleton ---------------------------------------------------------
    segs, tips, mids = [], [], []
    tw = h * 0.064
    fork_y = y - h * rng.uniform(0.3, 0.37)
    fork_x = x + lean * h * 0.12
    # trunk in three gently curving pieces
    pts = [(x, y)]
    for k in (1, 2, 3):
        t = k / 3
        pts.append((x + (fork_x - x) * t + rng.uniform(-0.01, 0.01) * h, y + (fork_y - y) * t))
    for i in range(3):
        segs.append((pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], tw * (1.15 - 0.12 * i), tw * (1.03 - 0.12 * i), 0))

    def grow(px, py, ang, length, width, depth, gen):
        ex, ey = px + math.cos(ang) * length, py + math.sin(ang) * length
        segs.append((px, py, ex, ey, width, width * 0.72, gen))
        if gen >= 1:
            mids.append((px + (ex - px) * 0.6, py + (ey - py) * 0.6, gen))
        if depth == 0:
            tips.append((ex, ey))
            return
        n = 3 if rng.random() < 0.35 else 2
        spread = rng.uniform(0.45, 0.75)
        for k in range(n):
            f = (k - (n - 1) / 2) / max(1, (n - 1) / 2)
            a = ang + f * spread + rng.normal(0, 0.12)
            a = a * 0.86 + (-math.pi / 2) * 0.14          # gentle phototropism
            grow(ex, ey, a, length * rng.uniform(0.64, 0.8), width * 0.66, depth - 1, gen + 1)

    limbs = 3 if rng.random() < 0.6 else 4
    for k in range(limbs):
        f = (k - (limbs - 1) / 2) / ((limbs - 1) / 2)
        a = -math.pi / 2 + f * rng.uniform(0.55, 0.8) + rng.normal(0, 0.08)
        grow(fork_x, fork_y, a, ch * rng.uniform(0.26, 0.32), tw * 0.78, 3, 1)

    # fit the skeleton into the crown envelope (keeps natural branch angles)
    xs = np.array([t[0] for t in tips]); ys = np.array([t[1] for t in tips])
    sx = np.clip((cw * 0.44) / max(1.0, np.max(np.abs(xs - fork_x))), 0.6, 1.7)
    want_top = top + ch * 0.06
    sy = np.clip((fork_y - want_top) / max(1.0, fork_y - ys.min()), 0.6, 1.6)
    def fit(px, py):
        if py > fork_y + 0.5:
            return px, py
        return fork_x + (px - fork_x) * sx + (ccx - fork_x) * (fork_y - py) / max(1, fork_y - want_top) * 0.6, fork_y + (py - fork_y) * sy
    segs = [(*fit(a, b), *fit(c, d), w0, w1, g) for (a, b, c, d, w0, w1, g) in segs]
    tips = [fit(a, b) for (a, b) in tips]
    mids = [(*fit(a, b), g) for (a, b, g) in mids]

    # ---- leaf clusters ----------------------------------------------------
    clusters = []
    for (tx, ty) in tips:
        clusters.append((tx, ty, rng.uniform(0.085, 0.125) * cw))
        if rng.random() < 0.7:  # a second, offset cluster per twig fills the crown
            clusters.append((tx + rng.normal(0, 0.05) * cw, ty + rng.normal(0, 0.05) * ch, rng.uniform(0.07, 0.1) * cw))
    for (mx, my, g) in mids:
        if rng.random() < 0.85:
            clusters.append((mx, my, rng.uniform(0.075, 0.11) * cw))
    # inner fill near the limbs, so the lower crown is not hollow
    anchors = [(a, b) for (a, b, c, d, w0, w1, g) in segs if g >= 1] + [(c, d) for (a, b, c, d, w0, w1, g) in segs if g >= 1]
    for _ in range(18):
        ang = rng.uniform(0, 2 * math.pi); rr = math.sqrt(rng.random()) * 0.8
        fx_, fy_ = ccx + math.cos(ang) * rr * cw * 0.5, ccy + math.sin(ang) * rr * ch * 0.5
        if anchors and min(math.hypot(fx_ - a, fy_ - b) for (a, b) in anchors) < 0.16 * cw:
            clusters.append((fx_, fy_, rng.uniform(0.09, 0.13) * cw))
    rx_c, ry_c = cw / 2, ch / 2
    batch = LeafBatch(colors)
    acc = [hexc(c) if isinstance(c, str) else c for c in (accent or [])]
    leaf_w = {'broad': 0.36, 'blossom': 0.55, 'maple': 0.3}.get(kind, 0.36)
    for (cx, cy, rc) in clusters:
        u, v = (cx - ccx) / rx_c, (cy - ccy) / ry_c
        r2 = u * u + v * v
        zs = math.sqrt(max(0.0, 1.0 - min(r2, 1.0)))
        z = rng.uniform(-0.85, 1.0) * zs
        if r2 < 0.35 and rng.random() < gaps:   # a few holes in the middle of the crown
            continue
        n0 = np.array([u, v * 0.9, z + 0.25], F); n0 /= (np.linalg.norm(n0) or 1)
        band = int((z + 1) / 2 * 5.99)
        count = int(density * 4.2 * (rc / L) ** 2) + 10
        ao_c = 0.55 + 0.45 * min(1.0, math.sqrt(r2) + 0.25 * (z + 1))
        batch.blob(band, cx, cy + rc * 0.06, rc * 0.78, rc * 0.7, max(0.05, 0.12 + 0.5 * max(0.0, float(n0 @ sun_n)) * ao_c - (0.12 if z < -0.2 else 0)))
        for _ in range(count):
            # leaves concentrate towards the cluster's surface side
            a = rng.uniform(0, 2 * math.pi); rr = rc * math.sqrt(rng.random())
            lx, ly = cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.85
            ln = n0 + rng.normal(0, 0.45, 3).astype(F) + np.array([math.cos(a), math.sin(a), 0.2], F) * (rr / rc) * 0.6
            ln /= (np.linalg.norm(ln) or 1)
            diff = max(0.0, float(ln @ sun_n))
            edge = rr / rc
            shade = 0.06 + 0.78 * diff * ao_c * (0.82 + 0.18 * edge) + 0.08 * (1 - (v + 1) / 2)
            if z < -0.2:
                shade *= 0.72
            ang = rng.uniform(0, math.pi) if kind != 'maple' else rng.normal(math.pi / 2, 0.8)
            Ls = L * rng.uniform(0.75, 1.25)
            if acc and rng.random() < 0.1:
                c = acc[rng.integers(len(acc))] * (0.7 + 0.5 * diff)
                batch.add(band, 0, (lx, ly, Ls * 0.9, ang, 0.34), color=np.clip(c, 0, 1))
            else:
                batch.add(band, shade + rng.normal(0, 0.04), (lx, ly, Ls, ang, leaf_w))
            if flower is not None and rng.random() < 0.035:
                fc = hexc(flower) if isinstance(flower, str) else flower
                batch.add(min(5, band + 1), 0, (lx, ly, Ls * 0.55, ang, 0.9), color=np.clip(fc * (0.85 + 0.25 * diff), 0, 1))

    # ---- paint: back leaves, branches, front leaves -------------------------
    batch.paint(ctx, bands=range(0, 2))
    c_dark, c_lit = tr0, tr1
    # root flare
    ctx.new_path()
    ctx.move_to(x - tw * 1.9, y + 2)
    ctx.curve_to(x - tw * 0.9, y - h * 0.02, x - tw * 0.7, y - h * 0.06, x - tw * 0.55, y - h * 0.1)
    ctx.line_to(x + tw * 0.55, y - h * 0.1)
    ctx.curve_to(x + tw * 0.7, y - h * 0.06, x + tw * 0.9, y - h * 0.02, x + tw * 2.0, y + 2)
    ctx.close_path(); ctx.set_source_rgb(*[float(v) for v in c_dark]); ctx.fill()
    for (a, b, c, d, w0, w1, g) in sorted(segs, key=lambda s: s[6]):
        _segment(ctx, a, b, c, d, w0, w1, c_dark, c_lit, sun)
    # bark texture on the trunk
    ctx.set_line_width(max(0.6, tw * 0.07)); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for _ in range(6):
        ox = rng.uniform(-0.35, 0.35) * tw
        y0 = y - h * rng.uniform(0.02, 0.08); y1 = fork_y + rng.uniform(0, 0.08) * h
        ctx.new_path(); ctx.move_to(x + ox, y0)
        ctx.curve_to(x + ox * 0.9 + rng.normal(0, 1), (y0 * 2 + y1) / 3, x + ox * 0.8, (y0 + y1 * 2) / 3, fork_x + ox * 0.7, y1)
        ctx.set_source_rgba(*[float(v) for v in c_dark * 0.7], 0.55); ctx.stroke()
    batch.paint(ctx, bands=range(2, 6))
    # wind weights: crowns sway, more towards the top; trunks stay put
    span = max(1.0, fork_y - top)
    for (cx, cy, rc) in clusters:
        _motion_disc(cx, cy, rc * 1.25, float(np.clip(0.25 + 0.75 * (fork_y - cy) / span, 0.2, 1.0)))


def leaf_mass(ctx, pts, rng, colors, sun=(0.7, -0.7), size=(40, 80), leaf=6.0, density=1.0, flatten=0.8):
    """Bushes / hedge tops: each point is a dome of individually lit leaves.

    pts: (x, y, scale), sorted back to front."""
    sun_n = np.array([sun[0], sun[1], 0.75], F); sun_n /= np.linalg.norm(sun_n)
    for (px, py, s) in pts:
        rc = rng.uniform(*size) * s
        batch = LeafBatch(colors, bands=1)
        L = leaf * max(0.6, s)
        count = int(density * 3.6 * (rc / L) ** 2) + 10
        batch.blob(0, px, py + rc * 0.08 * flatten, rc * 0.8, rc * 0.72 * flatten, 0.3)
        for _ in range(count):
            a = rng.uniform(0, 2 * math.pi); rr = math.sqrt(rng.random())
            u, v = math.cos(a) * rr, math.sin(a) * rr
            n = np.array([u, v * 0.9, math.sqrt(max(0.0, 1 - rr * rr)) + 0.15], F) + rng.normal(0, 0.4, 3).astype(F)
            n /= (np.linalg.norm(n) or 1)
            diff = max(0.0, float(n @ sun_n))
            shade = 0.08 + 0.8 * diff * (0.6 + 0.4 * rr) + 0.06 * (-v)
            if v > 0.55:
                shade *= 0.75   # underside in shadow
            batch.add(0, shade + rng.normal(0, 0.04), (px + u * rc, py + v * rc * flatten, L * rng.uniform(0.75, 1.25), rng.uniform(0, math.pi), 0.38))
        batch.paint(ctx)
        _motion_disc(px, py, rc * 1.15, 0.35)
