#!/usr/bin/env python3
"""The W world (the hub), end to end, in a real (headless) browser against a running copy of the site.
  <playwright python> scripts/world_e2e.py http://127.0.0.1:8789 [--shots DIR] [--gl] [--engine webkit]
(--engine webkit: the same walk in Playwright's WebKit as an iPhone, with real finger drags; see scripts/ww_engine.py.)
Every request to the address carries `x-ww-preview: 1` (the worker's own switch for wyattworldwide.com).
Walks the brief as a phone: the beach with the title, swipe right to Free Street, swipe up the high rise (lab, studio,
rooftop, socials), the dot map, deep links, a tap on the shop opens the guides, a tap on the dish opens the sky and its
channels, locked doors show their price (and stop when this device holds a pass). Then a desktop: wheel, arrow keys,
mouse drag, the list of places by keyboard. Then reduced motion (instant cuts) and no script (a plain list of links).
Exit 1 on any miss."""
import asyncio, base64, json, os, sys, time
import ww_engine as E   # first: it sets up the engine before Playwright starts
from playwright.async_api import async_playwright

args = sys.argv[1:]
def opt(name):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return ''
SHOTS = opt('--shots')
GL = '--gl' in args
if GL: args.remove('--gl')
WAIT = 40000 if GL else 8000
if GL:   # software GL shows only a few frames a second: every fixed pause is six times longer there
    from playwright.async_api import Page
    _pause = Page.wait_for_timeout
    async def _slow(self, ms): await _pause(self, ms * 6)
    Page.wait_for_timeout = _slow
BASE = args[0].rstrip('/')
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: bad.append(what)

STATE = "(() => { const p = document.getElementById('world'); return p && p.portal ? { ...p.portal._state(), room: p.portal.room, hash: location.hash, path: location.pathname + location.search } : null; })()"
async def shot(pg, name):
    if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, name + '.png')); await pg.wait_for_timeout(400)
async def ready(pg):
    await pg.wait_for_function("document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal._state().cols", timeout=WAIT)
async def at(pg, place):
    """wait until the camera has settled on a place"""
    try:
        await pg.wait_for_function("id => { const a = document.getElementById('world').portal, s = a._state(), p = a.places().find(x => x.id === id); return a.place === id && p && Math.abs(s.cam - p.x) < 0.004 && Math.abs(s.camY - p.y) < 0.004; }", arg=place, timeout=WAIT)
        return True
    except Exception: return False
async def spot(pg, wx, wy):
    """page x, y of a point of the world (the street's own layer)"""
    return await pg.evaluate("""([wx, wy]) => { const p = document.getElementById('world'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
      return [r.left + (wx - s.cam + s.cols / s.unit / 2) * s.unit * d, r.top + (wy - s.camY - (1 - s.rows / s.unit)) * s.unit * d]; }""", [wx, wy])
swipe = E.swipe   # a finger swipe by (dx, dy) px: real touches, every move in between
async def labels(pg):
    return await pg.evaluate("[...document.querySelectorAll('#world .portal-label')].filter(l => { const r = l.getBoundingClientRect(), c = document.querySelector('#world canvas').getBoundingClientRect(); return getComputedStyle(l).opacity > 0.3 && !l.hidden && r.left > c.left - 4 && r.right < c.right + 4 && r.top > c.top - 4 && r.bottom < c.bottom + 4; }).map(l => l.textContent.trim())")
def token(district):
    body = base64.urlsafe_b64encode(json.dumps({'x': int(time.time() * 1000) + 86400000, 'd': 'district:' + district}).encode()).decode().rstrip('=')
    return body + '.not-a-real-signature'   # the page only reads it to change a label; the server would refuse it

