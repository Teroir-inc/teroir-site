#!/usr/bin/env python3
"""What the compositor and raster threads pay while a page is scrolled or swiped (the part rAF cannot see).
  /opt/browser/venv/bin/python trace.py BASE [--rate 4] [--pages hub,street,free] [--out f.json] [--gl]
Per page, during one touch scroll down and up plus one swipe: frames the compositor produced vs dropped
(PipelineReporter), raster-thread ms per second (RasterTask), image-decode ms per second, main-thread ms per second."""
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
PATHS = {'hub': '/', 'street': '/d/free-street', 'free': '/free'}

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
            pg = await ctx.new_page()
            cdp = await ctx.new_cdp_session(pg)
            path = PATHS.get(name, name)
            await pg.goto(BASE + path + (('&' if '?' in path else '?') + QS if QS else ''), wait_until='load')
            await pg.wait_for_timeout(2500)
            await cdp.send('Emulation.setCPUThrottlingRate', {'rate': RATE})
            events = []; done = asyncio.Event()
            cdp.on('Tracing.dataCollected', lambda e: events.extend(e['value']))
            cdp.on('Tracing.tracingComplete', lambda e: done.set())
            await cdp.send('Tracing.start', {'transferMode': 'ReportEvents', 'traceConfig': {'includedCategories': ['cc', 'benchmark', 'devtools.timeline', 'toplevel', 'viz', 'gpu', 'disabled-by-default-devtools.timeline']}})
            h = await pg.evaluate('document.documentElement.scrollHeight - innerHeight'); dist = int(min(max(h, 0), 2400))
            await pg.wait_for_timeout(1000)
            if dist >= 40:
                await cdp.send('Input.synthesizeScrollGesture', {'x': 195, 'y': 600, 'yDistance': -dist, 'speed': 900, 'gestureSourceType': 'touch'})
                await cdp.send('Input.synthesizeScrollGesture', {'x': 195, 'y': 300, 'yDistance': dist, 'speed': 900, 'gestureSourceType': 'touch'})
            box = await pg.evaluate("""() => { const el = document.querySelector('.gc-track, .world-screen, .portal-screen, .dusk-screen'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }""")
            if box:
                y = box[1] + box[3] * 0.5
                await drag(cdp, 330, y, 60, y); await pg.wait_for_timeout(300); await drag(cdp, 60, y, 330, y); await pg.wait_for_timeout(300)
            await cdp.send('Tracing.end'); await asyncio.wait_for(done.wait(), 60)
            ts = [e['ts'] for e in events if e.get('ts')]
            wall = (max(ts) - min(ts)) / 1e6 if ts else 1
            dur = lambda pred: sum(e.get('dur', 0) for e in events if e.get('ph') == 'X' and pred(e)) / 1000
            raster = dur(lambda e: e['name'] == 'RasterTask')
            decode = dur(lambda e: e['name'] in ('ImageDecodeTask', 'Decode Image', 'Decode LazyPixelRef'))
            paint = dur(lambda e: e['name'] in ('Paint', 'PrePaint', 'Layerize', 'Commit', 'UpdateLayerTree'))
            script = dur(lambda e: e['name'] in ('FunctionCall', 'EvaluateScript', 'FireAnimationFrame', 'EventDispatch', 'TimerFire'))
            states = {}
            for e in events:
                if e['name'] == 'PipelineReporter' and e.get('ph') in ('b', 'B', 'X'):
                    a = e.get('args', {}); fr = a.get('chrome_frame_reporter') or a
                    s = fr.get('state') or fr.get('frame_reporter', {}).get('state') or '?'
                    states[s] = states.get(s, 0) + 1
            pres = sum(v for k, v in states.items() if 'PRESENTED' in str(k)); drop = sum(v for k, v in states.items() if 'DROPPED' in str(k))
            res = {'wall_s': round(wall, 2), 'raster_ms_per_s': round(raster / wall, 1), 'decode_ms_per_s': round(decode / wall, 1), 'paint_ms_per_s': round(paint / wall, 1),
                   'script_ms_per_s': round(script / wall, 1), 'frames_presented': pres, 'frames_dropped': drop, 'dropped_pct': round(100 * drop / max(1, pres + drop), 1), 'states': states, 'events': len(events)}
            out['pages'][name] = res; print(name, json.dumps(res)); sys.stdout.flush()
            await ctx.close()
        await b.close()
    if OUT: json.dump(out, open(OUT, 'w'), indent=1)

asyncio.run(main())
