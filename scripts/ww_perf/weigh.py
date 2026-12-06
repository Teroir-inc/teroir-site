#!/usr/bin/env python3
"""What a first visit downloads: every response of one page load on a phone-size screen, then a slow scroll to the bottom
(so lazy pictures load too). Bytes are the bodies as sent (compressed where the server compresses).
  /opt/browser/venv/bin/python scripts/ww_perf/weigh.py BASE /free /d/the-lab ... [--out file.json]
Prints, per page: requests, kB from this site, kB from other sites, and the other hosts it asked."""
import asyncio, json, sys
from urllib.parse import urlparse
from playwright.async_api import async_playwright
import os
EXE = os.environ.get('CHROME', '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell')
args = sys.argv[1:]; OUT = None
if '--out' in args: i = args.index('--out'); OUT = args[i + 1]; del args[i:i + 2]
BASE = args[0].rstrip('/'); PAGES = args[1:] or ['/']
async def main():
    res = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=EXE, args=['--no-sandbox', '--disable-dev-shm-usage'])
        for page in PAGES:
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, extra_http_headers={'x-ww-preview': '1'} if '127.0.0.1' in BASE else {})
            pg = await ctx.new_page(); cdp = await ctx.new_cdp_session(pg); await cdp.send('Network.enable')
            rows = {}
            cdp.on('Network.responseReceived', lambda e: rows.setdefault(e['requestId'], {'url': e['response']['url'], 'bytes': 0}))
            cdp.on('Network.loadingFinished', lambda e: rows.get(e['requestId'], {}).__setitem__('bytes', e.get('encodedDataLength', 0)) if e['requestId'] in rows else None)
            await pg.goto(BASE + page, wait_until='load'); await pg.wait_for_timeout(1500)
            h = await pg.evaluate('document.documentElement.scrollHeight')
            for y in range(0, h, 400): await pg.evaluate(f'scrollTo(0, {y})'); await pg.wait_for_timeout(120)
            await pg.wait_for_timeout(1500)
            host = urlparse(BASE).netloc
            ours = [r for r in rows.values() if urlparse(r['url']).netloc == host]; other = [r for r in rows.values() if urlparse(r['url']).netloc != host and r['url'].startswith('http')]
            res[page] = {'requests': len(rows), 'ours_kB': round(sum(r['bytes'] for r in ours) / 1e3, 1), 'other_kB': round(sum(r['bytes'] for r in other) / 1e3, 1),
                         'other_hosts': sorted({urlparse(r['url']).netloc for r in other}), 'heaviest': sorted(((round(r['bytes'] / 1e3, 1), r['url'].split('?')[0][-48:]) for r in rows.values()), reverse=True)[:4]}
            print(page, json.dumps(res[page])); await ctx.close()
        await b.close()
    if OUT: json.dump(res, open(OUT, 'w'), indent=1)
asyncio.run(main())
