#!/usr/bin/env python3
"""Inside the guide shop (Free Street as a room), end to end, in a real (headless) browser against a running copy of the site.
  <playwright python> scripts/shop_e2e.py http://127.0.0.1:8793 [--shots DIR] [--gl] [--engine webkit]
(--engine webkit: the same walk in Playwright's WebKit as an iPhone; see scripts/ww_engine.py.)
On a Pages preview address the world's pages live under /ww: give https://<branch>.teroir-site.pages.dev/ww
Every request to the address carries `x-ww-preview: 1` (the worker's own switch for wyattworldwide.com).
Walks the owner's path as a phone: the hub's door on Free Street goes IN (the zoom, the door's light, the same light on
the next page, then the room: never a white or blank frame), the room fills the screen, each thing opens its part of the
page as a sheet and closes back into the room (back button, close button, Escape, the shade), the ladder goes up, the
door goes out. Then: old addresses and deep links, the keyboard, reduced motion, no script, a desktop. Exit 1 on any miss.
(The rooms above the shop, and their lessons with a pass: scripts/rooms_e2e.py.)"""
import asyncio, io, os, sys
import ww_engine as E   # first: it sets up the engine before Playwright starts
from playwright.async_api import async_playwright
from PIL import Image

args = sys.argv[1:]
SHOTS = ''
if '--shots' in args: i = args.index('--shots'); SHOTS = args[i + 1]; del args[i:i + 2]
GL = '--gl' in args
if GL: args.remove('--gl')
BASE = args[0].rstrip('/'); WAIT = 45000 if GL else 9000
ORIGIN = '/'.join(BASE.split('/')[:3])
if GL:   # software GL shows only a few frames a second: every fixed pause is six times longer there
    from playwright.async_api import Page
    _pause = Page.wait_for_timeout
    async def _slow(self, ms): await _pause(self, ms * 6)
    Page.wait_for_timeout = _slow
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: bad.append(what)
phone = E.phone(1)
ROOM = "document.querySelector('.portal.room') && document.querySelector('.portal.room').portal && document.querySelector('.portal.room').portal._state().cols"
SETTLED = "(() => { const p = document.querySelector('.portal.room, .portal.world'); if (!p || !p.portal) return false; const s = p.portal._state(); return s.cols && Math.abs(s.Z - 1) < 0.001 && s.white < 0.01; })()"
HTML = "document.documentElement.className"
# where a thing is on the page: the scene's own data, through the same sums the renderer uses
SPOT = """async id => { const m = await import('/ww/portal/scenes/shop.js'), h = m.rooms.shop().hotspots.find(x => x.id === id), p = document.querySelector('.portal.room'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
  return [r.left + (h.x + h.w / 2 - s.cam + s.cols / s.unit / 2) * s.unit * d, r.top + (h.y + h.h / 2 - s.camY - (1 - s.rows / s.unit)) * s.unit * d]; }"""
HUBSPOT = """([wx, wy]) => { const p = document.getElementById('world'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
  return [r.left + (wx - s.cam + s.cols / s.unit / 2) * s.unit * d, r.top + (wy - s.camY - (1 - s.rows / s.unit)) * s.unit * d]; }"""
SHEET = "(() => { const m = document.getElementById('main'), c = getComputedStyle(m), r = m.getBoundingClientRect(); return { open: document.documentElement.classList.contains('sheet-open'), seen: c.visibility === 'visible' && r.top < innerHeight - 40, top: r.top, show: m.dataset.show || '', inert: m.inert, hash: location.hash, count: document.getElementById('gc-count').textContent.trim() }; })()"
ACTIVE = "(() => { const t = document.getElementById('gc-track'), mid = t.getBoundingClientRect().left + t.clientWidth / 2; let best = null, bd = 1e9; for (const s of document.querySelectorAll('.gc-slide')) { const r = s.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = s; } } return best.dataset.guide; })()"

async def ww(ctx):
    await ctx.set_extra_http_headers({'x-ww-preview': '1'})
    if GL: await ctx.add_init_script("window.__dots = 'gl'")
    await ctx.add_init_script("window.__cls0 = ''; new MutationObserver(() => { const d = document.documentElement; if (d && d.classList.contains('arriving')) window.__cls0 = 'arriving'; }).observe(document, { attributes: true, subtree: true, childList: true, attributeFilter: ['class'] })")   # was the door's light ever on this page? (asked at any one moment, a fast page has already let it go)
    return ctx
