#!/usr/bin/env python3
"""Free Street, end to end, in a real (headless) browser against a running copy of the site.
  <playwright python> scripts/street_e2e.py http://127.0.0.1:8788 [--shots DIR] [--lab-pass TOKEN] [--gl]
The address must answer as wyattworldwide.com does: every request to it carries `x-ww-preview: 1` (the worker's own switch).
Walks the owner's path as a phone: the portal runs and reacts, the door opens the start page in place, written-out
addresses are links, no step links to the page it is on, the next step opens the first free guide, then the next district.
Then the same with reduced motion, with the keyboard only, with no script, and (with --lab-pass) a paid district's
lesson list. Exit 1 on any miss."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

EXE = os.environ.get('CHROME', '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell')
args = sys.argv[1:]
def opt(name):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return ''
SHOTS, LAB = opt('--shots'), opt('--lab-pass')
GL = '--gl' in args   # walk it on the WebGL renderer (software GL in the headless browser); default is the plain canvas
if GL: args.remove('--gl')
WAIT = 40000 if GL else 8000   # software GL is slow: give page changes longer there
if GL:   # ... and it shows only a few frames a second, so every fixed pause is six times longer there
    from playwright.async_api import Page
    _pause = Page.wait_for_timeout
    async def _slow(self, ms): await _pause(self, ms * 6)
    Page.wait_for_timeout = _slow
BASE = args[0].rstrip('/')
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: bad.append(what)

STATE = "(() => { const p = document.getElementById('portal'); return p && p.portal ? { ...p.portal._state(), room: p.portal.room, step: p.portal.step } : null; })()"
async def shot(pg, name):
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, name + '.png'))
async def ready(pg):
    await pg.wait_for_function("document.getElementById('portal') && document.getElementById('portal').portal && document.getElementById('portal').portal._state().cols", timeout=15000)
async def spot(pg, wx, wy):
    """page x, y of a place in the street layer"""
    return await pg.evaluate("""([wx, wy]) => { const p = document.getElementById('portal'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect();
      const u = r.width / (s.cols / s.rows); return [r.left + r.width / 2 + (wx - s.cam) * u, r.top + wy * u]; }""", [wx, wy])
async def steps(pg):
    return await pg.evaluate("[...document.querySelectorAll('.step')].map(a => ({ step: a.dataset.step, href: a.getAttribute('href'), cur: a.getAttribute('aria-current'), next: a.classList.contains('is-next'), done: a.classList.contains('is-done') }))")
async def self_links(pg):
    """links on the page that lead to the address the visitor is on"""
    return await pg.evaluate("""() => { const here = location.pathname + location.search; return [...document.querySelectorAll('main a[href]')].filter(a => { const u = new URL(a.href, location.href); return u.origin === location.origin && u.pathname + u.search === here && !u.hash; }).map(a => a.outerHTML.slice(0, 120)); }""")
async def bare_urls(pg, sel):
    """written-out addresses in the lesson that are not links"""
    return await pg.evaluate("""sel => { const out = [], root = document.querySelector(sel), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) { if (n.parentElement.closest('a, pre, code')) continue; const m = n.textContent.match(/https?:\\/\\/\\S+|(?:wyattworldwide|teroir)\\.com\\S*/g); if (m) out.push(...m); } return out; }""", sel)

async def main():
    async with async_playwright() as pw:
        flags = ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']
        if GL: flags += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
        b = await pw.chromium.launch(executable_path=EXE, args=flags, env={k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')})   # with a display set, ANGLE tries X11 and WebGL is off
        async def ww(ctx):   # only our own address gets the switch (a font host refuses the extra header)
            if GL: await ctx.add_init_script("window.__dots = 'gl'")
            async def add(route): await route.continue_(headers={**route.request.headers, 'x-ww-preview': '1'})
            await ctx.route(lambda u: u.startswith(BASE), add)
            return ctx
        phone = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent='Mozilla/5.0 (Linux; Android 14) teroir-street-e2e/1 Mobile')

        # ---- 1. a phone, motion on
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)   # a skipped page fade is reported as an error by this browser when the test jumps pages; it is not a script fault
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
        await pg.goto(BASE + '/d/free-street', wait_until='load'); await ready(pg); await pg.wait_for_timeout(900)
        s = await pg.evaluate(STATE)
        ok(s and s['running'] and s['room'] == 'street' and s['step'] == 0, f'the portal runs: {s}')
        if GL: ok(s['backend'] == 'gl', f"it is drawn by WebGL ({s['backend']})")
        ok(not await pg.evaluate("document.querySelector('.portal canvas').hidden"), 'the canvas is showing')
        st = await steps(pg)
        ok([x['next'] for x in st] == [True, False, False] and st[0]['href'] == '?l=start-here', f'step 1 is the next step: {st}')
        ok(st[1]['href'] == '/free?src=street#read=repeat-task' and st[2]['href'] == '/d/the-lab', 'step 2 opens the first free guide, step 3 is the next district')
        ok(await self_links(pg) == [], 'no link on the street leads to the page itself')
        ok(await pg.evaluate("document.querySelector('.portal-snd').getAttribute('aria-pressed')") == 'false' and not s['sound'], 'sound is off until asked for')
        await shot(pg, '01-street-phone')
        # touch: a tap on open sky leaves a star; a tap on a window switches its light
        x, y = await spot(pg, -0.3, 0.1); await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(250)
        s2 = await pg.evaluate(STATE); ok(s2['stars'] == 1, 'a tap on the sky leaves a mark (a star)')
        await shot(pg, '02-tap-ripple')
        before = s2['lightsOn']; x, y = await spot(pg, 0.111, 0.515); await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(500)
        s3 = await pg.evaluate(STATE); ok(s3['lightsOn'] != before, f"a tap on a window switches its light ({before} -> {s3['lightsOn']})")
        # drag: the street moves with the finger
        x, y = await spot(pg, 0.1, 0.3)
        cdp = await ctx.new_cdp_session(pg)
        async def touch(kind, px, py): await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if kind == 'touchEnd' else [{'x': px, 'y': py}]})
        await touch('touchStart', x + 120, y)
        for k in range(1, 9): await touch('touchMove', x + 120 - 18 * k, y); await pg.wait_for_timeout(16)
        await touch('touchEnd', 0, 0); await pg.wait_for_timeout(400)
        s4 = await pg.evaluate(STATE); ok(s4['cam'] > 0.05, f"a finger drag walks along the street (camera {s4['cam']:.2f})")
        await shot(pg, '03-dragged')
        # sound: one button turns it on
        await pg.click('.portal-snd'); ok((await pg.evaluate(STATE))['sound'] is True, 'the speaker button turns sound on')
        await pg.click('.portal-snd'); ok((await pg.evaluate(STATE))['sound'] is False, 'and off again')
        # the door: a tap pulls you in and the start page opens in place
        await pg.evaluate("window.__same = 1; document.getElementById('portal').portal.look('door')"); await pg.wait_for_timeout(900)
        x, y = await spot(pg, 0, 0.71); await pg.touchscreen.tap(x, y)
        if GL:   # software GL draws a few frames a second: wait for the zoom instead of trusting a clock
            try: await pg.wait_for_function("document.getElementById('portal').portal._state().Z > 1.05", polling=30, timeout=WAIT)
            except Exception: pass
        else: await pg.wait_for_timeout(450)
        z = await pg.evaluate(STATE); ok(z['Z'] > 1.05, f"the door pulls you in (zoom {z['Z']:.2f})"); await shot(pg, '04-zoom')
        await pg.wait_for_selector('.d-read:not([hidden])', timeout=WAIT); await pg.wait_for_timeout(900)
        ok(await pg.evaluate('window.__same') == 1 and '?l=start-here' in pg.url, f'the start page opened in place, no reload ({pg.url})')
        ok((await pg.evaluate(STATE))['room'] == 'inside', 'the portal is now the room inside')
        ok('start here' in (await pg.inner_text('.d-read .d-title')).lower(), 'the start page has its title')
        links = await pg.evaluate("[...document.querySelectorAll('.d-read .post-body a')].map(a => [a.getAttribute('href'), a.target, a.textContent])")
        ok(len(links) == 2 and links[0][0] == '/free' and links[0][1] == '' and links[1][0].startswith('https://teroir.com/') and links[1][1] == '_blank', f'the written-out addresses are links: {links}')
        ok(await bare_urls(pg, '.d-read .post-body') == [], 'no address is left as plain text')
        st = await steps(pg); ok(st[0]['href'] is None and st[0]['cur'] == 'step', f"step 1 is where you are, not a link ({st[0]})")
        ok(await self_links(pg) == [], 'no link on the start page leads back to it')
        await shot(pg, '05-inside')
        nx = await pg.evaluate("[...document.querySelectorAll('.d-next a')].map(a => [a.getAttribute('href'), a.textContent.trim(), a.className])")
        ok(len(nx) == 2 and nx[0][0] == '/free?src=street#read=repeat-task' and 'is-next' in nx[0][2] and nx[1][0] == '/d/the-lab', f'after the page: first guide, then the next district: {nx}')
        await pg.evaluate("document.querySelector('.d-next').scrollIntoView({ block: 'center' })"); await pg.wait_for_timeout(500)
        st = await steps(pg); ok(st[0]['done'] and st[1]['next'], 'read to the end: step 1 is done and step 2 lights up')
        await shot(pg, '06-next-steps')
        # back out to the street: the trail now leads to the guide shop
        await pg.evaluate("scrollTo(0, 0)"); await pg.click('.d-back'); await pg.wait_for_timeout(1200)
        s5 = await pg.evaluate(STATE); ok(s5['room'] == 'street' and s5['step'] == 1 and '?l=' not in pg.url and await pg.evaluate('window.__same') == 1, f'back on the street, next step is the guide: {s5}')
        ok(await self_links(pg) == [], 'still no self-link')
        await shot(pg, '07-street-step2')
        # the way out stepped back in history: the browser's forward button reopens the page, its back button leaves it again
        # (and back from the street never reopens the lesson you just left)
        await pg.go_forward(); await pg.wait_for_selector('.d-read:not([hidden])'); ok('?l=start-here' in pg.url, 'the forward button reopens the start page')
        await pg.go_back(); await pg.wait_for_timeout(600); ok(await pg.evaluate("document.querySelector('.d-read').hidden") and '?l=' not in pg.url and await pg.evaluate('window.__same') == 1, 'and back returns to the street, same page, no reload')
        # step 2: the first free guide, opened
        await pg.click('.step[data-step=guide]')
        await pg.wait_for_url('**/free?src=street#read=repeat-task', timeout=WAIT)
        await pg.wait_for_selector('#gr:not([hidden])', timeout=10000)
        ok(len(await pg.inner_text('#gr-body')) > 400, f"the first free guide is open to read ({await pg.inner_text('#gr-h')})")
        await shot(pg, '08-first-guide')
        await pg.go_back(); await ready(pg); await pg.wait_for_timeout(800)
        st = await steps(pg); s6 = await pg.evaluate(STATE)
        ok(st[0]['done'] and st[1]['done'] and st[2]['next'] and s6['white'] < 0.05, f'back from the guide: the street again, step 3 (the next district) is next')
        await shot(pg, '09-street-step3')
        await pg.click('.step[data-step=lab]'); await pg.wait_for_url('**/d/the-lab', timeout=WAIT)
        ok(True, 'step 3 leads to The Lab')
        ok(errs == [], f'no script errors ({errs[:3]})')
        # a link straight to the start page opens it, inside
        await pg.goto(BASE + '/d/free-street?l=start-here', wait_until='load'); await pg.wait_for_selector('.d-read:not([hidden])'); await ready(pg)
        ok((await pg.evaluate(STATE))['room'] == 'inside' and await self_links(pg) == [], 'a link straight to the start page opens it inside, with no self-link')
        await ctx.close()

        # ---- 2. reduced motion: a still scene and simple links
        ctx = await ww(await b.new_context(**phone, reduced_motion='reduce')); pg = await ctx.new_page()
        await pg.goto(BASE + '/d/free-street', wait_until='load'); await ready(pg); await pg.wait_for_timeout(500)
        s = await pg.evaluate(STATE); ok(s['running'] is False and s['Z'] == 1, f'reduced motion: nothing runs ({s})')
        await shot(pg, '10-reduced-motion')
        await pg.click('.step[data-step=door]'); await pg.wait_for_selector('.d-read:not([hidden])', timeout=6000)
        ok('?l=start-here' in pg.url, 'reduced motion: step 1 opens the start page at once')
        await ctx.close()

        # ---- 3. keyboard only, on a desktop
        ctx = await ww(await b.new_context(viewport={'width': 1280, 'height': 800})); pg = await ctx.new_page()
        await pg.goto(BASE + '/d/free-street', wait_until='load'); await ready(pg); await pg.wait_for_timeout(900)
        await shot(pg, '11-street-desktop')
        seen = []
        for _ in range(12):
            await pg.keyboard.press('Tab')
            seen.append(await pg.evaluate("(() => { const a = document.activeElement; return a.dataset.step || a.className || a.textContent.trim().slice(0, 20); })()"))
            if seen[-1] == 'door': break
        ok(seen[-1] == 'door', f'the keyboard reaches step 1 ({seen})')
        await pg.keyboard.press('Enter'); await pg.wait_for_selector('.d-read:not([hidden])', timeout=WAIT); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("document.activeElement.classList.contains('d-title')"), 'Enter opens the start page and focus lands on its title')
        await shot(pg, '12-inside-desktop')
        order = []
        for _ in range(14):
            await pg.keyboard.press('Tab'); order.append(await pg.evaluate("(() => { const a = document.activeElement; return (a.getAttribute('href') || a.className || '').slice(0, 44); })()"))
        ok('/free?src=street#read=repeat-task' in order and '/d/the-lab' in order, f'the keyboard reaches both next steps ({order})')
        await pg.mouse.move(400, 300); await pg.wait_for_timeout(200)
        await ctx.close()

        # ---- 4. no script: the still image and plain links
        ctx = await ww(await b.new_context(**phone, java_script_enabled=False)); pg = await ctx.new_page()
        await pg.goto(BASE + '/d/free-street', wait_until='load')
        hrefs = await pg.eval_on_selector_all('main a', "els => els.filter(a => a.offsetParent).map(a => a.getAttribute('href'))")
        ok(hrefs == ['/g/repeat-task', '/free?src=street', '/d/the-lab'], f'no script: plain links that work without it ({hrefs})')
        bg = await pg.eval_on_selector('.portal-screen', "e => getComputedStyle(e).backgroundImage")
        ok('free-street-tall.jpg' in bg, 'no script: the still image is the scene')
        r = await pg.goto(BASE + '/g/repeat-task'); ok(r.status == 200, 'no script: the first guide page answers without script')
        await pg.goto(BASE + '/d/free-street'); await shot(pg, '13-no-script')
        r = await ctx.request.get(BASE + '/ww/portal/free-street-tall.jpg'); r2 = await ctx.request.get(BASE + '/ww/portal/free-street-wide.jpg')
        ok(r.status == 200 and r2.status == 200, 'both still images are served')
        await ctx.close()

        # ---- 5. a paid district's lessons (needs a pass): in place, no row that links to itself, a next step at the end
        if LAB:
            ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page()
            await pg.goto(BASE + '/d/the-lab?k=' + LAB, wait_until='load'); await pg.wait_for_selector('.d-reads a', timeout=WAIT)
            await pg.evaluate('window.__same = 1'); n = await pg.eval_on_selector_all('.d-reads a', 'els => els.length')
            await pg.click('.d-reads a'); await pg.wait_for_selector('.d-read:not([hidden])'); await pg.wait_for_timeout(300)
            ok(await pg.evaluate('window.__same') == 1 and '?l=' in pg.url, 'The Lab: a lesson opens in place')
            slug1 = pg.url.split('?l=')[1].split('&')[0]
            ok(await self_links(pg) == [] and await pg.eval_on_selector_all('.d-reads a', 'els => els.length') == n - 1 and await pg.eval_on_selector_all('.d-reads [aria-current]', 'els => els.length') == 1, 'The Lab: the open lesson is marked, not linked')
            ok(await bare_urls(pg, '.d-read .post-body') == [], 'The Lab: no address left as plain text')
            t1 = await pg.inner_text('.d-read h1'); nx = await pg.inner_text('.d-next a'); await pg.click('.d-next a'); await pg.wait_for_timeout(700)
            t2 = await pg.inner_text('.d-read h1'); ok(t1 != t2 and t2.lower() in nx.lower(), f'The Lab: the next button opens the next lesson ("{t1}" -> "{t2}")')
            await shot(pg, '14-lab-lesson')
            await pg.click('.d-back'); await pg.wait_for_timeout(300)
            ok(await pg.evaluate("document.querySelector('.d-read').hidden") and '?l=' not in pg.url and await pg.eval_on_selector_all('.d-reads a', 'els => els.length') == n, 'The Lab: back shows every lesson again')
            await pg.go_back(); await pg.wait_for_timeout(500)
            ok('/d/the-lab' not in pg.url or await pg.evaluate("document.querySelector('.d-read').hidden"), 'The Lab: the browser back button does not reopen a lesson you left')
            # arriving by a link straight to a lesson (no list behind you): the way out still shows the list on the first press
            await pg.goto(BASE + '/d/the-lab?l=' + slug1 + '&k=' + LAB, wait_until='load'); await pg.wait_for_selector('.d-read:not([hidden])', timeout=WAIT)
            await pg.click('.d-next a'); await pg.wait_for_timeout(700); await pg.click('.d-back'); await pg.wait_for_timeout(400)
            ok(await pg.evaluate("document.querySelector('.d-read').hidden") and '?l=' not in pg.url and await pg.eval_on_selector_all('.d-reads a', 'els => els.length') == n, 'The Lab: from a direct lesson link, back shows the list on the first press')
            await ctx.close()
        await b.close()
    print(f'\n{len(bad)} miss(es)' if bad else '\nall good')
    return 1 if bad else 0

sys.exit(asyncio.run(main()))
