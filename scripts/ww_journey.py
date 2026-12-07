#!/usr/bin/env python3
"""The owner's whole trip, recorded, so a flash between two pages can be SEEN: beach -> swipe to Free Street -> the shop
door -> up the ladder into the lab -> the studio -> the rooftop -> the night sky, then back down every hatch and out of
the door to the street and the beach. Then every page of the world opened plainly (as from a link) and reloaded: the
hub, the shop, the lab, the studio, the rooftop. Every frame of every hop is judged: this is the step that fails on a
black frame.
  <playwright python> scripts/ww_journey.py https://www.wyattworldwide.com OUTDIR [--engine webkit] [--calm] [--opens N]
  --opens N: not the trip, only the plain opens and reloads, N times over (a first paint is a race: one clean round proves little)
Writes OUTDIR/journey-<engine>.webm (the screen, as the engine painted it), one strip per hop (hop-<n>-<name>-<engine>.png:
up to 16 frames from the tap to the settled room, the darkest and the whitest always among them) and journey-<engine>.json (per hop: how long, the whitest frame,
the darkest, the blankest). Prints one line per hop and exits 1 if a hop never arrived or showed a white or blank frame.
A "flash" here = a frame of the scene area that is more than half white, almost one flat colour, or as good as black
(darker than 14 of 255 on average: the darkest real picture, the night sky, is about 23). A frame flat over the whole screen, top bar
too, in the night colour is the browser before the new page's first paint (a busy server): counted as `unpainted`, failed past 6. It is the picture the ENGINE painted on this server: an iPhone's own page swap can still differ."""
import asyncio, io, json, os, subprocess, sys, time
import ww_engine as E   # first: it sets up the engine before Playwright starts
from playwright.async_api import async_playwright
from PIL import Image, ImageStat

args = sys.argv[1:]
CALM = '--calm' in args
if CALM: args.remove('--calm')
OPENS = 0
if '--opens' in args: i = args.index('--opens'); OPENS = int(args[i + 1]); del args[i:i + 2]
if len(args) < 2: sys.exit(__doc__)
BASE, OUT = args[0].rstrip('/'), args[1]; os.makedirs(OUT, exist_ok=True)
WAIT = 15000; TAG = E.ENGINE + ('-calm' if CALM else '') + ('-opens' if OPENS else '')
HUB = "document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal._state().cols"
ROOM = "document.querySelector('.portal.room') && document.querySelector('.portal.room').portal && document.querySelector('.portal.room').portal._state().cols"
SETTLED = "(() => { const p = document.querySelector('.portal.room, .portal.world'); if (!p || !p.portal) return false; const s = p.portal._state(); return s.cols && Math.abs(s.Z - 1) < 0.001 && s.white < 0.01; })()"
HUBSPOT = """([wx, wy]) => { const p = document.getElementById('world'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
  return [r.left + (wx - s.cam + s.cols / s.unit / 2) * s.unit * d, r.top + (wy - s.camY - (1 - s.rows / s.unit)) * s.unit * d]; }"""
SPOT = """async id => { const p = document.querySelector('.portal.room'), f = p.dataset.scene, m = await import(`/ww/portal/scenes/${f}.js`), h = m.rooms[p.portal.room]().hotspots.find(x => x.id === id), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
  return [r.left + (h.x + h.w / 2 - s.cam + s.cols / s.unit / 2) * s.unit * d, r.top + (h.y + h.h / 2 - s.camY - (1 - s.rows / s.unit)) * s.unit * d]; }"""
AT = "id => { const a = document.getElementById('world').portal, s = a._state(), p = a.places().find(x => x.id === id); return a.place === id && p && Math.abs(s.cam - p.x) < 0.004 && Math.abs(s.camY - p.y) < 0.004; }"
hops = []; bad = []

