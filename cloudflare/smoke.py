"""Post-deploy smoke for teroir-site: GETs only, no secrets, no live money calls. Exit 1 on any miss.
  python3 cloudflare/smoke.py https://<host>                       check whatever the host serves now
  python3 cloudflare/smoke.py https://<host> --ref <commit sha>    check THAT build (the deploy workflow)
With --ref every answer must name the build in its x-teroir-build header (worker.js sets it from build.py). For a short
time after an upload a pages.dev address can still answer from the previous deploy, and a file that is new in the build
may not be readable yet. So with --ref a miss (another build answered, or the wrong status) is asked again until --wait
seconds (default 120) have passed in total; only then is it a miss. From the first answer by the named build at least
half of --wait is left, so a late switch does not leave the other paths one try each. Each wait is printed with the
status and the build that answered. (12-04: /packs, new in that build, was checked 2 s after the upload, got 404, and a good build was not
released; a minute later the same address answered 200.)"""
import sys, time, urllib.request, urllib.error, urllib.parse
CHECKS = [('/', 200), ('/plan', 200), ('/packs', 200), ('/learn', 200), ('/privacy', 200), ('/terms', 200), ('/robots.txt', 200),
          ('/nope-smoke-404', 404), ('/api/nope', 404), ('/api/waitlist', 405), ('/api/booking?since=2099-01-01', 401),
          ('/api/guide?check=1', 200),   # this runtime can open a guide (every file is there, one decrypts) and the guide pages' lock holds
          ('/ww/free', 200), ('/ww/ig', 200), ('/ww/card', 200), ('/demo/after', 200), ('/demo/after/manifest.webmanifest', 200), ('/demo/after/tenant.webp', 200), ('/ww/wyatt.vcf', 200), ('/api/library', 200), ('/ww/carousel.css', 200), ('/ww/cards.js', 200),
          ('/g/prompting-101', 403), ('/api/g?id=prompting-101&pdf=1', 403), ('/api/g?id=prompting-101&card=1', 403), ('/g/no-such-guide', 404),   # a paid guide without the library cookie is locked: page, PDF, card
          ('/g/repeat-task', 200), ('/api/g?id=repeat-task&card=1', 200), ('/api/g?id=repeat-task&pdf=1', 200),   # a free guide is open to everyone
          ('/api/lesson?d=free-street&s=start-here', 200), ('/api/lesson?d=the-lab&s=what-is-an-agent', 403),   # Free Street's page is open with no pass; The Lab's are not
          ('/ww/d/free-street', 200), ('/ww/portal/portal.js', 200), ('/ww/dots/gl.js', 200), ('/ww/dots/flat.js', 200), ('/ww/portal/scenes/kit.js', 200), ('/ww/portal/scenes/gulf.js', 200), ('/ww/portal/scenes/world.js', 200), ('/ww/world.js', 200), ('/ww/world.css', 200), ('/ww/portal/world-tall.jpg', 200), ('/ww/dotfont.css', 200), ('/ww/d/the-lab', 200), ('/ww/portal/scenes/shop.js', 200), ('/ww/portal/shop-tall.jpg', 200), ('/ww/room.js', 200), ('/ww/room.css', 200), ('/ww/portal/scenes/rooms.js', 200), ('/ww/portal/lab-tall.jpg', 200), ('/ww/portal/studio-tall.jpg', 200), ('/ww/portal/rooftop-tall.jpg', 200),   # the world's pages: renderer, scenes, stills; the guide shop is a room (Free Street's old address is a way in to it)
          ('/api/footer', 401),                              # the footer address proof: nothing without the secret
          ('/api/waitlist?list=news', 405), ('/api/waitlist?list=news&c=x', 400)]   # the "new guides" box: POST only; a bad confirm link is refused
# what a path's answer must be served as (its Content-Type starts with this): the business card's "save contact" vCard
# opens the add-contact sheet on a phone only as text/vcard (vercel.json headers; Pages alone says text/x-vcard)
TYPES = {'/ww/wyatt.vcf': 'text/vcard'}
# only on a *.pages.dev address (a preview): asked for from a W page (Referer <host>/ww/), a W link written for the real domain
# stays in the W pages; a page under /ww/ and an API call are served as they are. (path, status, Location)
PREVIEW = [('/', 302, '/ww/'), ('/free', 302, '/ww/free'), ('/d/the-lab?l=x', 302, '/ww/d/the-lab?l=x'), ('/ww/free', 200, ''), ('/api/library', 200, '')]
# every page names its scripts and stylesheets with the build that served the page (cloudflare/versions.py): the pages
# asked, and what a browser may keep (src/worker.js 4c). A page that is not on this host (404) is passed over.
PAGES = ['/', '/learn', '/ww/', '/ww/free', '/ww/d/the-lab']
BUILD_HEADER = 'x-teroir-build'
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
OPENER = urllib.request.build_opener(NoRedirect)

