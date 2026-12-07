#!/usr/bin/env python3
"""Which W walks a change needs (12-07): the walk picker behind `scripts/ww_webkit.sh --changed [<base>]`.
  python3 scripts/ww_pick.py [<base>]      the files changed since <base> (default origin/main: what the branch adds, plus
                                           uncommitted and new files) -> the walks that cover them, one line: hub,shop,trip
  python3 scripts/ww_pick.py --files a b   the same for these paths
  python3 scripts/ww_pick.py --selftest    checks the rules, no browser
A full run is about 30 minutes; a branch that touches one room needs fewer walks. The walks check each other's pages (the
hub walk opens /free and the rooms, the shop and rooms walks pass through the hub, the hub walk reads the log), so a page
takes every walk that opens it, not only its own. Shared parts (the renderer, the frame, the build, the worker, the walk
engine) and the hub take every walk. A file under ww/ that no rule names takes every walk: an unknown file is never let
through on a smaller run. api/: an endpoint takes the walks that call it, a helper the walks of every endpoint that loads
it (followed through require()), an endpoint the W pages call that has no walks here takes every walk. Files no walk
covers (teroir.com pages, docs, roles/, endpoints only teroir.com uses) take none and are named on stderr. The a11y audit
stays on demand (`--only a11y`)."""
import fnmatch, os, re, subprocess, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
WALKS = ['hub', 'finger', 'shop', 'rooms', 'read', 'trip']   # the default run of ww_webkit.sh, in its order
ALL = set(WALKS)
HUB, SHOP, ROOMS = {'hub', 'shop', 'trip'}, {'hub', 'shop', 'trip'}, {'hub', 'rooms', 'trip'}
# (glob, walks). A file takes the walks of EVERY rule it matches.
RULES = [
    # shared by every page: the renderer, its backends, the frame, the build, the worker, deploy config, the walk engine
    ('ww/portal/portal.js', ALL), ('ww/portal/portal.css', ALL), ('ww/portal/boot.js', ALL), ('ww/portal/scenes/kit.js', ALL),
    ('ww/dots/*', ALL), ('ww/tokens.css', ALL), ('ww/realm.css', ALL), ('ww/dotfont.css', ALL),
    ('cloudflare/build.py', ALL), ('cloudflare/versions.py', ALL), ('cloudflare/src/*', ALL), ('cloudflare/wrangler.toml', ALL),
    ('vercel.json', ALL), ('middleware.js', ALL), ('.vercelignore', ALL), ('.github/*', ALL),
    ('scripts/ww_engine.py', ALL), ('scripts/ww_touch.cjs', ALL), ('scripts/ww_webkit.sh', ALL), ('scripts/ww_pick.py', set()),
    # the hub: every other walk starts there or comes back to it
    ('ww/index.html', ALL), ('ww/world.js', ALL), ('ww/world.css', ALL), ('ww/portal/scenes/world.js', ALL),
    ('ww/portal/scenes/gulf.js', ALL), ('ww/portal/world-*', ALL),
    # the guide shop (the hub walk opens /free too)
    ('ww/free.html', SHOP), ('ww/free.js', SHOP), ('ww/portal/scenes/shop.js', SHOP), ('ww/portal/shop-*', SHOP),
    ('ww/d/free-street.html', SHOP),
    # every room page shares the room shell
    ('ww/room.js', SHOP | ROOMS), ('ww/room.css', SHOP | ROOMS),
    # the lab, the studio, the rooftop (the hub walk opens them too)
    ('ww/d/the-lab.html', ROOMS), ('ww/d/the-studio.html', ROOMS), ('ww/d/rooftop-hq.html', ROOMS), ('ww/district.js', ROOMS),
    ('ww/portal/scenes/rooms.js', ROOMS), ('ww/portal/scenes/room-*', ROOMS), ('ww/portal/lab-*', ROOMS), ('ww/portal/studio-*', ROOMS), ('ww/portal/rooftop-*', ROOMS),
    # the reading pages: the log (the hub walk follows a post from it), the guide reader, the 404, unsubscribe, confirm
    ('ww/read.css', {'read'}), ('ww/404.html', {'read'}), ('ww/blog/*', {'read', 'hub'}), ('scripts/blog_build.js', {'read', 'hub'}),
    # what the worker builds in: the guides (the reader on /g/ and in the shop, the lessons' links) and the lessons
    ('guides/*', {'read', 'shop', 'rooms'}), ('lessons/*', {'rooms', 'shop'}),
    # each walk's own script
    ('scripts/world_e2e.py', {'hub'}), ('scripts/gesture_e2e.py', {'finger'}), ('scripts/shop_e2e.py', {'shop'}),
    ('scripts/rooms_e2e.py', {'rooms'}), ('scripts/read_e2e.py', {'read'}), ('scripts/ww_journey.py', {'trip'}),
]
# api endpoints the walks call (api/<name>.js), and which walks call them
ENDPOINTS = {'checkout': {'shop', 'rooms'}, 'claim': {'shop'}, 'district': {'rooms', 'hub'}, 'g': {'read', 'shop'}, 'guide': {'read', 'rooms'},
             'lesson': {'shop', 'rooms'}, 'unsub': {'read'}, 'waitlist': {'shop', 'read'}, 'order': {'shop'}}   # (the hub walk waits for a room's lock from /api/district; the read walk calls /api/waitlist's confirm)

