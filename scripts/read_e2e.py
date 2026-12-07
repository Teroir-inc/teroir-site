#!/usr/bin/env python3
"""The reading pages (ww/read.css: the log, a post, the guide reader, a locked guide, the W 404, a dead download link,
unsubscribe, a confirm link that does not work), end to end in a real (headless) browser.
  <playwright python> scripts/read_e2e.py https://www.wyattworldwide.com [--shots DIR] [--engine webkit]
Every request carries `x-ww-preview: 1`. As a phone: each page answers with its own status, in the one look (night page,
cream sheet, the title in dot letters, the band of dots), with no script of ours (Cloudflare adds its own visit counter) and nothing else asked of another site, nothing wider
than the screen, body text a comfortable size, the ways out big enough for a finger; a real finger drag scrolls it
(Chromium only: headless WebKit does not turn a touch into a page scroll, so that is NOT tested there); the
mark goes to the hub and "back" returns to the same line; forward goes on again; a post opens from the log and "back"
is the log. Then reduced motion (nothing moves) and a desktop. Exit 1 on any miss."""
import asyncio, io, os, sys
import ww_engine as E   # first: it sets up the engine before Playwright starts
from playwright.async_api import async_playwright
from PIL import Image

args = sys.argv[1:]
SHOTS = ''
if '--shots' in args: i = args.index('--shots'); SHOTS = args[i + 1]; del args[i:i + 2]
BASE = args[0].rstrip('/'); ORIGIN = '/'.join(BASE.split('/')[:3]); WAIT = 12000
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what, flush=True)
    if not cond: bad.append(what)
LOOK = r"""(async () => { await document.fonts.ready; const h = document.querySelector('h1'), m = document.querySelector('main'), p = [...document.querySelectorAll('main p, main li')].sort((a, b) => b.textContent.length - a.textContent.length)[0], band = document.querySelector('.band'), cs = e => getComputedStyle(e);
  const ways = [...document.querySelectorAll('header .bar a, header nav a')].filter(a => a.getClientRects().length).map(a => { const r = a.getBoundingClientRect(); return [a.textContent.trim(), Math.round(r.width), Math.round(r.height)]; });
  const over = [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && !e.closest('pre, .tpl, table, [style*=overflow]') && cs(e).position !== 'absolute'; }).slice(0, 3).map(e => e.tagName + '.' + e.className);
  return { night: cs(document.documentElement).backgroundColor, body: cs(document.body).backgroundColor, sheet: m ? cs(m).backgroundColor : '', dots: !!h && cs(h).fontFamily.includes('WW Dots') && document.fonts.check('30px "WW Dots"'), head: h ? h.textContent.trim().slice(0, 40) : '',
    headIn: !!h && h.getBoundingClientRect().right <= innerWidth + 1 && h.getBoundingClientRect().left >= -1, text: p ? parseFloat(cs(p).fontSize) : 0, wide: document.documentElement.scrollWidth, vw: innerWidth, over,
    band: band ? Math.round(band.getBoundingClientRect().height) : 0, scripts: [...document.scripts].filter(x => x.type !== 'application/ld+json' && !/static\.cloudflareinsights\.com/.test(x.src)).length, ways, tall: document.documentElement.scrollHeight, vh: innerHeight }; })()"""