async def main():
    async with async_playwright() as pw:
        b = await E.launch(pw)
        ctx = await b.new_context(**E.phone(1, **({'reduced_motion': 'reduce'} if CALM else {})), record_video_dir=OUT, record_video_size={'width': 390, 'height': 844}, extra_http_headers={'x-ww-preview': '1'})
        pg = await ctx.new_page(); t0 = time.monotonic(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
        now = lambda: time.monotonic() - t0
        async def hop(name, act, arrived):
            """do one move, wait until the next place stands still; note when it began and ended"""
            a = now(); await act()
            try: await arrived(); good = True
            except Exception as e: good = False; bad.append(f'{name}: never arrived ({str(e).splitlines()[0][:90]})')
            hops.append({'name': name, 'from': round(a, 2), 'to': round(now(), 2), 'arrived': good, 'url': pg.url.replace(BASE, '') or '/'})
            await pg.wait_for_timeout(700)
        async def hub(place=None):
            await pg.wait_for_function(HUB, timeout=WAIT)
            if place: await pg.wait_for_function(AT, arg=place, timeout=WAIT)
            await pg.wait_for_function(SETTLED, timeout=WAIT)
        async def room(path):
            await pg.wait_for_url('**' + path, timeout=WAIT); await pg.wait_for_function(ROOM, timeout=WAIT); await pg.wait_for_function(SETTLED, timeout=WAIT)
        async def thing(id):
            x, y = await pg.evaluate(SPOT, id); await pg.touchscreen.tap(x, y)
        async def door(wx, wy):
            x, y = await pg.evaluate(HUBSPOT, [wx, wy]); await pg.touchscreen.tap(x, y)
        async def sky():
            await pg.wait_for_function("document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal.room === 'sky'", timeout=WAIT); await pg.wait_for_function(SETTLED, timeout=WAIT)

        await pg.goto(BASE + '/', wait_until='load'); await hub('home'); await pg.wait_for_timeout(900)
        if not OPENS:
            await hop('01-beach-to-street', (lambda: pg.tap('.world-go [data-go=right]')) if CALM else (lambda: E.swipe(pg, -170, 0)), lambda: hub('free-street'))   # the world follows the finger (owner 12-06): pull the street left to go right
            await hop('02-shop-door-in', lambda: door(1.5 - 0.1, 0.7), lambda: room('/free?src=hub'))
            await hop('03-ladder-to-lab', lambda: thing('up'), lambda: room('/d/the-lab'))
            await hop('04-up-to-studio', lambda: thing('up'), lambda: room('/d/the-studio'))
            await hop('05-up-to-rooftop', lambda: thing('up'), lambda: room('/d/rooftop-hq'))
            await hop('06-up-to-sky', lambda: thing('up'), sky)
            await hop('07-back-to-rooftop', lambda: pg.go_back(), lambda: room('/d/rooftop-hq'))
            await hop('08-down-to-studio', lambda: thing('down'), lambda: room('/d/the-studio'))
            await hop('09-down-to-lab', lambda: thing('down'), lambda: room('/d/the-lab'))
            await hop('10-down-to-shop', lambda: thing('down'), lambda: room('/free'))
            await hop('11-door-out-to-street', lambda: thing('out'), lambda: hub('free-street'))
            await hop('12-street-to-beach', (lambda: pg.tap('.world-go [data-go=left]')) if CALM else (lambda: E.swipe(pg, 170, 0)), lambda: hub('home'))
        # every page opened plainly (no door's light to arrive in) and then reloaded: the first is a cold picture, the second a warm one
        n = 13
        for _ in range(OPENS or 1):
            await pg.goto(BASE + '/blog', wait_until='load'); await pg.wait_for_timeout(600)
            for path, name in (('/free', 'shop'), ('/d/the-lab', 'lab'), ('/d/the-studio', 'studio'), ('/d/rooftop-hq', 'rooftop')):
                await hop(f'{n}-open-{name}', lambda: pg.goto(BASE + path, wait_until='commit'), lambda: room(path)); n += 1
                await hop(f'{n}-reload-{name}', lambda: pg.reload(wait_until='commit'), lambda: room(path)); n += 1
            await hop(f'{n}-open-hub', lambda: pg.goto(BASE + '/', wait_until='commit'), lambda: hub('home')); n += 1
            await hop(f'{n}-reload-hub', lambda: pg.reload(wait_until='commit'), lambda: hub('home')); n += 1
        total = now(); video = pg.video
        await ctx.close(); path = await video.path(); await b.close()
        final = os.path.join(OUT, f'journey-{TAG}.webm'); os.replace(path, final)

    # ---- the frames: every frame of each hop (25 a second), from the recording
    raw = os.path.join(OUT, f'.frames-{TAG}'); os.makedirs(raw, exist_ok=True)
    for f in os.listdir(raw): os.remove(os.path.join(raw, f))
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', final, '-vf', 'fps=25', os.path.join(raw, 'f-%05d.png')], capture_output=True, text=True)
    files = sorted(os.listdir(raw))
    if r.returncode or not files: sys.exit(f'ww_journey: could not read the recording back ({r.stderr.strip()[:200]}): nothing was judged')
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', final], capture_output=True, text=True).stdout.strip() or 0) or len(files) * 0.04
    lead = max(0.0, total - dur)   # the recording starts a moment after the page is made
    for h in hops:
        i0 = max(0, int((h['from'] - lead) / 0.04) - 2); i1 = min(len(files) - 1, int((h['to'] - lead) / 0.04) + 6)
        seq = files[i0:i1 + 1]; white = 0; dark = 255; flats = 0; blank = 0; thumbs = []; iw = idk = 0
        for f in seq:
            im = Image.open(os.path.join(raw, f)).convert('RGB'); scene = im.crop((0, 60, im.width, im.height - 60)).convert('L'); px = scene.tobytes()
            w = sum(1 for v in px if v > 250) / len(px); st = ImageStat.Stat(scene); mean, dev = st.mean[0], st.stddev[0]
            if dev < 3 and ImageStat.Stat(im.convert('L')).stddev[0] < 3 and abs(mean - 10) < 4:
                # flat over the WHOLE screen, top bar too, in the page's own night colour (#0b0a12): the browser showing the new
                # page's background before its first paint (Chromium stops holding the old page after a while under load; seen
                # only with the server busy, 12-07: 62 quiet opens had none). Not a frame the site drew: counted, not judged.
                blank += 1; thumbs.append(im.resize((130, 281))); continue
            if w > white: white = w; iw = len(thumbs)
            if mean < dark: dark = mean; idk = len(thumbs)
            if dev < 3: flats += 1
            thumbs.append(im.resize((130, 281)))
        h.update(frames=len(seq), whitest=round(white, 3), darkest=round(dark, 1), flat_frames=flats, unpainted_frames=blank, seconds=round(h['to'] - h['from'], 2))
        if thumbs:
            step = max(1, -(-len(thumbs) // 14)); keep = sorted(set(list(range(0, len(thumbs), step))[:14]) | {idk, iw}); pick = [thumbs[k] for k in keep]
            strip = Image.new('RGB', (134 * len(pick) + 4, 289), (30, 30, 30))
            for k, t in enumerate(pick): strip.paste(t, (4 + 134 * k, 4))
            strip.save(os.path.join(OUT, f"hop-{h['name']}-{TAG}.png"))
        flash = white > 0.5 or flats > 0 or dark < 14
        if flash: bad.append(f"{h['name']}: a flash ({white:.0%} white at most, {flats} flat frame(s), darkest {dark:.0f} of 255)")
        if blank > 6: flash = True; bad.append(f"{h['name']}: {blank} frames ({blank * 0.04:.2f} s) of a page not painted yet: a slow first paint (a busy server does this: rerun alone before trusting it)")
        if len(seq) < 3: flash = True; bad.append(f"{h['name']}: only {len(seq)} frame(s) of it in the recording: not judged")
        print(f"{'FAIL' if flash or not h['arrived'] else 'ok  '} {h['name']:24s} {h['seconds']:5.2f} s  {len(seq):3d} frames  whitest {white:4.0%}  darkest {dark:5.1f}  flat {flats}{f'  unpainted {blank}' if blank else ''}  -> {h['url']}")
    for f in os.listdir(raw): os.remove(os.path.join(raw, f))
    os.rmdir(raw)
    if errs: bad.append(f'script errors: {errs[:2]}')
    json.dump({'engine': E.ENGINE, 'calm': CALM, 'base': BASE, 'seconds': round(total, 2), 'hops': hops, 'errors': errs, 'misses': bad}, open(os.path.join(OUT, f'journey-{TAG}.json'), 'w'), indent=1)
    print(f'\n{len(bad)} miss(es): {bad}' if bad else f'\nall good ({final})')
    sys.exit(1 if bad else 0)
asyncio.run(main())
