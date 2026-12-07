#!/usr/bin/env python3
"""The build's address versions (cloudflare/versions.py): python3 cloudflare/test_versions.py
Unit cases for the three stampers and for the check that guards a deploy, then, when a build is there
(cloudflare/.work/dist with .work/build/build-ref, as the deploy workflow leaves it), the whole build: no page, script
or stylesheet names a same-site script, stylesheet, scene file or picture without this build's version, and every
address it names is a file in the build. Exit 1 on any miss."""
import os, re, shutil, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import versions as V
bad = []; n = [0]
def ok(cond, what):
    n[0] += 1
    if not cond: bad.append(what); print('FAIL', what)
v = 'abc12345'
# pages
h, k = V.stamp_html('<link rel="stylesheet" href="/ww/room.css"><script type="module" src="/ww/portal/boot.js"></script><script src="main.js" defer></script>', v)
ok(k == 3 and 'href="/ww/room.css?v=abc12345"' in h and 'src="/ww/portal/boot.js?v=abc12345"' in h and 'src="main.js?v=abc12345"' in h, 'a page: stylesheets and scripts, absolute and relative, get the version')
h, k = V.stamp_html('<link href="https://fonts.googleapis.com/css2?family=Geist" rel="stylesheet"><script src="//cdn.example/x.js"></script><link rel="canonical" href="/free"><link rel="icon" href="/favicon.svg"><a href="/x.js">x</a><img src="/a.jpg">', v)
ok(k == 0, 'a page: another site, a link to a page, an icon, an anchor and a picture are left alone')
h, k = V.stamp_html("<script src='/a.js?x=1#top'></script><link rel=\"modulepreload\" href=\"/b.mjs\">", v)
ok(k == 2 and "/a.js?x=1&v=abc12345#top" in h and '/b.mjs?v=abc12345' in h, 'a page: an address with a query or a fragment keeps them')
h2, k2 = V.stamp_html(h, v); ok(k2 == 0 and h2 == h, 'stamping twice changes nothing')
# scripts
j, k = V.stamp_js("import { mount } from './portal.js';\nimport '../dots/flat.js';\nconst m = await import(`./scenes/${root.dataset.scene}.js`);\nimport(\"/ww/x.mjs\");\nimport fs from 'node:fs'; const s = 'see portal.js';", v)
ok(k == 4 and "from './portal.js?v=abc12345'" in j and "import '../dots/flat.js?v=abc12345'" in j and '${root.dataset.scene}.js?v=abc12345`' in j and '"/ww/x.mjs?v=abc12345"' in j and "'node:fs'" in j and "'see portal.js'" in j, 'a script: static, bare and dynamic imports of same-site files get the version; nothing else does')
ok(V.stamp_js(j, v) == (j, 0), 'a script: stamping twice changes nothing')
# stylesheets
c, k = V.stamp_css(".a{background:url(/ww/portal/lab-tall.jpg)}.b{background:url('../x.png')}@font-face{src:url(/assets/fonts/G.ttf)}.c{background:url(data:image/png;base64,AA)}@import \"/ww/tokens.css\";", v)
ok(k == 3 and 'url(/ww/portal/lab-tall.jpg?v=abc12345)' in c and "url('../x.png?v=abc12345')" in c and 'url(/assets/fonts/G.ttf)' in c and '"/ww/tokens.css?v=abc12345"' in c, 'a stylesheet: its pictures and @imports get the version; fonts and data: do not')
# the check that guards a deploy: it must find what the stampers would miss
def tree(files):
    d = tempfile.mkdtemp()
    for rel, text in files.items():
        p = os.path.join(d, rel); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w').write(text)
    return d
good = {'index.html': '<link rel="stylesheet" href="/a.css"><script type="module" src="/a.js"></script>', 'a.js': "import './b.js';", 'b.js': 'export {};', 'a.css': '.a{background:url(/p.jpg)}', '_worker.js': "import './never.js'"}
d = tree(good); V.stamp_dist(d, v); ok(V.check_dist(d, v) == [], f'a stamped build passes the check ({V.check_dist(d, v)[:2]})'); shutil.rmtree(d)
d = tree(good); ok(len(V.check_dist(d, v)) == 4, 'an unstamped build fails it: the page\'s stylesheet and script, the script\'s import, the stylesheet\'s picture'); shutil.rmtree(d)
for name, files, word in (
    ('a page that links a script with no version', {'index.html': '<script src="/a.js"></script>'}, 'no version'),
    ('a page that carries another build', {'index.html': '<script src="/a.js?v=0000000f"></script>'}, 'another build'),
    ('a script that fetches a same-site data file by a plain address', {'a.js': "fetch('/ww/data.json')"}, 'no version'),
    ('a script whose import was written in a way the stamper does not know', {'a.js': "const u = '/ww/x.js'; import(u);"}, 'no version'),
    ('an inline script that imports', {'index.html': "<script type=\"module\">import '/ww/x.js';</script>"}, 'inline script'),
    ('a page whose script address has no quotes', {'index.html': '<script src=/a.js></script>'}, 'no quotes'),
    ('a stylesheet picture with no version', {'a.css': '.a{background:url(/p.jpg)}'}, 'a picture')):
    d = tree(files); got = V.check_dist(d, v); ok(len(got) == 1 and word in got[0], f'the check refuses {name} ({got[:1]})'); shutil.rmtree(d)
# the build that is about to ship
DIST = os.path.join(HERE, '.work', 'dist'); REFF = os.path.join(HERE, '.work', 'build', 'build-ref')
if os.path.isdir(DIST) and os.path.exists(REFF):
    ref = open(REFF).read().strip()[:8]; left = V.check_dist(DIST, ref)
    ok(left == [], f'this build ({ref}): every same-site script, stylesheet, scene file and stylesheet picture carries the build ({len(left)} without: {left[:3]})')
    seen = miss = 0
    for p, rel in V._served(DIST):
        s = open(p, encoding='utf-8').read()
        for u in re.findall(r'''["'`(]((?:\.{1,2}/|/)?[^"'`()\s<>]*?\.(?:js|mjs|css|json|jpe?g|png|webp|avif|svg))\?v=%s''' % ref, s):
            if '${' in u: continue
            seen += 1
            t = os.path.normpath(os.path.join(DIST, u.lstrip('/')) if u.startswith('/') else os.path.join(os.path.dirname(p), u))
            if not os.path.exists(t): miss += 1; print('  no such file:', rel, '->', u)
    ok(seen > 50 and miss == 0, f'this build: every versioned address is a file in the build ({seen} addresses, {miss} missing)')
    w = open(os.path.join(DIST, '_worker.js'), encoding='utf-8').read()
    ok('max-age=31536000, immutable' in w and 'max-age=0, must-revalidate' in w, 'this build: the worker carries both cache rules')
else: print('(no build here: unit cases only)')
print(f'versions: {n[0] - len(bad)} of {n[0]} checks pass' if bad else f'versions: {n[0]} checks pass')
sys.exit(1 if bad else 0)
