#!/usr/bin/env python3
"""A portal's still images (what shows before the script runs, and when it cannot): one frame of the real scene.
  <playwright python> scripts/street_still.py http://127.0.0.1:8788/ww/ ww/portal/world-     (the hub: the world at home)
  <playwright python> scripts/street_still.py http://127.0.0.1:8788/ww/d/the-lab ww/portal/strip-lab-   (a district page's strip)
  <playwright python> scripts/street_still.py http://127.0.0.1:8788/ww/free ww/portal/shop- room   (a room page: one tall picture, kept small)
-> <out>tall.jpg (810 wide, phones) and <out>wide.jpg (1440 wide). Needs Pillow for the JPEG step.
A room page (third word `room`) is a tall room on every screen, so it gets only <out>tall.jpg, 405 wide: a room page
shows its still for a moment at most (a visitor who comes in through a door sees the door's light instead).
Drawn with the WebGL renderer (software GL in the headless browser, forced with ?dots=gl), the one most visitors get."""
import asyncio, io, os, sys
from playwright.async_api import async_playwright
from PIL import Image
EXE = os.environ.get('CHROME', '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell')
async def main(url, out, room=False):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=EXE, args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'],
                                      env={k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')})   # with a display set, ANGLE tries X11 and WebGL is off
        for name, w, h, dsf in ((('tall', 540, 1000, 2),) if room else (('tall', 540, 1000, 2), ('wide', 1920, 1300, 1))):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, reduced_motion='reduce')
            pg = await ctx.new_page(); await pg.goto(url + ('&' if '?' in url else '?') + 'dots=gl', wait_until='load')
            await pg.wait_for_function("document.querySelector('.portal') && document.querySelector('.portal').portal && document.querySelector('.portal').portal._state().backend === 'gl'")
            await pg.add_style_tag(content='.portal-tools{display:none}.hud{display:none}.world-go,.world-map,.strip-back{display:none}')
            await pg.evaluate("document.querySelector('.portal').portal._bare(true)"); await pg.wait_for_timeout(300)
            png = await pg.locator('.portal-screen canvas').screenshot()
            im = Image.open(io.BytesIO(png)).convert('RGB')
            keep = 405 if room else 810 if name == 'tall' else 1440   # a placeholder: it shows for a moment before the canvas, so it is kept light
            im = im.resize((keep, round(im.height * keep / im.width)), Image.LANCZOS); im.save(f'{out}{name}.jpg', quality=60 if room else 72, optimize=True, progressive=True)
            print(name, im.size, os.path.getsize(f'{out}{name}.jpg'))
            await ctx.close()
        await b.close()
asyncio.run(main(sys.argv[1], sys.argv[2], sys.argv[3:4] == ['room']))
