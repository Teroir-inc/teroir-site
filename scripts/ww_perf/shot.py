#!/usr/bin/env python3
"""shot.py URLPATH OUT.png [--gl] [--w 390] [--h 844] [--dsf 2] [--wait ms] [--calm] [--js "expr"] [--full] [--clip sel]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
EXE = '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'
args = sys.argv[1:]
def opt(n, d=''):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(n):
    if n in args: args.remove(n); return True
    return False
GL = flag('--gl'); CALM = flag('--calm'); FULL = flag('--full'); W = int(opt('--w', '390')); H = int(opt('--h', '844')); DSF = float(opt('--dsf', '2')); WAIT = int(opt('--wait', '1500')); JS = opt('--js'); CLIP = opt('--clip'); JS2 = opt('--js2')
BASE = opt('--base', 'http://127.0.0.1:8788')
async def main():
    async with async_playwright() as pw:
        flags = ['--no-sandbox']
        if GL: flags += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage']
        b = await pw.chromium.launch(executable_path=EXE, args=flags, env={k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')})
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DSF, has_touch=W < 700, is_mobile=W < 700, reduced_motion='reduce' if CALM else 'no-preference', user_agent='Mozilla/5.0 teroir-shot/1' + (' Mobile' if W < 700 else ''))
        async def add(route): await route.continue_(headers={**route.request.headers, 'x-ww-preview': '1'})
        await ctx.route(lambda u: u.startswith(BASE), add)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        pg.on('console', lambda m: errs.append(m.type + ' ' + m.text) if m.type in ('error', 'warning') else None)
        await pg.goto(BASE + args[0], wait_until='load'); await pg.wait_for_timeout(WAIT)
        if JS: print('js:', json.dumps(await pg.evaluate(JS))); await pg.wait_for_timeout(600)
        if CLIP: await pg.locator(CLIP).first.screenshot(path=args[1])
        else: await pg.screenshot(path=args[1], full_page=FULL)
        if JS2: print('js2:', json.dumps(await pg.evaluate(JS2)))
        st = await pg.evaluate("(() => { const p = document.querySelector('.portal, .world'); const a = p && (p.portal || p.world); return a && a._state ? a._state() : null; })()")
        print('state:', json.dumps(st)); print('errors:', errs[:8])
        await b.close()
asyncio.run(main())
