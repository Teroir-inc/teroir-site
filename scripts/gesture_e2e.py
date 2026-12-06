#!/usr/bin/env python3
"""The hub under a REAL finger (trusted touches with every move in between), on either engine.
  <playwright python> scripts/gesture_e2e.py https://www.wyattworldwide.com [--engine webkit]
What a thumb does that a test swipe does not: a slow drag that is held, a drag let go half way, a flick, a second drag
begun while the world is still settling, a diagonal, a touch the system takes away (cancel), a drag off the edge of the
screen, a tap in the middle of a settle. After each: the world must stand at a place (never between two, never still
running), the place must be the one the finger asked for, and the address and the dot map must say the same.
Then the address bar: back, forward, and a reload land where the address says. Exit 1 on any miss."""
import asyncio, sys
import ww_engine as E   # first: it sets up the engine before Playwright starts
from playwright.async_api import async_playwright

args = sys.argv[1:]
BASE = args[0].rstrip('/'); WAIT = 12000
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what, flush=True)
    if not cond: bad.append(what)
READY = "document.getElementById('world') && document.getElementById('world').portal && document.getElementById('world').portal._state().cols"
STATE = "(() => { const a = document.getElementById('world').portal, s = a._state(), p = a.places().find(x => x.id === a.place), here = [...document.querySelectorAll('.world-map i')].findIndex(d => d.classList.contains('is-here')); return { place: a.place, cam: +s.cam.toFixed(3), camY: +s.camY.toFixed(3), on: !!p && Math.abs(s.cam - p.x) < 0.004 && Math.abs(s.camY - p.y) < 0.004, hash: location.hash, dot: here, order: a.places().map(x => x.id) }; })()"
HASH = {'home': '', 'free-street': '#free-street', 'lab': '#lab', 'studio': '#studio', 'rooftop': '#rooftop', 'socials': '#socials'}

