"""Growth World movement checks: smooth paths, facing, obstacle avoidance, re-clicks, avatar switching.
Usage: python3 e2e_growth_movement.py [width height]  (API on 5001, client on 3000, explorer@test.local seeded by seed-explorer.js)
"""
"""Growth World movement + avatar switching test at the user's viewport (1265x590 @1.5x)."""
import asyncio, math, statistics, sys
from playwright.async_api import async_playwright
API='http://localhost:5001/api'; WEB='http://localhost:3000'
W_, H_ = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1265, 590)
OBST = [(5,65.5,3,1.6),(24,69.4,7.6,1.4),(38,69.6,1.4,.9),(16,79.2,4.2,1.6),(30,67.4,3.6,1.3),(44,82.2,4.4,1.7),(56,66.4,3.6,1.3),(36,98.6,10,1.6)]
STATE = '''() => { const c = document.querySelector('.world-box .xchar'); const vs = [...c.querySelectorAll('.xchar-view')];
  const shown = ['back','side','front'][vs.findIndex(v => v.style.opacity === '1')] || '?';
  return { t: performance.now(), x: parseFloat(c.style.left), y: parseFloat(c.style.top), view: shown, side: vs[1].style.transform }; }'''
results = []
def check(name, ok, info=''):
    results.append(ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info else ''))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': W_, 'height': H_}, device_scale_factor=1.5)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e).split('\n')[0]))
        pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
        await pg.request.post(API + '/auth/login', data={'email': 'explorer@test.local', 'password': 'secret123'})
        await pg.request.put(API + '/productivity/preferences', data={'theme': 'light', 'animate': True})
        await pg.request.put(API + '/productivity/growth', data={'world': 'garden', 'garden': {'x': 10, 'y': 90}, 'character': 'haru'})
        await pg.goto(WEB + '/growth'); await pg.wait_for_timeout(2500)
        sc = await pg.evaluate("() => { const s = document.querySelector('.world-scroller'); return [s.scrollWidth, s.clientWidth]; }")
        check('garden has no horizontal scroll at this width', sc[0] <= sc[1] + 1, f'{sc}')
        box = await pg.locator('.world-box').bounding_box()
        async def click_pct(x, y):
            nonlocal box
            await pg.evaluate("() => document.querySelector('.world-box').scrollIntoView({block: 'center', behavior: 'instant'})")
            await pg.wait_for_timeout(120)
            box = await pg.locator('.world-box').bounding_box()
            px, py = box['x'] + box['width'] * x / 100, box['y'] + box['height'] * y / 100
            hit = await pg.evaluate(f"() => {{ const e = document.elementFromPoint({px}, {py}); return e ? (e.closest('.world-obj') ? 'obj' : e.tagName) : null; }}")
            await pg.mouse.click(px, py); return hit
        async def walk(name, x, y, expect_view=None, timeout=40):  # stops as soon as the character halts
            hit = await click_pct(x, y)
            samples = []
            t0 = asyncio.get_event_loop().time()
            while asyncio.get_event_loop().time() - t0 < timeout:
                await pg.wait_for_timeout(80)
                s = await pg.evaluate(STATE); samples.append(s)
                # stopped = no movement over at least 5 samples AND 1.5 s of page
                # time (a busy test machine can stall the page for a moment)
                if len(samples) > 6:
                    last = samples[-1]; still = [q for q in samples if last['t'] - q['t'] <= 1500]
                    if len(still) >= 5 and samples[0]['t'] <= last['t'] - 1500 and all(abs(last['x'] - q['x']) < 1e-3 and abs(last['y'] - q['y']) < 1e-3 for q in samples if last['t'] - q['t'] <= 1500): break
            # speed over ~240 ms windows (3 samples): one 80 ms sample can be a whole
            # animation frame off under load, which is noise, not a jump
            steps = [math.hypot((b_['x'] - a['x']) * box['width'] / 100, (b_['y'] - a['y']) * box['height'] / 100) / max(1, b_['t'] - a['t']) * 1000 for a, b_ in zip(samples, samples[3:])]
            moving = [s for s in steps if s > 1]
            med = statistics.median(moving) if moving else 0
            # cruise = the middle of the walk (start-up and the final slow-down excluded)
            n = len(moving); cruise = moving[n // 5: n - n // 4] if n > 8 else moving
            cmed = statistics.median(cruise) if cruise else 0
            jumps = [round(s) for s in moving if s > 1.6 * cmed + 12]
            inside = [s for s in samples if any(((s['x']-ox)/rx)**2 + ((s['y']-oy)/ry)**2 < 0.98 for ox, oy, rx, ry in OBST)]
            bad_face = 0
            for a, b_ in zip(samples, samples[1:]):
                dx = b_['x'] - a['x']
                if b_['view'] == 'side' and abs(dx) > 0.05:
                    if ('-1' in b_['side']) != (dx < 0): bad_face += 1
            end = samples[-1]
            views = sorted({s['view'] for s in samples})
            ok = not jumps and not inside and bad_face <= 1
            check(f'{name}: smooth, no jumps, correct facing, avoids objects', ok, f'clicked {hit}; end ({end["x"]:.1f},{end["y"]:.1f}); cruise speed {cmed:.0f}px/s; jumps {jumps}; inside {len(inside)}; wrong-facing frames {bad_face}; views {views}')
            if expect_view: check(f'{name}: uses {expect_view} view while walking', expect_view in views)
            return end, samples
        end, _ = await walk('horizontal right', 52, 90, 'side')
        check('stops at the destination', abs(end['x'] - 52) < 1 and abs(end['y'] - 90) < 1, f'{end}')
        await pg.wait_for_timeout(900)
        s = await pg.evaluate(STATE); check('turns back to the viewer after stopping', s['view'] == 'front', s['view'])
        await walk('horizontal left', 20, 90, 'side')
        await walk('up (away)', 24, 76, 'back')
        await walk('down (towards)', 21, 93, 'front')
        await walk('diagonal up-right', 47, 72)
        await walk('diagonal down-left', 12, 95)
        await walk('through the bench line', 42, 70.5)
        await walk('across the plots', 6, 79.2)
        await walk('to the left of the bench', 12, 66.5)
        end, smp = await walk('straight line through the bench footprint', 34, 71.5)
        maxdev = max(abs(q['y'] - (66.5 + (q['x'] - 12) / 22 * 5)) for q in smp)
        check('path bends around the bench', maxdev > 0.8 and abs(end['x'] - 34) < 1, f'max deviation from the straight line {maxdev:.2f}% of height')
        # rapid re-clicks: last click wins
        await click_pct(30, 92); await pg.wait_for_timeout(150); await click_pct(60, 88); await pg.wait_for_timeout(120)
        end, _ = await walk('rapid re-click final target', 60, 93)
        check('rapid re-clicks end at the last target', abs(end['x'] - 60) < 1 and abs(end['y'] - 93) < 1, f'{end}')
        # avatar switching: no errors, no position jump
        before = await pg.evaluate(STATE)
        for rnd in range(3):
            for name in ('Ren', 'Yuki', 'Aiko', 'Haru'):
                await pg.locator('.char-card', has_text=name).click(timeout=5000)
                await pg.wait_for_timeout(500 if rnd == 0 else 120)
        await pg.wait_for_timeout(800)
        after = await pg.evaluate(STATE)
        check('12 avatar switches in the garden: no runtime errors', not errs, '; '.join(errs[:3]))
        check('avatar switch keeps the position', abs(before['x'] - after['x']) < 0.2 and abs(before['y'] - after['y']) < 0.2, f'{before} -> {after}')
        # walk while switching
        h = await click_pct(15, 88); print('   mid-walk click hit', h); await pg.wait_for_timeout(300)
        await pg.locator('.char-card', has_text='Yuki').click()
        # wait until the walk ends (slow test machines walk at a fraction of normal pace)
        prev = None
        for _ in range(240):
            await pg.wait_for_timeout(250)
            s = await pg.evaluate(STATE)
            if prev and abs(s['x'] - prev['x']) < 1e-3 and abs(s['y'] - prev['y']) < 1e-3 and s['view'] == 'front': break
            prev = s
        check('switching mid-walk keeps walking to the target', abs(s['x'] - 15) < 2, f'{s}')
        # mountain
        await pg.locator('.seg-btn', has_text='Mountain Journey').click(); await pg.wait_for_timeout(2500)
        for name in ('Ren', 'Aiko', 'Haru', 'Yuki', 'Ren', 'Haru'):
            await pg.locator('.char-card', has_text=name).click(); await pg.wait_for_timeout(250)
        check('avatar switches on the mountain: no runtime errors', not errs, '; '.join(errs[:3]))
        for world in ('Bloom Garden', 'Mountain Journey', 'Bloom Garden', 'Mountain Journey'):
            await pg.locator('.seg-btn', has_text=world).click(); await pg.wait_for_timeout(400)
        check('switching worlds repeatedly: no runtime errors', not errs, '; '.join(errs[:3]))
        overlay = await pg.locator('iframe#webpack-dev-server-client-overlay').count()
        check('no error overlay', overlay == 0)
        print(f'\n{sum(results)} passed, {len(results) - sum(results)} failed')
        await pg.screenshot(path='/home/claude/shots2/movement-end.png')
        await b.close()
asyncio.run(main())