async def tap(pg, id, touch=True):
    try: await pg.wait_for_function(SETTLED, timeout=WAIT)   # a thing is where the scene's sums say only once the room stands still (a slow renderer is still zooming back out)
    except Exception: pass
    x, y = await pg.evaluate(SPOT, id)
    if touch: await pg.touchscreen.tap(x, y)
    else: await pg.mouse.click(x, y)
LIT = "document.querySelector('.portal.room').portal._state().lit"
CAM = "document.querySelector('.portal.room').portal._state().cam"
async def through(pg, id, to):
    """a tap on a curtain (or a way back): the camera glides to that part of the room; -> where it came to rest"""
    await tap(pg, id)
    try: await pg.wait_for_function(f"(() => {{ const s = document.querySelector('.portal.room').portal._state(); return Math.abs(s.cam - {to}) < 0.003; }})()", timeout=WAIT)
    except Exception: pass
    await pg.wait_for_timeout(250); return await pg.evaluate(CAM)
async def room(pg):
    await pg.wait_for_function(ROOM, timeout=WAIT); await pg.wait_for_function(SETTLED, timeout=WAIT); await pg.wait_for_timeout(250)
async def frames(pg, n, gap, name):
    """screenshots across a move; -> (how many were taken, the brightest frame's mean, the darkest scene area's mean)"""
    hi, lo, got = 0, 255, 0
    for i in range(n):
        try:
            png = await pg.screenshot(**E.css())
            im = Image.open(io.BytesIO(png)).convert('L')
            if E.WEBKIT and im.getextrema()[1] == 0: continue   # every pixel black, the top bar too: WebKit's snapshot of the next page before it has painted anything. Not a frame that was on the screen (the old page still is); scripts/ww_journey.py judges the real frames, from a recording.
            scene = im.crop((0, 60, im.width, im.height - 60)); px = scene.tobytes(); mean = sum(px) / len(px)
            white = sum(1 for v in px if v > 250) / len(px)
            hi = max(hi, white); lo = min(lo, mean); got += 1
            if SHOTS: im.save(os.path.join(SHOTS, f'{name}-{i:02d}.png'))
        except Exception: pass
        await pg.wait_for_timeout(gap)
    return got, hi, lo