def get(url, referer=''):
    """-> (status or 'error <kind>', the build that answered or '', where it sends you or '', its Content-Type or '')"""
    try:
        r = OPENER.open(urllib.request.Request(url, headers={'User-Agent': 'teroir-site-smoke/1', **({'Referer': referer} if referer else {})}), timeout=30)
        return r.status, r.headers.get(BUILD_HEADER) or '', '', r.headers.get('Content-Type') or ''
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get(BUILD_HEADER) or '', e.headers.get('Location') or '', e.headers.get('Content-Type') or ''
    except Exception as e:
        return f'error {type(e).__name__}', '', '', ''

def page(url):
    """-> (status, build, Cache-Control, the body as text)"""
    try:
        r = OPENER.open(urllib.request.Request(url, headers={'User-Agent': 'teroir-site-smoke/1'}), timeout=30)
        return r.status, r.headers.get(BUILD_HEADER) or '', r.headers.get('Cache-Control') or '', r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get(BUILD_HEADER) or '', e.headers.get('Cache-Control') or '', ''
    except Exception as e:
        return f'error {type(e).__name__}', '', '', ''

def versions(base, ref, deadline, every):
    """-> how many misses. Each page's same-site scripts and stylesheets carry the first 8 of the build that served it;
    with that version a file may be kept for good, and without it (or with another's) a script is asked for again."""
    import os, re
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import versions as V
    bad = seen = 0; one = None
    for path in PAGES:
        while True:
            code, build, cc, body = page(base + path)
            refs = [m.group(3) for m in V.TAG.finditer(body) if V._local(m.group(3)) and re.search(r'\.(?:js|mjs|css|json)(?:[?#]|$)', m.group(3))]
            vs = {(V.VER.search(u) or [None, ''])[1] for u in refs}
            ok = code == 200 and bool(refs) and vs == {build[:8]} and (not ref or build == ref)
            if ok or code == 404 or not ref or time.monotonic() >= deadline: break
            time.sleep(every)
        if code == 404: continue
        seen += 1; bad += not ok
        print(('ok  ' if ok else 'FAIL'), path, f'{len(refs)} scripts and stylesheets, versions {sorted(vs)} (the page is build {build[:8] or "?"})')
        if ok and one is None: one = (urllib.parse.urljoin(base + path, next(u for u in refs if u.split('?')[0].endswith('.js'))), build[:8])
    if seen < 3: print(f'FAIL only {seen} of the pages {PAGES} are on this host'); bad += 1
    if one:
        u, v = one; plain = u.split('?')[0]
        for what, url, want in (('with this build\'s version', u, 'immutable'), ('with no version', plain, 'max-age=0'), ('with another build\'s version', plain + '?v=00000000', 'max-age=0')):
            code, build, cc, _ = page(url); ok = code == 200 and want in cc and ('immutable' in cc) == (want == 'immutable')
            bad += not ok; print(('ok  ' if ok else 'FAIL'), plain[len(base):], what + ':', cc or code, f'(want {want})')
    return bad

def main(argv):
    opt = {'--ref': '', '--wait': '120', '--every': '3'}
    args = list(argv)
    for k in opt:
        if k in args:
            i = args.index(k)
            if i + 1 >= len(args): print('FAIL', k, 'needs a value'); return 2
            opt[k] = args[i + 1]; del args[i:i + 2]
    if len(args) != 1 or not args[0].startswith('http'):
        print(__doc__); return 2
    if '--ref' in argv and not opt['--ref'].strip():
        print('FAIL --ref is empty: refusing to check an unnamed build'); return 2
    base, ref = args[0].rstrip('/'), opt['--ref'].strip()
    try: wait, every = float(opt['--wait']), float(opt['--every'])
    except ValueError: print('FAIL --wait and --every take seconds'); return 2
    deadline, switched = time.monotonic() + wait, False
    name = lambda b: 'build ' + b[:7] if b else 'a build with no name'
    bad = asked = 0
    preview = urllib.parse.urlsplit(base).hostname.endswith('.pages.dev')
    for path, want, *to in CHECKS + (PREVIEW if preview else []):
        said, frm = None, base + '/ww/' if to else ''
        while True:
            code, build, loc, ctype = get(base + path, frm)
            if ref and build == ref and not switched: switched, deadline = True, max(deadline, time.monotonic() + wait / 2)
            ok = code == want and (not ref or build == ref) and (not to or loc == to[0]) and ctype.lower().startswith(TYPES.get(path, ''))
            if ok or not ref or time.monotonic() >= deadline: break
            why = f'{code} from {name(build)}' + (f' as {ctype or "no type"}' if path in TYPES else '')
            if why != said: print(f'wait {path}: {why} (want {want} from build {ref[:7]})'); said = why
            asked += 1; time.sleep(every)
        bad += not ok
        print(('ok  ' if ok else 'FAIL'), path + (' from a W page' if to else ''), code, (f'-> {loc} ' if loc else '') + (f'as {ctype or "no type"} ' if path in TYPES else '') + '(want', want, (f'-> {to[0]} ' if to and to[0] else '') + (f'as {TYPES[path]} ' if path in TYPES else '') + ')', (f'from {name(build)}' + ('' if ok else f', want build {ref[:7]}, after {opt["--wait"]} s')) if ref else '')
    bad += versions(base, ref, deadline, every)
    if ref: print(f'build {ref[:7]} on {base}: {"pass" if not bad else "FAIL"}' + (f' (asked again {asked} times)' if asked else ''))
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
