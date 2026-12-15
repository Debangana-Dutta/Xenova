"""Browser end-to-end checks for Xenova (real UI, real API, real MongoDB test database).

python3 e2e_browser.py [base_url] [chrome_path]
Prints PASS/FAIL per check and exits non-zero on any failure.
"""
import asyncio, sys, time, re
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
CHROME = sys.argv[2] if len(sys.argv) > 2 else '/usr/bin/google-chrome'
results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('PASS ' if ok else 'FAIL ') + name + (f' — {detail}' if detail else ''), flush=True)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        pg = await ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(f'pageerror {e}'))
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' and '401' not in m.text and 'Unauthorized' not in m.text else None)
        email = f'e2e-{int(time.time())}@test.local'

        # ---------------------------------------------------------- auth
        await pg.goto(f'{BASE}/dashboard'); await pg.wait_for_url(re.compile('/login'), timeout=8000)
        check('protected route redirects to login when signed out', '/login' in pg.url)
        await pg.goto(f'{BASE}/register'); await pg.wait_for_timeout(800)
        await pg.click('button[type=submit]'); await pg.wait_for_timeout(400)
        check('register form shows validation errors', await pg.locator('[aria-invalid=true]').count() > 0)
        await pg.fill('#name', 'E2E Student'); await pg.fill('#email', email)
        await pg.fill('#password', 'secret123')
        if await pg.locator('#confirmPassword').count(): await pg.fill('#confirmPassword', 'secret123')
        await pg.click('button[type=submit]')
        await pg.wait_for_url(re.compile('/dashboard'), timeout=10000)
        check('register creates the account and opens the dashboard', '/dashboard' in pg.url)
        await pg.wait_for_timeout(1500)
        check('dashboard greets the user', await pg.get_by_text('E2E').count() > 0)
        await pg.reload(); await pg.wait_for_timeout(1500)
        check('session persists across reload', '/dashboard' in pg.url)
        await pg.locator('aside').get_by_role('button', name='Open account menu').click(); await pg.wait_for_timeout(300)
        await pg.get_by_role('menuitem', name='Log out').first.click()
        await pg.wait_for_url(re.compile('/login'), timeout=8000)
        check('logout returns to login', '/login' in pg.url)
        await pg.fill('#email', email); await pg.fill('#password', 'wrong-pass'); await pg.click('button[type=submit]'); await pg.wait_for_timeout(1200)
        check('wrong password shows an error', await pg.locator('[role=alert]').count() > 0)
        await pg.fill('#password', 'secret123'); await pg.click('button[type=submit]')
        await pg.wait_for_url(re.compile('/dashboard'), timeout=8000)
        check('login works', '/dashboard' in pg.url)

        # ---------------------------------------------------------- focus timer + scenes
        await pg.goto(f'{BASE}/focus'); await pg.wait_for_timeout(2500)
        stage = pg.locator('.focus-stage')
        sb = await stage.bounding_box()
        check('focus stage fills the viewport height', sb and sb['height'] >= 880, f"{sb and int(sb['height'])}px of 900")
        names = await pg.locator('.dock-item span').all_inner_texts()
        check('seven focus environments offered', len(names) == 7, ', '.join(names))
        for i, n in enumerate(names):
            await pg.locator('.dock-item').nth(i).click(); await pg.wait_for_timeout(1600)
            # the scene is drawn either by the WebGL compositor (one canvas) or,
            # without WebGL, by the stacked image layers
            await pg.wait_for_timeout(1200)
            loaded = await pg.evaluate("""() => { const sc = document.querySelector('.focus-scene');
              if (sc?.dataset.living === 'gl') return [Boolean(sc.querySelector('.ls-gl.is-ready'))];
              return [...document.querySelectorAll('.focus-scene .ls-layer')].map(i => i.complete && i.naturalWidth > 0); }""")
            title = await pg.locator('.focus-title span').first.inner_text()
            check(f'scene "{n}" renders', loaded and all(loaded) and title == n, f'{len(loaded)} layer(s) or compositor')
        overflow = await pg.evaluate('() => document.documentElement.scrollWidth - document.documentElement.clientWidth')
        check('no horizontal overflow on focus page', overflow <= 0, f'{overflow}px')
        await pg.locator('.dock-item').nth(0).click(); await pg.wait_for_timeout(800)
        await pg.get_by_role('button', name='Enter fullscreen').click(); await pg.wait_for_timeout(800)
        full = await pg.evaluate("() => document.fullscreenElement && document.fullscreenElement.classList.contains('focus-stage')")
        check('fullscreen opens the focus stage', full)
        if full:
            await pg.get_by_role('button', name='Exit fullscreen').click(); await pg.wait_for_timeout(600)
            check('exit fullscreen button works', not await pg.evaluate('() => Boolean(document.fullscreenElement)'))
        # timer: 1 minute
        await pg.locator('.focus-timer input[type=number]').fill('1'); await pg.wait_for_timeout(300)
        t0 = await pg.locator('[role=timer] span.font-mono').inner_text()
        check('timer length can be set', t0 == '01:00', t0)
        await pg.get_by_role('button', name='Start timer').click(); await pg.wait_for_timeout(3200)
        t1 = await pg.locator('[role=timer] span.font-mono').inner_text()
        check('timer counts down after start', t1 < '01:00', t1)
        await pg.get_by_role('button', name='Pause timer').click(); await pg.wait_for_timeout(2500)
        t2 = await pg.locator('[role=timer] span.font-mono').inner_text(); await pg.wait_for_timeout(1500)
        t3 = await pg.locator('[role=timer] span.font-mono').inner_text()
        check('pause holds the time', t2 == t3, f'{t2} / {t3}')
        await pg.get_by_role('button', name='Resume timer').click()
        await pg.wait_for_timeout(2200)
        check('resume continues the countdown', await pg.locator('[role=timer] span.font-mono').inner_text() < t3)
        await pg.wait_for_timeout(int((60 - 3 + 2) * 1000))
        await pg.wait_for_timeout(4000)
        hist = await pg.locator('#focus-stats li').all_inner_texts()
        verified = any('Focus session' in h and 'not verified' not in h for h in hist)
        check('completed 1-minute session is saved and verified by the server', verified, hist[0][:60] if hist else 'none')
        mode_now = await pg.locator('[role=timer] span.text-xs').inner_text()
        check('timer moves to a break after a focus session', 'break' in mode_now.lower(), mode_now)
        await pg.get_by_role('button', name='Start timer').click(); await pg.wait_for_timeout(1500)
        await pg.get_by_role('button', name='Reset timer').click(); await pg.wait_for_timeout(500)
        check('reset restores the full length', (await pg.locator('[role=timer] span.font-mono').inner_text()) in ('05:00', '15:00'))
        # sound: off until enabled; play then pause
        pill = await pg.locator('.sound-pill').inner_text()
        check('sound is off by default', 'Sound off' in pill, pill)
        await pg.get_by_role('button', name='Play sound').click(); await pg.wait_for_timeout(2500)
        pill = await pg.locator('.sound-pill').inner_text()
        check('ambience plays after the user presses play', 'Playing' in pill, pill)
        await pg.get_by_role('button', name='Pause sound').click(); await pg.wait_for_timeout(800)
        check('ambience pauses', 'Playing' not in await pg.locator('.sound-pill').inner_text())

        # ---------------------------------------------------------- growth (uses the fresh account: 1 verified day)
        await pg.goto(f'{BASE}/growth'); await pg.wait_for_timeout(2500)
        g = await (await pg.request.get(BASE.replace('3000', '5001') + '/api/productivity/growth?tz=UTC')).json()
        check('real session earned the first study achievement', bool(g['earned'].get('days-1')))
        check('only the four characters are offered', await pg.locator('.char-card').count() == 4)
        await pg.locator('.char-card', has_text='Aiko').click(); await pg.wait_for_timeout(1500)
        g = await (await pg.request.get(BASE.replace('3000', '5001') + '/api/productivity/growth?tz=UTC')).json()
        check('character selection saves', g['character'] == 'aiko')

        # ---------------------------------------------------------- calendar
        await pg.goto(f'{BASE}/calendar'); await pg.wait_for_timeout(2000)
        month0 = await pg.locator('h2.font-display').first.inner_text()
        await pg.get_by_role('button', name='Next').click(); await pg.wait_for_timeout(500)
        month1 = await pg.locator('h2.font-display').first.inner_text()
        await pg.get_by_role('button', name='Previous').click(); await pg.wait_for_timeout(500)
        check('month navigation', month0 != month1, f'{month0} -> {month1}')
        form = pg.locator('form')
        await form.locator('input').nth(0).fill('E2E revision'); await pg.get_by_role('button', name='Add study block').click(); await pg.wait_for_timeout(1500)
        check('add study block', await pg.get_by_text('E2E revision').count() > 0)
        await pg.get_by_role('button', name='Edit or reschedule').first.click(); await pg.wait_for_timeout(300)
        await form.locator('input[type=time]').fill('07:45'); await pg.get_by_role('button', name='Save changes').click(); await pg.wait_for_timeout(1500)
        check('edit and reschedule', await pg.get_by_text('07:45 E2E revision').count() > 0)
        await pg.get_by_role('button', name='Mark done').first.click(); await pg.wait_for_timeout(1200)
        check('mark completed', await pg.get_by_role('button', name='Mark not done').count() > 0)
        pg.once('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.get_by_role('button', name='Delete').first.click(); await pg.wait_for_timeout(1500)
        check('delete study block', await pg.get_by_text('E2E revision').count() == 0)
        await pg.reload(); await pg.wait_for_timeout(1500)
        check('calendar state persisted after reload', await pg.get_by_text('E2E revision').count() == 0)

        # ---------------------------------------------------------- finance
        await pg.goto(f'{BASE}/finance'); await pg.wait_for_timeout(2000)
        await pg.get_by_role('button', name='Add transaction').first.click(); await pg.wait_for_timeout(500)
        await pg.get_by_role('radio', name='Income').click()
        await pg.fill('#tx-title', 'E2E stipend'); await pg.fill('#tx-amount', '2500')
        await pg.locator('form button[type=submit]').click(); await pg.wait_for_timeout(1500)
        await pg.get_by_role('button', name='Add transaction').first.click(); await pg.wait_for_timeout(500)
        await pg.fill('#tx-title', 'E2E groceries'); await pg.fill('#tx-amount', '640')
        await pg.locator('form button[type=submit]').click(); await pg.wait_for_timeout(1500)
        check('add income and expense', await pg.get_by_text('E2E stipend').count() > 0 and await pg.get_by_text('E2E groceries').count() > 0)
        s = await (await pg.request.get(BASE.replace('3000', '5001') + '/api/finance/summary')).json()
        check('income and expense totals are correct', s['totalIncome'] == 2500 and s['totalExpenses'] == 640 and s['balance'] == 1860, f"{s['totalIncome']} / {s['totalExpenses']} / {s['balance']}")
        await pg.get_by_role('button', name='Edit E2E groceries').first.click(); await pg.wait_for_timeout(500)
        await pg.fill('#tx-amount', '700'); await pg.locator('form button[type=submit]').click(); await pg.wait_for_timeout(1500)
        s = await (await pg.request.get(BASE.replace('3000', '5001') + '/api/finance/summary')).json()
        check('edit transaction updates totals', s['totalExpenses'] == 700)
        await pg.fill('input[aria-label="Search transactions"]', 'stipend'); await pg.wait_for_timeout(1200)
        check('search filter', await pg.get_by_text('E2E groceries').count() == 0 and await pg.get_by_text('E2E stipend').count() > 0)
        await pg.fill('input[aria-label="Search transactions"]', ''); await pg.wait_for_timeout(1000)
        await pg.get_by_role('button', name='Delete E2E groceries').first.click(); await pg.wait_for_timeout(400)
        await pg.get_by_role('button', name='Delete', exact=True).last.click(); await pg.wait_for_timeout(1500)
        s = await (await pg.request.get(BASE.replace('3000', '5001') + '/api/finance/summary')).json()
        check('delete transaction', s['totalExpenses'] == 0 and await pg.get_by_text('E2E groceries').count() == 0)

        # ---------------------------------------------------------- settings + theme
        await pg.goto(f'{BASE}/settings'); await pg.wait_for_timeout(2000)
        await pg.get_by_role('radio', name='Light').click() if await pg.get_by_role('radio', name='Light').count() else await pg.get_by_text('Light', exact=True).first.click()
        await pg.wait_for_timeout(1000)
        light = not await pg.evaluate("() => document.documentElement.classList.contains('dark')")
        await pg.locator('input[aria-label="Scene motion"]').uncheck(); await pg.wait_for_timeout(1500)
        await pg.reload(); await pg.wait_for_timeout(2500)
        check('light mode applies and persists', light and not await pg.evaluate("() => document.documentElement.classList.contains('dark')"))
        check('scene motion off persists', not await pg.locator('input[aria-label="Scene motion"]').is_checked())
        still = await pg.evaluate("() => document.querySelector('.living-scene')?.dataset.still")
        check('paused motion freezes the living background', still == 'true')
        await pg.locator('input[aria-label="Scene motion"]').check(); await pg.wait_for_timeout(1200)
        await pg.get_by_role('radio', name='Dark').click(); await pg.wait_for_timeout(1200)
        check('dark mode applies', await pg.evaluate("() => document.documentElement.classList.contains('dark')"))

        relevant = [e for e in errors if 'favicon' not in e and 'net::ERR' not in e]
        check('no JavaScript errors during the run', not relevant, '; '.join(relevant[:3]))
        await b.close()
    failed = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(failed)} passed, {len(failed)} failed')
    sys.exit(1 if failed else 0)

asyncio.run(main())
