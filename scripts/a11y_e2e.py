#!/usr/bin/env python3
"""Accessibility audit of the W site (12-07): axe-core over the pages a visitor meets, as a phone, in a real (headless) browser.
  <playwright python> scripts/a11y_e2e.py https://www.wyattworldwide.com [--engine webkit] [--all]
Pages: the hub, the guide shop with no sheet and with a sheet up (a dialog), an open room, the log, a post, a free guide
and the W 404. Rules: WCAG 2.0 and 2.1, levels A and AA. A "serious" or "critical" finding is a miss (exit 1); "moderate"
and "minor" ones are printed as notes (--all makes them misses too). axe cannot judge text drawn on the dot canvas (it
is pixels) nor colour contrast it cannot compute; those are "incomplete" in axe and are not judged here.
axe-core comes from the server's QA tools (WW_AXE= another axe.min.js); it is never sent anywhere."""
import asyncio, os, sys
import ww_engine as E   # first: it sets up the engine before Playwright starts
from playwright.async_api import async_playwright

args = sys.argv[1:]
STRICT = '--all' in args; args = [a for a in args if a != '--all']
BASE = args[0].rstrip('/'); WAIT = 15000
AXE = os.environ.get('WW_AXE', '/root/.local/share/site-95/qa/node_modules/axe-core/axe.min.js')
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what, flush=True)
    if not cond: bad.append(what)
RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, at: v.nodes.slice(0, 2).map(x => x.target.join(' ')).join(' | ') })); }"""

async def main():
    if not os.path.exists(AXE): print(f'a11y_e2e: no axe-core at {AXE} (set WW_AXE)'); sys.exit(2)
    async with async_playwright() as pw:
        b = await E.launch(pw)
        ctx = await b.new_context(bypass_csp=True, **E.phone(1));   # the guide pages allow no outside script; axe is ours, for this check only
        await ctx.set_extra_http_headers({'x-ww-preview': '1'}); pg = await ctx.new_page()
        await pg.goto(BASE + '/blog', wait_until='load')
        post = await pg.eval_on_selector('main a[href^="/blog/"]', "a => a.getAttribute('href')")
        pages = [('/', 'the hub', None), ('/free', 'the guide shop', None), ('/free#g=get-paid', 'the guide shop with a sheet up (a dialog)', 'sheet'),
                 ('/d/the-lab', 'a room (the lab, locked)', None), ('/blog', 'the log', None), (post, 'a post', None),
                 ('/g/repeat-task', 'a free guide', None), ('/no-such-page-qa', 'the W 404', None)]
        # the instrument first: a page with two faults planted must show both (else a clean result means nothing)
        await pg.goto(BASE + '/blog', wait_until='load'); await pg.add_script_tag(path=AXE)
        await pg.evaluate("(() => { const m = document.querySelector('main') || document.body; m.append(Object.assign(document.createElement('button'), { className: 'qa-planted' }), Object.assign(document.createElement('img'), { src: 'data:,', className: 'qa-planted' })); })()")
        seen = {v['id']: v['impact'] for v in await pg.evaluate(RUN)}
        ok(seen.get('button-name') in ('serious', 'critical') and seen.get('image-alt') in ('serious', 'critical'), f"the audit sees two planted faults (a button with no name, a picture with no words): {seen}")
        for path, name, wait in pages:
            await pg.goto(BASE + path, wait_until='load'); await pg.wait_for_timeout(1500)
            if wait == 'sheet':
                try: await pg.wait_for_function("document.documentElement.classList.contains('sheet-open')", timeout=WAIT)
                except Exception: ok(False, f'{name}: the sheet came up'); continue
                await pg.wait_for_timeout(700)
            try: await pg.add_script_tag(path=AXE); found = await pg.evaluate(RUN)
            except Exception as e: ok(False, f'{name} ({path}): the audit ran ({str(e)[:160]})'); continue
            hard = [v for v in found if v['impact'] in ('serious', 'critical') or STRICT]
            soft = [v for v in found if v not in hard]
            ok(not hard, f"{name} ({path}): no serious accessibility finding" + ''.join(f"\n      {v['impact']}: {v['id']} x{v['n']}: {v['help']} ({v['at'][:160]})" for v in hard))
            for v in soft: print(f"note {name}: {v['impact']}: {v['id']} x{v['n']}: {v['help']} ({v['at'][:160]})", flush=True)
        await b.close()
    print(f"{len(bad)} miss(es)" if bad else 'a11y: every page passes', flush=True)
    sys.exit(1 if bad else 0)

asyncio.run(main())
