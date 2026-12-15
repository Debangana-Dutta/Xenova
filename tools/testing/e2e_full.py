"""Full-application browser checks at a common laptop viewport (1265x590 at 150 %
scaling, i.e. a 1080p screen at 150 % with browser chrome) against the real
UI, the real API and a real MongoDB test database.

python3 e2e_full.py [base_url] [chrome_path]
Prints PASS/FAIL per check and exits non-zero on any failure.
"""
import asyncio, math, re, sys, time
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
CHROME = sys.argv[2] if len(sys.argv) > 2 else '/usr/bin/google-chrome'
API = BASE.replace(':3000', ':5001') + '/api'
VIEW = {'width': 1265, 'height': 590}
ROUTES = ['/dashboard', '/subjects', '/calendar', '/growth', '/finance', '/focus', '/activities', '/settings']
results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {detail}' if detail else ''), flush=True)


def watch(pg, bucket):
    pg.on('pageerror', lambda e: bucket.append(f'pageerror: {str(e).splitlines()[0]}'))
    # Headless Chrome without a GPU composites in software and must read every
    # WebGL frame back to show it; its GL driver then logs "GPU stall due to
    # ReadPixels". This is a property of the test machine, not an app message.
    pg.on('console', lambda m: bucket.append(f'console {m.type}: {m.text[:140]}') if m.type in ('error', 'warning') and 'GL Driver Message' not in m.text else None)
    pg.on('response', lambda r: bucket.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
    pg.on('requestfailed', lambda r: bucket.append(f'request failed {r.url} {r.failure}') if 'accounts.google' not in r.url else None)


def contrast(a, b):
    def lum(c):
        c = [x / 255 for x in c]; c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    la, lb = lum(a), lum(b); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        email = f'full-{int(time.time())}@test.local'

        # ------------------------------------------------ signed-out pages
        for theme in ('light', 'dark'):
            ctx = await b.new_context(viewport=VIEW, device_scale_factor=1.5)
            await ctx.add_init_script(f"localStorage.setItem('xenova:theme', '{theme}')")
            pg = await ctx.new_page(); bad = []; watch(pg, bad)
            for path in ('/', '/login', '/register'):
                await pg.goto(BASE + path); await pg.wait_for_timeout(1800)
            check(f'signed-out pages ({theme}): no errors, warnings or failed requests', not bad, '; '.join(bad[:3]))
            await pg.goto(BASE + '/'); await pg.wait_for_timeout(1200)
            hdr = await pg.evaluate("() => { const h = document.querySelector('header'); const r = h.getBoundingClientRect(); const logo = h.querySelector('img').getBoundingClientRect(); return {h: r.height, logoW: logo.width, logoH: logo.height}; }")
            check(f'landing header is compact ({theme})', hdr['h'] < 120 and hdr['logoW'] < 110, f"{hdr}")
            await ctx.close()

        # ------------------------------------------------ account
        ctx = await b.new_context(viewport=VIEW, device_scale_factor=1.5)
        pg = await ctx.new_page(); bad = []; watch(pg, bad)
        r = await pg.request.post(API + '/auth/register', data={'name': 'Full Check', 'email': email, 'password': 'secret123'})
        check('register a fresh test account', r.status == 201)

        # ------------------------------------------------ every route, both themes
        for theme in ('light', 'dark'):
            await pg.request.put(API + '/productivity/preferences', data={'theme': theme})
            for path in ROUTES:
                bad.clear()
                await pg.goto(BASE + path); await pg.wait_for_timeout(2200)
                info = await pg.evaluate("""() => ({
                  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                  broken: [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map(i => i.getAttribute('src')),
                  heading: !!document.querySelector('h1, [data-stage]'),
                  dark: document.documentElement.classList.contains('dark') })""")
                ok = not bad and info['overflow'] <= 0 and not info['broken'] and info['heading'] and info['dark'] == (theme == 'dark')
                check(f'{path} ({theme}) renders cleanly', ok, f"errors {bad[:2]} overflow {info['overflow']} broken {info['broken'][:2]} heading {info['heading']} dark {info['dark']}")

        # ------------------------------------------------ sidebar navigation
        await pg.goto(BASE + '/dashboard'); await pg.wait_for_timeout(1500)
        nav_ok = []
        for label, path in (('Subjects', '/subjects'), ('Calendar', '/calendar'), ('My Growth World', '/growth'), ('Finance', '/finance'), ('Focus', '/focus'), ('Activities', '/activities'), ('Dashboard', '/dashboard')):
            await pg.locator('aside a, nav a', has_text=label).first.click(); await pg.wait_for_timeout(900)
            nav_ok.append(pg.url.endswith(path))
        check('sidebar links open every page', all(nav_ok), str(nav_ok))

        # ------------------------------------------------ subjects (dark theme)
        await pg.request.put(API + '/productivity/preferences', data={'theme': 'dark'})
        await pg.goto(BASE + '/subjects'); await pg.wait_for_timeout(1500)
        opts = await pg.evaluate("""() => { const base = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim().split(/\\s+/).map(Number);
            return [...document.querySelectorAll('form select option')].slice(0, 3).map(o => { const cs = getComputedStyle(o);
            const p = (s) => s.match(/\\d+(\\.\\d+)?/g).map(Number); const c = p(cs.color); const bg = p(cs.backgroundColor); const a = bg.length > 3 ? bg[3] : 1;
            return [c.slice(0, 3), bg.slice(0, 3).map((v, i) => v * a + base[i] * (1 - a)), o.textContent]; }); }""")
        worst = min(contrast(c, bg) for c, bg, _ in opts) if opts else 0
        check('dark mode: priority options are readable', worst >= 4.5, f'lowest option contrast {worst:.1f}:1 {[o[2] for o in opts]}')
        await pg.fill('input[placeholder="e.g. Data structures"]', 'Operating systems')
        await pg.select_option('form select', 'high')
        await pg.locator('form input[type=number]').first.fill('10')
        await pg.locator('button', has_text='Add subject').click(); await pg.wait_for_timeout(1200)
        card = pg.locator('.subject-card', has_text='Operating systems')
        check('add a subject', await card.count() == 1 and await card.locator('.prio-high').count() == 1)
        await pg.locator('button[aria-label="Edit Operating systems"]').click(); await pg.wait_for_timeout(400)
        await pg.fill('input[placeholder="e.g. Data structures"]', 'Operating systems II')
        await pg.locator('button', has_text='Save changes').click(); await pg.wait_for_timeout(1200)
        card = pg.locator('.subject-card', has_text='Operating systems II')
        check('edit a subject', await card.count() == 1)
        await card.locator('input[name=topic]').fill('Scheduling'); await card.locator('button', has_text='Add topic').click(); await pg.wait_for_timeout(1000)
        check('add a topic', await card.locator('.topic-row', has_text='Scheduling').count() == 1)
        st = card.locator('.topic-row', has_text='Scheduling').locator('button.status')
        await st.click(); await pg.wait_for_timeout(900); s1 = await st.inner_text()
        await st.click(); await pg.wait_for_timeout(900); s2 = await st.inner_text()
        check('topic status cycles: In progress, Completed', s1 == 'In progress' and s2 == 'Completed', f'{s1} / {s2}')
        await card.locator('input[name=minutes]').fill('30'); await card.locator('button', has_text='Log study').click(); await pg.wait_for_timeout(1300)
        txt = await card.inner_text()
        check('log study time updates the subject', '0.5 / 10 h' in txt, re.sub(r'\s+', ' ', txt)[:120])
        await card.locator('.topic-row', has_text='Scheduling').locator('button[aria-label="Remove Scheduling"]').click(); await pg.wait_for_timeout(900)
        check('remove a topic', await card.locator('.topic-row', has_text='Scheduling').count() == 0)
        await pg.locator('button[aria-label="Delete Operating systems II"]').click(); await pg.wait_for_timeout(500)
        dlg = pg.locator('[role=dialog]')
        check('delete asks for confirmation in a dialog', await dlg.count() == 1)
        await dlg.locator('button', has_text='Delete').click(); await pg.wait_for_timeout(1200)
        check('delete a subject', await pg.locator('.subject-card', has_text='Operating systems II').count() == 0)

        # ------------------------------------------------ activities
        await pg.goto(BASE + '/activities'); await pg.wait_for_timeout(1500)
        await pg.locator('button', has_text='Add activity').first.click(); await pg.wait_for_timeout(600)
        await pg.fill('#act-title', 'Robotics workshop')
        if await pg.locator('#act-date').input_value() == '':
            await pg.fill('#act-date', '2026-12-10')
        await pg.locator('[role=dialog] button[type=submit]').click(); await pg.wait_for_timeout(1500)
        check('add an activity', await pg.get_by_text('Robotics workshop').count() >= 1)
        acts = (await (await pg.request.get(API + '/productivity/activities')).json())
        acts = acts.get('activities', acts)
        check('activity saved to the database', any(a['title'] == 'Robotics workshop' for a in acts))

        # ------------------------------------------------ focus at this viewport
        await pg.request.put(API + '/productivity/preferences', data={'theme': 'light', 'scene': 'study'})
        await pg.goto(BASE + '/focus'); await pg.wait_for_timeout(2500)
        rects = await pg.evaluate("""() => { const g = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
            return { stage: g('[data-stage]'), timer: g('.focus-timer'), dock: g('.focus-dock'), tools: g('.focus-tools'), toolRows: new Set([...document.querySelectorAll('.focus-tools > *')].map(e => Math.round(e.getBoundingClientRect().top))).size }; }""")
        def hit(a, c): return not (a[2] <= c[0] or c[2] <= a[0] or a[3] <= c[1] or c[3] <= a[1])
        check('focus: timer, toolbar and scene dock do not overlap', not hit(rects['timer'], rects['dock']) and not hit(rects['timer'], rects['tools']), str(rects))
        check('focus: timer and dock fit inside the stage', rects['timer'][3] <= rects['stage'][3] and rects['dock'][3] <= rects['stage'][3] + 1)
        check('focus: toolbar fits on one row', rects['toolRows'] == 1, f"{rects['toolRows']} rows")
        names = ['Cozy Study Room', 'Japanese Garden', 'Forest Cabin', 'Mountain Retreat', 'Rainy Window', 'Starry Night', 'Ocean Sanctuary']
        seen = []
        for n in names:
            await pg.locator('.dock-item', has_text=n).click(); await pg.wait_for_timeout(1400)
            lab = await pg.locator('[data-stage]').get_attribute('aria-label')
            await pg.wait_for_timeout(1200)
            # drawn by the WebGL compositor, or (without WebGL) by image layers
            loaded = await pg.evaluate("""() => document.querySelector('[data-stage] .ls-gl.is-ready') ? 1
              : [...document.querySelectorAll('[data-stage] .ls-layer')].filter(i => i.naturalWidth > 0).length""")
            seen.append(n in lab and loaded >= 1)
        check('focus: all 7 environments switch and load their art', all(seen), str(seen))
        digits = lambda: pg.locator('[role=timer] .timer-digits').inner_text()
        await pg.locator('[role=tab]', has_text='Short break').click(); await pg.wait_for_timeout(400); a = await digits()
        await pg.locator('[role=tab]', has_text='Long break').click(); await pg.wait_for_timeout(400); b_ = await digits()
        await pg.locator('[role=tab]', has_text='Focus').click(); await pg.wait_for_timeout(400); c = await digits()
        check('focus: modes set 05:00 / 15:00 / 25:00', (a, b_, c) == ('05:00', '15:00', '25:00'), f'{a} {b_} {c}')
        await pg.locator('button[aria-label="Start timer"]').click(); await pg.wait_for_timeout(2300); t1 = await digits()
        await pg.locator('button[aria-label="Pause timer"]').click(); await pg.wait_for_timeout(300); t2 = await digits(); await pg.wait_for_timeout(1600); t3 = await digits()
        await pg.locator('button[aria-label="Resume timer"]').click(); await pg.wait_for_timeout(2200); t4 = await digits()
        await pg.locator('button[aria-label="Reset timer"]').click(); await pg.wait_for_timeout(600); t5 = await digits()
        check('focus: start counts down, pause holds, resume continues, reset restores', t1 < '25:00' and t2 == t3 and t4 < t3 and t5 == '25:00', f'{t1} {t2} {t3} {t4} {t5}')
        play = pg.locator('.focus-tools button', has_text=re.compile('Play sound|Pause sound'))
        await play.click(); await pg.wait_for_timeout(1200); l1 = await play.inner_text()
        await play.click(); await pg.wait_for_timeout(800); l2 = await play.inner_text()
        check('focus: sound plays and pauses from the toolbar', 'Pause sound' in l1 and 'Play sound' in l2, f'{l1!r} {l2!r}')
        await pg.evaluate("""() => { const r = document.querySelector('.focus-tools input[type=range]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
            set.call(r, '62'); r.dispatchEvent(new Event('input', { bubbles: true })); }""")
        await pg.wait_for_timeout(1500)
        prefs = (await (await pg.request.get(API + '/productivity/preferences')).json())['preferences']
        check('focus: volume change is saved to the account', prefs.get('ambienceVolume') == 62, str(prefs.get('ambienceVolume')))
        mute = pg.locator('.focus-tools button[aria-label="Mute"], .focus-tools button[aria-label="Unmute"]').first
        m1 = await mute.get_attribute('aria-label'); await mute.click(); await pg.wait_for_timeout(500); m2 = await mute.get_attribute('aria-label')
        check('focus: mute toggles', m1 != m2, f'{m1} -> {m2}')

        # ------------------------------------------------ growth: mountain walk is continuous and persists
        await pg.request.put(API + '/productivity/growth', data={'world': 'mountain', 'mountain': {'pos': 0}})
        await pg.goto(BASE + '/growth'); await pg.wait_for_timeout(2500)
        await pg.evaluate("() => document.querySelector('.world-box').scrollIntoView({block: 'center', behavior: 'instant'})"); await pg.wait_for_timeout(300)
        await pg.locator('button[aria-label^="Forest trail"], button[aria-label^="Starting meadow"]').first.wait_for()
        box = await pg.locator('.world-box').bounding_box()
        await pg.mouse.click(box['x'] + box['width'] * 0.43, box['y'] + box['height'] * 0.84)
        samples = []
        for _ in range(40):
            await pg.wait_for_timeout(120)
            samples.append(await pg.evaluate("() => { const c = document.querySelector('.world-box .xchar'); return [performance.now(), parseFloat(c.style.left), parseFloat(c.style.top)]; }"))
        speeds = [math.hypot((q[1] - p_[1]) * box['width'] / 100, (q[2] - p_[2]) * box['height'] / 100) / (q[0] - p_[0]) * 1000 for p_, q in zip(samples, samples[1:])]
        moving = [i for i, s in enumerate(speeds) if s > 2]
        gaps = [s for s in speeds[moving[0]:moving[-1]] if s < 2] if moving else ['never moved']
        check('mountain: the walk along the trail is continuous (no stop at bends)', moving and not gaps, f'{len(moving)} moving samples, {len(gaps)} stopped mid-walk')
        # wait until the walk has really finished (it saves on arrival); slow
        # test machines take longer than a fixed delay
        end, still_for = None, 0
        for _ in range(120):
            await pg.wait_for_timeout(250)
            now = await pg.evaluate("() => { const c = document.querySelector('.world-box .xchar'); return [parseFloat(c.style.left), parseFloat(c.style.top)]; }")
            still_for = still_for + 1 if now == end else 0
            end = now
            if still_for >= 6: break
        await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_timeout(2500)
        back = await pg.evaluate("() => { const c = document.querySelector('.world-box .xchar'); return [parseFloat(c.style.left), parseFloat(c.style.top)]; }")
        check('mountain: position persists after reload', abs(end[0] - back[0]) < 1.5 and abs(end[1] - back[1]) < 1.5, f'{end} -> {back}')

        # ------------------------------------------------ leaks after repeated navigation
        cdp = await ctx.new_cdp_session(pg)
        async def counters():
            await cdp.send('HeapProfiler.collectGarbage'); await pg.wait_for_timeout(400)
            d = await cdp.send('Memory.getDOMCounters')
            m = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
            return d['nodes'], d['jsEventListeners'], m['JSHeapUsedSize'] / 1e6
        await cdp.send('Performance.enable')
        async def cycle():
            for path in ('/dashboard', '/growth', '/focus', '/subjects', '/calendar', '/finance'):
                await pg.locator('aside a, nav a', has_text={'/dashboard': 'Dashboard', '/growth': 'My Growth World', '/focus': 'Focus', '/subjects': 'Subjects', '/calendar': 'Calendar', '/finance': 'Finance'}[path]).first.click()
                await pg.wait_for_timeout(700)
        await cycle(); c1 = await counters()
        for _ in range(4): await cycle()
        c2 = await counters()
        check('no leak after 5 navigation cycles (DOM nodes, listeners, JS heap)', c2[0] < c1[0] * 1.25 + 300 and c2[1] < c1[1] * 1.25 + 30 and c2[2] < c1[2] * 1.35 + 5,
              f'nodes {c1[0]}->{c2[0]}, listeners {c1[1]}->{c2[1]}, heap {c1[2]:.0f}->{c2[2]:.0f} MB')
        check('no runtime errors, warnings or failed requests during the interactive checks', not bad, '; '.join(bad[:4]))
        await b.close()

    failed = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(failed)} passed, {len(failed)} failed')
    sys.exit(1 if failed else 0)

asyncio.run(main())