async def main():
    async with async_playwright() as pw:
        b = await E.launch(pw)
        ctx = await b.new_context(**E.phone(1)); await ctx.set_extra_http_headers({'x-ww-preview': '1'}); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
        async def rest(ms=9000):
            """wait until the world stands on a place and stays there; -> its state"""
            try: await pg.wait_for_function("(() => { const a = document.getElementById('world').portal, s = a._state(), p = a.places().find(x => x.id === a.place); return p && Math.abs(s.cam - p.x) < 0.004 && Math.abs(s.camY - p.y) < 0.004; })()", timeout=ms)
            except Exception: pass
            await pg.wait_for_timeout(500); return await pg.evaluate(STATE)
        async def start(place):
            await pg.goto(BASE + '/blog', wait_until='load'); await pg.goto(BASE + '/' + HASH[place], wait_until='load'); await pg.wait_for_function(READY, timeout=WAIT); s = await rest()
            if s['place'] != place: ok(False, f"could not start at {place} (at {s['place']})")
        def told(s, place, what):
            ok(s['on'] and s['place'] == place and s['hash'] == HASH[place] and s['dot'] == s['order'].index(place), f"{what}: the world stands at {place}, and the address and the dot map say so ({s['place']}, cam {s['cam']}/{s['camY']}, {s['hash'] or 'no hash'}, dot {s['dot']})")

        # 1. a slow drag, held: the world follows the finger and does not jump or snap while it is down
        await start('home')
        path = [(120, 470)] + [(120 + 6 * k, 470) for k in range(1, 21)]   # 120 px in 20 moves
        await E.drag(pg, path, ms=30, lift=False); await pg.wait_for_timeout(700); held = await pg.evaluate(STATE)
        await pg.wait_for_timeout(600); held2 = await pg.evaluate(STATE)
        ok(0.02 < abs(held['cam']) < 1.48 and held['cam'] == held2['cam'], f"a slow drag, finger still down: the world has moved with it and waits there ({held['cam']} then {held2['cam']})")
        await E.finger(pg, 'end', *path[-1]); s = await rest(); told(s, 'free-street', 'let go after a fair drag (120 px)')
        # 2. a short drag let go: back to where it was (not half way, not the next place)
        await start('home'); await E.drag(pg, [(150, 470)] + [(150 + 3 * k, 470) for k in range(1, 9)], ms=60); await pg.wait_for_timeout(200); s = await rest(); told(s, 'home', 'a small slow drag (24 px) let go')
        # 3. a flick: three fast moves
        await start('home'); await E.flick(pg, 70, 0); s = await rest(); told(s, 'free-street', 'a flick to the right (70 px, 24 ms)')
        await E.flick(pg, 0, -70); s = await rest(); told(s, 'lab', 'a flick up from the street')
        await E.flick(pg, 0, 70); s = await rest(); told(s, 'free-street', 'a flick down')
        # 4. a second drag while the world is still settling from the first
        await start('home'); await E.swipe(pg, 170, 0); await pg.wait_for_timeout(120)
        mid = await pg.evaluate(STATE); await E.swipe(pg, -170, 0); s = await rest()
        told(s, 'home', f"a second swipe, back the other way, begun while the first was still settling (camera was at {mid['cam']})")
        await start('home'); await E.swipe(pg, 170, 0); await pg.wait_for_timeout(120); await E.swipe(pg, 0, -190); s = await rest()
        ok(s['on'] and s['place'] in ('lab', 'free-street') and s['hash'] == HASH[s['place']], f"a swipe up begun while the swipe right was still settling: the world stands at a place on the road, not between ({s['place']}, cam {s['cam']}/{s['camY']})")
        await E.swipe(pg, 0, -190); s2 = await rest(); ok(s2['on'] and s2['place'] in ('lab', 'studio'), f"and the next swipe up still climbs ({s['place']} -> {s2['place']})")
        # 5. a diagonal, mostly up: it climbs, it does not slide sideways
        await start('free-street'); await E.drag(pg, [(195, 520)] + [(195 + 5 * k, 520 - 19 * k) for k in range(1, 11)]); s = await rest(); told(s, 'lab', 'a diagonal drag, mostly up')
        # 6. the system takes the touch away in the middle of a drag (a call, a gesture of the phone's own)
        await start('free-street'); await E.drag(pg, [(195, 520)] + [(195, 520 - 12 * k) for k in range(1, 6)], lift=False); await E.finger(pg, 'cancel', 195, 460); s = await rest()
        ok(s['on'] and s['place'] in ('free-street', 'lab') and s['hash'] == HASH[s['place']], f"a touch that is cancelled mid-drag: the world settles at a place and is not left hanging ({s['place']}, cam {s['cam']}/{s['camY']})")
        await E.swipe(pg, 0, -190); s2 = await rest(); ok(s2['on'] and s2['place'] != s['place'], f"and the next swipe works ({s['place']} -> {s2['place']})")
        # 7. a drag that runs off the edge of the screen
        await start('home'); await E.drag(pg, [(300, 470)] + [(300 + 12 * k, 470) for k in range(1, 8)] + [(389, 470)]); s = await rest(); told(s, 'free-street', 'a drag that ends at the very edge of the screen')
        # 8. a tap on a way on, in the middle of a settle: one step, not two, and not lost
        await start('home'); await E.swipe(pg, 170, 0); await pg.wait_for_timeout(150)
        try: await pg.tap('.world-go [data-go=up]', timeout=2500); tapped = True
        except Exception: tapped = False
        s = await rest(); ok(s['on'] and s['place'] in ('free-street', 'lab') and s['hash'] == HASH[s['place']], f"a tap on the way up while the swipe is settling: the world stands at one place ({s['place']}; the chevron was {'there' if tapped else 'not there yet'})")
        # 9. many quick swipes in a row: it ends on the road, at a place
        await start('home')
        for dx, dy in ((170, 0), (0, -190), (0, -190), (0, 190), (0, -190), (0, -190), (0, -190)): await E.swipe(pg, dx, dy, steps=5, ms=10); await pg.wait_for_timeout(90)
        s = await rest(12000); ok(s['on'] and s['hash'] == HASH[s['place']] and s['place'] != 'home', f"seven quick swipes in a row: the world stands at a place and the address agrees ({s['place']}, cam {s['cam']}/{s['camY']})")
        # 10. the address bar: back and forward walk the places, a reload stays
        await start('home'); await E.swipe(pg, 170, 0); await rest(); await E.swipe(pg, 0, -190); s = await rest(); told(s, 'lab', 'two swipes')
        await pg.go_back(); s = await rest(); back1 = s['place']; await pg.go_back(); s = await rest(); back2 = s['place']
        ok((back1, back2) == ('free-street', 'home') or '/blog' in pg.url, f'"back" walks the places back, or leaves the hub at once: never a dead step ({back1}, {back2}, {pg.url})')
        if '/blog' not in pg.url:
            await pg.go_forward(); s = await rest(); ok(s['on'] and s['place'] == 'free-street', f'"forward" walks on again ({s["place"]})')
        await pg.goto(BASE + '/#studio', wait_until='load'); await pg.wait_for_function(READY, timeout=WAIT); await rest(); await pg.reload(wait_until='load'); await pg.wait_for_function(READY, timeout=WAIT); s = await rest(); told(s, 'studio', 'a reload at #studio')
        ok(not errs, f'no script errors under the finger ({errs[:2]})')
        await ctx.close(); await b.close()
    print('all good' if not bad else f'{len(bad)} FAILED')
    sys.exit(1 if bad else 0)
asyncio.run(main())
