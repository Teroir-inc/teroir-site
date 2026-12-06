#!/usr/bin/env python3
"""Screenshots of the reading pages, to look at them.
  /opt/browser/venv/bin/python scripts/ww_read/shot.py BASE OUTDIR [--preview] [--paths /blog,/g/repeat-task] [--wide] [--full] [--bottom]
Phone 390x844 @2x by default; --wide adds 1280x800 @1x; --full captures the whole page instead of the first screen; --bottom the last screen."""
import asyncio, os, re, sys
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
PREVIEW = flag('--preview'); WIDE = flag('--wide'); FULL = flag('--full'); BOTTOM = flag('--bottom')
PATHS = opt('--paths', '/blog,/blog/keep-your-evenings-grow-your-business').split(',')
BASE, OUT = args[0].rstrip('/'), args[1]
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=EXE, args=['--no-sandbox'], env={k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')})
        for label, vp, dpr, mobile in [('phone', {'width': 390, 'height': 844}, 2, True)] + ([('wide', {'width': 1280, 'height': 800}, 1, False)] if WIDE else []):
            ctx = await b.new_context(viewport=vp, device_scale_factor=dpr, is_mobile=mobile, has_touch=mobile, extra_http_headers={'x-ww-preview': '1'} if PREVIEW else {},
                                      user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 ww-read-shot/1' if mobile else None)
            pg = await ctx.new_page()
            for p in PATHS:
                r = await pg.goto(BASE + p, wait_until='load'); await pg.wait_for_timeout(300)
                if BOTTOM: await pg.evaluate('scrollTo(0, document.documentElement.scrollHeight)'); await pg.wait_for_timeout(200)
                name = f"{label}-{re.sub(r'[^a-z0-9]+', '-', p.lower()).strip('-') or 'home'}.png"
                await pg.screenshot(path=os.path.join(OUT, name), full_page=FULL)
                print(r.status, p, '->', name)
            await ctx.close()
        await b.close()
asyncio.run(main())
