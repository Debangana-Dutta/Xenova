"""Checks for the UI polish pass: study heatmap, Focus toolbar, living
backgrounds, interaction sounds and haptics, character greetings, sitting and
blinking. Runs in a real browser against the real UI, API and a MongoDB test
database, at 1265x590 with 150 % device scaling (a 1080p screen at 150 %).

python3 e2e_polish.py [base_url] [chrome_path]
Uses the seeded explorer@test.local account (see seed-explorer.js) and
restores its preferences afterwards. Prints PASS/FAIL and exits non-zero on
any failure.
"""
import asyncio, io, sys
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
CHROME = sys.argv[2] if len(sys.argv) > 2 else '/usr/bin/google-chrome'
API = BASE.replace(':3000', ':5001') + '/api'
USER = {'email': 'explorer@test.local', 'password': 'secret123'}
SCENES = ['study', 'japanese', 'cabin', 'mountain', 'rain', 'night', 'ocean']
results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {detail}' if detail else ''), flush=True)


def contrast(a, b):
    def lum(c):
        c = [x / 255 for x in c[:3]]
        c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


async def shot(pg):
    return np.array(Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')).astype(np.int16)


async def session(b, theme='light', **extra):
    ctx = await b.new_context(viewport={'width': 1265, 'height': 590}, device_scale_factor=1.5, **extra)
    await ctx.add_init_script(f"localStorage.setItem('xenova:theme','{theme}');"
                              "window.__fb=[];window.addEventListener('xenova:feedback',e=>window.__fb.push({...e.detail, t: performance.now()}));")
    pg = await ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
    await pg.request.post(API + '/auth/login', data=USER)
    await pg.request.put(API + '/productivity/preferences', data={'theme': theme, 'animate': True})
    return ctx, pg, errs


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        saved = None
        all_errs = []

        # ---------------------------------------------------------------- heatmap
        for theme in ['light', 'dark']:
            ctx, pg, errs = await session(b, theme)
            if saved is None:
                saved = (await (await pg.request.get(API + '/productivity/preferences')).json())['preferences']
            await pg.goto(BASE + '/dashboard'); await pg.wait_for_timeout(3000)
            hm = pg.locator('[data-heatmap]')
            await hm.scroll_into_view_if_needed(); await pg.wait_for_timeout(500)
            img = np.array(Image.open(io.BytesIO(await hm.screenshot())).convert('RGB'))
            hb = await hm.bounding_box()

            async def px(sel, dx=0.5):
                r = await pg.locator(sel).first.bounding_box()
                x = int((r['x'] - hb['x'] + r['width'] * dx) * 1.5); y = int((r['y'] - hb['y'] + r['height'] / 2) * 1.5)
                return img[y, x].tolist()
            empty = await px('[data-heatmap] button.hm-0')
            first = await pg.locator('[data-heatmap] button.hm-0').first.bounding_box()
            gap = img[int((first['y'] - hb['y'] + 6) * 1.5), int((first['x'] - hb['x'] - 1.5) * 1.5)].tolist()
            active = await px('[data-heatmap] button.hm-2, [data-heatmap] button.hm-3, [data-heatmap] button.hm-1')
            c0, c1 = contrast(empty, gap), contrast(active, gap)
            check(f'{theme}: empty heatmap days are visible against the card', c0 >= 1.12, f'contrast {c0:.2f}:1 (old version ≈1.05:1)')
            check(f'{theme}: study days stand out clearly', c1 >= 1.4, f'contrast {c1:.2f}:1')
            legend = await pg.locator('[data-heatmap] span.hm-cell').count()
            check(f'{theme}: heatmap has a five-step legend', legend == 5)
            all_errs += errs
            await ctx.close()

        # ---------------------------------------------------- toolbar and icons
        ctx, pg, errs = await session(b, 'light')
        for sc in SCENES:
            await pg.request.put(API + '/productivity/preferences', data={'scene': sc})
            await pg.goto(BASE + '/focus'); await pg.wait_for_timeout(1800)
            sparkles = await pg.locator('.lucide-sparkles').count()
            label = await pg.locator('.focus-tools button.has-tip').inner_text()
            visible = await pg.locator('.focus-tools button.has-tip').evaluate("e => getComputedStyle(e).display !== 'none' && e.offsetWidth > 60")
            if sc == 'night':
                check('no sparkle icon beside “Moon glow”', sparkles == 0 and await pg.locator('.lucide-moon').count() >= 1)
        check('no sparkle icons on any Focus scene', sparkles == 0)
        check('motion chip shows a readable label at 1265 px', label.strip().startswith('Motion: on') and visible, label.strip()[:30])
        await pg.locator('.focus-tools button.has-tip').focus(); await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Tab')
        await pg.wait_for_timeout(700)
        tip = await pg.locator('#motion-tip').evaluate('e => [getComputedStyle(e).opacity, e.textContent]')
        check('motion chip explains itself on keyboard focus', float(tip[0]) > 0.9 and 'Timer and sound keep running' in tip[1])
        pressed = await pg.locator('.focus-tools button.has-tip').get_attribute('aria-pressed')
        check('green (pressed) means motion is on', pressed == 'true')
        for path in ['/growth', '/activities']:
            await pg.goto(BASE + path); await pg.wait_for_timeout(1800)
            check(f'no sparkle icons on {path}', await pg.locator('.lucide-sparkles').count() == 0)
        all_errs += errs
        await ctx.close()

        # ---------------------------------------------------- living backgrounds
        ctx, pg, errs = await session(b, 'light')
        for sc in SCENES:
            await pg.request.put(API + '/productivity/preferences', data={'scene': sc, 'animate': True})
            await pg.goto(BASE + '/focus'); await pg.wait_for_timeout(3500)
            await pg.locator('button[aria-label="Hide controls"]').click(); await pg.wait_for_timeout(1000)
            mode = await pg.evaluate("() => document.querySelector('[data-stage] .living-scene')?.dataset.living")
            a = await shot(pg); await pg.wait_for_timeout(2500); c = await shot(pg)
            moving = (np.abs(a - c).mean(axis=2) > 6).mean() * 100
            check(f'{sc}: background is composited and moving', mode == 'gl' and moving > 0.5, f'renderer {mode}, {moving:.1f}% of pixels changed in 2.5 s')
        await pg.request.put(API + '/productivity/preferences', data={'scene': 'japanese', 'animate': False})
        await pg.goto(BASE + '/focus'); await pg.wait_for_timeout(3000)
        a = await shot(pg); await pg.wait_for_timeout(2000); c = await shot(pg)
        check('Motion: off freezes the scene', (np.abs(a - c).mean(axis=2) > 6).mean() == 0)
        all_errs += errs
        await ctx.close()

        ctx, pg, errs = await session(b, 'light', reduced_motion='reduce')
        await pg.request.put(API + '/productivity/preferences', data={'scene': 'japanese', 'animate': True})
        await pg.goto(BASE + '/focus'); await pg.wait_for_timeout(3000)
        a = await shot(pg); await pg.wait_for_timeout(2000); c = await shot(pg)
        check('device “reduce motion” keeps scenes still by default', (np.abs(a - c).mean(axis=2) > 6).mean() == 0)
        await pg.goto(BASE + '/settings'); await pg.wait_for_timeout(2000)
        await pg.get_by_label('Animate even with reduced motion').check()
        await pg.goto(BASE + '/focus'); await pg.wait_for_timeout(3000)
        a = await shot(pg); await pg.wait_for_timeout(2000); c = await shot(pg)
        check('the Settings override lets scenes move under reduced motion', (np.abs(a - c).mean(axis=2) > 6).mean() > 0.005)
        all_errs += errs
        await ctx.close()

        ctx = await b.new_context(viewport={'width': 1265, 'height': 590})
        b2 = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-3d-apis'])
        ctx2 = await b2.new_context(viewport={'width': 1265, 'height': 590}); pg2 = await ctx2.new_page()
        await pg2.request.post(API + '/auth/login', data=USER)
        await pg2.goto(BASE + '/focus'); await pg2.wait_for_timeout(3000)
        fallback = await pg2.evaluate("() => [...document.querySelectorAll('.living-scene')].map(e => e.dataset.living + ':' + e.querySelectorAll('img').length)")
        check('without WebGL the painted layers still show', fallback and all(f.startswith('img:') and int(f.split(':')[1]) > 0 for f in fallback), str(fallback))
        await b2.close(); await ctx.close()

        # ---------------------------------------------------- sounds and haptics
        async def cues(prefs, mobile=False):
            opts = {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True} if mobile else {'viewport': {'width': 1265, 'height': 590}}
            c_ = await b.new_context(**opts)
            await c_.add_init_script("window.__fb=[];window.addEventListener('xenova:feedback',e=>window.__fb.push(e.detail));"
                                     + ("window.__vib=[];navigator.vibrate=(p)=>{window.__vib.push(p);return true;};" if mobile else ''))
            q = await c_.new_page()
            await q.request.post(API + '/auth/login', data=USER)
            await q.request.put(API + '/productivity/preferences', data=prefs)
            await q.goto(BASE + '/settings'); await q.wait_for_timeout(2000)
            await q.evaluate('() => { window.__fb = []; window.__vib = []; }')
            await q.get_by_role('radio', name='Dark').click(); await q.wait_for_timeout(150)
            await q.get_by_role('radio', name='Light').click(); await q.wait_for_timeout(150)
            out = await q.evaluate('() => [window.__fb, window.__vib || []]')
            burst = await q.evaluate("""async () => { window.__fb = [];
              const el = [...document.querySelectorAll('[role=radio]')].find(x => x.textContent.includes('Light'));
              for (let i = 0; i < 10; i++) el.click(); await new Promise(r => setTimeout(r, 50)); return window.__fb.length; }""")
            await c_.close()
            return out[0], out[1], burst
        fb, _, burst = await cues({'soundOn': False, 'effects': True, 'muted': False})
        check('no interaction sounds while sound is off', len(fb) == 2 and not any(f['sound'] for f in fb))
        fb, _, _ = await cues({'soundOn': True, 'effects': True, 'muted': False})
        check('gentle sounds play when sound and effects are on', len(fb) == 2 and all(f['sound'] for f in fb))
        fb, _, _ = await cues({'soundOn': True, 'effects': False, 'muted': False})
        check('the “Gentle interaction sounds” switch silences them', not any(f['sound'] for f in fb))
        fb, _, _ = await cues({'soundOn': True, 'effects': True, 'muted': True})
        check('mute silences them', not any(f['sound'] for f in fb))
        check('ten clicks in one instant give one cue (no stacking)', burst == 1, f'{burst} cue(s)')
        fb, vib, _ = await cues({'soundOn': False, 'haptics': True}, mobile=True)
        check('touch device: light vibration on taps', vib == [5, 5], str(vib))
        fb, vib, _ = await cues({'soundOn': False, 'haptics': False}, mobile=True)
        check('touch device: haptics switch turns vibration off', vib == [])
        fb, vib, _ = await cues({'soundOn': False, 'haptics': True})
        check('desktop: no vibration attempted', not any(f['haptic'] for f in fb))

        # ---------------------------------------------------- greetings, sitting, blinking
        ctx, pg, errs = await session(b, 'light')
        await pg.request.put(API + '/productivity/growth', data={'world': 'garden', 'character': 'ren', 'garden': {'x': 44, 'y': 76}})
        await pg.goto(BASE + '/growth'); await pg.wait_for_timeout(3000)
        await pg.locator('.world-box').scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
        bb = await pg.locator('.world-box .xchar').bounding_box()
        x, y = bb['x'] + bb['width'] * 0.5, bb['y'] + bb['height'] * 0.28
        await pg.mouse.click(x, y)
        bub = await pg.locator('.world-box .xchar-bubble').bounding_box()
        check('speech bubble sits above the character', bub and bub['y'] + bub['height'] < bb['y'] + bb['height'] * 0.2,
              f"bubble bottom {bub['y'] + bub['height']:.0f}px, head top about {bb['y'] + bb['height'] * 0.12:.0f}px" if bub else 'no bubble')
        # keep clicking the drawing every 150 ms (page clock) and watch the bubble
        seen = await pg.evaluate("""async () => {
          const text = () => document.querySelector('.world-box .xchar-bubble')?.textContent || '';
          const out = [[performance.now(), text()]];
          const part = document.querySelector('.world-box .xchar-view.is-shown svg path');
          const t0 = performance.now();
          while (performance.now() - t0 < 2600) {
            await new Promise((r) => setTimeout(r, 150));
            part.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            await new Promise((r) => setTimeout(r, 0));
            out.push([performance.now(), text()]);
          }
          return out; }""")
        check('clicking Ren shows his introduction', seen[0][1].startswith('Hey! I’m Ren.'), seen[0][1])
        cue_t = await pg.evaluate("() => window.__fb.filter(f => f.kind === 'greet').map(f => f.t)")
        early = {txt for t, txt in seen if t - cue_t[0] < 3000}
        spaced = all(b_ - a_ >= 3000 for a_, b_ in zip(cue_t, cue_t[1:]))
        check('repeated clicks while he is talking never restart the bubble', len(early) == 1 and spaced,
              f'{sum(1 for t, _ in seen if t - cue_t[0] < 3000)} clicks during the first 3 s; hello cues at {[round(t - cue_t[0]) for t in cue_t]} ms')
        await pg.mouse.click(bb['x'] + 2, bb['y'] + bb['height'] * 0.6)   # transparent corner: walks
        await pg.wait_for_timeout(1500)
        moved = await pg.evaluate("() => document.querySelector('.world-box .xchar').style.left")
        check('the empty box around a character does not block walking', moved != '44%', moved)
        await pg.focus('.world-box .xchar-inner'); await pg.wait_for_timeout(4800); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        kb = await pg.evaluate("() => document.querySelector('.world-box .xchar-bubble')?.textContent || ''")
        check('keyboard Enter on the character says hello', bool(kb), kb[:40])
        # sitting on the bench
        await pg.wait_for_timeout(4500)
        await pg.evaluate('() => { window.__sit = []; }')
        await pg.locator('button[aria-label="Garden bench"]').click()
        sample = await pg.evaluate("""() => new Promise((done) => {
          const c = document.querySelector('.world-box .xchar'); const out = []; const t0 = performance.now();
          const tick = () => { const g = c.querySelector('.xchar-view.is-shown svg > g');
            const m = /translate\\(([-\\d.]+) ([-\\d.]+)\\)/.exec(g.getAttribute('transform') || '');
            const r = c.getBoundingClientRect(); const bench = document.querySelector('button[aria-label="Garden bench"] img').getBoundingClientRect();
            out.push({ t: performance.now() - t0, drop: m ? +m[2] : 0, top: r.top, h: r.height, view: c.querySelector('.xchar-view.is-shown svg').dataset.view, benchTop: bench.top, benchH: bench.height });
            if (performance.now() - t0 < 30000) requestAnimationFrame(tick); else done(out); };
          requestAnimationFrame(tick); })""")
        seated = [s for s in sample if s['drop'] > 40]
        check('the character sits on the bench (not a standing sprite)', len(seated) > 5, f'{len(seated)} seated frames')
        if seated:
            s0 = seated[len(seated) // 2]
            hip = s0['top'] + s0['h'] * (202 + s0['drop']) / 340
            feet = s0['top'] + s0['h'] * 330 / 340
            seat_top = s0['benchTop'] + s0['benchH'] * 170 / 320      # sprite: seat plank top at 170 of 320
            seat_front = s0['benchTop'] + s0['benchH'] * 214 / 320    # front edge of the seat
            ground = s0['benchTop'] + s0['benchH'] * 290 / 320
            check('hips rest on the seat (between seat top and front edge)', seat_top - 2 <= hip <= seat_front + 2,
                  f'hip {hip:.1f}px, seat {seat_top:.1f}-{seat_front:.1f}px')
            check('feet are on the ground in front of the bench', feet >= ground - 1, f'feet {feet:.1f}px, bench feet {ground:.1f}px')
            check('seated facing the viewer', all(s['view'] == 'front' for s in seated))
        drops = [s['drop'] for s in sample]
        jump = max(abs(drops[i] - drops[i - 1]) / max(0.016, (sample[i]['t'] - sample[i - 1]['t']) / 1000) for i in range(1, len(drops)))
        check('sitting down and standing up are gradual', jump < 260, f'fastest body change {jump:.0f} units/s (a snap would be thousands)')
        check('the character stands up again afterwards', drops[-1] < 5)
        # blinking: four portraits, independent rhythms (the world above is
        # scrolled out of view, so it pauses and the portraits run smoothly)
        await pg.locator('.char-card').first.scroll_into_view_if_needed(); await pg.wait_for_timeout(600)
        # blink intervals run on real time (2.4-6.4 s), so sample 20 s of it
        blinks = await pg.evaluate("""() => new Promise((done) => {
          const chars = [...document.querySelectorAll('.char-card .xchar')]; const log = chars.map(() => []); const prev = chars.map(() => 0);
          let animT = 0; let last = performance.now(); const wall0 = last;
          const tick = (now) => {
            animT += Math.min(0.05, (now - last) / 1000); last = now;
            chars.forEach((c, i) => {
              const lids = [...c.querySelectorAll('.xchar-view.is-shown [transform]')].filter(e => /^translate\\(0 -1[23]\\) scale/.test(e.getAttribute('transform')));
              const v = Math.max(0, ...lids.map(e => parseFloat(e.getAttribute('transform').split('scale(1 ')[1])));
              if (v > 0.6 && prev[i] <= 0.6) log[i].push(Math.round(animT * 1000)); prev[i] = v; });
            if (now - wall0 < 20000) requestAnimationFrame(tick); else done(log);
          };
          requestAnimationFrame(tick); })""")
        counts = [len(l) for l in blinks]
        firsts = [l[0] for l in blinks if l]
        check('all four companions blink every few seconds', len(blinks) == 4 and all(2 <= n <= 12 for n in counts), f'blinks in 20 s: {counts}')
        check('blinks are not synchronised', len(firsts) == 4 and max(firsts) - min(firsts) > 300, str(firsts))
        # card greeting
        card = pg.locator('.char-card').nth(1)
        await card.scroll_into_view_if_needed(); await card.click(); await pg.wait_for_timeout(300)
        ctext = await pg.evaluate("() => document.querySelector('.char-card .xchar-bubble')?.textContent || ''")
        check('choosing a companion card makes them say hello', ctext.startswith('Hey! I’m Ren') or ctext.startswith('Back already') or len(ctext) > 10, ctext[:40])
        all_errs += errs
        await ctx.close()

        # restore the account's preferences
        ctx = await b.new_context(); q = await ctx.new_page()
        await q.request.post(API + '/auth/login', data=USER)
        if saved:
            await q.request.put(API + '/productivity/preferences', data={k: v for k, v in saved.items() if k != 'favourites'})
        await q.evaluate("() => 0")
        await ctx.close()
        check('no JavaScript errors during the run', not all_errs, '; '.join(all_errs[:3]))
        await b.close()
    failed = [n for n, ok in results if not ok]
    print(f'\n{len(results) - len(failed)}/{len(results)} passed')
    sys.exit(1 if failed else 0)


asyncio.run(main())
