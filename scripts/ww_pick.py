#!/usr/bin/env python3
"""Which W walks a change needs (12-07): the walk picker behind `scripts/ww_webkit.sh --changed [<base>]`.
  python3 scripts/ww_pick.py [<base>]      the files changed since <base> (default origin/main: what the branch adds, plus
                                           uncommitted changes) -> the walks that cover them, one line: hub,shop,trip
  python3 scripts/ww_pick.py --files a b   the same for these paths
  python3 scripts/ww_pick.py --selftest    checks the rules below, no git and no browser
A full run is about 30 minutes; most branches touch one room. Shared parts (the renderer, the frame, the build, the
worker, the walk engine) take every walk. A file under ww/ or api/ that no rule names takes every walk too: an unknown
file is never let through on a smaller run. Files no walk covers (teroir.com pages, docs, roles/) take none, and are
listed on stderr so the caller sees what went unwalked. The a11y audit stays on demand (`--only a11y`), as before."""
import fnmatch, subprocess, sys

WALKS = ['hub', 'finger', 'shop', 'rooms', 'read', 'trip']   # the default run of ww_webkit.sh, in its order
ALL = set(WALKS)
# (glob, walks). A file takes the walks of EVERY rule it matches. Order does not matter.
RULES = [
    # shared by every page of the world: the renderer, its two backends, the page frame, the build and the worker that serve it
    ('ww/portal/portal.js', ALL), ('ww/portal/portal.css', ALL), ('ww/portal/boot.js', ALL), ('ww/portal/scenes/kit.js', ALL),
    ('ww/dots/*', ALL), ('ww/tokens.css', ALL), ('ww/realm.css', ALL), ('ww/dotfont.css', ALL),
    ('cloudflare/build.py', ALL), ('cloudflare/versions.py', ALL), ('cloudflare/src/*', ALL), ('vercel.json', ALL), ('middleware.js', ALL),
    # the walks' own engine and runner
    ('scripts/ww_engine.py', ALL), ('scripts/ww_touch.cjs', ALL), ('scripts/ww_webkit.sh', ALL), ('scripts/ww_pick.py', set()),
    # the hub: the world, its drag (the finger walk), the trip starts there
    ('ww/index.html', {'hub', 'finger', 'trip'}), ('ww/world.js', {'hub', 'finger', 'trip'}), ('ww/world.css', {'hub', 'finger', 'trip'}),
    ('ww/portal/scenes/world.js', {'hub', 'finger', 'trip'}), ('ww/portal/scenes/gulf.js', {'hub', 'finger', 'trip'}),
    ('ww/portal/world-*', {'hub', 'trip'}),
    # the guide shop (Free Street as a room)
    ('ww/free.html', {'shop', 'trip'}), ('ww/free.js', {'shop', 'trip'}), ('ww/portal/scenes/shop.js', {'shop', 'trip'}),
    ('ww/d/free-street.html', {'shop'}), ('ww/portal/shop-*', {'shop', 'trip'}),
    ('api/_catalog.js', {'shop', 'read'}), ('api/_guides.js', {'shop', 'read'}), ('api/claim.js', {'shop'}), ('api/checkout.js', {'shop', 'rooms'}),
    ('api/order.js', {'shop'}), ('api/waitlist.js', {'shop'}), ('api/_library.js', {'shop'}), ('api/_library_route.js', {'shop'}),
    # every room page shares the room shell
    ('ww/room.js', {'shop', 'rooms', 'trip'}), ('ww/room.css', {'shop', 'rooms', 'trip'}),
    # the lab, the studio, the rooftop
    ('ww/d/the-lab.html', {'rooms', 'trip'}), ('ww/d/the-studio.html', {'rooms', 'trip'}), ('ww/d/rooftop-hq.html', {'rooms', 'trip'}),
    ('ww/district.js', {'rooms', 'trip'}), ('ww/portal/scenes/rooms.js', {'rooms', 'trip'}),
    ('ww/portal/lab-*', {'rooms', 'trip'}), ('ww/portal/studio-*', {'rooms', 'trip'}), ('ww/portal/rooftop-*', {'rooms', 'trip'}),
    ('api/_districts.js', {'hub', 'rooms'}), ('api/district.js', {'rooms'}), ('api/lesson.js', {'rooms', 'shop'}), ('api/_lessons.json', {'rooms', 'shop'}),
    ('api/_linkify.js', {'rooms', 'shop'}),
    # the reading pages: the log, a post, the guide reader, a locked guide, the 404, a dead link, unsubscribe, confirm
    ('ww/read.css', {'read'}), ('ww/404.html', {'read'}), ('ww/blog/*', {'read'}), ('api/_room.js', {'read'}), ('api/g.js', {'read', 'shop'}),
    ('api/guide.js', {'read'}), ('api/unsub.js', {'read'}), ('api/_news.js', {'read'}), ('scripts/blog_build.js', {'read'}),
    # each walk's own script
    ('scripts/world_e2e.py', {'hub'}), ('scripts/gesture_e2e.py', {'finger'}), ('scripts/shop_e2e.py', {'shop'}),
    ('scripts/rooms_e2e.py', {'rooms'}), ('scripts/read_e2e.py', {'read'}), ('scripts/ww_journey.py', {'trip'}),
]
UNKNOWN_IS_ALL = ('ww/', 'api/')   # a file here that no rule names: every walk

