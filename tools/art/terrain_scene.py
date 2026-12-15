"""Generic terrain scene: heightfield + painted forests + clouds + water + foreground.

A scene config is a dict; see scenes.py for every Xenova landscape.
"""
import math, os
import numpy as np
import cv2
from paint import *  # noqa
import terrain as T
from landscape import *  # noqa

BASE_W, BASE_H = 1920, 1080


def _layer(rgb, a):
    return np.concatenate([rgb * a[..., None], a[..., None]], axis=2)


def build(cfg, N=2048):
    seed = cfg.get('seed', 3)
    cam = cfg['cam']
    extra = cfg.get('extra')
    h, d = heightfield(N, seed, cam[1], cfg['massifs'], peak=cfg.get('peak', 420), foot=cfg.get('foot', 95),
                       foot_from=cfg.get('foot_from', (260, 650)), meadow=cfg.get('meadow', 26),
                       meadow_from=cfg.get('meadow_from', (30, 260)), big_cell=cfg.get('big_cell', 520), extra=extra, gully=cfg.get('gully', 22), fine=cfg.get('fine', 4))
    if cfg.get('smooth_h'):
        h = blur(h, cfg['smooth_h'])
    return h, d


def water_pass(img, rgba, dep, h2, col, cfg, p, w, hgt, hor, sky_img, seed):
    """Replace water pixels with rippled reflections of terrain + sky."""
    wl = cfg['water']
    cam = cfg['cam']
    mcam = (cam[0], cam[1], 2 * wl - cam[2])
    wd = np.where(dep < 0, -dep, np.inf).min(axis=0)
    zst = np.where(np.isfinite(wd), wd * 0.98, cfg.get('zmax', 1990)).astype(F)
    h_above = np.where(h2 < wl, -1e4, h2).astype(F)   # only geometry above the water can be reflected
    mr, _ = T.render(h_above, col, w, hgt, cam=mcam, yaw=cfg['yaw'], fov=cfg['fov'], horizon=hor, zmax=cfg.get('zmax', 1990), step=0.0016, zstart=zst,
                     fog=p['fog']['color'], fog_density=p['fog']['density'], fog_height=p['fog']['height'],
                     fog_falloff=p['fog']['falloff'], fog_max=p['fog']['max'], ss=1)
    mirror = over(sky_img.copy(), mr[..., :3], mr[..., 3])
    # reflect around the horizon row
    rows = np.arange(hgt)
    src = np.clip((2 * hor - rows).astype(int), 0, hgt - 1)
    refl = mirror[src]
    water = (dep < 0).astype(F)
    # ripples: horizontal displacement growing towards the viewer
    yy = rows[:, None].astype(F)
    near = np.clip((yy - hor) / (hgt - hor), 0, 1)
    nx = (fbm(hgt, w, 22, seed + 61, 3) - 0.5) * cfg.get('ripple', 10) * (0.2 + 2.5 * near)
    ny = (fbm(hgt, w, 40, seed + 62, 3) - 0.5) * cfg.get('ripple', 10) * 0.6 * (0.2 + 2.0 * near)
    xs = np.arange(w, dtype=F)[None, :] + nx
    ys = yy + ny
    refl = cv2.remap(refl, xs.astype(F), ys.astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    refl = cv2.GaussianBlur(refl, (0, 0), sigmaX=0.8, sigmaY=cfg.get('refl_blur', 2.5))
    tint = hexc(p['water'])
    fres = 0.35 + 0.5 * (1 - near) ** 2
    out_w = mix(tint, refl, fres[..., None] * p.get('refl', 0.85))
    # wave highlight lines
    stretch = cfg.get('wave_stretch', 6)
    wv = fbm(hgt, max(8, w // stretch), 5, seed + 63, 3)
    wv = cv2.resize(wv, (w, hgt), interpolation=cv2.INTER_CUBIC)
    lines = np.clip((wv - 0.6) * 5, 0, 1) * (0.15 + near * 0.6)
    out_w += lines[..., None] * hexc(p.get('wave_hi', '#ffffff')) * p.get('wave_amt', 0.08)
    if cfg.get('swell'):
        # broad swells: darker troughs, lighter crests, compressed towards the horizon
        ph = cv2.resize((fbm(hgt, max(8, w // 3), 30, seed + 66, 3) - 0.5) * 3, (w, hgt), interpolation=cv2.INTER_CUBIC)
        sw = np.sin(np.maximum(yy - hor, 0) ** 0.7 * cfg['swell'] + ph)
        out_w *= (1 + sw * 0.07 * (0.3 + near))[..., None]
        cn = cv2.resize(fbm(hgt, max(8, w // 8), 3, seed + 67, 2), (w, hgt), interpolation=cv2.INTER_CUBIC)
        caps = smooth(0.8, 0.9, cn + sw * 0.05) * near
        out_w = mix(out_w, hexc('#f4f8fa'), (caps * 0.6)[..., None])
    # sun / moon glitter column
    if p.get('glitter'):
        gx = p['sun'][0] * w / BASE_W
        xx = np.arange(w, dtype=F)[None, :]
        colm = np.exp(-((xx - gx) / (p.get('glitter_w', 60) * (0.5 + near * 2.2))) ** 2)
        rng = np.random.default_rng(seed + 64)
        sp = (rng.random((hgt, w)) > 0.982).astype(F)
        sp = cv2.GaussianBlur(sp, (7, 1), 1.6) * 3
        out_w += (colm * (0.25 + sp) * p['glitter'])[..., None] * hexc(p.get('glitter_c', '#fff3d0'))
    # shore foam / shallow tint
    if cfg.get('foam'):
        fwd = np.array([math.cos(cfg['yaw']), math.sin(cfg['yaw'])])
        right = np.array([-fwd[1], fwd[0]])
        t = math.tan(cfg['fov'] / 2)
        z = np.abs(dep)
        u = (2 * (np.arange(w)[None, :] + 0.5) / w - 1) * t
        wx = cam[0] + fwd[0] * z + right[0] * u * z
        wy = cam[1] + fwd[1] * z + right[1] * u * z
        N = h2.shape[0]
        hz = T.sample_h(h2, np.mod(wx, N - 1), wy)
        shallow = np.clip(1 - (wl - hz) / cfg['foam'], 0, 1) * water
        out_w = mix(out_w, hexc(p.get('shallow', '#7fc3c4')), (shallow ** 1.5 * 0.55)[..., None])
        fn = fbm(hgt, w, 6, seed + 65, 3)
        foam = smooth(0.82, 0.95, shallow + (fn - 0.5) * 0.25) * water
        out_w = mix(out_w, hexc(p.get('foam_c', '#f4f8f6')), (foam * 0.85)[..., None])
    return mix(img, out_w, water[..., None])


def render_scene(cfg, mode, h, d, w=BASE_W, hgt=BASE_H):
    p = cfg['pal'][mode]
    s = w / BASE_W
    seed = cfg.get('seed', 3)
    night = mode == 'night'
    alb, h2, masks = colorize(h, d, p, seed, forest=cfg.get('forest', 0.46), forest_near=cfg.get('forest_near', 330),
                              forest_far=cfg.get('forest_far'), snowline=cfg.get('snowline', 300), rock_from=cfg.get('rock_from', 80),
                              forest_alt=cfg.get('forest_alt', (300, 420)), snow_slope=cfg.get('snow_slope', (2.4, 1.3)))
    if 'albedo_fn' in cfg:
        alb = cfg['albedo_fn'](alb, h2, d, masks, p)
    az, el = (math.radians(a) for a in p['sun_dir'])
    col, _ = T.shade(h2, alb, az, el, p['light'][0], p['light'][1], ambient=p['ambient'])
    hor = hgt * cfg['horizon']
    wl = cfg.get('water')
    fog = p['fog']
    rgba, dep = T.render(h2, col, w, hgt, cam=cfg['cam'], yaw=cfg['yaw'], fov=cfg['fov'], horizon=hor, zmax=cfg.get('zmax', 1990),
                         step=0.0012, fog=fog['color'], fog_density=fog['density'], fog_height=fog['height'],
                         fog_falloff=fog['falloff'], fog_max=fog['max'], water_level=wl, water=p.get('water', '#3a6f86'))
    sx, sy = p['sun'][0] * s, p['sun'][1] * s
    sky_img = sky(w, hgt, p['sky'], sun=(sx, sy), sun_color=p['sun_c'], glow=p['glow'], horizon=cfg.get('sky_horizon', 0.62))
    if p.get('stars'):
        stars(sky_img, int(p['stars'] * s * s), seed, int(hor + 10), 0.9,
              milky=p.get('milky') and tuple((a * s, b * s) for a, b in p['milky'][:2]) + (p['milky'][2] * s,))
    if p.get('moon'):
        yy, xx = np.mgrid[0:hgt, 0:w].astype(F)
        dd = np.hypot(xx - sx, yy - sy)
        r = p['moon'] * s
        moon = np.clip(r - dd + 1, 0, 1)
        crater = fbm(hgt, w, 6 * s, 4, 3)
        lit = np.clip(((xx - sx) * -0.4 + (yy - sy) * -0.2) / r + 0.9, 0.55, 1)
        sky_img = mix(sky_img, hexc('#f5f2e4') * (0.88 + 0.16 * crater[..., None]) * lit[..., None], moon[..., None])
    pad = int(cfg.get('cloud_pad', 200) * s)
    cw = w + pad
    cl = None
    if cfg.get('clouds'):
        specs = [(x * cw, y * s, ww * s, hh * s) for (x, y, ww, hh) in cfg['clouds']]
        cl = cumulus(cw, hgt, specs, seed + 1, sun=p['csun'], alpha=p.get('cloud_alpha', 1.0), **p['cloud'])
    land_rgb = rgba[..., :3]
    if wl is not None:
        base = over(sky_img.copy(), rgba[..., :3], rgba[..., 3])
        if cl is not None:
            base_sky = over_premul(sky_img.copy(), cl[:, pad // 2:pad // 2 + w])
        else:
            base_sky = sky_img
        land_rgb = water_pass(base, rgba, dep, h2, col, cfg, p, w, hgt, hor, base_sky, seed)
    land = _layer(land_rgb, rgba[..., 3])
    # painted forests
    if cfg.get('trees', True):
        cv = Canvas(w, hgt)
        scatter_conifers(cv.ctx, h2, masks['forest'], dep, cfg['cam'], cfg['yaw'], cfg['fov'], hor, w, hgt, p, seed + 30, fog,
                         spacing=cfg.get('tree_spacing', 5.0), zrange=cfg.get('tree_z', (30, 1100)), height=cfg.get('tree_h', (10, 17)),
                         sun_side=p.get('sun_side', 1), rim=p.get('rim'), min_px=2.5, screen_mask=cfg.get('tree_screen_mask'))
        trees = cv.rgba()
        if cfg.get('tree_shadow_water') and wl is not None:
            pass
        land = layer_over_layer(land, trees)
    tree_w = np.zeros((hgt, w), F)
    if cfg.get('trees', True):
        # distant forests: a light weight, smaller with distance
        near = np.clip(1.0 - dep / 1400.0, 0.15, 1.0)
        tree_w = trees[..., 3] * near * 0.45
    motion_cv = Canvas(w, hgt)
    import foliage as _fol
    if cfg.get('decor'):
        cv = Canvas(w, hgt)
        _fol.MOTION = motion_cv.ctx
        try:
            cfg['decor'](cv.ctx, w, hgt, s, p, mode, dict(dep=dep, h2=h2, hor=hor, masks=masks))
        finally:
            _fol.MOTION = None
        decor = cv.rgba()
        tree_w = tree_w * (1.0 - decor[..., 3])   # forest hidden under painted decor must not sway
        land = layer_over_layer(land, decor)
    # foreground
    cv = Canvas(w, hgt)
    rng = np.random.default_rng(seed + 40)
    fg = cfg.get('foreground', 'meadow')
    if fg == 'meadow':
        gc = [(hexc(a), hexc(b)) for a, b in p['grassfg']]
        y0 = cfg.get('fg_top', 0.86)
        stroke_texture(cv.ctx, w, hgt * (y0 - 0.06), hgt, rng, int(6000 * s), [c[1] for c in gc] + [c[0] for c in gc],
                       length=(4 * s, 10 * s), width=(0.8 * s, 1.8 * s), alpha=0.3)
        grass_field(cv.ctx, w, hgt * y0, hgt + 10, rng, int(6500 * s), gc, 12 * s, 44 * s, wind=-0.2)
        if p.get('flowers'):
            wildflowers(cv.ctx, w, hgt * (y0 + 0.02), hgt, rng, int(200 * s), p['flowers'], size=(3 * s, 8 * s))
        grass_field(cv.ctx, w, hgt * (y0 + 0.09), hgt + 40, rng, int(1200 * s), gc, 46 * s, 120 * s, wind=-0.26)
    elif callable(fg):
        fg(cv.ctx, w, hgt, s, p, mode, rng)
    front = cv.rgba()
    if cfg.get('framing'):
        cvf = Canvas(w, hgt)
        lt, dk = hexc(p['tree'][0]) * 0.8, hexc(p['tree'][1]) * 0.7
        for (x, base, hh) in cfg['framing']:
            pine(cvf.ctx, x * s, base * s, hh * s, 0.44, lt, dk, p.get('sun_side', 1), rng=rng)
        fr = cvf.rgba()
        fr = np.concatenate([blur(fr[..., :3], 1.6 * s), blur(fr[..., 3:4], 1.6 * s)[..., None]], axis=2)
        front = layer_over_layer(front, fr)
    # motion map: R = land foliage sway, G = water, B = foreground sway
    decor_w = motion_cv.rgba()[..., 0]
    water_w = (dep < 0).astype(F) if wl is not None else np.zeros((hgt, w), F)
    yy = (np.arange(hgt, dtype=F) / hgt)[:, None]
    front_w = front[..., 3] * np.clip((1.0 - yy) / 0.55, 0.06, 1.0) ** 1.1
    motion = np.stack([np.maximum(tree_w, decor_w), water_w, front_w], axis=2)
    mist = None
    if cfg.get('mist'):
        my, mh, ma = cfg['mist']
        mist = fog_layer(cw, hgt, hor + my * s, mh * s, p['mist'], ma, seed + 50, cell=320 * s)
    return dict(sky=sky_img, clouds=cl, land=land, mist=mist, front=front, depth=dep, pad=pad, motion=motion)


def finish(img, p, mode, s=1.0, painted=1.0):
    if p.get('rays'):
        god_rays(img, (p['sun'][0] * s, p['sun'][1] * s), strength=p.get('ray_amt', 0.22), color=p['rays'], threshold=p.get('ray_thr', 0.82), length=0.38)
    img = bloom(img, p.get('bloom_thr', 0.84), 20 * s, p.get('bloom', 0.3))
    img = grade(img, **p['grade'])
    if painted:
        img = painterly(img, painted)
    img = vignette(img, p.get('vign_amt', 0.26), p['vign'])
    return grain(img, 0.006, 4)


def flatten(L, p, mode, w=BASE_W, drift=None):
    s = w / BASE_W
    img = L['sky'].copy()
    off = L['pad'] // 2 if drift is None else drift
    if L['clouds'] is not None:
        img = over_premul(img, L['clouds'][:, off:off + w])
    img = over_premul(img, L['land'])
    if L['mist'] is not None:
        img = over_premul(img, L['mist'][:, off:off + w])
    img = over_premul(img, L['front'])
    return finish(img, p, mode, s)


def _finish_rgb(rgb, p, s, painted=1.0):
    out = grade(rgb, **p['grade'])
    if painted:
        out = painterly(out, painted)
    return out


def export_motion(motion, path, size=(480, 270)):
    """Save the motion map (R foliage, G water, B foreground) small and soft."""
    import cv2
    m = np.clip(motion, 0, 1).astype(F)
    k = np.ones((7, 7), np.uint8)
    m = np.stack([cv2.dilate(m[..., i], k) for i in range(3)], axis=2)
    m = cv2.resize(m, size, interpolation=cv2.INTER_AREA)
    m = cv2.GaussianBlur(m, (0, 0), 1.2)
    cv2.imwrite(path, cv2.cvtColor((np.clip(m, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 101])


def export_layers(L, p, mode, prefix, w=BASE_W, quality=80, preview=None, painted=1.0, extra_front=None):
    """Write sky/clouds/land/mist/front(/rays) WebP layers + optional flattened preview JPG."""
    s = w / BASE_W
    hgt = L['sky'].shape[0]
    if L.get('motion') is not None and mode == 'day':
        export_motion(L['motion'], os.path.join(os.path.dirname(prefix), 'motion.webp'))
    sky_rgb = L['sky'].copy()
    out = {}
    # light shafts computed from the full composite, exported as a screen-blend layer
    comp = flatten_raw(L, w)
    if p.get('rays'):
        tmp = comp.copy()
        before = tmp.copy()
        god_rays(tmp, (p['sun'][0] * s, p['sun'][1] * s), strength=p.get('ray_amt', 0.22), color=p['rays'], threshold=p.get('ray_thr', 0.82), length=0.38)
        rays_rgb = np.clip(tmp - before, 0, 1)
        save_rgb(np.clip(rays_rgb * 2.0, 0, 1), f'{prefix}-rays.webp', 70, size=(w // 2, hgt // 2))
        out['rays'] = rays_rgb
    sky_g = _finish_rgb(sky_rgb, p, s, 0)
    save_rgb(sky_g, f'{prefix}-sky.webp', quality, size=(w // 2, hgt // 2))   # smooth gradients: half size is plenty
    def save_layer(lay, name, q=quality, painted_=painted, size=None):
        u = unpremul(lay)
        rgb = _finish_rgb(u[..., :3], p, s, painted_)
        save_rgba(np.concatenate([rgb, u[..., 3:4]], axis=2), f'{prefix}-{name}.webp', q, premultiplied=False, size=size)
    if L['clouds'] is not None:
        cw = L['clouds'].shape[1]
        save_layer(L['clouds'], 'clouds', 78, 0, size=(cw * 3 // 4, hgt * 3 // 4))
    save_layer(L['land'], 'land', quality)
    if L['mist'] is not None:
        cw = L['mist'].shape[1]
        save_layer(L['mist'], 'mist', 70, 0, size=(cw // 2, hgt // 2))
    front = L['front'] if extra_front is None else layer_over_layer(L['front'], extra_front)
    save_layer(front, 'front', quality, 0)
    if preview:
        img = flatten(L, p, mode, w)
        save_rgb(img, preview, 84)


def flatten_raw(L, w=BASE_W):
    img = L['sky'].copy()
    off = L['pad'] // 2
    if L['clouds'] is not None:
        img = over_premul(img, L['clouds'][:, off:off + w])
    img = over_premul(img, L['land'])
    if L['mist'] is not None:
        img = over_premul(img, L['mist'][:, off:off + w])
    return over_premul(img, L['front'])
