#!/usr/bin/env python3
"""The lab, the studio and the rooftop as rooms, and the way UP through them, end to end in a real (headless) browser.
  <playwright python> scripts/rooms_e2e.py http://127.0.0.1:8793 [--shots DIR] [--pass TOKEN] [--engine webkit]
(--engine webkit: the same walk in Playwright's WebKit as an iPhone; see scripts/ww_engine.py.)
On a Pages preview address the world's pages live under /ww: give https://<branch>.teroir-site.pages.dev/ww
Every request carries `x-ww-preview: 1`. As a phone, with no pass: the shop's ladder goes UP into the lab (the door's
light is carried, never a white or blank frame), the lab is a dark full-screen room whose terminal shows the price,
every thing in it opens the way to buy and nothing of a lesson is in the page; then up to the studio, up to the rooftop,
up into the night sky, and "back" down every step. With --pass (an all-access pass signed with the server's own key):
the lessons are things by name, a lesson opens in the sheet and closes into the room, the clipboard lists them, the
flasks are the downloads. Then: a link straight to a lesson, reduced motion, the keyboard. Exit 1 on any miss."""
import asyncio, io, os, sys
import ww_engine as E   # first: it sets up the engine before Playwright starts
from playwright.async_api import async_playwright
from PIL import Image

args = sys.argv[1:]
def opt(name):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return ''
SHOTS, PASS = opt('--shots'), opt('--pass')
BASE = args[0].rstrip('/'); WAIT = 9000
bad = []; PLAIN = 1
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: bad.append(what)
phone = E.phone(1)
ROOM = "document.querySelector('.portal.room') && document.querySelector('.portal.room').portal && document.querySelector('.portal.room').portal._state().cols"
SETTLED = "(() => { const p = document.querySelector('.portal.room, .portal.world'); if (!p || !p.portal) return false; const s = p.portal._state(); return s.cols && Math.abs(s.Z - 1) < 0.001 && s.white < 0.01; })()"
SPOT = """async id => { const p = document.querySelector('.portal.room'), f = p.dataset.scene, m = await import(`/ww/portal/scenes/${f}.js`), h = m.rooms[p.portal.room]().hotspots.find(x => x.id === id), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
  return [r.left + (h.x + h.w / 2 - s.cam + s.cols / s.unit / 2) * s.unit * d, r.top + (h.y + h.h / 2 - s.camY - (1 - s.rows / s.unit)) * s.unit * d]; }"""
SHEET = "(() => { const m = document.getElementById('main'), c = getComputedStyle(m), r = m.getBoundingClientRect(); return { open: document.documentElement.classList.contains('sheet-open'), seen: c.visibility === 'visible' && r.top < innerHeight - 40, show: m.dataset.show || '', hash: location.hash, search: location.search }; })()"
CHIPS = "[...document.querySelectorAll('.portal.room .portal-label')].filter(e => e.style.visibility === 'visible').map(e => e.textContent.trim().replace(/\\s+/g, ' '))"
VIS = "sel => { const e = document.querySelector(sel); if (!e) return false; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility === 'visible' && r.height > 0; }"

async def ww(ctx):
    await ctx.set_extra_http_headers({'x-ww-preview': '1'})
    await ctx.add_init_script("window.__cls0 = ''; new MutationObserver(() => { const d = document.documentElement; if (d && d.classList.contains('arriving')) window.__cls0 = 'arriving'; }).observe(document, { attributes: true, subtree: true, childList: true, attributeFilter: ['class'] })")   # was the door's light ever on this page? (asked at any one moment, a fast page has already let it go)
    return ctx
async def tap(pg, id):
    try: await pg.wait_for_function(SETTLED, timeout=WAIT)   # a thing is where the scene's sums say only once the room stands still (a slow renderer is still zooming back out)
    except Exception: pass
    # a room in parts (the rooftop): first the camera goes to the part that holds the thing
    await pg.evaluate("id => document.querySelector('.portal.room').portal.show(id)", id)
    try: await pg.wait_for_function("() => document.querySelector('.portal.room').portal._state().idle", timeout=WAIT)
    except Exception: pass
    await pg.wait_for_timeout(200)
    x, y = await pg.evaluate(SPOT, id); await pg.touchscreen.tap(x, y)