def api_walks():
    """api/<file> -> walks: each endpoint's walks, carried to every file it loads (require('./x'), followed through)"""
    deps = {}
    for f in os.listdir(os.path.join(ROOT, 'api')):
        if f.endswith(('.js', '.json')):
            try: src = open(os.path.join(ROOT, 'api', f), encoding='utf-8').read() if f.endswith('.js') else ''
            except OSError: src = ''
            deps[f] = {r if r.endswith(('.js', '.json')) else r + '.js' for r in re.findall(r"require\(\s*['\"]\./([\w.-]+)['\"]\s*\)", src)}
    called = set()   # endpoints the W pages or the walks themselves call: one with no walks here takes every walk
    for d, _, fs in [*os.walk(os.path.join(ROOT, 'ww')), (os.path.join(ROOT, 'scripts'), [], os.listdir(os.path.join(ROOT, 'scripts')))]:
        for f in fs:
            if f.endswith(('.js', '.html')) or (f.endswith('.py') and (f.endswith('_e2e.py') or f == 'ww_journey.py')):
                try: called |= set(re.findall(r'/api/([a-z][\w-]*)', open(os.path.join(d, f), encoding='utf-8', errors='replace').read()))
                except OSError: pass
    walks = {}
    for ep in set(ENDPOINTS) | {c for c in called if c + '.js' in deps}:
        w = ENDPOINTS.get(ep, ALL); todo, seen = [ep + '.js'], set()
        while todo:
            f = todo.pop()
            if f in seen: continue
            seen.add(f); walks.setdefault('api/' + f, set()).update(w); todo += deps.get(f, ())
    return walks

def pick(files):
    """-> (walks in run order, files no walk covers)"""
    want, none, api = set(), [], api_walks()
    for f in files:
        hit = [w for g, w in RULES if fnmatch.fnmatchcase(f, g)]
        if f in api: hit.append(api[f])
        if hit:
            for w in hit: want |= w
        elif f.startswith('ww/'): want |= ALL
        else: none.append(f)
    return [w for w in WALKS if w in want], none

def changed(base):
    def git(*a):
        r = subprocess.run(['git', *a], capture_output=True, cwd=ROOT)
        if r.returncode: sys.exit(f'ww_pick: git {" ".join(a)} failed: {r.stderr.decode(errors="replace").strip()}')
        return [p for p in r.stdout.decode('utf-8', errors='surrogateescape').split('\0') if p]
    mb = git('merge-base', base, 'HEAD')[0].strip()
    # -z: names as they are (no quoting of unusual letters); --no-renames: a moved file lists its old place too
    return sorted(set(git('diff', '-z', '--no-renames', '--name-only', mb) + git('ls-files', '-z', '--others', '--exclude-standard', ':/')))