def pick(files):
    """-> (walks in run order, files no walk covers)"""
    want, none = set(), []
    for f in files:
        hit = [w for g, w in RULES if fnmatch.fnmatchcase(f, g)]
        if hit:
            for w in hit: want |= w
        elif f.startswith(UNKNOWN_IS_ALL): want |= ALL
        else: none.append(f)
    return [w for w in WALKS if w in want], none

def changed(base):
    def git(*a):
        r = subprocess.run(['git', *a], capture_output=True, text=True)
        if r.returncode: sys.exit(f'ww_pick: git {" ".join(a)} failed: {r.stderr.strip()}')
        return [l for l in r.stdout.splitlines() if l]
    mb = git('merge-base', base, 'HEAD')[0]
    return sorted(set(git('diff', '--name-only', mb) + git('ls-files', '--others', '--exclude-standard')))   # committed since the fork + uncommitted + new files

def selftest():
    bad = 0
    def ok(c, what):
        nonlocal bad; print(('ok   ' if c else 'FAIL ') + what); bad += not c
    ok(pick(['ww/portal/portal.js'])[0] == WALKS, 'the renderer takes every walk')
    ok(pick(['ww/world.js'])[0] == ['hub', 'finger', 'trip'], 'the hub page takes the hub, finger and trip walks')
    ok(pick(['ww/free.js'])[0] == ['shop', 'trip'], 'the shop takes the shop and the trip')
    ok(pick(['ww/district.js', 'ww/read.css'])[0] == ['rooms', 'read', 'trip'], 'two files take the walks of both, in run order')
    ok(pick(['ww/something-new.js'])[0] == WALKS, 'an unknown file under ww/ takes every walk')
    ok(pick(['api/something-new.js'])[0] == WALKS, 'an unknown file under api/ takes every walk')
    ok(pick(['index.html', 'roles/site/HANDOVER.md']) == ([], ['index.html', 'roles/site/HANDOVER.md']), 'teroir.com pages and docs take none, and are named')
    ok(pick(['scripts/ww_pick.py'])[0] == [], 'the picker itself takes none (its selftest covers it)')
    ok(pick(['scripts/shop_e2e.py'])[0] == ['shop'], "a walk's own script takes that walk")
    ok(pick(['ww/portal/rooftop-tall.avif'])[0] == ['rooms', 'trip'], "a room's still takes that room's walks")
    import os
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    real = []
    for d, _, fs in os.walk(os.path.join(root, 'ww')):
        real += [os.path.relpath(os.path.join(d, f), root) for f in fs]
    named = [f for f in real if any(fnmatch.fnmatchcase(f, g) for g, _ in RULES)]
    ok(len(named) >= 30, f'the rules name the files of ww/ as they are today ({len(named)} of {len(real)} named; the rest take every walk)')
    every = []
    for d, ds, fs in os.walk(root):
        ds[:] = [x for x in ds if x not in ('.git', 'node_modules', '.work')]
        every += [os.path.relpath(os.path.join(d, f), root) for f in fs]
    for g, _ in RULES:   # a rule that matches nothing in the tree is a typo, or a file that moved
        ok(any(fnmatch.fnmatchcase(f, g) for f in every), f'the rule {g} names a file that exists')
    print(f'\n{bad} miss(es)' if bad else '\nww_pick selftest: all good'); return 1 if bad else 0

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['--selftest']: sys.exit(selftest())
    files = a[1:] if a[:1] == ['--files'] else changed(a[0] if a else 'origin/main')
    walks, none = pick(files)
    if none: print(f'ww_pick: no walk covers {len(none)} changed file(s): ' + ' '.join(none[:12]) + (' ...' if len(none) > 12 else ''), file=sys.stderr)
    print(','.join(walks))