async def room(pg):
    await pg.wait_for_function(ROOM, timeout=WAIT); await pg.wait_for_function(SETTLED, timeout=WAIT); await pg.wait_for_timeout(350)
async def up_sheet(pg):
    await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(600)
async def frames(pg, n, gap, name):
    hi, lo, got = 0, 255, 0
    for i in range(n):
        try:
            im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('L')
            if E.WEBKIT and im.getextrema()[1] == 0: continue   # every pixel black, the top bar too: WebKit's snapshot of the next page before it has painted anything. Not a frame that was on the screen (the old page still is); scripts/ww_journey.py judges the real frames, from a recording.
            px = im.crop((0, 60, im.width, im.height - 60)).tobytes()
            hi = max(hi, sum(1 for v in px if v > 250) / len(px)); lo = min(lo, sum(px) / len(px)); got += 1
            if SHOTS: im.save(os.path.join(SHOTS, f'{name}-{i:02d}.png'))
        except Exception: pass
        await pg.wait_for_timeout(gap)
    return got, hi, lo
TERM = """async () => { const p = document.querySelector('.portal.room'), f = p.dataset.scene, m = await import(`/ww/portal/scenes/${f}.js`), h = m.rooms[p.portal.room]().hotspots.find(x => x.id === 'lock'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
  const X = wx => (wx - s.cam + s.cols / s.unit / 2) * s.unit, Y = wy => (wy - s.camY - (1 - s.rows / s.unit)) * s.unit, out = [];   // the terminal's screen sits 0.02 in and 0.03 down from its tap area, 0.146 by 0.112 (scenes/rooms.js lock())
  for (let j = Math.ceil(Y(h.y + 0.03)) + 1; j < Math.floor(Y(h.y + 0.142)) - 1; j++) for (let i = Math.ceil(X(h.x + 0.02)) + 1; i < Math.floor(X(h.x + 0.166)) - 1; i++) out.push([r.left + (i + 0.5) * d, r.top + (j + 0.5) * d]);
  return out; }"""
async def terminal(pg):
    """the terminal's screen, dot by dot: -> (the brightest dot, the darkest dot, how many dots), each the mean of the 3 by 3 px at the dot's middle"""
    pts = await pg.evaluate(TERM); im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('L'); vals = []
    for x, y in pts:
        if 1 <= x < im.width - 1 and 1 <= y < im.height - 1: vals.append(sum(im.getpixel((int(x) + dx, int(y) + dy)) for dx in (-1, 0, 1) for dy in (-1, 0, 1)) / 9)
    return (max(vals), min(vals), len(vals)) if vals else (0, 0, 0)
async def wall(pg):
    """how bright the lab's wall of screens is (mean of 0..255)"""
    im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('L'); px = im.crop((20, 245, 215, 445)).tobytes(); return sum(px) / len(px)
async def shelves(pg):
    """how bright the guide shop's two shelves of upgrades are (mean of 0..255)"""
    im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('L'); px = im.crop((60, 390, 330, 560)).tobytes(); return sum(px) / len(px)   # the two shelves of upgrades
async def shot(pg, name):
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, name + '.png'))

