#!/usr/bin/env python3
"""First-paint probe for the wyattworldwide READING pages (log, posts, guide reader, small pages), as a slow phone.
  /opt/browser/venv/bin/python scripts/ww_read/perf.py BASE [--runs 3] [--out file.json] [--pages blog,post,...] [--preview]
Each page, each run: a fresh browser context (cold cache), phone viewport 390x844 @3x, touch, CPU throttle 4x and
DevTools' "Slow 4G" (1.6 Mbps down, 750 kbps up, 562 ms added latency). Reported per page, the median of the runs:
  fcp / lcp   first and largest contentful paint, ms from navigation start
  cls         layout shift score for the load and one scroll to the bottom and back (no input-excluded shifts)
  load        the load event, ms
  reqs / kb   requests made and bytes over the wire (encoded), by the time the page is idle
  main        main-thread task seconds spent by the time the page is idle
--preview sends `x-ww-preview: 1` (a pages.dev or local build serves the W site only with it)."""
import asyncio, json, os, statistics, sys
from playwright.async_api import async_playwright

EXE = os.environ.get('CHROME', '/opt/browser/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell')
args = sys.argv[1:]
def opt(name, default=''):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
RUNS = int(opt('--runs', '3')); OUT = opt('--out'); PREVIEW = flag('--preview'); RATE = float(opt('--rate', '4'))
PATHS = {'blog': '/blog', 'post': '/blog/keep-your-evenings-grow-your-business', 'guide': '/g/repeat-task', 'locked': '/g/prompting-101',
         '404': '/nope-reading-404', 'unsub': '/api/unsub?t=x', 'confirm': '/api/waitlist?list=news&c=x', 'pdflink': '/api/guide?t=x.y'}
PAGES = opt('--pages', ','.join(PATHS)).split(',')
BASE = args[0].rstrip('/')
SLOW4G = {'offline': False, 'latency': 562.5, 'downloadThroughput': 1.6 * 1024 * 1024 / 8 * .9, 'uploadThroughput': 750 * 1024 / 8 * .9}

OBSERVE = """() => { const m = window.__m = { cls: 0, lcp: 0, fcp: 0 };
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true }); }"""

async def one(browser, path):
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True,
                                    user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 ww-read-perf/1',
                                    extra_http_headers={'x-ww-preview': '1'} if PREVIEW else {})
    pg = await ctx.new_page(); cdp = await ctx.new_cdp_session(pg)
    await cdp.send('Network.enable'); await cdp.send('Performance.enable')
    await cdp.send('Network.emulateNetworkConditions', SLOW4G); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': RATE})
    net = {'reqs': 0, 'bytes': 0, 'hosts': set()}
    cdp.on('Network.requestWillBeSent', lambda e: (net.__setitem__('reqs', net['reqs'] + 1), net['hosts'].add(e['request']['url'].split('/')[2]) if '://' in e['request']['url'] else None))
    cdp.on('Network.loadingFinished', lambda e: net.__setitem__('bytes', net['bytes'] + e.get('encodedDataLength', 0)))
    await pg.add_init_script(f'({OBSERVE})()')
    resp = await pg.goto(BASE + path, wait_until='load', timeout=90000)
    try: await pg.wait_for_load_state('networkidle', timeout=30000)
    except Exception: pass
    await pg.wait_for_timeout(600)
    # one scroll down and back: late shifts (fonts, images, scenes that arrive as you go) count too
    h = await pg.evaluate('document.documentElement.scrollHeight')
    await cdp.send('Input.synthesizeScrollGesture', {'x': 195, 'y': 500, 'yDistance': -min(h, 6000), 'speed': 3000, 'gestureSourceType': 'touch'})
    await cdp.send('Input.synthesizeScrollGesture', {'x': 195, 'y': 300, 'yDistance': min(h, 6000), 'speed': 3000, 'gestureSourceType': 'touch'})
    await pg.wait_for_timeout(400)
    m = await pg.evaluate('window.__m'); t = await pg.evaluate('(() => { const n = performance.getEntriesByType("navigation")[0]; return { load: n.loadEventEnd, dcl: n.domContentLoadedEventEnd, ttfb: n.responseStart }; })()')
    perf = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}
    await ctx.close()
    return {'status': resp.status, 'fcp': round(m['fcp']), 'lcp': round(m['lcp']), 'cls': round(m['cls'], 4), 'load': round(t['load']), 'ttfb': round(t['ttfb']),
            'reqs': net['reqs'], 'kb': round(net['bytes'] / 1024, 1), 'hosts': len(net['hosts']), 'main': round(perf.get('TaskDuration', 0), 2), 'height': h}

async def main():
    out = {'base': BASE, 'cpu': RATE, 'net': 'slow4g', 'runs': RUNS, 'pages': {}}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=EXE, args=['--no-sandbox'], env={k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')})
        for name in PAGES:
            rs = [await one(b, PATHS[name]) for _ in range(RUNS)]
            med = {k: (statistics.median(r[k] for r in rs) if k != 'status' else rs[0][k]) for k in rs[0]}
            med['cls_worst'] = max(r['cls'] for r in rs)
            out['pages'][name] = {'path': PATHS[name], **med}
            print(f"{name:8} {med['status']} fcp {med['fcp']:>5.0f}  lcp {med['lcp']:>5.0f}  cls {med['cls']:.4f} (worst {med['cls_worst']:.4f})  load {med['load']:>5.0f}  reqs {med['reqs']:>3.0f}  {med['kb']:>6.1f} kB  hosts {med['hosts']:.0f}  main {med['main']:.2f}s", flush=True)
        await b.close()
    if OUT: json.dump(out, open(OUT, 'w'), indent=1); print('wrote', OUT)
asyncio.run(main())
