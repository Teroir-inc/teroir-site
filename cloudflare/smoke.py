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
          ('/ww/free', 200), ('/api/library', 200), ('/ww/carousel.css', 200), ('/ww/cards.js', 200),
          ('/g/prompting-101', 403), ('/api/g?id=prompting-101&pdf=1', 403), ('/api/g?id=prompting-101&card=1', 403), ('/g/no-such-guide', 404),   # a paid guide without the library cookie is locked: page, PDF, card
          ('/g/repeat-task', 200), ('/api/g?id=repeat-task&card=1', 200), ('/api/g?id=repeat-task&pdf=1', 200),   # a free guide is open to everyone
          ('/api/lesson?d=free-street&s=start-here', 200), ('/api/lesson?d=the-lab&s=what-is-an-agent', 403),   # Free Street's page is open with no pass; The Lab's are not
          ('/ww/d/free-street', 200), ('/ww/portal/portal.js', 200), ('/ww/dots/gl.js', 200), ('/ww/dots/flat.js', 200), ('/ww/portal/scenes/kit.js', 200), ('/ww/portal/scenes/gulf.js', 200), ('/ww/portal/scenes/world.js', 200), ('/ww/world.js', 200), ('/ww/world.css', 200), ('/ww/portal/world-tall.jpg', 200), ('/ww/dotfont.css', 200), ('/ww/d/the-lab', 200), ('/ww/portal/scenes/shop.js', 200), ('/ww/portal/shop-tall.jpg', 200), ('/ww/room.js', 200), ('/ww/room.css', 200), ('/ww/portal/scenes/rooms.js', 200), ('/ww/portal/lab-tall.jpg', 200), ('/ww/portal/studio-tall.jpg', 200), ('/ww/portal/rooftop-tall.jpg', 200),   # the world's pages: renderer, scenes, stills; the guide shop is a room (Free Street's old address is a way in to it)
          ('/api/footer', 401),                              # the footer address proof: nothing without the secret
          ('/api/waitlist?list=news', 405), ('/api/waitlist?list=news&c=x', 400)]   # the "new guides" box: POST only; a bad confirm link is refused
# only on a *.pages.dev address (a preview): asked for from a W page (Referer <host>/ww/), a W link written for the real domain
# stays in the W pages; a page under /ww/ and an API call are served as they are. (path, status, Location)
PREVIEW = [('/', 302, '/ww/'), ('/free', 302, '/ww/free'), ('/d/the-lab?l=x', 302, '/ww/d/the-lab?l=x'), ('/ww/free', 200, ''), ('/api/library', 200, '')]
BUILD_HEADER = 'x-teroir-build'
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
OPENER = urllib.request.build_opener(NoRedirect)

def get(url, referer=''):
    """-> (status or 'error <kind>', the build that answered or '', where it sends you or '')"""
    try:
        r = OPENER.open(urllib.request.Request(url, headers={'User-Agent': 'teroir-site-smoke/1', **({'Referer': referer} if referer else {})}), timeout=30)
        return r.status, r.headers.get(BUILD_HEADER) or '', ''
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get(BUILD_HEADER) or '', e.headers.get('Location') or ''
    except Exception as e:
        return f'error {type(e).__name__}', '', ''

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
            code, build, loc = get(base + path, frm)
            if ref and build == ref and not switched: switched, deadline = True, max(deadline, time.monotonic() + wait / 2)
            ok = code == want and (not ref or build == ref) and (not to or loc == to[0])
            if ok or not ref or time.monotonic() >= deadline: break
            why = f'{code} from {name(build)}'
            if why != said: print(f'wait {path}: {why} (want {want} from build {ref[:7]})'); said = why
            asked += 1; time.sleep(every)
        bad += not ok
        print(('ok  ' if ok else 'FAIL'), path + (' from a W page' if to else ''), code, (f'-> {loc} ' if loc else '') + '(want', want, (f'-> {to[0]} ' if to and to[0] else '') + ')', (f'from {name(build)}' + ('' if ok else f', want build {ref[:7]}, after {opt["--wait"]} s')) if ref else '')
    if ref: print(f'build {ref[:7]} on {base}: {"pass" if not bad else "FAIL"}' + (f' (asked again {asked} times)' if asked else ''))
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
