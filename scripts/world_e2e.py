#!/usr/bin/env python3
"""The W world (the hub), end to end, in a real (headless) browser against a running copy of the site.
  <playwright python> scripts/world_e2e.py http://127.0.0.1:8789 [--shots DIR] [--gl] [--engine webkit]
(--engine webkit: the same walk in Playwright's WebKit as an iPhone, with real finger drags; see scripts/ww_engine.py.)
Every request to the address carries `x-ww-preview: 1` (the worker's own switch for wyattworldwide.com).
Walks the brief as a phone: the beach with the title, drag left to Free Street, drag down to climb the high rise (lab, studio,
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
bad = []; skipped = []   # a step that could not run here is said at the end, never passed in silence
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
async def drag(pg, dx, dy, x0=195, y0=470, n=8, dt=0.016, hold=0, end='end', mid=None, wait=0):
    """a real finger drag by (dx, dy) px in n steps (either engine); hold: seconds the finger rests before it lifts (a slow
    let-go); mid: a page expression read while the finger is still down; end: 'end', or 'cancel' (the browser takes it away)"""
    # every event carries its own time (on Chromium; E.finger): the finger's speed and its rest before the lift are the
    # walk's, not the server load's, so a quick flick stays quick however late the events arrive (12-07)
    got = None; t0 = time.time(); await E.finger(pg, 'start', x0, y0, t=t0)
    for k in range(1, n + 1): await E.finger(pg, 'move', x0 + dx * k / n, y0 + dy * k / n, t=t0 + k * dt); await asyncio.sleep(dt)
    if hold: await asyncio.sleep(hold)
    if mid: got = await pg.evaluate(mid)
    await E.finger(pg, end, x0 + dx, y0 + dy, t=t0 + (n + 1) * dt + hold)
    if wait: await pg.wait_for_timeout(wait)
    return got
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
        await swipe(pg, -170, 0); ok(await at(pg, 'free-street'), 'drag left: the world comes with the finger, the beach turns into Free Street')
        ok((await pg.evaluate(STATE))['hash'] == '#free-street', 'the address follows: #free-street')
        ok('guides' in await labels(pg), f'the shop says "guides" ({await labels(pg)})'); await shot(pg, 'w-02-street')
        await swipe(pg, 170, 0); ok(await at(pg, 'home'), 'drag right: back to the beach')
        ok((await pg.evaluate(STATE))['hash'] == '', 'home has a clean address')
        await swipe(pg, 170, 0); await pg.wait_for_timeout(400); ok(await at(pg, 'home'), 'at the beach a drag right stays: nothing lies that way, and no drag ever goes the other way')
        await swipe(pg, -170, 0); await at(pg, 'free-street')
        await swipe(pg, 0, 190); ok(await at(pg, 'lab'), 'drag down: the building comes down with the finger, the climb, to the lab')
        ok(any(l.startswith('the lab') and '$97' in l for l in await labels(pg)), f'the lab is a lit window with its price at the door ({await labels(pg)})'); await shot(pg, 'w-03-lab')
        await swipe(pg, 0, 190); ok(await at(pg, 'studio'), 'up again: the studio')
        ok(any(l.startswith('the studio') and '$97' in l for l in await labels(pg)), 'the studio shows its price'); await shot(pg, 'w-04-studio')
        await swipe(pg, 0, 190); ok(await at(pg, 'rooftop'), 'up again: the rooftop')
        ok(any(l.startswith('rooftop') and '$499' in l for l in await labels(pg)), 'the rooftop shows the pass price'); await shot(pg, 'w-05-rooftop')
        await swipe(pg, 0, 190); ok(await at(pg, 'socials'), 'up again: the dish under the night sky')
        ok('socials' in await labels(pg) and (await pg.evaluate(STATE))['hash'] == '#socials', 'it says "socials"'); await shot(pg, 'w-06-socials')
        await swipe(pg, 0, -190); ok(await at(pg, 'rooftop'), 'drag up: back down to the rooftop')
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
        # the newsstand kiosk (12-07): the lit magazine on its rack is the free newsletter; it opens in the shop
        await pg.goto(BASE + '/#free-street', wait_until='load'); await ready(pg); await at(pg, 'free-street'); await pg.wait_for_timeout(400)
        ok('newsletter' in await labels(pg), f'the kiosk\'s magazine says "newsletter" ({await labels(pg)})')
        x, y = await spot(pg, 1.5 + 0.052, 0.67); await pg.touchscreen.tap(x, y)
        try: await pg.wait_for_url('**/free?src=hub#news', timeout=WAIT); await pg.wait_for_function("document.documentElement.classList.contains('sheet-open') && document.getElementById('main').dataset.show === 'news'", timeout=WAIT); went = True
        except Exception: went = False
        ok(went, f'a tap on the magazine opens the newsletter in the shop ({pg.url})')
        await shot(pg, 'w-02b-news')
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
        SIGN = """(async () => { const p = document.getElementById('world'), s = p.portal._state(), h = s.hot.find(x => x.id === 'teroir'), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols, X = wx => r.left + (wx - (s.cam + s.look) * h.d + s.cols / s.unit / 2) * s.unit * d, Y = wy => r.top + (wy - s.camY * h.dY - (1 - s.rows / s.unit)) * s.unit * d;
          const el = [...p.querySelectorAll('.portal-label')].find(e => e.textContent.trim() === 'teroir.com'), lr = el.getBoundingClientRect(), chev = p.querySelector('.world-go [data-go=left]');
          return { l: X(h.x), r: X(h.x + h.w), t: Y(h.y), b: Y(h.y + h.h), d, vw: innerWidth, bottom: r.bottom, label: [lr.left, lr.right, el.style.visibility], chevLeft: !!chev && !chev.hidden }; })()"""   # the tap area as the page has it now: the drawn panel, at its layer's depth
        sign = await pg.evaluate(SIGN)
        ok(sign['r'] <= sign['vw'] * 0.66 and (max(sign['l'], 0) + sign['r']) / 2 < sign['vw'] * 0.4 and sign['l'] < sign['vw'] * 0.1 and sign['label'][2] == 'visible' and sign['label'][1] < sign['vw'] * 0.6, f"the teroir.com sign stands on the left of the beach ({sign['l']:.0f} to {sign['r']:.0f} of {sign['vw']} px)")
        ok(min(sign['r'], sign['vw']) - max(sign['l'], 0) >= 44 and min(sign['b'], sign['bottom']) - sign['t'] >= 44 and not sign['chevLeft'], 'it is big enough for a finger, and no chevron sits on it')
        # 12-07: the sign is small on a phone (27 dots: about 30% of an iPhone's 90 dots across) and nothing stands in front of the sun
        from PIL import Image
        import io
        geo = await pg.evaluate("""(() => { const p = document.getElementById('world'), s = p.portal._state(), r = p.querySelector('canvas').getBoundingClientRect(), d = r.width / s.cols, X = wx => r.left + (wx - s.cam + s.cols / s.unit / 2) * s.unit * d, Y = wy => r.top + (wy - s.camY - (1 - s.rows / s.unit)) * s.unit * d, sun = [];
          for (let j = 0; j < s.rows; j++) for (let i = 0; i < s.cols; i++) { const wx = s.cam - s.cols / s.unit / 2 + (i + 0.5) / s.unit, wy = s.camY + (1 - s.rows / s.unit) + (j + 0.5) / s.unit; if (Math.hypot(wx - 0.09, wy - 0.58) < 0.06 && wy < 0.575) sun.push([X(wx), Y(wy)]); }   // the sun's disc above the water (its sky layer barely moves at home)
          return { cols: s.cols, d, vw: innerWidth, sun, backend: s.backend }; })()""")
        im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('RGB'); xs = []; ys = []; m3 = 3 * sign['d']   # three dots past the tap area on every side: a panel sticking out is seen
        for y in range(max(0, int(sign['t'] - m3)), int(min(sign['b'] + m3, sign['bottom'], im.height - 1))):
            for x in range(0, int(min(sign['r'] + m3, im.width - 1))):
                r_, g_, b_ = im.getpixel((x, y))
                if g_ > 2.5 * r_ and g_ > 1.2 * b_ and g_ > 50: xs.append(x); ys.append(y)   # the panel's green (its letters are paler, its edge near white)
        wide = (max(xs) - min(xs) + geo['d']) / geo['vw'] if xs else 0
        want = 27 / geo['cols']   # 27 dots of 90 with WebGL (an iPhone); the plain canvas uses fewer, larger dots
        lo, hi = (min(xs), max(xs) + geo['d']) if xs else (0, 0)
        ok(xs and abs(lo - max(sign['l'], 0)) <= 1.5 * sign['d'] and abs(hi - sign['r']) <= 1.5 * sign['d'] and abs(min(ys) - sign['t']) <= 1.5 * sign['d'] and abs(max(ys) + sign['d'] - sign['b']) <= 1.5 * sign['d'], f"the tap area is the drawn panel, to a dot ({sign['l']:.0f}-{sign['r']:.0f} x {sign['t']:.0f}-{sign['b']:.0f} px vs the green {lo:.0f}-{hi:.0f} x {min(ys) if ys else 0:.0f}-{max(ys) + sign['d'] if ys else 0:.0f})")
        ok(abs((sign['label'][0] + sign['label'][1]) / 2 - (lo + hi) / 2) <= 2 * sign['d'], f"the teroir.com label sits centred over the panel ({(sign['label'][0] + sign['label'][1]) / 2:.0f} vs {(lo + hi) / 2:.0f} px)")
        ok(abs(wide - want) < 0.04 and (geo['backend'] != 'gl' or 0.25 <= wide <= 0.35), f"the sign is {wide:.0%} of the phone's width ({geo['backend']}, {geo['cols']} dots across: {want:.0%} drawn as 27 dots)")
        dark = [p_ for p_ in geo['sun'] if 0 <= p_[0] < im.width and 0 <= p_[1] < im.height and sum(im.getpixel((int(p_[0]), int(p_[1])))) / 3 < 150]
        ok(len(geo['sun']) >= 6 and not dark, f"no palm in front of the sun: every dot of its disc is bright ({len(dark)} dark of {len(geo['sun'])})")
        await pg.touchscreen.tap((max(sign['l'], 0) + sign['r']) / 2, (sign['t'] + min(sign['b'], sign['bottom'])) / 2)
        try: await pg.wait_for_url('**teroir.com/**', timeout=WAIT); went = True
        except Exception: went = False
        ok(went and any('teroir.com/?src=wyattworldwide' in u for u in out), f'a tap on the sign leaves for teroir.com ({pg.url})')
        # held sideways (12-07, Worker B: below about 58 dots a unit the panel stuck out of the fixed tap area): the panel is still the tap area
        await pg.set_viewport_size({'width': 844, 'height': 390}); await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await pg.wait_for_timeout(700)
        side = await pg.evaluate(SIGN); unit = (await pg.evaluate("document.getElementById('world').portal._state().unit"))
        im = Image.open(io.BytesIO(await pg.screenshot(**E.css()))).convert('RGB'); gx = []
        gy = []; m3 = 3 * side['d']
        for y in range(max(0, int(side['t'] - m3)), int(min(side['b'] + m3, side['bottom'], im.height - 1))):
            for x in range(0, int(min(side['r'] + m3, im.width - 1))):
                r_, g_, b_ = im.getpixel((x, y))
                if g_ > 2.5 * r_ and g_ > 1.2 * b_ and g_ > 50: gx.append(x); gy.append(y)
        ok(unit < 58, f'held sideways the world has fewer than 58 dots a unit, the screens where the fixed tap area lost the panel ({unit})')
        ok(gx and min(gx) >= max(side['l'], 0) - 1.5 * side['d'] and max(gx) + side['d'] <= side['r'] + 1.5 * side['d'] and min(gy) >= side['t'] - 1.5 * side['d'] and max(gy) + side['d'] <= side['b'] + 1.5 * side['d'], f"held sideways ({unit} dots a unit) the panel is inside its tap area ({side['l']:.0f}-{side['r']:.0f} px, green {min(gx) if gx else 0:.0f}-{max(gx) + side['d'] if gx else 0:.0f})")
        out.clear(); await pg.touchscreen.tap((max(side['l'], 0) + side['r']) / 2, (side['t'] + min(side['b'], side['bottom'])) / 2)
        try: await pg.wait_for_url('**teroir.com/**', timeout=WAIT); went = True
        except Exception: went = False
        ok(went, f'held sideways, a tap on the panel leaves for teroir.com ({pg.url})')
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
        await swipe(pg, 0, 190); await at(pg, 'studio'); await pg.wait_for_timeout(300)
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
        need = ['/free?src=hub', '/free?src=hub#news', '/d/free-street', '/blog', '/d/the-lab', '/d/the-studio', '/d/rooftop-hq', 'https://www.instagram.com/_wyattworldwide_/', 'https://teroir.com/?src=wyattworldwide']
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
        await ctx.close()
        # ---- 10. the drag, with real touches: the world goes with the finger, one to one, and settles by one rule that is the
        # same up, down, left and right. Pull the building down to climb, pull it up to come down; pull the street left to
        # go right. No place where a drag goes the other way; where the road ends, nothing moves.
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page(); errs10 = []; pg.on('pageerror', lambda e: errs10.append(str(e)) if 'ViewTransition' not in str(e) else None)
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await at(pg, 'home')
        CAMS = "(() => { const p = document.getElementById('world'), s = p.portal._state(); return [s.cam, s.camY, s.unit * p.querySelector('canvas').getBoundingClientRect().width / s.cols, p.portal.place] })()"
        GO = {'home>free-street': (-190, 0), 'free-street>lab': (0, 190), 'lab>studio': (0, 190), 'studio>rooftop': (0, 190), 'rooftop>socials': (0, 190)}
        trips = []
        for leg, (dx, dy) in GO.items():   # each stretch of the road: on, back, on again
            a, z = leg.split('>'); await drag(pg, dx, dy); r1 = await at(pg, z); await drag(pg, -dx, -dy); r2 = await at(pg, a); await drag(pg, dx, dy); r3 = await at(pg, z)
            trips.append((leg, r1, r2, r3))
        ok(all(r1 and r2 and r3 for _, r1, r2, r3 in trips), f'every stretch there, back and there again, the same drag each time: {[(l, a, b2, c) for l, a, b2, c in trips if not (a and b2 and c)] or "all five"}')
        for z, a in (('socials', 'rooftop'), ('rooftop', 'studio'), ('studio', 'lab'), ('lab', 'free-street')): await drag(pg, 0, -190); r = await at(pg, a); ok(r, f'{z}: one drag up comes down one place, to {a}, and stays there')
        await pg.wait_for_timeout(500); ok((await pg.evaluate(CAMS))[3] == 'free-street', 'at the foot of the building it rests: it never springs back up')
        # where the road ends
        m = await drag(pg, 0, -190, mid=CAMS, wait=500); ok(abs(m[1]) < 0.003 and await at(pg, 'free-street'), f'at the street a drag up moves nothing: there is no way down from there (camera {m[1]:.3f})')
        await pg.evaluate("document.getElementById('world').portal.go('socials', true)"); await at(pg, 'socials')
        m = await drag(pg, 0, 190, mid=CAMS, wait=500); ok(abs(m[1] + 3.55) < 0.003 and await at(pg, 'socials'), f'at the top a drag down moves nothing (camera {m[1]:.3f})')
        # one to one, and the same thresholds both ways (from the studio: a place with a neighbour above and below)
        await pg.evaluate("document.getElementById('world').portal.go('studio', true)"); await at(pg, 'studio')
        m = await drag(pg, 0, 208, n=20, dt=0.03, hold=0.25, mid=CAMS); px = abs(m[1] + 2.1) * m[2]; r = await at(pg, 'rooftop')
        ok(abs(px - 200) < 4 and r, f'the world moves as far as the finger: 200 px of finger, {px:.0f} px of world; let go slowly a good way on, it goes on to the rooftop')
        m = await drag(pg, 0, -208, n=20, dt=0.03, hold=0.25, mid=CAMS); px = abs(m[1] + 3.0) * m[2]; r = await at(pg, 'studio')
        ok(abs(px - 200) < 4 and r, f'and the same the other way: {px:.0f} px of world, back to the studio')
        for dy, to, say in ((78, 'rooftop', 'a slow 70 px pull down goes on up'), (-78, 'studio', 'a slow 70 px push up comes back down'), (48, 'studio', 'a slow 40 px pull down is a nudge: it stays'), (-48, 'studio', 'a slow 40 px push up is a nudge: it stays')):
            await drag(pg, 0, dy, n=12, dt=0.03, hold=0.25, wait=300); ok(await at(pg, to), f'{say} ({to})')
        await drag(pg, 0, 60, n=4, dt=0.012); r1 = await at(pg, 'rooftop'); await drag(pg, 0, -60, n=4, dt=0.012); r2 = await at(pg, 'studio')
        ok(r1 and r2, f'a short quick flick goes one place, down the screen to climb ({r1}) and up the screen to come down ({r2})')
        await drag(pg, 0, 240, n=3, dt=0.004); r1 = await at(pg, 'rooftop'); await pg.wait_for_timeout(400); r1 = r1 and (await pg.evaluate(CAMS))[3] == 'rooftop'
        await drag(pg, 0, -240, n=3, dt=0.004); r2 = await at(pg, 'studio'); await pg.wait_for_timeout(400); r2 = r2 and (await pg.evaluate(CAMS))[3] == 'studio'
        ok(r1 and r2, f'a hard throw also goes one place and no further, up ({r1}) and down ({r2}): how far it goes is how far the finger went')
        await pg.evaluate("document.getElementById('world').portal.go('home', true)"); await at(pg, 'home')
        await drag(pg, -150, 0, n=3, dt=0.004); await pg.wait_for_timeout(120); await drag(pg, -380, 0, x0=385, n=4, dt=0.004); r = await at(pg, 'free-street'); await pg.wait_for_timeout(500)
        ok(r and (await pg.evaluate(CAMS))[3] == 'free-street', 'two hard throws along the street end at the corner: a sideways throw never climbs the building on its own')
        # one gesture can pass several places
        await pg.evaluate("document.getElementById('world').portal.go('free-street', true)"); await at(pg, 'free-street')
        await drag(pg, 0, 700, y0=110, n=30, dt=0.02, hold=0.25); r1 = await at(pg, 'studio'); await drag(pg, 0, -700, y0=770, n=30, dt=0.02, hold=0.25); r2 = await at(pg, 'free-street')
        ok(r1 and r2, f'one long drag passes the lab and lands on the studio ({r1}); one long drag back passes it again and lands on the street ({r2})')
        # a second drag while the first still settles: it takes the world from where it is
        await drag(pg, 0, 190); await pg.wait_for_timeout(110); m = await drag(pg, 0, -190, mid=CAMS); r1 = await at(pg, 'free-street')
        await drag(pg, 0, 190); await pg.wait_for_timeout(110); await drag(pg, 0, 190); r2 = await at(pg, 'studio')
        ok(r1 and r2, f'a drag that starts while the last one settles: back the way it came lands on the street ({r1}); on again lands on the studio ({r2})')
        await pg.evaluate("document.getElementById('world').portal.go('home', true)"); await at(pg, 'home')
        await drag(pg, -190, 0); await pg.wait_for_timeout(90); m = await drag(pg, 0, 190, n=4, mid=CAMS); r = await at(pg, 'lab')
        ok(r and m[0] < 1.495 and m[1] < -0.2, f'round the corner in two quick drags (left, then down before the first has settled): no jump, the camera glides in while it climbs (mid-drag at {m[0]:.2f}, {m[1]:.2f}) and lands on the lab')
        # a drag that begins on a door, on a chevron; a tap on a chevron is still a tap
        await pg.evaluate("document.getElementById('world').portal.go('free-street', true)"); await at(pg, 'free-street'); await pg.wait_for_timeout(300)
        door = await pg.evaluate("(() => { const l = [...document.querySelectorAll('#world .portal-label')].find(x => x.textContent.trim().startsWith('guides')); const r = l.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()")
        await drag(pg, 0, 190, x0=door[0], y0=min(door[1], 600)); r = await at(pg, 'lab'); st = await pg.evaluate(STATE)
        ok(r and st['room'] == 'world' and '/free' not in await pg.evaluate('location.pathname'), 'a drag that begins on the shop door moves the world and opens nothing')
        chev = await pg.evaluate("(() => { const r = document.querySelector('.world-go [data-go=down]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()")
        await drag(pg, 0, 190, x0=chev[0], y0=chev[1]); r = await at(pg, 'studio')
        ok(r, 'a drag that begins on a chevron (under the thumb) moves the world like any other: pulled down, it climbs to the studio; the chevron is not pressed')
        await pg.wait_for_timeout(500); await pg.touchscreen.tap(chev[0], chev[1]); ok(await at(pg, 'lab'), 'a tap on the down chevron still goes down one place')
        # a thumb's tap is never a still point: it wobbles a few px. That is still one press of the chevron (one place, not two
        # and not none), whether or not the browser sends a click after a wobble (the finger of ww_engine sends none on WebKit)
        taps = []
        for name, wx, wy, to in (('up', 0, 0, 'studio'), ('down', 6, 0, 'lab'), ('up', 0, 6, 'studio'), ('down', 8, -7, 'lab'), ('up', -4, 10, 'studio'), ('down', 3, -3, 'lab')):
            x, y = chev[0], chev[1] - (52 if name == 'up' else 0)
            await E.finger(pg, 'start', x, y); await asyncio.sleep(0.03)
            for f in (0.5, 1): await E.finger(pg, 'move', x + wx * f, y + wy * f); await asyncio.sleep(0.03)
            await E.finger(pg, 'end', x + wx, y + wy); r = await at(pg, to); await pg.wait_for_timeout(600)
            taps.append((name, wx, wy, r and (await pg.evaluate(CAMS))[3] == to))
        ok(all(t[3] for t in taps), f'a finger tap on a chevron that wobbles up to 10 px is one press, one place: {[t[:3] for t in taps if not t[3]] or "all six (still, 6 px across, 6 px down, slanted 8 and 10 px)"}')
        await drag(pg, 0, 30, x0=chev[0], y0=chev[1], n=10, dt=0.03, hold=0.25, wait=700); ok((await pg.evaluate(CAMS))[3] == 'lab' and await at(pg, 'lab'), 'a slow 30 px drag that begins on the down chevron is a nudge of the world, not a press: it stays at the lab')
        # the click a browser sends after a drag is swallowed, but never a press that comes next: a key on a chevron right after a
        # finger tap, a mouse click on one right after a mouse drag
        up_ = await pg.evaluate("(() => { const r = document.querySelector('.world-go [data-go=up]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()")
        await E.finger(pg, 'start', *up_); await asyncio.sleep(0.03); await E.finger(pg, 'end', *up_); await pg.wait_for_timeout(120)
        await pg.focus('.world-go [data-go=down]'); await pg.keyboard.press('Enter'); r = await at(pg, 'lab'); await pg.wait_for_timeout(600)
        ok(r and (await pg.evaluate(CAMS))[3] == 'lab', 'a finger tap on the up chevron, then at once Enter on the down chevron: up one, down one, back at the lab')
        await pg.mouse.move(195, 420); await pg.mouse.down()
        for k in range(1, 9): await pg.mouse.move(195, 420 + 190 * k / 8); await asyncio.sleep(0.016)
        await pg.mouse.up(); await pg.wait_for_timeout(120); await pg.mouse.click(chev[0], chev[1]); r = await at(pg, 'lab'); await pg.wait_for_timeout(600)
        ok(r and (await pg.evaluate(CAMS))[3] == 'lab', 'a mouse drag up the building, then at once a mouse click on the down chevron: the click counts, back at the lab')
        # the browser takes the touch away mid-drag (touchcancel): it settles all the same, the way it was going
        await drag(pg, 0, 190, end='cancel'); ok(await at(pg, 'studio'), 'a drag the browser cancels settles on the place it was heading for')
        # a second finger does not take the drag over
        if E.WEBKIT: await drag(pg, 0, 190); ok(await at(pg, 'rooftop'), 'the drag after a cancelled one works as ever (two fingers at once: only Chromium can send them, not run here)')
        else:
            c = await pg.context.new_cdp_session(pg); P1 = lambda y: {'x': 195, 'y': y, 'id': 1, 'radiusX': 4, 'radiusY': 4, 'force': 1}; P2 = lambda x: {'x': x, 'y': 300, 'id': 2, 'radiusX': 4, 'radiusY': 4, 'force': 1}
            await c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [P1(400)]})
            for k in range(1, 7): await c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [P1(400 + 20 * k)]}); await asyncio.sleep(0.016)
            c0 = await pg.evaluate(CAMS); await c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [P1(520), P2(60)]})
            for k in range(1, 7): await c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [P1(520), P2(60 + 40 * k)]}); await asyncio.sleep(0.016)
            c1 = await pg.evaluate(CAMS); await c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await c.detach(); r = await at(pg, 'rooftop')
            ok(abs(c1[1] - c0[1]) < 0.003 and abs(c1[0] - c0[0]) < 0.003 and r, f'a second finger moving on the screen does not move the world ({c0[1]:.3f} -> {c1[1]:.3f}); the first finger lets go and it settles on the rooftop')
        # where the road runs one way only, a slanted drag takes the part that runs along it
        await drag(pg, 150, -120); ok(await at(pg, 'studio'), 'in the building a drag that slants sideways takes its up-and-down part: it comes down to the studio')
        # the page itself never moves under the drag (WebKit: rubber band, pull to refresh)
        css = await pg.evaluate("[getComputedStyle(document.querySelector('#world .portal-screen')).touchAction, getComputedStyle(document.querySelector('.world-go button')).touchAction, getComputedStyle(document.body).overscrollBehaviorY, getComputedStyle(document.documentElement).overscrollBehaviorY, window.scrollY, document.scrollingElement.scrollTop]")
        ok(css == ['none', 'none', 'none', 'none', 0, 0], f'the browser may not scroll, bounce or refresh the page under a drag: the screen and the chevrons take no browser gesture, the page has no overscroll, and it has not moved ({css})')
        ok(not errs10, f'no script error through all of it ({errs10[:2]})')
        await ctx.close()

        # ---- 11. a door hop: the next page's light in CSS (shown before its scene runs) is as bright as the scene's own first
        # frame in that light (WebGL; on WebKit as on an iPhone). It was about half as bright: the light dimmed for a few frames.
        ctx = await ww(await b.new_context(**phone)); pg = await ctx.new_page()
        await pg.goto(BASE + '/', wait_until='load'); await ready(pg)
        pitch, kind = await pg.evaluate("(() => { const r = document.querySelector('#world .portal-screen').getBoundingClientRect(), s = document.getElementById('world').portal._state(); return [r.width / s.cols, s.backend] })()")
        if kind == 'gl':
            from PIL import Image
            import io
            C, NIGHT = [255, 176, 112], [11, 10, 18]
            full = lambda rgb: sum((rgb[k] - NIGHT[k]) / (C[k] - NIGHT[k]) for k in range(3)) / 3   # 0 = night, 1 = the light's own colour everywhere
            arrive = "sessionStorage.setItem('ww-arrive', JSON.stringify({ c: %s, p: %.2f, t: Date.now() }))" % (json.dumps(C), pitch)
            async def empty(route): await route.fulfill(status=200, content_type='text/javascript', body='export {};')   # this time the scene never starts: the CSS light alone
            await pg.route('**/portal/boot.js*', empty); await pg.goto(BASE + '/blog', wait_until='load'); await pg.evaluate(arrive); await pg.goto(BASE + '/', wait_until='load'); await pg.wait_for_timeout(1200)
            box = await pg.evaluate("(() => { const r = document.querySelector('#world .portal-screen').getBoundingClientRect(); return [r.left, r.top, r.width, r.height] })()")
            im = Image.open(io.BytesIO(await pg.screenshot(timeout=8000, animations='disabled', clip={'x': box[0] + box[2] * 0.2, 'y': box[1] + box[3] * 0.2, 'width': box[2] * 0.6, 'height': box[3] * 0.5}))).convert('RGB')
            h = im.histogram(); n = im.width * im.height; css = [sum(v * h[256 * k + v] for v in range(256)) / n for k in range(3)]
            await pg.unroute('**/portal/boot.js*'); await pg.goto(BASE + '/blog', wait_until='load'); await pg.evaluate(arrive)
            await pg.add_init_script("""document.addEventListener('dots:drawn', e => { const c = e.target, k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const x = k.getContext('2d'); x.fillStyle = '#0b0a12'; x.fillRect(0, 0, k.width, k.height); x.drawImage(c, 0, 0);
              const d = x.getImageData(Math.floor(k.width * 0.2), Math.floor(k.height * 0.2), Math.floor(k.width * 0.6), Math.floor(k.height * 0.6)).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const m = d.length / 4; window.__first = [r / m, g / m, b / m, document.getElementById('world').portal._state().white]; }, true);""")
            # the scene's first frame must come at FULL light (the opening starts from that frame, not from the clock: a slow first
            # frame used to arrive half open), and the CSS light must be as full as it. One try, judged as it comes: no retries.
            await pg.goto(BASE + '/', wait_until='load'); await ready(pg); await pg.wait_for_timeout(800); f = await pg.evaluate('window.__first || null')
            ok(f is not None and f[3] > 0.98, f"a door hop: the scene's first frame comes at full light, the opening starts after it (light share {round(f[3], 2) if f else None})")
            ok(f is not None and abs(full(css) - full(f[:3])) < 0.08, f"a door hop: the next page's light in CSS is as full as its scene's first frame in it ({full(css):.2f} vs {full(f[:3]) if f else 0:.2f}; it was 0.26 vs 0.61)")
            # into another room (/#sky, the rooftop's dish): the room change must keep the light waiting for the first frame too
            await pg.goto(BASE + '/blog', wait_until='load'); await pg.evaluate("window.__first = null; " + arrive)
            await pg.goto(BASE + '/#sky', wait_until='load'); await ready(pg); await pg.wait_for_timeout(800); f = await pg.evaluate('window.__first || null')
            ok(f is not None and f[3] > 0.98, f"a door hop into the sky: the scene's first frame comes at full light too (light share {round(f[3], 2) if f else None})")
        else: skipped.append(f'section 11, the light of a door hop: it needs WebGL and this run draws with {kind} (run --engine webkit or --gl)'); print('SKIP ' + skipped[-1])
        await ctx.close(); await b.close()
    for x in skipped: print('NOT RUN: ' + x)
    print(f"\n{len(bad)} miss(es)" if bad else '\nall good' + (f' ({len(skipped)} step(s) not run here, above)' if skipped else ''))
    sys.exit(1 if bad else 0)
asyncio.run(main())