async def main():
    async with async_playwright() as pw:
        b = await E.launch(pw)
        async def ctx_(**more):
            ctx = await b.new_context(**more); await ctx.set_extra_http_headers({'x-ww-preview': '1'}); return ctx
        ctx = await ctx_(**E.phone(1)); pg = await ctx.new_page(); errs = []; asked = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
        pg.on('request', lambda r: asked.append(r.url) if not r.url.startswith(ORIGIN) and not r.url.startswith('data:') else None)
        await pg.goto(BASE + '/blog', wait_until='load'); post = await pg.eval_on_selector('main a[href^="/blog/"]', "a => a.getAttribute('href')")
        pages = [('/blog', 200, 'the log'), (post, 200, 'a post'), ('/g/repeat-task', 200, 'a free guide'), ('/g/prompting-101', 403, 'a locked guide'), ('/no-such-page-qa', 404, 'the W 404'),
                 ('/api/guide?t=bad', 404, 'a dead download link'), ('/api/unsub?t=x', 400, 'unsubscribe with a bad link'), ('/api/waitlist?list=news&c=bad', None, 'a confirm link that does not work')]
        for path, want, name in pages:
            r = await pg.goto(BASE + path, wait_until='load'); await pg.wait_for_timeout(350); k = await pg.evaluate(LOOK)
            ok(want is None and r.status in (400, 403, 404, 410) or r.status == want, f'{name} ({path}) answers {r.status}')
            ok(k['sheet'] == 'rgb(255, 243, 227)' and 'rgb(11, 10, 18)' in (k['night'], k['body']) and k['dots'] and k['band'] >= 20, f"{name}: the one look: night page, cream sheet, the title in dot letters, the band of dots ({k['head']!r}, band {k['band']} px, sheet {k['sheet']})")
            ok(k['wide'] <= k['vw'] and k['headIn'] and not k['over'], f"{name}: nothing is wider than the screen ({k['wide']} of {k['vw']} px; {k['over']})")
            ok(k['text'] >= 16 and k['scripts'] == 0, f"{name}: body text is {k['text']:.0f} px and the page runs no script of ours ({k['scripts']})")
            small = [w for w in k['ways'] if w[2] < 40 or w[1] < 40]
            ok(len(k['ways']) >= 2 and not small, f"{name}: the ways out are each big enough for a finger, 40 px or more ({small or k['ways']})")
            if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, f"read-{name.replace(' ', '-')}.png"), **E.css())
        ok(not errs, f'no script errors on the reading pages ({errs[:2]})')
        out = [u for u in asked if 'cloudflareinsights' not in u]
        ok(not out, f'nothing is asked of another site ({out[:2]})')

        # ---- a finger scrolls the page; the mark goes home; "back" is the same line; forward goes on
        await pg.goto(BASE + '/g/repeat-task', wait_until='load'); await pg.wait_for_timeout(400)
        if E.WEBKIT: print('note a finger drag as a page scroll is NOT tested on WebKit here (the headless build has no scroll gesture)', flush=True)
        else:
            await E.swipe(pg, 0, -420, 195, 640, steps=12); await pg.wait_for_timeout(900); y1 = await pg.evaluate('scrollY')
            ok(y1 > 150, f'a real finger drag up the page scrolls it ({y1:.0f} px)')
        await pg.evaluate('scrollTo(0, 1400)'); await pg.wait_for_timeout(300); y2 = await pg.evaluate('scrollY')
        await pg.evaluate('scrollTo(0, 0)'); await pg.wait_for_timeout(200)
        box = await pg.locator('header a.mark').bounding_box(); await pg.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        try: await pg.wait_for_function("document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal._state().cols > 0", timeout=WAIT); home = True
        except Exception: home = False
        ok(home, f'a tap on the mark lands on the hub ({pg.url})')
        await pg.go_back(wait_until='load'); await pg.wait_for_timeout(500)
        ok('/g/repeat-task' in pg.url and await pg.locator('main h1').is_visible(), f'"back" is the guide again ({pg.url})')
        await pg.evaluate('scrollTo(0, 1400)'); await pg.wait_for_timeout(300)
        await pg.goto(BASE + '/blog', wait_until='load'); await pg.wait_for_timeout(300); await pg.go_back(wait_until='load'); await pg.wait_for_timeout(700); y3 = await pg.evaluate('scrollY')
        ok(abs(y3 - y2) < 80, f'"back" to a page you were reading returns to the same line ({y3:.0f} px, was {y2:.0f})')
        await pg.go_forward(wait_until='load'); await pg.wait_for_timeout(400); ok(pg.url.endswith('/blog'), f'"forward" goes on again ({pg.url})')
        # the log -> a post -> back, watched for a white or blank frame
        link = pg.locator(f'main a[href="{post}"]').first; await link.scroll_into_view_if_needed(); box = await link.bounding_box()
        await pg.touchscreen.tap(box['x'] + min(40, box['width'] / 2), box['y'] + box['height'] / 2)
        hi = 0; lo = 255; got = 0
        for i in range(10):
            try:
                im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('L')
                if E.WEBKIT and im.getextrema()[1] == 0: continue   # WebKit's snapshot of a page that has not painted yet (see shop_e2e.frames): not a frame
                px = im.tobytes(); hi = max(hi, sum(1 for v in px if v > 250) / len(px)); lo = min(lo, sum(px) / len(px)); got += 1
            except Exception: pass
            await pg.wait_for_timeout(70)
        try: await pg.wait_for_url('**' + post, timeout=WAIT); went = True
        except Exception: went = False
        ok(went and got >= 6 and hi < 0.5 and lo > 8, f'a tap on a post opens it with no white or blank frame on the way ({pg.url.split("/")[-1]}, whitest {hi:.0%}, darkest {lo:.0f}, {got} frames)')
        await pg.go_back(wait_until='load'); await pg.wait_for_timeout(400); ok(pg.url.endswith('/blog'), '"back" from the post is the log')
        await ctx.close()

        # ---- reduced motion: nothing moves
        ctx = await ctx_(**E.phone(1, reduced_motion='reduce')); pg = await ctx.new_page()
        await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + post, wait_until='load'); await pg.wait_for_timeout(150)
        run = await pg.evaluate("document.getAnimations().filter(a => a.playState === 'running').length")
        ok(run == 0, f'reduced motion: nothing on a reading page is moving ({run})')
        await ctx.close()

        # ---- a desktop
        ctx = await ctx_(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page()
        for path, name in ((post, 'a post'), ('/g/repeat-task', 'a free guide')):
            await pg.goto(BASE + path, wait_until='load'); await pg.wait_for_timeout(300); k = await pg.evaluate(LOOK)
            line = await pg.evaluate("(() => { const p = [...document.querySelectorAll('main p')].find(e => e.textContent.length > 200); if (!p) return 0; return p.getBoundingClientRect().width / parseFloat(getComputedStyle(p).fontSize); })()")
            ok(k['dots'] and k['wide'] <= k['vw'] and k['sheet'] == 'rgb(255, 243, 227)' and (line == 0 or line <= 46), f"on a desktop {name} keeps the look and a readable line ({line:.0f} em wide)")
            if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, f"read-desk-{name.replace(' ', '-')}.png"))
        await ctx.close(); await b.close()
    print('all good' if not bad else f'{len(bad)} FAILED')
    sys.exit(1 if bad else 0)
asyncio.run(main())
