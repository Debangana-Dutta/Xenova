"""Render every terrain landscape to layered WebP files.

python3 build_all.py <public_art_dir> [preview_dir] [scene ...]
"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scenes import SCENES
import terrain_scene as TS
import manifest


def thumb(src, dst):
    import cv2
    im = cv2.imread(src)
    im = cv2.resize(im, (384, 216), interpolation=cv2.INTER_AREA)
    cv2.imwrite(dst, im, [cv2.IMWRITE_WEBP_QUALITY, 72])

if __name__ == '__main__':
    out = sys.argv[1]
    prev = sys.argv[2] if len(sys.argv) > 2 else None
    names = sys.argv[3:] or list(SCENES)
    for name in names:
        cfg = SCENES[name]
        t0 = time.time()
        h, d = TS.build(cfg)
        os.makedirs(f'{out}/{name}', exist_ok=True)
        for mode in ('day', 'night'):
            L = TS.render_scene(cfg, mode, h, d)
            pv = (prev or '/tmp') + f'/{name}-{mode}.jpg'
            TS.export_layers(L, cfg['pal'][mode], mode, f'{out}/{name}/{mode}', preview=pv)
            thumb(pv, f'{out}/{name}/{mode}-thumb.webp')
        print(name, f'{time.time() - t0:.1f}s', flush=True)
    manifest.write(out, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'src', 'scenes', 'art-manifest.json'))
