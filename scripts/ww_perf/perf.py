#!/usr/bin/env python3
"""Frame-rate probe for the wyattworldwide pages, as a phone with a throttled CPU.
  /opt/browser/venv/bin/python perf.py BASE [--rate 4] [--out file.json] [--pages hub,street,free,...] [--gl]
Each page: phone viewport 390x844 @3x, touch, CDP CPU throttle. Three passes per page:
  idle   3 s with nothing touched (what the animation alone costs)
  scroll a real touch scroll down the page and back (CDP synthesizeScrollGesture)
  swipe  a finger drag across the scene / the card row
Per pass: frames per second seen by requestAnimationFrame, the 95th-percentile frame gap, the share of gaps over 33 ms,
and the main thread's script / layout / style / task seconds per second of wall time (CDP Performance.getMetrics).
--gl: start Chromium with software WebGL allowed (SwiftShader), so the WebGL path runs; default has no usable WebGL."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

EXE = os.environ.get('CHROME', '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell')
args = sys.argv[1:]
def opt(name, default=''):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
RATE = float(opt('--rate', '4')); OUT = opt('--out'); PAGES = opt('--pages', 'hub,street,free').split(','); GL = flag('--gl'); QS = opt('--qs')
BASE = args[0].rstrip('/')
PATHS = {'hub': '/', 'street': '/d/free-street', 'free': '/free', 'lab': '/d/the-lab', 'rooftop': '/d/rooftop-hq'}

PROBE = """() => { const g = window.__probe = { on: false, gaps: [], last: 0 };
  const tick = t => { if (g.on) { if (g.last) g.gaps.push(t - g.last); g.last = t; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }"""
START = "() => { const g = window.__probe; g.gaps = []; g.last = 0; g.on = true; }"
STOP = """() => { const g = window.__probe; g.on = false; const a = g.gaps.slice().sort((x, y) => x - y), n = a.length, sum = a.reduce((s, x) => s + x, 0);
  return n ? { frames: n, fps: +(1000 * n / sum).toFixed(1), p50: +a[Math.floor(n * .5)].toFixed(1), p95: +a[Math.floor(n * .95)].toFixed(1), worst: +a[n - 1].toFixed(1), over33: +(a.filter(x => x > 33.4).length / n * 100).toFixed(1), over50: +(a.filter(x => x > 50).length / n * 100).toFixed(1) } : { frames: 0, fps: 0 }; }"""

async def metrics(cdp):
    m = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
    return {k: m.get(k, 0) for k in ('Timestamp', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'TaskDuration')}

async def measure(pg, cdp, what):
    m0 = await metrics(cdp); await pg.evaluate(START)
    await what()
    r = await pg.evaluate(STOP); m1 = await metrics(cdp)
    wall = max(1e-6, m1['Timestamp'] - m0['Timestamp'])
    r.update(script=round((m1['ScriptDuration'] - m0['ScriptDuration']) / wall, 3), layout=round((m1['LayoutDuration'] - m0['LayoutDuration']) / wall, 3),
             style=round((m1['RecalcStyleDuration'] - m0['RecalcStyleDuration']) / wall, 3), task=round((m1['TaskDuration'] - m0['TaskDuration']) / wall, 3))
    return r

async def drag(cdp, x0, y0, x1, y1, ms=900, steps=45):
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for k in range(1, steps + 1):
        u = k / steps
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * u, 'y': y0 + (y1 - y0) * u}]})
        await asyncio.sleep(ms / steps / 1000)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

async def main():
    out = {'rate': RATE, 'gl': GL, 'pages': {}}
    async with async_playwright() as pw:
        flags = ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']
        if GL: flags += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
        b = await pw.chromium.launch(executable_path=EXE, args=flags, env={k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')})
        for name in PAGES:
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, has_touch=True, is_mobile=True,
                                      user_agent='Mozilla/5.0 (Linux; Android 14) teroir-perf/1 Mobile')
            async def add(route): await route.continue_(headers={**route.request.headers, 'x-ww-preview': '1'})
            await ctx.route(lambda u: u.startswith(BASE), add)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            cdp = await ctx.new_cdp_session(pg)
            await cdp.send('Performance.enable')
            path = PATHS.get(name, name)
            await pg.goto(BASE + path + (('&' if '?' in path else '?') + QS if QS else ''), wait_until='load')
            await pg.evaluate(PROBE); await pg.wait_for_timeout(1500)
            await cdp.send('Emulation.setCPUThrottlingRate', {'rate': RATE})
            await pg.wait_for_timeout(800)
            res = {}
            async def idle(): await pg.wait_for_timeout(3000)
            res['idle'] = await measure(pg, cdp, idle)
            h = await pg.evaluate('document.documentElement.scrollHeight - innerHeight')
            dist = int(min(max(h, 0), 2400))
            reached = []
            async def scroll():   # real finger drags: the page goes down, then back (a synthesized scroll gesture did not move this page: 12-06)
                if dist < 40: await pg.wait_for_timeout(300); return
                n = max(1, min(6, round(dist / 380)))
                for _ in range(n): await drag(cdp, 195, 660, 195, 260, 420, 21); await pg.wait_for_timeout(120)
                reached.append(await pg.evaluate('scrollY'))
                for _ in range(n): await drag(cdp, 195, 260, 195, 660, 420, 21); await pg.wait_for_timeout(120)
            res['scroll'] = await measure(pg, cdp, scroll); res['scroll']['px'] = dist; res['scroll']['reached'] = reached[0] if reached else 0   # how far the page really went
            await pg.evaluate('scrollTo(0, 0)'); await pg.wait_for_timeout(400)
            box = await pg.evaluate("""() => { const el = document.querySelector('.gc-track') || document.querySelector('.world-screen, .portal-screen, .dusk-screen'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, el.className]; }""")
            if box:
                y = box[1] + box[3] * 0.5
                async def swipe():
                    for _ in range(2):
                        await drag(cdp, 330, y, 60, y); await pg.wait_for_timeout(350)
                        await drag(cdp, 60, y, 330, y); await pg.wait_for_timeout(350)
                res['swipe'] = await measure(pg, cdp, swipe); res['swipe']['on'] = box[4]
                if await pg.evaluate("!!(document.getElementById('world') && document.getElementById('world').portal)"):   # the world: out to the street, up the high rise, and back
                    async def walk():
                        await drag(cdp, 80, y, 330, y, 500, 25); await pg.wait_for_timeout(700)
                        for _ in range(4): await drag(cdp, 195, y + 120, 195, y - 160, 450, 22); await pg.wait_for_timeout(650)
                        for _ in range(4): await drag(cdp, 195, y - 160, 195, y + 120, 450, 22); await pg.wait_for_timeout(650)
                        await drag(cdp, 330, y, 80, y, 500, 25); await pg.wait_for_timeout(700)
                    res['walk'] = await measure(pg, cdp, walk); res['walk']['place'] = await pg.evaluate("document.getElementById('world').portal.place")
            st = await pg.evaluate("""() => { const p = document.querySelector('.portal, .world'); const s = p && (p.portal || p.world) && (p.portal || p.world)._state ? (p.portal || p.world)._state() : null;
              return { state: s, canvases: [...document.querySelectorAll('canvas')].filter(c => !c.hidden).map(c => [c.width, c.height]).slice(0, 4), videos: [...document.querySelectorAll('video')].map(v => ({ paused: v.paused, t: +v.currentTime.toFixed(2), hidden: v.hidden })) }; }""")
            res['info'] = st; res['errors'] = errs[:5]
            out['pages'][name] = res
            print(name, json.dumps(res)); sys.stdout.flush()
            await ctx.close()
        await b.close()
    if OUT: json.dump(out, open(OUT, 'w'), indent=1)

asyncio.run(main())
