#!/usr/bin/env python3
"""The portal's still images (what shows before the script runs, and when it cannot): one frame of the real scene.
  <playwright python> scripts/street_still.py http://127.0.0.1:8791/ww/d/free-street.html ww/portal/free-street
-> <out>-tall.jpg (810 wide, phones) and <out>-wide.jpg (1440 wide). Needs Pillow for the JPEG step."""
import asyncio, io, os, sys
from playwright.async_api import async_playwright
from PIL import Image
EXE = os.environ.get('CHROME', '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell')
async def main(url, out):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=EXE, args=['--no-sandbox'])
        for name, w, h, dsf in (('tall', 540, 1000, 2), ('wide', 1920, 1300, 1)):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, reduced_motion='reduce')
            pg = await ctx.new_page(); await pg.goto(url, wait_until='load')
            await pg.wait_for_function("document.getElementById('portal') && document.getElementById('portal').portal && document.getElementById('portal').portal._state().cols")
            await pg.add_style_tag(content='.portal-tools{display:none}.hud{display:none}')
            await pg.evaluate("document.getElementById('portal').portal._bare(true)"); await pg.wait_for_timeout(300)
            png = await pg.locator('.portal-screen canvas').screenshot()
            im = Image.open(io.BytesIO(png)).convert('RGB')
            keep = 810 if name == 'tall' else 1440   # a placeholder: it shows for a moment before the canvas, so it is kept light
            im = im.resize((keep, round(im.height * keep / im.width)), Image.LANCZOS); im.save(f'{out}-{name}.jpg', quality=72, optimize=True, progressive=True)
            print(name, im.size, os.path.getsize(f'{out}-{name}.jpg'))
            await ctx.close()
        await b.close()
asyncio.run(main(sys.argv[1], sys.argv[2]))