async def main():
    async with async_playwright() as pw:
        b = await E.launch(pw)
        # ---- 1. no pass: UP from the shop, room by room, to the night sky; and back down
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
        await pg.goto(BASE + '/free', wait_until='load'); await room(pg); await pg.wait_for_timeout(2500)
        global PLAIN; PLAIN = await shelves(pg); await shot(pg, 'shop-plain')
        PRICE = {'lab': '$97', 'studio': '$97', 'rooftop': '$499'}
        for name, path, label_up in (('lab', '/d/the-lab', 'the studio'), ('studio', '/d/the-studio', 'rooftop'), ('rooftop', '/d/rooftop-hq', 'lounge')):   # (the rooftop is in three parts: from where you arrive the way on is the arch to the lounge)
            await tap(pg, 'up'); got, white, dark = await frames(pg, 13, 90, 'up-' + name)
            try: await pg.wait_for_url('**' + path, timeout=WAIT); went = True
            except Exception: went = False
            ok(went and white < 0.5 and dark > 12, f'UP: one tap goes up into the {name} with no white or blank frame ({pg.url.split("/")[-1]}, {white:.0%}, {dark:.0f})')
            ok('arriving' in (await pg.evaluate('window.__cls0') or '') and await pg.evaluate("window.__arriveVia") == 'down', f"the {name} opens in the light you came up through, out from its hatch")
            await room(pg)
            st = await pg.evaluate("(() => { const p = document.querySelector('.portal.room'), r = p.querySelector('canvas').getBoundingClientRect(); return { room: p.portal.room, w: r.width, h: r.height, vh: innerHeight, vw: innerWidth, doc: document.documentElement.scrollHeight }; })()")
            ok(st['room'] == name and st['w'] >= st['vw'] - 1 and st['h'] >= st['vh'] * 0.82 and st['doc'] <= st['vh'] + 1, f"you are INSIDE the {name}: a room that fills the screen ({st['w']:.0f}x{st['h']:.0f})")
            try: await pg.wait_for_function(f"({CHIPS}).some(t => t.startsWith('unlock'))", timeout=WAIT)
            except Exception: pass
            chips = await pg.evaluate(CHIPS)
            ok(f'unlock {PRICE[name]}' in chips and any(label_up in c for c in chips) and len(chips) == 3, f'locked: the price is on the terminal, and the ways on are named ({chips})')
            s = await pg.evaluate(SHEET); ok(not s['open'] and not s['seen'], 'no sheet until a thing is tapped')
            await shot(pg, name + '-locked')
            if name == 'lab': dim = await wall(pg)
            if name == 'rooftop':   # 12-07 (owner: "all three combined"): the nightclub, the sky lounge, the VIP helipad, through lit archways
                CAMQ = "document.querySelector('.portal.room').portal._state().cam"
                async def through(hid, to):
                    await tap(pg, hid)
                    try: await pg.wait_for_function(f"Math.abs({CAMQ} - {to}) < 0.003", timeout=WAIT)
                    except Exception: pass
                    return await pg.evaluate(CAMQ)
                c1 = await through('to-lounge', 1.05); await shot(pg, 'rooftop-lounge')
                c2 = await through('to-helipad', 2.1); await shot(pg, 'rooftop-helipad')
                ok(abs(c1 - 1.05) < 0.01 and abs(c2 - 2.1) < 0.01 and '\u2191 the sky' in await pg.evaluate(CHIPS), f'the rooftop: an arch to the sky lounge, another to the helipad, where the dish goes up ({c1:.3f}, {c2:.3f})')
                c3 = await through('back-lounge', 1.05); c4 = await through('to-club', 0)
                ok(abs(c3 - 1.05) < 0.01 and abs(c4) < 0.01, f'and the arches lead back to the club ({c3:.3f}, {c4:.3f})')
            hi, lo, nd = await terminal(pg)
            ok(nd >= 40 and hi > 120 and lo < hi * 0.5, f'locked {name}: the terminal is lit and its padlock is on it (the keyhole is a dark dot: {lo:.0f} against {hi:.0f}, {nd} dots)')
            for th in ('l1', 'g1', 'lock'):
                await tap(pg, th); await up_sheet(pg); s = await pg.evaluate(SHEET)
                form = await pg.evaluate(VIS, '#d-buy'); btn = ' '.join((await pg.inner_text('#d-buy button')).split())
                ok(s['seen'] and s['show'] == 'buy' and s['hash'] == '#buy' and form and PRICE[name] in btn, f'locked {name}: a tap on {th} brings up the way to buy, with the price ({btn.strip()})')
                if name == 'rooftop' and th == 'g1':
                    await pg.wait_for_timeout(900); cg = await pg.evaluate("document.querySelector('.portal.room').portal._state().cam")
                    ok(abs(cg - 1.05) < 0.01, f'the camera stays in the sky lounge behind the sheet after a tap on the gold case ({cg:.3f})')
                if th == 'l1':
                    ok(not await pg.evaluate(VIS, '.d-read') and await pg.locator('.d-reads a').count() == 0 and await pg.locator('#things a[data-open="lesson"]').count() == 0, f'locked {name}: nothing of a lesson is on the page')
                    await shot(pg, name + '-buy'); await pg.go_back(); await pg.wait_for_timeout(600)
                    ok(not (await pg.evaluate(SHEET))['open'] and path in pg.url, '"back" closes the sheet: the room again')
                else: await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(600)
            code = await pg.evaluate("fetch('/api/lesson?d=' + document.getElementById('district').dataset.id + '&s=x&k=').then(r => r.json()).then(j => j.ok === true)")
            ok(code is False, f'locked {name}: the server gives no lesson without a pass')
        await tap(pg, 'up'); got, white, dark = await frames(pg, 13, 90, 'up-sky')
        try: await pg.wait_for_function("document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal.room === 'sky'", timeout=WAIT); sky = True
        except Exception: sky = False
        ok(sky and white < 0.5 and dark > 6, f'UP from the rooftop: the dish goes into the night sky ({pg.url}, {white:.0%}, {dark:.0f})')
        await shot(pg, 'sky')
        for back_to in ('/d/rooftop-hq', '/d/the-studio', '/d/the-lab', '/free'):
            await pg.go_back(wait_until='load')
            try: await room(pg); here = back_to in pg.url and not (await pg.evaluate(SHEET))['open']
            except Exception: here = False
            ok(here, f'"back" steps down to {back_to}: the room, settled, no sheet ({pg.url.split("/")[-1]})')
        # down the hatch
        await pg.goto(BASE + '/d/the-lab', wait_until='load'); await room(pg); await tap(pg, 'down')
        try: await pg.wait_for_url('**/free', timeout=WAIT); went = True
        except Exception: went = False
        ok(went and await pg.evaluate("window.__arriveVia") == 'up', f'the hatch goes DOWN to the guide shop, which opens out from its ladder ({pg.url})')
        # a link straight to a lesson, with no pass: the way to buy
        await pg.goto(BASE + '/d/the-lab?l=tokens-explained', wait_until='load'); await room(pg); await up_sheet(pg); s = await pg.evaluate(SHEET)
        ok(s['show'] == 'buy' and await pg.evaluate(VIS, '#d-buy') and not await pg.evaluate(VIS, '.d-read'), 'a link to a lesson without a pass shows the way to buy, and no lesson')
        # the foot of the sheet can be read (ink on cream), and a server that does not answer sells nothing
        foot = await pg.evaluate("(() => { const a = document.querySelector('main .foot a'), c = getComputedStyle(a).color.match(/\\d+/g).map(Number), b = getComputedStyle(document.getElementById('main')).backgroundColor.match(/\\d+/g).map(Number); return [c[0] + c[1] + c[2], b[0] + b[1] + b[2]]; })()")
        ok(foot[1] - foot[0] > 300, f'the links at the foot of the sheet are dark on the cream ({foot})')
        await pg.route('**/api/district*', lambda r: r.abort())
        await pg.goto(BASE + '/d/the-studio', wait_until='load'); await room(pg); await tap(pg, 'l1'); await up_sheet(pg)
        ok(await pg.evaluate(VIS, '.d-error') and not await pg.evaluate(VIS, '#d-buy') and not await pg.evaluate(VIS, '.d-read'), 'the server does not answer: the sheet says so, with no buy form and no lesson')
        await pg.unroute('**/api/district*')
        ok(not errs, f'no script errors on the way ({errs[:2]})')
        await ctx.close()

        # ---- 2. with a pass: the things are the lessons and the downloads
        if PASS:
            ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
            await pg.goto(BASE + '/d/the-lab?k=' + PASS, wait_until='load'); await room(pg)
            await pg.wait_for_selector('#things a[data-open="lesson"]', state='attached', timeout=WAIT); await pg.wait_for_timeout(900)
            names = await pg.eval_on_selector_all('#things a[data-open="lesson"]', 'els => els.map(a => [a.dataset.thing, a.dataset.id, a.textContent])')
            chips = await pg.evaluate(CHIPS); lit = await wall(pg)
            ok(len(names) == 16 and not any(c.startswith('unlock') for c in chips) and 'k=' not in pg.url, f'a pass opens the lab: sixteen lessons by name in the list, no price in the room, the pass out of the address ({len(names)}, {chips})')
            ok(lit > dim * 1.6, f'the room lights up: the wall of screens is {lit / dim:.1f} times as bright as in the locked lab')
            await shot(pg, 'lab-open')
            hi, lo, nd = await terminal(pg)
            ok(nd >= 40 and hi < 120 and lo > hi * 0.66, f'in the open lab the terminal is a dark screen with no padlock on it: every dot of it is one colour ({lo:.0f} to {hi:.0f}, {nd} dots)')
            await tap(pg, 'l3'); await up_sheet(pg); await pg.wait_for_function("document.querySelector('.d-title').textContent.length > 3", timeout=WAIT)
            s = await pg.evaluate(SHEET); t3 = await pg.inner_text('.d-title')
            ok(s['show'] == 'lesson' and f"l={names[2][1]}" in s['search'] and t3.strip().lower() == names[2][2].strip().lower() and await pg.evaluate(VIS, '.d-read') and not await pg.evaluate(VIS, '.d-reads'), f'the third screen is the third lesson, alone in the sheet ("{t3}")')
            await shot(pg, 'lab-lesson')
            bare = await pg.evaluate("""() => { const out = [], w = document.createTreeWalker(document.querySelector('.d-read .post-body'), NodeFilter.SHOW_TEXT);
              for (let n; (n = w.nextNode());) { if (n.parentElement.closest('a, pre, code')) continue; const m = n.textContent.match(/https?:\\/\\/\\S+|(?:wyattworldwide|teroir)\\.com\\S*/g); if (m) out.push(...m); } return out; }""")
            selfs = await pg.evaluate("(() => { const here = location.pathname + location.search; return [...document.querySelectorAll('main a[href]')].filter(a => { const u = new URL(a.href, location.href); return u.origin === location.origin && u.pathname + u.search === here && !u.hash; }).length; })()")
            ok(bare == [] and selfs == 0, f'in a lesson: no address left as plain text, and no link that leads to the page you are on ({bare[:1]}, {selfs})')
            nx = ' '.join((await pg.inner_text('.d-next a')).split()); await pg.locator('.d-next a').click(); await pg.wait_for_function(f"document.querySelector('.d-title').textContent.trim().toLowerCase() === {names[3][2].strip().lower()!r}", timeout=WAIT)
            ok(names[3][2].strip().lower() in nx.lower() and f"l={names[3][1]}" in pg.url, f'"next" opens the next lesson in place ({nx.strip()})')
            await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(900); s = await pg.evaluate(SHEET)
            ok(not s['open'] and 'l=' not in pg.url and '/d/the-lab' in pg.url, f'the close button puts the sheet away, however many lessons deep: the room ({pg.url.split("/")[-1]})')
            await tap(pg, 'list'); await up_sheet(pg); s = await pg.evaluate(SHEET); rows = await pg.locator('.d-reads a').count()
            ok(s['show'] == 'lessons' and s['hash'] == '#lessons' and rows == 16 and await pg.evaluate(VIS, '.d-reads'), f'the clipboard is the list of lessons by name ({rows})')
            await pg.locator('.d-reads a').nth(5).click(); await pg.wait_for_function(f"document.querySelector('.d-title').textContent.trim().toLowerCase() === {names[5][2].strip().lower()!r}", timeout=WAIT); await pg.wait_for_timeout(300)
            ok((await pg.evaluate(SHEET))['show'] == 'lesson', 'a row opens its lesson')
            await pg.locator('.d-back').click(); await pg.wait_for_timeout(500); s = await pg.evaluate(SHEET)
            ok(s['show'] == 'lessons' and await pg.locator('.d-reads [aria-current]').count() == 0, '"all lessons" shows the list again')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(900); ok(not (await pg.evaluate(SHEET))['open'] and 'l=' not in pg.url, 'Escape closes it all the way to the room')
            await tap(pg, 'g2'); await up_sheet(pg); s = await pg.evaluate(SHEET); links = await pg.eval_on_selector_all('.d-files a', 'els => els.map(a => a.href)')
            ok(s['show'] == 'files' and len(links) == 3 and all('/api/guide?t=' in u for u in links) and await pg.evaluate(VIS, '.d-files'), f'a flask is the downloads: three signed links ({len(links)})')
            await pg.go_back(); await pg.wait_for_timeout(600); ok(not (await pg.evaluate(SHEET))['open'], '"back" closes the downloads')
            await tap(pg, 'lock'); await up_sheet(pg); s = await pg.evaluate(SHEET)
            ok(s['show'] == 'lessons' and not await pg.evaluate(VIS, '#d-buy'), 'in an open room the terminal sells nothing: a tap on it shows the lessons')
            await pg.locator('.d-reads a').nth(15).click(); await pg.wait_for_function(f"document.querySelector('.d-title').textContent.trim().toLowerCase() === {names[15][2].strip().lower()!r}", timeout=WAIT); await pg.wait_for_timeout(300)
            nx = ' '.join((await pg.inner_text('.d-next a')).split()); await pg.locator('.d-next a').click()
            try: await pg.wait_for_url('**/d/the-studio', timeout=WAIT); went = True
            except Exception: went = False
            ok(went and 'next district' in nx and 'arriving' in (await pg.evaluate('window.__cls0') or '') and await pg.evaluate("window.__arriveVia") == 'down', f'after the last lesson, "{nx}" puts the sheet away and climbs the ladder: the studio, out from its hatch')
            await room(pg); ok(not (await pg.evaluate(SHEET))['open'], 'and the studio is a room, with no sheet up')
            await pg.go_back(wait_until='load'); await room(pg); ok('/d/the-lab' in pg.url and 'l=' not in pg.url and not (await pg.evaluate(SHEET))['open'], f'"back" from there is the lab, with no lesson reopened ({pg.url.split("/")[-1]})')
            # the shop's shelves: a guide this device holds is lit like the free ones
            await pg.goto(BASE + '/free', wait_until='load'); await room(pg); await pg.wait_for_timeout(2500); mine = await shelves(pg); await shot(pg, 'shop-owned')
            ok(mine > PLAIN * 1.4, f"in the guide shop, the upgrades this device holds are lit on the shelves ({mine / PLAIN:.2f} times the brightness of a visitor's shelves)")
            # a link straight to a lesson
            await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + f'/d/the-lab?l={names[1][1]}', wait_until='load'); await room(pg); await up_sheet(pg)
            await pg.wait_for_function(f"document.querySelector('.d-title').textContent.trim().toLowerCase() === {names[1][2].strip().lower()!r}", timeout=WAIT)
            await pg.locator('.d-next a').click(); await pg.wait_for_timeout(800); await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(1000); s = await pg.evaluate(SHEET)
            ok(not s['open'] and 'l=' not in pg.url and '/d/the-lab' in pg.url, f'opened by a link, then one lesson on: close still lands in the room, and stays closed ({pg.url.split("/")[-1]})')
            await pg.go_back(wait_until='load'); await pg.wait_for_timeout(700)
            ok('/blog' in pg.url or not (await pg.evaluate(SHEET))['open'], f'"back" after that does not reopen a lesson ({pg.url.split("/")[-1]})')
            # the studio and the rooftop
            await pg.goto(BASE + '/d/the-studio', wait_until='load'); await room(pg); await pg.wait_for_selector('#things a[data-open="lesson"]', state='attached', timeout=WAIT); await pg.wait_for_timeout(600)
            await tap(pg, 'l1'); await up_sheet(pg); await pg.wait_for_function("document.querySelector('.d-title').textContent.length > 3", timeout=WAIT)
            ok((await pg.evaluate(SHEET))['show'] == 'lesson' and not await pg.evaluate(VIS, '.d-back'), f"the studio's giant screen is its lesson (\"{await pg.inner_text('.d-title')}\"); with one lesson there is no list to go back to")
            await shot(pg, 'studio-lesson'); await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(700)
            await pg.goto(BASE + '/d/rooftop-hq', wait_until='load'); await room(pg); await pg.wait_for_selector('#things a[data-open="files"]', state='attached', timeout=WAIT); await pg.wait_for_timeout(600)
            await shot(pg, 'rooftop-open')
            await tap(pg, 'g1'); await up_sheet(pg); n = await pg.locator('.d-files a').count()
            ok((await pg.evaluate(SHEET))['show'] == 'files' and n >= 10, f"the gold case in the sky lounge holds every guide ({n} downloads)")
            await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(700)
            await tap(pg, 'l1'); await up_sheet(pg); await pg.wait_for_function("document.querySelector('.d-title').textContent.length > 3", timeout=WAIT)
            ok((await pg.evaluate(SHEET))['show'] == 'lesson', f"the DJ booth is the rooftop's lesson (\"{await pg.inner_text('.d-title')}\")")
            ok(not errs, f'no script errors with a pass ({errs[:2]})')
            await ctx.close()

        # ---- 3. reduced motion (cuts), the keyboard, a desktop
        ctx = await ww(await b.new_context(**phone, reduced_motion='reduce')); pg = await ctx.new_page()
        await pg.goto(BASE + '/free', wait_until='load'); await pg.wait_for_function(ROOM, timeout=WAIT); await pg.wait_for_timeout(400); await tap(pg, 'up')
        try: await pg.wait_for_url('**/d/the-lab', timeout=WAIT); went = True
        except Exception: went = False
        await pg.wait_for_function(ROOM, timeout=WAIT); await pg.wait_for_timeout(500)
        s0 = await pg.evaluate("document.querySelector('.portal.room').portal._state()")
        ok(went and 'arriving' not in (await pg.evaluate('window.__cls0') or '') and not s0['running'] and s0['white'] == 0, 'reduced motion: up is a cut, and the lab stands still')
        await tap(pg, 'l7'); await pg.wait_for_timeout(400); ok((await pg.evaluate(SHEET))['show'] == 'buy', 'reduced motion: a thing opens at once')
        await ctx.close()
        ctx = await ww(await b.new_context(viewport={'width': 1280, 'height': 800})); pg = await ctx.new_page()
        await pg.goto(BASE + '/d/the-studio', wait_until='load'); await room(pg)
        await pg.locator('#things a[data-thing="lock"]').focus()
        vis = await pg.evaluate("(() => { const r = document.getElementById('things').getBoundingClientRect(); return r.width > 200 && r.height > 60; })()")
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700)
        ok(vis and (await pg.evaluate(SHEET))['show'] == 'buy', 'by keyboard, on a desktop: the list opens as a panel and Enter brings up the way to buy')
        inside = []
        for key in ('Shift+Tab', 'Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab'):
            await pg.keyboard.press(key); inside.append(await pg.evaluate("document.getElementById('main').contains(document.activeElement) && document.activeElement !== document.body"))
        ok(all(inside), f'by keyboard: Tab and Shift+Tab go round inside the open sheet, never to the list under it ({inside})')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
        await pg.locator('#things a[data-thing="up"]').focus(); await pg.keyboard.press('Enter')
        try: await pg.wait_for_url('**/d/rooftop-hq', timeout=WAIT); went = True
        except Exception: went = False
        ok(went, 'by keyboard: Enter on the way up goes up')
        await ctx.close()
        await b.close()
    print('all good' if not bad else f'{len(bad)} FAILED')
    sys.exit(1 if bad else 0)
asyncio.run(main())
