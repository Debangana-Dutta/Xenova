"""Pixel-based WCAG contrast audit. Usage: contrast_audit.py W H theme path [path...]"""
import asyncio, sys, io, json
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
API='http://localhost:5001/api'; WEB='http://localhost:3000'
W, H, theme = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
paths = sys.argv[4:]
COLLECT = r'''() => {
  const out = [];
  const vis = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0; o *= parseFloat(cs.opacity); } return o; };
  const els = [...document.querySelectorAll('body *')].filter((el) => {
    if (['SCRIPT','STYLE','SVG','PATH','OPTION','DATALIST','CANVAS','IMG','NOSCRIPT'].includes(el.tagName.toUpperCase())) return false;
    if (['INPUT','SELECT','TEXTAREA'].includes(el.tagName)) return el.type !== 'range' && el.type !== 'checkbox' && el.type !== 'hidden' && (el.value || el.tagName === 'SELECT');
    return [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
  });
  for (const el of els) {
    if (el.closest('[aria-hidden="true"]') || el.closest(':disabled') || el.closest('[aria-disabled="true"]') || el.closest('.sr-only')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 6 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    const op = vis(el); if (op < 0.2) continue;
    const cs = getComputedStyle(el);
    let text = el.value || [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
    if (el.tagName === 'SELECT') text = el.options[el.selectedIndex]?.text || '';
    // tighten the box to the text itself
    let box = r;
    if (!['INPUT','SELECT','TEXTAREA'].includes(el.tagName)) { const range = document.createRange(); const tn = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); range.selectNodeContents(tn); box = range.getBoundingClientRect(); }
    out.push({ text: text.slice(0, 50), color: cs.color, op, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight), shadow: cs.textShadow !== 'none',
      x: Math.max(0, box.left), y: Math.max(0, box.top), w: Math.min(innerWidth, box.right) - Math.max(0, box.left), h: Math.min(innerHeight, box.bottom) - Math.max(0, box.top), tag: el.tagName, cls: (el.className && el.className.baseVal === undefined ? el.className : '').toString().slice(0, 40) });
  }
  return out; }'''
HIDE = """*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; text-decoration-color: transparent !important; }
input::placeholder, textarea::placeholder { color: transparent !important; }"""
def lum(c):
    c = np.asarray(c, float) / 255
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
def ratio(a, b):
    la, lb = lum(a), lum(b); hi, lo = np.maximum(la, lb), np.minimum(la, lb)
    return (hi + 0.05) / (lo + 0.05)
def parse(c):
    v = c[c.index('(') + 1:-1].split(','); v = [float(x) for x in v]
    return v[:3], (v[3] if len(v) > 3 else 1.0)
async def main():
    fails_total = 0; checked = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for path in paths:
            ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1)
            await ctx.add_init_script(f"localStorage.setItem('xenova:theme', '{theme}'); localStorage.setItem('xenova-atmosphere', JSON.stringify({{atmosphere:'natural', animate:false}}))")
            pg = await ctx.new_page()
            scene = None
            if ':' in path: path, scene = path.split(':')
            if path not in ('/', '/login', '/register'):
                await pg.request.post(API + '/auth/login', data={'email': 'explorer@test.local', 'password': 'secret123'})
                await pg.request.put(API + '/productivity/preferences', data={'theme': theme, 'animate': False, **({'scene': scene} if scene else {})})
            await pg.goto(WEB + path); await pg.wait_for_timeout(2800)
            total_h = await pg.evaluate('document.documentElement.scrollHeight')
            fails = []; seen = set()
            for y in range(0, min(total_h, H * 4), int(H * 0.8)):
                await pg.evaluate(f"window.scrollTo({{top: {y}, behavior: 'instant'}})"); await pg.wait_for_timeout(500)
                items = await pg.evaluate(COLLECT)
                a = np.array(Image.open(io.BytesIO(await pg.screenshot())).convert('RGB'))
                handle = await pg.add_style_tag(content=HIDE); await pg.wait_for_timeout(120)
                bimg = np.array(Image.open(io.BytesIO(await pg.screenshot())).convert('RGB'))
                await handle.evaluate('e => e.remove()')
                for it in items:
                    key = (it['text'], round(it['x']), round(it['y'] + y))
                    if key in seen or not it['text']: continue
                    seen.add(key)
                    x0, y0 = int(it['x']), int(it['y']); x1, y1 = int(it['x'] + it['w']), int(it['y'] + it['h'])
                    if x1 - x0 < 2 or y1 - y0 < 2: continue
                    bg = bimg[y0:y1, x0:x1].reshape(-1, 3)
                    rgb, alpha = parse(it['color']); alpha *= it['op']
                    med = np.median(bg, 0)
                    lums = lum(bg); lo_bg = bg[np.argsort(lums)[int(len(bg) * 0.1)]]; hi_bg = bg[np.argsort(lums)[int(len(bg) * 0.9)]]
                    res = []
                    for bgc in (med, lo_bg, hi_bg):
                        fg = np.array(rgb) * alpha + bgc * (1 - alpha)
                        res.append(float(ratio(fg, bgc)))
                    worst = min(res); checked += 1
                    large = it['size'] >= 24 or (it['size'] >= 18.6 and it['weight'] >= 600)
                    need = 3.0 if large else 4.5
                    if res[0] < need or worst < need * 0.72:
                        fails.append(f"  {res[0]:4.1f} (worst {worst:3.1f}, need {need})  {it['size']:.0f}px  '{it['text']}'  <{it['tag'].lower()} {it['cls']}> {'[shadow]' if it['shadow'] else ''}")
            print(f'{theme} {path}{":" + scene if scene else ""}: {len(fails)} low-contrast text items')
            for f in fails[:14]: print(f)
            fails_total += len(fails)
            await ctx.close()
        await b.close()
    print(f'TOTAL {fails_total} flagged of {checked} text items checked')
asyncio.run(main())