async def main():
    async with async_playwright() as pw:
        b = await E.launch(pw, GL)
        # ---- 1. the owner's path, as a phone: hub -> the door on Free Street -> IN
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); errs = []; asked = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
        pg.on('request', lambda r: asked.append(r.url) if not r.url.startswith(ORIGIN) and not r.url.startswith('data:') else None)
        await pg.goto(BASE + '/#free-street', wait_until='load'); await pg.wait_for_function("document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal._state().cols", timeout=WAIT)
        await pg.wait_for_function("document.getElementById('world').portal.place === 'free-street'", timeout=WAIT); await pg.wait_for_timeout(900)
        labels = await pg.evaluate("[...document.querySelectorAll('#world .portal-label')].filter(e => e.style.visibility === 'visible').map(e => e.textContent.trim())")
        ok('guides' in labels and 'start' not in labels, f'Free Street has one door in: the shop ({labels})')
        x, y = await pg.evaluate(HUBSPOT, [1.5 - 0.1, 0.7]); await pg.touchscreen.tap(x, y)
        got, white, dark = await frames(pg, 16, 90, 'in')
        try: await pg.wait_for_url('**/free?src=hub', timeout=WAIT); went = True
        except Exception: went = False
        ok(went, f'a tap on the shop door goes to the guide shop ({pg.url})')
        ok(got >= 10 and white < 0.5, f'through the door there is never a white frame (most white: {white:.0%} of the scene, over {got} frames)')
        ok(dark > 12, f'and never a blank dark one (darkest frame: {dark:.0f} of 255)')
        ok('arriving' in (await pg.evaluate('window.__cls0') or ''), "the shop's page starts in the door's light, before any script of the scene has run")
        await room(pg)
        ok('arriving' not in await pg.evaluate(HTML) and 'room-on' in await pg.evaluate(HTML), 'then the light opens into the room')
        st = await pg.evaluate("(() => { const p = document.querySelector('.portal.room'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(); return { room: p.portal.room, w: r.width, h: r.height, top: r.top, vh: innerHeight, vw: innerWidth, doc: document.documentElement.scrollHeight }; })()")
        ok((await pg.evaluate("document.querySelector('.portal.room').portal._state().backend")) == E.backend(GL), f"drawn by the {'WebGL' if E.backend(GL) == 'gl' else 'plain canvas'} renderer")
        ok(st['room'] == 'shop' and st['w'] >= st['vw'] - 1 and st['h'] >= st['vh'] * 0.82 and st['doc'] <= st['vh'] + 1, f"you are INSIDE: the room fills the phone's screen and nothing scrolls ({st['w']:.0f}x{st['h']:.0f} of {st['vw']}x{st['vh']})")
        s = await pg.evaluate(SHEET)
        ok(not s['open'] and not s['seen'] and s['inert'], 'the cream sheet is not what you land on: it is down and out of reach')
        ok(await pg.locator('.steps, .step').count() == 0, 'no 1-2-3 step tiles: the room leads')
        chips = await pg.evaluate("[...document.querySelectorAll('.portal.room .portal-label')].filter(e => e.style.visibility === 'visible').map(e => e.textContent.trim())")
        ok(len(chips) == 3 and len(' '.join(chips)) < 40, f'few words in the room: {chips}')
        if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'room.png'))

        # ---- 2. things: a book is its card
        await tap(pg, 'ai-starter-kit'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(700)
        s = await pg.evaluate(SHEET)
        ok(s['seen'] and s['show'] == 'guides' and s['hash'] == '#g=ai-starter-kit' and await pg.evaluate(ACTIVE) == 'ai-starter-kit' and not s['inert'], f"a tap on a book brings its card up ({s['hash']}, card {s['count']})")
        ok(90 < s['top'] < st['vh'] * 0.3, f"the sheet leaves the room in sight above it (its top is at {s['top']:.0f} px)")
        ok(await pg.evaluate("getComputedStyle(document.getElementById('news')).display") == 'none', 'the sheet shows the thing you tapped and nothing else')
        # 12-07 (owner's screenshot): the round-hole mask over a card's picture ran 29 px down over the label row ("guide.01 . open .
        # free") and its hole edges struck through the letters. Every card's mask covers its picture exactly, never the label.
        mk = await pg.evaluate("[...document.querySelectorAll('.gc-screen')].map(sc => { const c = sc.querySelector('canvas'), m = sc.querySelector('.dots-mask'), l = sc.querySelector('.gc-status'); if (!m || !c || !c.getBoundingClientRect().width) return null; const a = c.getBoundingClientRect(), b = m.getBoundingClientRect(), t = l ? l.getBoundingClientRect() : null; return [Math.abs(a.top - b.top) + Math.abs(a.bottom - b.bottom) + Math.abs(a.left - b.left) + Math.abs(a.right - b.right), t ? b.bottom - t.top : -1]; }).filter(Boolean)")
        ok(len(mk) >= 10 and all(d < 1 and over <= 0.5 for d, over in mk), f'every card\'s hole mask lies exactly on its picture and never over its label row ({len(mk)} cards; worst: {max((d for d, _ in mk), default=-1):.1f} px off, {max((o for _, o in mk), default=-1):.1f} px over the label)')
        if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'book.png'))
        await pg.go_back(); await pg.wait_for_timeout(700); s = await pg.evaluate(SHEET)
        ok(not s['open'] and not s['seen'] and s['hash'] == '' and '/free' in pg.url, 'the back button closes the sheet: you are in the room again')
        # 12-07, the guides suite: a red velvet curtain under a buzzing BACKROOM sign leads to the upgrades in their cases;
        # a black curtain with a gold chain across it, THE DEN, to the all-access pass. Each has its way back.
        lit0 = set(await pg.evaluate(LIT))
        ok('chain' in lit0 and 'chain-down' not in lit0 and 'neon-back' in lit0 and not [x for x in lit0 if x.startswith('g-')], f'a first visit: the chain hangs across THE DEN, the BACKROOM sign is lit, no guide glows yet ({sorted(x for x in lit0 if x.startswith(("g-", "chain")))})')
        at = await through(pg, 'backroom', 1.1); ok(abs(at - 1.1) < 0.01, f'a tap on the red curtain goes through to the backroom (camera at {at:.3f})')
        if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'backroom.png'))
        await tap(pg, 'prompting-101'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(700)
        card = await pg.evaluate("(() => { const s = document.querySelector('.gc-slide[data-guide=\"prompting-101\"]'); return { price: s.querySelector('.gd-price').textContent, form: !!s.querySelector('form[action=\"/api/checkout\"]') }; })()")
        ok(await pg.evaluate(ACTIVE) == 'prompting-101' and card['price'].startswith('$') and card['form'], f"an upgrade shows its price on the thing you tapped, and its buy form opens from it ({card['price']})")
        code = await pg.evaluate("fetch('/api/g?id=prompting-101&card=1').then(r => r.status)")
        ok(code == 403, f'the lock is where it was: the server gives nothing of a paid guide ({code})')
        await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(600); s = await pg.evaluate(SHEET)
        ok(not s['open'] and s['hash'] == '', 'the close button puts it back')
        at = await through(pg, 'den', 2.3); ok(abs(at - 2.3) < 0.01, f'a tap on THE DEN\'s curtain goes through to the den (camera at {at:.3f})')
        if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'den.png'))
        await tap(pg, 'bundle'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(600)
        ok(await pg.evaluate(ACTIVE) == 'bundle', 'the gold ticket in the den is the all-access pass')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600); ok(not (await pg.evaluate(SHEET))['open'], 'Escape closes the sheet')
        a1 = await through(pg, 'back', 1.1); a0 = await through(pg, 'front', 0)
        ok(abs(a1 - 1.1) < 0.01 and abs(a0) < 0.01, f'the ways back: the den to the backroom, the backroom to the free room ({a1:.3f}, {a0:.3f})')
        await room(pg)
        c0 = await pg.evaluate(CAM); await pg.mouse.move(330, 600); await pg.mouse.down(); [await pg.mouse.move(330 - 24 * k, 600) for k in range(1, 11)]; await pg.mouse.up(); await pg.wait_for_timeout(900)
        c1 = await pg.evaluate(CAM); ok(c1 > c0 + 0.2, f'a drag walks you along the room toward the backroom (camera {c0:.2f} -> {c1:.2f})')
        await pg.evaluate("document.querySelector('.portal.room').portal.enter('front')"); await pg.wait_for_function(f"Math.abs({CAM}) < 0.003", timeout=WAIT); await pg.wait_for_timeout(300)
        await tap(pg, 'news'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(600); s = await pg.evaluate(SHEET)
        ok(s['show'] == 'news' and s['hash'] == '#news' and await pg.locator('#nw-email').is_visible() and await pg.evaluate("getComputedStyle(document.getElementById('guides')).display") == 'none', 'the bell is "new guides first": its form, alone')
        await pg.mouse.click(195, 90); await pg.wait_for_timeout(600); ok(not (await pg.evaluate(SHEET))['open'], 'a tap on the room above the sheet closes it')
        await tap(pg, 'note'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT)
        try: await pg.wait_for_function("!document.getElementById('start').hidden && document.getElementById('start-body').textContent.length > 200", timeout=WAIT); read = True
        except Exception: read = False
        s = await pg.evaluate(SHEET)
        ok(read and s['hash'] == '#start' and s['show'] == 'note', f"the note on the counter is \"start here\": the district's start page, in the sheet ({await pg.evaluate('document.getElementById(\"start-h\").textContent')})")
        if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'note.png'))
        await pg.go_back(); await pg.wait_for_timeout(600)

        # ---- 3. UP and OUT
        await tap(pg, 'up')
        try: await pg.wait_for_url('**/d/the-lab', timeout=WAIT); went = True
        except Exception: went = False
        ok(went, f'the ladder goes up to the lab ({pg.url})')
        await pg.go_back(wait_until='load'); await room(pg)
        ok('/free' in pg.url and not (await pg.evaluate(SHEET))['open'], '"back" from the lab is the room again, not the light')
        await tap(pg, 'out'); got, white, dark = await frames(pg, 14, 90, 'out')
        try: await pg.wait_for_url(BASE + '/#free-street', timeout=WAIT); went = True
        except Exception: went = False
        ok(went and white < 0.5 and dark > 12, f'the door goes back out to Free Street in the world, with no white or blank frame ({pg.url}, {white:.0%}, {dark:.0f})')
        if went:
            await pg.wait_for_function("document.getElementById('world') && document.getElementById('world').portal", timeout=WAIT); await pg.wait_for_function(SETTLED, timeout=WAIT)
            ok(await pg.evaluate("document.getElementById('world').portal.place") == 'free-street' and 'arriving' in (await pg.evaluate('window.__cls0') or ''), "the world opens out of the door's light, on Free Street")
        ok(not errs, f'no script errors on the way ({errs[:2]})')
        # ---- the device remembers (no accounts): a guide it opened (ww-opened) or holds (the server's library answer) glows, and the chain is down once the pass is held here
        cm = await ww(await b.new_context(**phone))
        await cm.add_init_script("try { localStorage.setItem('ww-opened', '[\"get-paid\"]'); } catch (e) {}")   # opened here before
        await cm.route('**/api/library*', lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":true,"open":["computer-use"],"passes":["rooftop-hq"],"kept":[]}'))   # the server's answer for a device that bought one upgrade and the pass (a walk cannot buy)
        pm = await cm.new_page(); merr = []; pm.on('pageerror', lambda e: merr.append(str(e)))
        await pm.goto(BASE + '/free', wait_until='load'); await room(pm); await pm.wait_for_timeout(900)
        lm = set(await pm.evaluate(LIT))
        ok({'g-get-paid', 'g-computer-use', 'b-computer-use', 'chain-down'} <= lm and 'chain' not in lm and 'g-repeat-task' not in lm and not merr, f"on this device: the guide it opened and the one it holds glow, the chain across THE DEN is down ({sorted(x for x in lm if x.startswith(('g-', 'chain', 'b-computer')))}{', ' + merr[0] if merr else ''})")
        if SHOTS: await pm.evaluate("document.querySelector('.portal.room').portal.enter('backroom')"); await pm.wait_for_timeout(1500); await pm.screenshot(path=os.path.join(SHOTS, 'remembered.png'))
        await cm.close()
        ok(not [u for u in asked if 'cloudflareinsights' not in u], f"nothing is asked of another site ({[u for u in asked if 'cloudflareinsights' not in u][:2]})")
        await ctx.close()

        # ---- 4. old addresses and links straight to a thing
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page()
        await pg.goto(BASE + '/d/free-street', wait_until='load'); await room(pg)
        ok('/free' in pg.url and not (await pg.evaluate(SHEET))['open'], f"Free Street's old address goes into the shop ({pg.url})")
        await pg.goto(BASE + '/d/free-street?l=start-here', wait_until='load'); await pg.wait_for_function(ROOM, timeout=WAIT)
        try: await pg.wait_for_function("!document.getElementById('start').hidden && document.documentElement.classList.contains('sheet-open')", timeout=WAIT); read = True
        except Exception: read = False
        ok(read and pg.url.endswith('/free#start'), f'a link to its start page opens the note in the shop ({pg.url})')
        await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(500); s = await pg.evaluate(SHEET)
        ok(not s['open'] and s['hash'] == '', 'opened by a link, the sheet still closes into the room')
        for link, show, want in (('/free#g=computer-use', 'guides', 'computer-use'), ('/free#buy', 'guides', ''), ('/free?guide=get-paid', 'guides', 'get-paid'), ('/free#news', 'news', '')):
            await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + link, wait_until='load'); await pg.wait_for_function(ROOM, timeout=WAIT); await pg.wait_for_timeout(900); s = await pg.evaluate(SHEET)
            ok(s['seen'] and s['show'] == show and (not want or await pg.evaluate(ACTIVE) == want), f'{link}: the sheet is up on what the link asks for')
        await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + '/free#read=repeat-task', wait_until='load')
        try: await pg.wait_for_function("!document.getElementById('gr').hidden && document.getElementById('gr-h').textContent.length > 3", timeout=WAIT); read = True
        except Exception: read = False
        ok(read, 'a link to a free guide still opens the guide itself, with no email and no pass')
        if read:
            await pg.locator('#gr-close').click(); await pg.wait_for_timeout(600); s = await pg.evaluate(SHEET)
            ok(await pg.evaluate("document.getElementById('gr').hidden") and s['seen'] and await pg.evaluate(ACTIVE) == 'repeat-task', 'closing the guide leaves its card, in the sheet')
        # review 12-06: an old link (?guide=) closed, another thing opened, then "back": the first sheet must not come up again
        await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + '/free?guide=repeat-task', wait_until='load'); await room(pg); await pg.wait_for_timeout(500)
        await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(500)
        ok('guide=' not in pg.url and not (await pg.evaluate(SHEET))['open'], f'closing a sheet an old link opened clears what asked for it ({pg.url})')
        await tap(pg, 'get-paid'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(500)
        await pg.go_back(); await pg.wait_for_timeout(600); s = await pg.evaluate(SHEET)
        ok(not s['open'] and '/free' in pg.url, 'then "back" from another thing is the room, not the first sheet again')
        # a reload with the sheet up (12-06): closing it is the room, and "back" from there leaves the shop: the room is not in the history twice
        A11Y = "(() => { const m = document.getElementById('main'), a = document.activeElement; return { role: m.getAttribute('role'), modal: m.getAttribute('aria-modal'), label: m.getAttribute('aria-label') || '', focusIn: m.contains(a), under: document.getElementById('room').inert && document.getElementById('things').inert }; })()"
        await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + '/free', wait_until='load'); await room(pg)
        d0 = await pg.evaluate(A11Y)
        await tap(pg, 'get-paid'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(600)
        d1 = await pg.evaluate(A11Y)
        ok(d1['role'] == 'dialog' and d1['modal'] == 'true' and len(d1['label']) > 2 and d1['focusIn'] and d1['under'], f"to a screen reader the open sheet is a dialog with a name, the focus is in it, and the room under it is out of reach ({d1})")
        await pg.reload(wait_until='load'); await room(pg); await pg.wait_for_timeout(600); s = await pg.evaluate(SHEET); d2 = await pg.evaluate(A11Y)
        ok(s['seen'] and s['hash'] == '#g=get-paid' and d2['role'] == 'dialog' and d2['focusIn'], f"a reload with the sheet up shows the same sheet, still a dialog with the focus in it ({s['hash']}, {d2})")
        await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(1000); s = await pg.evaluate(SHEET); d3 = await pg.evaluate(A11Y)
        ok(not s['open'] and s['hash'] == '' and d3['role'] is None and not d3['under'] and d0['role'] is None, f"closed, it is the room again and the page's plain main part, not a dialog ({d3})")
        await pg.go_back(wait_until='load'); await pg.wait_for_timeout(700)
        ok(pg.url.endswith('/blog'), f'then one "back" leaves the shop for the page before it: no extra step ({pg.url})')
        # whoever names the plain page (the page's head script is usually first), the dialog and the out-of-reach room go at once
        # (review 12-07). Named here by hand while a sheet is up, and read in the same turn: no clock can have helped.
        await pg.goto(BASE + '/free#g=get-paid', wait_until='load'); await room(pg); await pg.wait_for_timeout(500)
        d4 = await pg.evaluate("(() => { const m = document.getElementById('main'), was = m.getAttribute('role'); document.documentElement.classList.add('no-room'); return Promise.resolve().then(() => ({ was, role: m.getAttribute('role'), inert: document.getElementById('room').inert || document.getElementById('things').inert })); })()")
        ok(d4['was'] == 'dialog' and d4['role'] is None and not d4['inert'], f"the page turned plain with a sheet up: at once no dialog, and nothing out of reach ({d4})")
        # the guide reader over a sheet, then a reload (12-07; it was proven by reading the code only): closing the guide is
        # its card in the sheet, closing the sheet is the room, and one "back" leaves the shop: no step is left over
        await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + '/free', wait_until='load'); await room(pg)
        await tap(pg, 'repeat-task'); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT); await pg.wait_for_timeout(600)
        CARD = '.gc-slide[data-guide=repeat-task]'
        await pg.locator(CARD + ' .gc-front .gc-go').click()
        try:
            await pg.wait_for_function(f"(() => {{ const b = document.querySelector('{CARD} .gc-read'); return b && !b.disabled; }})()", timeout=WAIT)
            await pg.locator(CARD + ' .gc-read').click()
            await pg.wait_for_function("!document.getElementById('gr').hidden && document.getElementById('gr-h').textContent.length > 3", timeout=WAIT); read = True
        except Exception: read = False
        ok(read and pg.url.endswith('/free#read=repeat-task'), f'a free guide opens over its sheet from its card ({pg.url})')
        ok('g-repeat-task' in await pg.evaluate(LIT), 'and in the room behind it, that guide now glows')
        if read:
            await pg.reload(wait_until='load'); await room(pg)
            try: await pg.wait_for_function("!document.getElementById('gr').hidden && document.getElementById('gr-h').textContent.length > 3", timeout=WAIT); read = True
            except Exception: read = False
            await pg.locator('#gr-close').click(); await pg.wait_for_timeout(800); s = await pg.evaluate(SHEET)
            ok(read and await pg.evaluate("document.getElementById('gr').hidden") and s['seen'] and s['hash'] == '#g=repeat-task', f"after a reload, closing the guide is its card in the sheet ({s['hash']})")
            await pg.locator('.sheet-close').click(); await pg.wait_for_timeout(1000); s = await pg.evaluate(SHEET)
            ok(not s['open'] and s['hash'] == '', f"then closing the sheet is the room ({s['hash']})")
            await pg.go_back(wait_until='load'); await pg.wait_for_timeout(700)
            ok(pg.url.endswith('/blog'), f'and one "back" leaves the shop for the page before it ({pg.url})')
        # the keyboard and a screen reader: the list of things
        await pg.goto(BASE + '/free', wait_until='load'); await room(pg)
        n = await pg.locator('#things a[data-thing]').count()
        ok(n == 21, f'the list of things names all of them: 17 guides, the note, the bell, the way up, the way out ({n})')
        await pg.locator('#things a[data-thing="get-paid"]').focus()
        vis = await pg.evaluate("(() => { const r = document.getElementById('things').getBoundingClientRect(); return r.width > 200 && r.height > 100; })()")
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700); s = await pg.evaluate(SHEET)
        ok(vis and s['seen'] and await pg.evaluate(ACTIVE) == 'get-paid', 'by keyboard: the list opens as a panel, and Enter on a thing brings its sheet up')
        await ctx.close()

        # ---- 5. reduced motion: cuts; nothing is left running
        ctx = await ww(await b.new_context(**phone, reduced_motion='reduce')); pg = await ctx.new_page()
        await pg.goto(BASE + '/#free-street', wait_until='load'); await pg.wait_for_function("document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal._state().cols", timeout=WAIT); await pg.wait_for_timeout(500)
        x, y = await pg.evaluate(HUBSPOT, [1.5 - 0.1, 0.7]); await pg.touchscreen.tap(x, y)
        try: await pg.wait_for_url('**/free?src=hub', timeout=WAIT); went = True
        except Exception: went = False
        await pg.wait_for_function(ROOM, timeout=WAIT); await pg.wait_for_timeout(400)
        s0 = await pg.evaluate("document.querySelector('.portal.room').portal._state()")
        ok(went and 'arriving' not in (await pg.evaluate('window.__cls0') or '') and not s0['running'] and s0['white'] == 0, 'reduced motion: the door is a cut (no light carried), and the room stands still')
        await tap(pg, 'run-while-out'); await pg.wait_for_timeout(300); s = await pg.evaluate(SHEET)
        ok(s['seen'] and await pg.evaluate(ACTIVE) == 'run-while-out' and await pg.evaluate("getComputedStyle(document.getElementById('main')).transitionDuration") in ('0s', ''), 'reduced motion: a thing opens at once, with no slide')
        await ctx.close()

        # ---- 6. no script: a plain page
        ctx = await ww(await b.new_context(**phone, java_script_enabled=False)); pg = await ctx.new_page()
        await pg.goto(BASE + '/free', wait_until='load')
        ok(await pg.locator('.gc-slide[data-guide="repeat-task"] a[href="/g/repeat-task"]').is_visible() and await pg.locator('#things a[href="/d/the-lab"]').is_visible() and await pg.locator('#nw-email').count() == 1,
           'no script: the still, the ways on as plain links, and every card and form as a plain page')
        await pg.goto(BASE + '/d/free-street', wait_until='load'); await pg.wait_for_timeout(600)
        ok('/free' in pg.url or await pg.locator('a.btn[href="/free"]').is_visible(), f"no script: Free Street's old address still leads to the shop ({pg.url})")
        await ctx.close()

        # ---- 6b. review 12-06: the room's own script never arrives (a dropped request): after 7 s the page is a plain page, not a dead one
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page()
        await pg.route('**/ww/room.js*', lambda r: r.abort())
        await pg.goto(BASE + '/free', wait_until='load'); await pg.wait_for_timeout(7600)
        vis = await pg.evaluate("(() => { const m = document.getElementById('main'), c = getComputedStyle(m); return [document.documentElement.classList.contains('no-room'), c.visibility, c.position]; })()")
        ok(vis[0] and vis[1] == 'visible' and vis[2] != 'fixed' and await pg.locator('.gc-slide[data-guide="repeat-task"] h2').is_visible(), f'the room script lost (the scene still draws): a plain page after 7 s, every card in reach ({vis})')
        await ctx.close()
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page()
        await pg.route('**/ww/portal/boot.js*', lambda r: r.abort()); await pg.route('**/ww/room.js*', lambda r: r.abort())
        await pg.goto(BASE + '/free', wait_until='load'); await pg.wait_for_timeout(7600)
        vis = await pg.evaluate("(() => { const m = document.getElementById('main'), c = getComputedStyle(m); return [document.documentElement.classList.contains('no-room'), c.visibility, c.position]; })()")
        ok(vis[0] and vis[1] == 'visible' and vis[2] != 'fixed' and await pg.locator('.gc-slide[data-guide="repeat-task"] h2').is_visible(), f'no script of the room arrives at all: a plain page after 7 s, every card in reach ({vis})')
        await ctx.close()

        # ---- 7. a desktop: the same tall room, in the middle
        ctx = await ww(await b.new_context(viewport={'width': 1280, 'height': 800})); pg = await ctx.new_page()
        await pg.goto(BASE + '/free', wait_until='load'); await room(pg)
        r = await pg.evaluate("(() => { const c = document.querySelector('.portal.room canvas').getBoundingClientRect(); return [c.left, c.width, c.height, innerWidth]; })()")
        ok(r[1] <= r[2] * 0.7 and abs((r[0] + r[1] / 2) - r[3] / 2) < 4, f'on a wide screen the room stays a tall room, in the middle ({r[1]:.0f}x{r[2]:.0f})')
        await tap(pg, 'get-paid', touch=False); await pg.wait_for_timeout(800); s = await pg.evaluate(SHEET)
        ok(s['seen'] and s['hash'] == '#g=get-paid' and await pg.locator('.gc-slide[data-guide="get-paid"] h2').is_visible(), 'a click on a book opens its card')
        if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'desk.png'))
        await ctx.close()

        await b.close()   # (before the second browser starts: one WebKit at a time in the heavy-job pool)
        # ---- 8. a slow scene: the address asks for a sheet, the scene arrives only after the 7 s fallback. The sheet must come up again
        # with the room, never a room that cannot be touched under a sheet that is down (review 12-06). Last, in a browser of its own:
        # on WebKit a request held back by the walk (the 10 s late scene) can leave that browser stuck for every page after it (12-07,
        # three runs of four), which is the walk's own tool and not the site.
        b2 = await E.launch(pw, GL)
        ctx_slow = await b2.new_context(**phone); await ctx_slow.set_extra_http_headers({'x-ww-preview': '1'}); pg_s = await ctx_slow.new_page()
        async def late(route):
            await asyncio.sleep(10); await route.continue_()
        await pg_s.route('**/ww/portal/scenes/shop.js*', late)
        await pg_s.goto(BASE + '/free#g=ai-starter-kit', wait_until='commit')   # (not 'load': the page preloads its scene, so 'load' would wait for the late file)
        try: await pg_s.wait_for_function("document.documentElement.classList.contains('no-room')", timeout=8300)
        except Exception: pass
        f1 = await pg_s.evaluate("({ plain: document.documentElement.classList.contains('no-room'), role: document.getElementById('main').getAttribute('role'), inert: document.getElementById('room').inert })")
        try: await pg_s.wait_for_function("document.getElementById('room').portal && !document.documentElement.classList.contains('no-room')", timeout=WAIT); came = True
        except Exception: came = False
        await pg_s.wait_for_timeout(500)
        f2 = await pg_s.evaluate("({ open: document.documentElement.classList.contains('sheet-open'), role: document.getElementById('main').getAttribute('role'), inert: document.getElementById('room').inert, shown: getComputedStyle(document.querySelector('.sheet-close')).visibility })")
        ok(f1['plain'] and f1['role'] is None and not f1['inert'], f"a scene that is 10 s late: after 7 s the page is plain, and from that very moment the sheet is no dialog and nothing is inert (review 12-07: read at once, not after a grace) ({f1})")
        ok(came and f2['open'] and f2['role'] == 'dialog' and f2['inert'] and f2['shown'] == 'visible', f"then the scene arrives: the sheet that was asked for is up again as a dialog, with its close button; the room is not left untouchable under a sheet that is down ({f2})")
        try: await asyncio.wait_for(pg_s.unroute_all(behavior='ignoreErrors'), 15)
        except Exception: pass
        try: await asyncio.wait_for(b2.close(), 30)
        except Exception: print('note: the second browser did not close in 30 s (the walk goes on)')
    print('all good' if not bad else f'{len(bad)} FAILED')
    sys.exit(1 if bad else 0)
asyncio.run(main())