def selftest():
    global ROOT
    bad = 0
    def ok(c, what):
        nonlocal bad; print(('ok   ' if c else 'FAIL ') + what); bad += not c
    P = lambda *f: pick(list(f))[0]
    ok(P('ww/portal/portal.js') == WALKS and P('ww/world.js') == WALKS, 'the renderer and the hub take every walk (every walk passes through the hub)')
    ok(P('ww/free.js') == ['hub', 'shop', 'trip'], 'the shop takes the shop, the trip and the hub (the hub walk opens /free)')
    ok(P('ww/district.js', 'ww/read.css') == ['hub', 'rooms', 'read', 'trip'], 'two files take the walks of both, in run order')
    ok(P('ww/room.css') == ['hub', 'shop', 'rooms', 'trip'], 'the room shell takes the shop and the rooms')
    ok(P('ww/blog/index.html') == ['hub', 'read'], 'the log takes the read walk and the hub (it follows a post)')
    ok(P('ww/something-new.js') == WALKS, 'an unknown file under ww/ takes every walk')
    ok(pick(['index.html', 'roles/site/HANDOVER.md']) == ([], ['index.html', 'roles/site/HANDOVER.md']), 'teroir.com pages and docs take none, and are named')
    ok(P('scripts/ww_pick.py') == [] and P('scripts/shop_e2e.py') == ['shop'], "the picker takes none (this selftest); a walk's own script takes that walk")
    ok(P('ww/portal/rooftop-tall.avif') == ['hub', 'rooms', 'trip'], "a room's still takes that room's walks")
    ok(P('guides/repeat-task.enc') == ['shop', 'rooms', 'read'] and P('lessons/x.md') == ['shop', 'rooms'], 'the guides and lessons the worker builds in take the walks that read them')
    api = api_walks()
    ok(P('api/unsub.js') == ['read'] and P('api/checkout.js') == ['shop', 'rooms'] and P('api/district.js') == ['hub', 'rooms'] and set(P('api/_news.js')) >= {'shop', 'read'}, 'an endpoint takes the walks that call it, also a walk that calls it itself')
    ok(set(P('api/_room.js')) >= {'read', 'shop'} and set(P('api/_library.js')) >= {'read', 'shop', 'rooms'} and set(P('api/_catalog.js')) >= {'rooms', 'shop'}, 'a helper takes the walks of every endpoint that loads it (followed through require)')
    ok(P('api/_guides.js') == ['hub', 'shop', 'rooms', 'read'] and 'api/_lessons.json' in api, 'the guides helper reaches every walk that calls the server; json data is followed too')
    ok(pick(['api/yard.js', 'api/stripe-webhook.js'])[0] == [] and 'api/nurture.js' not in api, "endpoints only teroir.com uses take none")
    ok(set(ENDPOINTS) <= {f[:-3] for f in os.listdir(os.path.join(ROOT, 'api'))}, 'every endpoint named here exists in api/')
    every = []
    for d, ds, fs in os.walk(ROOT):
        ds[:] = [x for x in ds if x not in ('.git', 'node_modules', '.work')]
        every += [os.path.relpath(os.path.join(d, f), ROOT) for f in fs]
    for g, _ in RULES:   # a rule that matches nothing in the tree is a typo, or a file that moved
        ok(any(fnmatch.fnmatchcase(f, g) for f in every), f'the rule {g} names a file that exists')
    # git: a moved file lists its old place; a name with unusual letters arrives as it is (scratch repo, no network)
    import shutil, tempfile
    t = tempfile.mkdtemp(prefix='ww-pick-')
    try:
        env = {**os.environ, 'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
        g = lambda *a: subprocess.run(['git', '-c', 'commit.gpgsign=false', *a], cwd=t, env=env, check=True, capture_output=True)
        os.makedirs(os.path.join(t, 'ww')); open(os.path.join(t, 'ww', 'read.css'), 'w').write('a{}\n' * 20)
        g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-qm', 'base'); g('checkout', '-qb', 'x')
        os.makedirs(os.path.join(t, 'assets')); g('mv', 'ww/read.css', 'assets/read.css'); g('commit', '-qm', 'move')
        open(os.path.join(t, 'ww', 'café x.js'), 'w').write('x')
        keep, ROOT = ROOT, t
        try: got = changed('main')
        finally: ROOT = keep
        ok('ww/read.css' in got and 'assets/read.css' in got, f'a moved file lists where it was and where it is ({got})')
        ok('ww/café x.js' in got, 'a new file with a space and an accent arrives by its real name')
    finally: shutil.rmtree(t, ignore_errors=True)
    print(f'\n{bad} miss(es)' if bad else '\nww_pick selftest: all good'); return 1 if bad else 0

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['--selftest']: sys.exit(selftest())
    files = a[1:] if a[:1] == ['--files'] else changed(a[0] if a else 'origin/main')
    walks, none = pick(files)
    if none: print(f'ww_pick: no walk covers {len(none)} changed file(s): ' + ' '.join(none[:12]) + (' ...' if len(none) > 12 else ''), file=sys.stderr)
    print(','.join(walks))