async def main():
    async with async_playwright() as pw:
        b = await E.launch(pw, GL)
        out = []   # addresses on other sites the page tried to open (answered here, never fetched)
        async def ww(ctx):
            if GL: await ctx.add_init_script("window.__dots = 'gl'")
            async def add(route): await route.continue_(headers={**route.request.headers, 'x-ww-preview': '1'})
            async def away(route): out.append(route.request.url); await route.fulfill(status=200, content_type='text/html', body='<title>away</title>away')
            await ctx.route(lambda u: u.startswith(BASE), add)
            await ctx.route(lambda u: any(h in u for h in ('instagram.com', 'tiktok.com', 'youtube.com', '//x.com', 'teroir.com')), away)
            return ctx
        phone = E.phone(2) if E.WEBKIT else E.phone(2, user_agent='Mozilla/5.0 (Linux; Android 14) teroir-world-e2e/1 Mobile')

        # ---- 1. a phone: the beach, the swipes, the climb
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)   # a skipped page fade is reported as an error by this browser when the test jumps pages; it is not a script fault
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await pg.wait_for_timeout(600)
        s = await pg.evaluate(STATE)
        ok(s['place'] == 'home' and s['room'] == 'world' and s['hash'] == '', f"home is the beach ({s['place']}, {s['backend']})")
        ok(s['backend'] == E.backend(GL), f"drawn by the {'WebGL' if E.backend(GL) == 'gl' else 'plain canvas'} renderer ({s['backend']})")
        ok(s['dpr'] <= 1.5 + 1e-6, f"pixel ratio capped at 1.5 ({s['dpr']})")
        ok(await pg.evaluate("document.documentElement.scrollHeight <= innerHeight + 1 && document.querySelector('.ring-item, .pnl') === null"), 'one screen: nothing to scroll, no cards')
        ok('gulf.dusk' in await pg.inner_text('#world .portal-status'), 'the status line names the place')
        ok(await pg.evaluate("(() => { const g = k => document.querySelector(`.world-go [data-go=${k}]`); return !g('right').hidden && g('left').hidden && g('up').hidden && g('down').hidden; })()"), 'home shows one way on: right')
        ok(await pg.evaluate("document.querySelectorAll('.world-map i').length === 6 && [...document.querySelectorAll('.world-map i')].findIndex(d => d.classList.contains('is-here')) === 0"), 'the dot map has six places and marks this one')
        ok(await pg.evaluate("(() => { const r = document.getElementById('places').getBoundingClientRect(); return r.width <= 2 && document.querySelectorAll('#places a[href]').length >= 13; })()"), 'the list of places is in the page, out of sight')
        await shot(pg, 'w-01-home')
        await swipe(pg, 170, 0); ok(await at(pg, 'free-street'), 'swipe right: the beach turns into Free Street')
        ok((await pg.evaluate(STATE))['hash'] == '#free-street', 'the address follows: #free-street')
        ok('guides' in await labels(pg), f'the shop says "guides" ({await labels(pg)})'); await shot(pg, 'w-02-street')
        await swipe(pg, -170, 0); ok(await at(pg, 'home'), 'swipe left: back to the beach')
        ok((await pg.evaluate(STATE))['hash'] == '', 'home has a clean address')
        await swipe(pg, -170, 0); ok(await at(pg, 'free-street'), 'at the beach the other swipe also leads on (no dead swipe)')
        await swipe(pg, 0, -190); ok(await at(pg, 'lab'), 'swipe up: the climb, to the lab')
        ok(any(l.startswith('the lab') and '$97' in l for l in await labels(pg)), f'the lab is a lit window with its price at the door ({await labels(pg)})'); await shot(pg, 'w-03-lab')
        await swipe(pg, 0, -190); ok(await at(pg, 'studio'), 'up again: the studio')
        ok(any(l.startswith('the studio') and '$97' in l for l in await labels(pg)), 'the studio shows its price'); await shot(pg, 'w-04-studio')
        await swipe(pg, 0, -190); ok(await at(pg, 'rooftop'), 'up again: the rooftop')
        ok(any(l.startswith('rooftop') and '$499' in l for l in await labels(pg)), 'the rooftop shows the pass price'); await shot(pg, 'w-05-rooftop')
        await swipe(pg, 0, -190); ok(await at(pg, 'socials'), 'up again: the dish under the night sky')
        ok('socials' in await labels(pg) and (await pg.evaluate(STATE))['hash'] == '#socials', 'it says "socials"'); await shot(pg, 'w-06-socials')
        await swipe(pg, 0, 190); ok(await at(pg, 'rooftop'), 'swipe down: back to the rooftop')
        await swipe(pg, 26, 3); await pg.wait_for_timeout(500); ok(await at(pg, 'rooftop'), 'a small nudge snaps back to the place')
        ok(await pg.evaluate("[...document.querySelectorAll('.world-map i')].findIndex(d => d.classList.contains('is-here')) === 4"), 'the dot map follows')
        try: await pg.tap('.world-go [data-go=down]', timeout=3000)
        except Exception: pass
        ok(await at(pg, 'studio'), 'the chevrons walk too')
        ok(not errs, f'no script errors on the walk ({errs[:2]})')

        # ---- 2. deep links
        for pl in ('free-street', 'lab', 'studio', 'rooftop', 'socials'):
            await pg.goto(BASE + '/', wait_until='load'); await pg.goto(BASE + '/#' + pl, wait_until='load'); await pg.reload(wait_until='load'); await ready(pg)
            ok(await at(pg, pl), f'#{pl} lands on its place')

        # ---- 3. the doors
        await pg.goto(BASE + '/#free-street', wait_until='load'); await ready(pg); await at(pg, 'free-street'); await pg.wait_for_timeout(400)
        x, y = await spot(pg, 1.5 - 0.1, 0.7); await pg.touchscreen.tap(x, y)
        try: await pg.wait_for_url('**/free?src=hub', timeout=WAIT); went = True
        except Exception: went = False
        ok(went, f'a tap on the shop zooms through to the free guides ({pg.url})')
        if went:
            await pg.wait_for_selector('.gc-slide, .gc-card, [data-guide]', timeout=WAIT, state='attached')
            ok(await pg.evaluate("document.querySelectorAll('.gc-slide').length") >= 6, 'the guide cards are there')
            await pg.go_back(wait_until='load'); await ready(pg); ok(await at(pg, 'free-street'), '"back" returns to Free Street in the world')
        await pg.goto(BASE + '/#lab', wait_until='load'); await ready(pg); await at(pg, 'lab'); await pg.wait_for_timeout(400)
        x, y = await spot(pg, 1.5 - 0.03, -0.52); await pg.touchscreen.tap(x, y)
        try: await pg.wait_for_url('**/d/the-lab', timeout=WAIT); went = True
        except Exception: went = False
        ok(went, f'a tap on the lab window opens the lab (its own page decides what a pass opens) ({pg.url})')
        await pg.goto(BASE + '/#socials', wait_until='load'); await ready(pg); await at(pg, 'socials'); await pg.wait_for_timeout(400)
        x, y = await spot(pg, 1.5 - 0.08, -3.0); await pg.touchscreen.tap(x, y)
        try: await pg.wait_for_function("document.getElementById('world').portal.room === 'sky' && document.getElementById('world').portal._state().Z < 1.001 && document.getElementById('world').portal._state().white < 0.01", timeout=WAIT); went = True
        except Exception: went = False
        ok(went, 'a tap on the dish opens the night sky'); await pg.wait_for_timeout(500)
        ls = await labels(pg); ok(all(w in ls for w in ('instagram', 'tiktok', 'youtube', 'x', 'latest video')), f'the sky holds the channels ({ls})'); await shot(pg, 'w-07-sky')
        if went:
            pos = await pg.evaluate("""() => { const p = document.getElementById('world'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols;
              const f = (wx, wy) => [r.left + (wx - s.cam + s.cols / s.unit / 2) * s.unit * d, r.top + (wy - (1 - s.rows / s.unit)) * s.unit * d]; return { insta: f(-0.2, 0.22), back: f(0, 0.8) }; }""")
            await pg.touchscreen.tap(*pos['back'])
            try: await pg.wait_for_function("document.getElementById('world').portal.room === 'world' && document.getElementById('world').portal.place === 'socials'", timeout=WAIT); back = True
            except Exception: back = False
            ok(back, 'the dish in the sky leads back to the roof')
            await pg.wait_for_function("document.getElementById('world').portal._state().Z < 1.001 && document.getElementById('world').portal._state().white < 0.01", timeout=WAIT); await pg.wait_for_timeout(500)
            x, y = await spot(pg, 1.5 - 0.08, -3.0); await pg.touchscreen.tap(x, y)
            await pg.wait_for_function("document.getElementById('world').portal.room === 'sky' && document.getElementById('world').portal._state().Z < 1.001 && document.getElementById('world').portal._state().white < 0.01", timeout=WAIT); await pg.wait_for_timeout(500)
            await pg.touchscreen.tap(*pos['insta'])
            try: await pg.wait_for_url('**instagram.com/**', timeout=WAIT); went = True
            except Exception: went = False
            ok(went and any('instagram.com/_wyattworldwide_' in u for u in out), f'a tap on a star opens that channel ({pg.url})')
        # 12-07: the first picture comes as AVIF to a browser that takes it (about 60% of the JPEG), and the JPEG is not asked for too
        STILLS = "performance.getEntriesByType('resource').map(e => e.name.split('?')[0].split('/').pop()).filter(n => /^[a-z]+-(tall|wide)\\.(avif|jpg)$/.test(n))"
        # and the still is held under the scene until its first frame is drawn (boot.js: is-held; review 12-07): what the screen shows then
        await pg.add_init_script("addEventListener('DOMContentLoaded', () => { const r = document.querySelector('.portal[data-scene]'); if (r) new MutationObserver(() => { if (r.classList.contains('is-held') && !window.__held) window.__held = getComputedStyle(r.querySelector('.portal-screen')).backgroundImage.slice(0, 300); }).observe(r, { attributes: true, attributeFilter: ['class'] }); })")
        for page, still in (('/', 'world-tall'), ('/free', 'shop-tall')):
            await pg.goto(BASE + page, wait_until='load'); await pg.wait_for_timeout(400); got = await pg.evaluate(STILLS)
            held = await pg.evaluate("window.__held || ''")
            try: await pg.wait_for_function("!document.querySelector('.portal[data-scene]').classList.contains('is-held')", timeout=WAIT); free = True
            except Exception: free = False
            ok(still in held and free, f"{page}: until the scene's first frame the still is held under it, then let go ({held[:110]})")
            dec = await pg.evaluate("(u => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = u; }))", '/ww/portal/' + still + '.avif')   # the stylesheets name /ww/portal/ on every host
            ok(still + '.avif' in got and still + '.jpg' not in got and dec > 300, f"{page}: the first picture is the AVIF, the JPEG is not asked for, and it decodes ({got}, {dec} px wide)")
        # the exit sign to teroir.com: on the LEFT of the beach (owner 12-06: on the right it read as a second way to Free Street)
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await pg.wait_for_timeout(700)
        sign = await pg.evaluate("""(async () => { const m = await import('/ww/portal/scenes/world.js'), W = m.rooms.world(), h = W.hotspots.find(x => x.id === 'teroir'), go = W.hotspots.find(x => x.id === 'guides');
          const p = document.getElementById('world'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols, X = wx => r.left + (wx - s.cam + s.cols / s.unit / 2) * s.unit * d, Y = wy => r.top + (wy - s.camY - (1 - s.rows / s.unit)) * s.unit * d;
          const el = [...p.querySelectorAll('.portal-label')].find(e => e.textContent.trim() === 'teroir.com'), lr = el.getBoundingClientRect(), chev = p.querySelector('.world-go [data-go=left]');
          return { l: X(h.x), r: X(h.x + h.w), t: Y(h.y), b: Y(h.y + h.h), vw: innerWidth, bottom: r.bottom, label: [lr.left, lr.right, el.style.visibility], chevLeft: !!chev && !chev.hidden }; })()""")
        ok(sign['r'] <= sign['vw'] * 0.66 and (max(sign['l'], 0) + sign['r']) / 2 < sign['vw'] * 0.4 and sign['l'] < sign['vw'] * 0.1 and sign['label'][2] == 'visible' and sign['label'][1] < sign['vw'] * 0.6, f"the teroir.com sign stands on the left of the beach ({sign['l']:.0f} to {sign['r']:.0f} of {sign['vw']} px)")
        ok(min(sign['r'], sign['vw']) - max(sign['l'], 0) >= 44 and min(sign['b'], sign['bottom']) - sign['t'] >= 44 and not sign['chevLeft'], 'it is big enough for a finger, and no chevron sits on it')
        # 12-07: the sign is small on a phone (27 dots: about 30% of an iPhone's 90 dots across) and nothing stands in front of the sun
        from PIL import Image
        import io
        geo = await pg.evaluate("""(() => { const p = document.getElementById('world'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols, X = wx => r.left + (wx - s.cam + s.cols / s.unit / 2) * s.unit * d, Y = wy => r.top + (wy - s.camY - (1 - s.rows / s.unit)) * s.unit * d, sun = [];
          for (let j = 0; j < s.rows; j++) for (let i = 0; i < s.cols; i++) { const wx = s.cam - s.cols / s.unit / 2 + (i + 0.5) / s.unit, wy = s.camY + (1 - s.rows / s.unit) + (j + 0.5) / s.unit; if (Math.hypot(wx - 0.09, wy - 0.58) < 0.06 && wy < 0.575) sun.push([X(wx), Y(wy)]); }   // the sun's disc above the water (its sky layer barely moves at home)
          return { cols: s.cols, d, vw: innerWidth, sun, backend: s.backend }; })()""")
        im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('RGB'); xs = []
        for y in range(int(sign['t']), int(min(sign['b'], sign['bottom'], im.height - 1))):
            for x in range(0, int(min(sign['r'], im.width - 1))):
                r_, g_, b_ = im.getpixel((x, y))
                if g_ > 2.5 * r_ and g_ > 1.2 * b_ and g_ > 50: xs.append(x)   # the panel's green (its letters are paler, its edge near white)
        wide = (max(xs) - min(xs) + geo['d']) / geo['vw'] if xs else 0
        want = 27 / geo['cols']   # 27 dots of 90 with WebGL (an iPhone); the plain canvas uses fewer, larger dots
        ok(abs(wide - want) < 0.04 and (geo['backend'] != 'gl' or 0.25 <= wide <= 0.35), f"the sign is {wide:.0%} of the phone's width ({geo['backend']}, {geo['cols']} dots across: {want:.0%} drawn as 27 dots)")
        dark = [p_ for p_ in geo['sun'] if 0 <= p_[0] < im.width and 0 <= p_[1] < im.height and sum(im.getpixel((int(p_[0]), int(p_[1])))) / 3 < 150]
        ok(len(geo['sun']) >= 6 and not dark, f"no palm in front of the sun: every dot of its disc is bright ({len(dark)} dark of {len(geo['sun'])})")
        await pg.touchscreen.tap((max(sign['l'], 0) + sign['r']) / 2, (sign['t'] + min(sign['b'], sign['bottom'])) / 2)
        try: await pg.wait_for_url('**teroir.com/**', timeout=WAIT); went = True
        except Exception: went = False
        ok(went and any('teroir.com/?src=wyattworldwide' in u for u in out), f'a tap on the sign leaves for teroir.com ({pg.url})')
        ok(not errs, f'no script errors at the doors ({errs[:2]})')
        await ctx.close()

        # ---- 3b. the guides page is a room now: inside the shop (its own walk is scripts/shop_e2e.py)
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
        await pg.goto(BASE + '/free?src=hub', wait_until='load')
        await pg.wait_for_function("document.getElementById('room') && document.getElementById('room').portal && document.getElementById('room').portal._state().cols", timeout=WAIT); await pg.wait_for_timeout(500)
        st = await pg.evaluate("(() => { const a = document.getElementById('room').portal; return { room: a.room, ...a._state() }; })()")
        ok(st['room'] == 'shop' and st['rows'] >= 60 and await pg.locator('.portal.strip').count() == 0, f"the guides page is inside the shop: a room that fills the screen, not a strip ({st['room']}, {st['cols']}x{st['rows']} dots)")
        ok(not errs, f'no script errors on the guides page ({errs[:2]})')
        await ctx.close()

        # ---- 3c. each district page is a room of its own (its own walk: scripts/rooms_e2e.py), in the shared frame
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); errs = []; asked = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
        pg.on('request', lambda r: asked.append(r.url))
        for page, name in (('/d/the-lab', 'lab'), ('/d/the-studio', 'studio'), ('/d/rooftop-hq', 'rooftop')):
            await pg.goto(BASE + page, wait_until='load')
            await pg.wait_for_function("document.getElementById('room') && document.getElementById('room').portal && document.getElementById('room').portal._state().cols", timeout=WAIT); await pg.wait_for_timeout(500)
            st = await pg.evaluate("(() => { const a = document.getElementById('room').portal; return { room: a.room, ...a._state() }; })()")
            ok(st['room'] == name and st['rows'] >= 60 and await pg.locator('.portal.strip, .strip-back').count() == 0, f"{page} is a room that fills the screen: the {name} ({st['cols']}x{st['rows']} dots)")
            look = await pg.evaluate("""(async () => { await document.fonts.ready; const h = document.querySelector('main h1'), cs = getComputedStyle(h);
              return { dots: cs.fontFamily.includes('WW Dots') && document.fonts.check('30px "WW Dots"'), night: getComputedStyle(document.documentElement).backgroundColor, sheet: getComputedStyle(document.querySelector('main')).backgroundColor,
                       bar: getComputedStyle(document.querySelector('.hud')).backgroundColor, wide: document.documentElement.scrollWidth <= innerWidth }; })()""")
            ok(look['dots'] and look['night'] == 'rgb(11, 10, 18)' and look['bar'] == 'rgb(11, 10, 18)' and look['sheet'] == 'rgb(255, 243, 227)' and look['wide'], f'{page}: night page, dark bar, cream sheet, the title in dot letters, nothing wider than the screen ({look})')
            await pg.wait_for_function("!document.querySelector('#district .d-locked').hidden || !document.querySelector('#district .d-open').hidden", timeout=WAIT)
            ok(await pg.evaluate("!document.querySelector('#district .d-locked').hidden && !!document.querySelector('#d-buy button[type=submit]')"), f'{page}: with no pass the room is locked and the way to buy is in its sheet (the gate is as it was)')
        # from the hub: the lab's window is a door IN to that room, in its light
        await pg.goto(BASE + '/#lab', wait_until='load'); await ready(pg); await at(pg, 'lab'); await pg.wait_for_timeout(500)
        await pg.add_init_script("window.__cls0 = ''; new MutationObserver(() => { const d = document.documentElement; if (d && d.classList.contains('arriving')) window.__cls0 = 'arriving'; }).observe(document, { attributes: true, subtree: true, childList: true, attributeFilter: ['class'] })")   # was the door's light ever on this page? (asked at any one moment, a fast page has already let it go)
        x, y = await spot(pg, 1.5 - 0.03, -0.52); await pg.touchscreen.tap(x, y)
        try: await pg.wait_for_url('**/d/the-lab', timeout=WAIT); went = True
        except Exception: went = False
        ok(went and 'arriving' in (await pg.evaluate('window.__cls0') or ''), f"the lab's window on the high rise goes IN to the lab, in the window's light ({pg.url})")
        await pg.go_back(wait_until='load'); await ready(pg); ok(await at(pg, 'lab'), '"back" from the lab is the world at the lab')
        ok(not any('fonts.googleapis' in u or 'fonts.gstatic' in u or '/ww/scene/' in u for u in asked), 'no page asked for a web font or an old backdrop')
        ok(not errs, f'no script errors on the district pages ({errs[:2]})')
        await ctx.close()

        # ---- 4. a pass on this device: the door stops showing its price (the label only; the server decides what opens)
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page()
        await ctx.add_init_script("try { localStorage.setItem('ww-passes', JSON.stringify(['%s'])); } catch {}" % token('the-lab'))
        await pg.goto(BASE + '/#lab', wait_until='load'); await ready(pg); await at(pg, 'lab'); await pg.wait_for_timeout(500)
        ls = await labels(pg); ok('the lab' in ls and not any('$97' in l for l in ls if l.startswith('the lab')), f'with a lab pass the lab door shows no price ({ls})')
        await swipe(pg, 0, -190); await at(pg, 'studio'); await pg.wait_for_timeout(300)
        ok(any(l.startswith('the studio') and '$97' in l for l in await labels(pg)), 'the studio still shows its price')
        await ctx.close()

        # ---- 5. a desktop: wheel, keys, mouse drag, the list by keyboard
        ctx = await ww(await b.new_context(viewport={'width': 1440, 'height': 820})); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)   # a skipped page fade is reported as an error by this browser when the test jumps pages; it is not a script fault
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await pg.wait_for_timeout(500)
        await pg.mouse.move(700, 400); await pg.mouse.wheel(0, 120); ok(await at(pg, 'free-street'), 'the wheel walks on: Free Street'); await shot(pg, 'w-08-desk-street')
        await pg.wait_for_timeout(700); await pg.mouse.wheel(0, -120); ok(await at(pg, 'home'), 'the wheel walks back')
        await pg.keyboard.press('ArrowRight'); ok(await at(pg, 'free-street'), 'arrow right: Free Street')
        await pg.keyboard.press('ArrowUp'); ok(await at(pg, 'lab'), 'arrow up: the lab')
        await pg.keyboard.press('ArrowUp'); await pg.keyboard.press('ArrowUp'); await pg.keyboard.press('ArrowUp'); ok(await at(pg, 'socials'), 'arrow up, three more: the socials')
        await pg.keyboard.press('Home'); ok(await at(pg, 'home'), 'Home: the beach')
        CAM = "document.getElementById('world').portal._state().cam"
        await pg.mouse.move(900, 400); await pg.mouse.down(); await pg.mouse.move(860, 402, steps=4)   # a drag begins, then the window loses focus
        moved = await pg.evaluate(CAM); await pg.evaluate("window.dispatchEvent(new Event('blur'))"); await pg.wait_for_timeout(1200)
        c0 = await pg.evaluate(CAM); await pg.mouse.move(500, 406, steps=8); await pg.wait_for_timeout(400); c1 = await pg.evaluate(CAM); await pg.mouse.up()
        ok(abs(moved) > 0.01 and abs(c1 - c0) < 0.005 and min(abs(c0), abs(c0 - 1.5)) < 0.005, f'a window that loses focus ends the drag: the world settles at a place and no longer follows the mouse (moved {moved:.3f}, then {c0:.3f} -> {c1:.3f})')
        await pg.keyboard.press('Home'); await at(pg, 'home')
        await pg.mouse.move(900, 400); await pg.mouse.down(); await pg.mouse.move(700, 404, steps=6); await pg.mouse.move(500, 406, steps=6); await pg.mouse.up()
        ok(await at(pg, 'free-street'), 'a mouse drag pulls the world like a map: Free Street comes in from the right')
        await pg.keyboard.press('Enter')
        try: await pg.wait_for_url('**/free?src=hub', timeout=WAIT); went = True
        except Exception: went = False
        ok(went, 'Enter goes in at the door of the place')
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg)
        seen = False
        for _ in range(14):
            await pg.keyboard.press('Tab')
            if await pg.evaluate("document.activeElement && !!document.activeElement.closest('#places') && document.getElementById('places').getBoundingClientRect().width > 200"): seen = True; break
        ok(seen, 'the Tab key reaches the list of places, and it opens as a panel')
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await pg.click('.world-foot a[href="#places"]'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("document.getElementById('places').getBoundingClientRect().width > 200"), '"all places" opens the list')
        await pg.click('.world-close a'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("document.getElementById('places').getBoundingClientRect().width <= 2 && document.getElementById('world').portal.place === 'home'"), '"back to the world" closes it and the camera stays put')
        ok(not errs, f'no script errors on the desktop ({errs[:2]})')
        await ctx.close()

        # ---- 6. reduced motion: instant cuts, nothing running
        ctx = await ww(await b.new_context(**phone, reduced_motion='reduce')); pg = await ctx.new_page()
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await pg.wait_for_timeout(300)
        await pg.tap('.world-go [data-go=right]'); s = await pg.evaluate(STATE)
        ok(s['place'] == 'free-street' and abs(s['cam'] - 1.5) < 1e-6 and not s['running'], f"reduced motion: a cut to the place, and nothing left running ({s['cam']}, {s['running']})")
        await pg.goto(BASE + '/#rooftop', wait_until='load'); await ready(pg); s = await pg.evaluate(STATE)
        ok(s['place'] == 'rooftop' and abs(s['camY'] + 3.0) < 1e-6, 'reduced motion: a deep link is drawn at its place'); await shot(pg, 'w-09-calm-rooftop')
        await ctx.close()

        # ---- 7. no script: the still picture and a plain list of links
        ctx = await ww(await b.new_context(**phone, java_script_enabled=False)); pg = await ctx.new_page()
        await pg.goto(BASE + '/', wait_until='load')
        hrefs = await pg.eval_on_selector_all('#places a[href]', "els => els.filter(a => a.getBoundingClientRect().width > 0).map(a => a.getAttribute('href'))")
        need = ['/free?src=hub', '/d/free-street', '/blog', '/d/the-lab', '/d/the-studio', '/d/rooftop-hq', 'https://www.instagram.com/_wyattworldwide_/', 'https://teroir.com/?src=wyattworldwide']
        ok(all(h in hrefs for h in need), f'no script: every place is a visible plain link ({len(hrefs)} links)')
        ok(await pg.eval_on_selector('#world .portal-screen', "el => getComputedStyle(el).backgroundImage.includes('world-')"), 'no script: the still picture of the world shows')
        ok(await pg.eval_on_selector('#places', "el => el.innerText.includes('$97') && el.innerText.includes('$499')"), 'no script: the prices are in the list'); await shot(pg, 'w-10-noscript')
        await ctx.close()
        # ---- 8. the mark at the top left is the way home: from every kind of page it lands on the W hub, never on another site.
        # On a preview address (BASE ends in /ww) the pages are asked for the way a phone asks: no helper header, so the
        # preview's own routing has to keep "/" inside the W pages (cloudflare/src/worker.js, 0b).
        from urllib.parse import urlparse
        home = (urlparse(BASE).path.rstrip('/') or '') + '/'
        ctx = await b.new_context(**phone) if BASE.endswith('/ww') else await ww(await b.new_context(**phone)); pg = await ctx.new_page()
        await pg.goto(BASE + '/blog', wait_until='load'); post = await pg.eval_on_selector('a[href^="/blog/"]', "a => a.getAttribute('href')")
        for page in ('/', '/free', '/d/the-lab', '/blog', post):
            await pg.goto(BASE + page, wait_until='load'); await pg.wait_for_timeout(1200)
            await pg.click('a.mark')
            try: await pg.wait_for_function(f"location.pathname === {home!r} && document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal._state().cols > 0", timeout=WAIT); there = True
            except Exception: there = False
            ok(there, f'the mark on {page} lands on the W hub ({pg.url})')
        await ctx.close()
        # ---- 9. versions: every script and stylesheet a page pulls in, also the ones its scripts import themselves, is asked
        # for with the build that served the page (?v=<first 8>; cloudflare/versions.py). A phone that still holds files
        # from a deploy before never runs them under a new page: the addresses are new.
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); got = []; builds = {}
        pg.on('request', lambda r: got.append(r.url))
        pg.on('response', lambda r: builds.__setitem__(r.url, r.headers.get('x-teroir-build', '')) if r.request.resource_type == 'document' else None)
        for page in ('/', '/free', '/d/the-lab'):
            got.clear(); await pg.goto(BASE + page, wait_until='load'); await pg.wait_for_function("document.querySelector('.portal') && document.querySelector('.portal').portal && document.querySelector('.portal').portal._state().cols > 0", timeout=WAIT); await pg.wait_for_timeout(600)
            v = (builds.get(pg.url) or '')[:8]; code = [u for u in got if u.startswith(BASE.split('/ww')[0]) and u.split('?')[0].rsplit('.', 1)[-1] in ('js', 'mjs', 'css')]
            plain = [u for u in code if f'?v={v}' not in u]
            ok(len(v) == 8 and len(code) >= 8 and not plain, f'{page}: all {len(code)} scripts and stylesheets it loads carry the page\'s build ({v}); without: {[u.split("/")[-1] for u in plain][:4]}')
        await ctx.close(); await b.close()
    print(f"\n{len(bad)} miss(es)" if bad else '\nall good')
    sys.exit(1 if bad else 0)
asyncio.run(main())
