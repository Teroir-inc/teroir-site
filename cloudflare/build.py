"""Build teroir-site for Cloudflare Pages.
  python3 cloudflare/build.py [ref]     build from a git ref (default origin/main), via git archive
  python3 cloudflare/build.py --tree    build from the checked-out working tree (CI)
  -> cloudflare/.work/dist (static files exactly as Vercel served them, plus _worker.js). esbuild: $ESBUILD or `npx esbuild`.
Static: every tracked file minus .vercelignore entries, api/, vercel.json, middleware.js and repo plumbing.
Worker: src/worker.js + the unchanged api/*.js handlers, bundled by esbuild. guides/ and lessons/ (read with fs by
guide.js and lesson.js) are embedded and served to them through a tiny fs shim."""
import base64, fnmatch, json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
TREE = '--tree' in sys.argv
REF = next((a for a in sys.argv[1:] if not a.startswith('--')), 'origin/main')
WORK = os.path.join(HERE, '.work')
SRC = os.path.join(WORK, 'checkout')     # a clean export of REF, or a copy of the tree
BUILD = os.path.join(WORK, 'build')
DIST = os.path.join(WORK, 'dist')

for d in (SRC, BUILD, DIST):
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
if TREE:
    subprocess.run(f'git -C {REPO} ls-files -z | (cd {REPO} && xargs -0 tar -c) | tar -x -C {SRC}', shell=True, check=True)
    sha = subprocess.run(['git', '-C', REPO, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
else:
    subprocess.run(f'git -C {REPO} archive {REF} | tar -x -C {SRC}', shell=True, check=True)
    sha = subprocess.run(['git', '-C', REPO, 'rev-parse', REF], capture_output=True, text=True).stdout.strip()

ignore = [l.strip() for l in open(os.path.join(SRC, '.vercelignore')) if l.strip() and not l.startswith('#')]
ALWAYS_OUT = ['api/', 'vercel.json', 'middleware.js', '.vercelignore', '.gitignore', '.github/', 'package.json', 'package-lock.json', 'node_modules/', 'cloudflare/']
def skipped(rel):
    for pat in ignore + ALWAYS_OUT:
        if pat.endswith('/') and (rel + '/').startswith(pat): return True
        if rel == pat or fnmatch.fnmatch(rel, pat): return True
    return False

copied = 0
for root, dirs, files in os.walk(SRC):
    for f in files:
        rel = os.path.relpath(os.path.join(root, f), SRC)
        if skipped(rel): continue
        dst = os.path.join(DIST, rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(os.path.join(SRC, rel), dst); copied += 1

# Cloudflare's "Email Address Obfuscation" rewrites every address in an HTML body (readers without JavaScript then see
# "[email protected]"). Its documented opt-out is a comment pair around each address, so every mailto link and every
# address in body text is wrapped in <!--email_off-->...<!--/email_off-->. Nothing else in the file changes.
import re
EMAIL = re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+')
MAILTO_A = re.compile(r'<a\b[^>]*\bhref\s*=\s*["\']mailto:[^>]*>.*?</a\s*>', re.I | re.S)
RAW = re.compile(r'<(script|style|textarea|noscript|xmp|template)\b.*?</\1\s*>|<!--.*?-->', re.I | re.S)
def email_off(html):
    """-> (html with every address in the body marked, how many were marked)."""
    m = re.search(r'<body\b[^>]*>', html, re.I)
    if not m: return html, 0
    head, body, n = html[:m.end()], html[m.end():], 0
    wrap = lambda x: '<!--email_off-->' + x + '<!--/email_off-->'
    out, pos = [], 0
    # pieces that must stay as they are (scripts, styles, comments) and whole mailto links are taken first, in document order
    for t in sorted(list(RAW.finditer(body)) + list(MAILTO_A.finditer(body)), key=lambda t: t.start()):
        if t.start() < pos: continue            # inside a piece already taken
        out.append(('text', body[pos:t.start()])); out.append(('link' if t.re is MAILTO_A else 'raw', t.group(0))); pos = t.end()
    out.append(('text', body[pos:]))
    res = []
    for kind, x in out:
        if kind == 'raw': res.append(x)
        elif kind == 'link': res.append(wrap(x)); n += 1
        else:                                   # text between tags only; never inside a tag's attributes
            for part in re.split(r'(<[^>]*>)', x):
                if part.startswith('<'): res.append(part)
                else:
                    k = len(EMAIL.findall(part)); n += k
                    res.append(EMAIL.sub(lambda e: wrap(e.group(0)), part) if k else part)
    return head + ''.join(res), n
marked = 0
for root, _, files in os.walk(DIST):
    for f in files:
        if not f.endswith('.html'): continue
        p = os.path.join(root, f); src = open(p, encoding='utf-8').read()
        new, n = email_off(src)
        if n:
            assert new.replace('<!--email_off-->', '').replace('<!--/email_off-->', '') == src, f'email_off changed more than comments in {p}'
            st = os.stat(p); open(p, 'w', encoding='utf-8').write(new); os.utime(p, (st.st_atime, st.st_mtime)); marked += n

# The reading pages (the log; ww/read.css) carry their one stylesheet INSIDE the page here, so a phone on a slow network
# paints after one round trip, not two (measured: scripts/ww_read/perf.py). The pages in the repo keep the plain <link>;
# the pages the worker writes (the guide reader, confirm, unsubscribe) do the same themselves (api/_room.js).
READ_LINK = '<link rel="stylesheet" href="/ww/read.css">'
def read_inline(css):
    """-> read.css as one line for a <style>: comments out, line breaks to spaces. Nothing else changes."""
    out = re.sub(r'\s*\n\s*', ' ', re.sub(r'/\*.*?\*/', '', css, flags=re.S)).strip()
    assert '<' not in out and '@font-face' in out and 'data:font/woff2;base64,' in out, 'read.css cannot be put inside a page as it is'
    return out
inlined = 0
read_css_path = os.path.join(DIST, 'ww', 'read.css')
if os.path.exists(read_css_path):
    style = '<style>' + read_inline(open(read_css_path, encoding='utf-8').read()) + '</style>'
    for root, _, files in os.walk(os.path.join(DIST, 'ww')):
        for f in files:
            if not f.endswith('.html'): continue
            p = os.path.join(root, f); src = open(p, encoding='utf-8').read()
            if READ_LINK not in src: continue
            assert src.count(READ_LINK) == 1 and src.index(READ_LINK) < src.index('</head>'), f'{p}: the read.css link must be in the head, once'
            st = os.stat(p); open(p, 'w', encoding='utf-8').write(src.replace(READ_LINK, style)); os.utime(p, (st.st_atime, st.st_mtime)); inlined += 1

# every same-site script, stylesheet and scene file carries the build in its address (cloudflare/versions.py says why)
sys.path.insert(0, HERE)
import versions
VERSION = sha[:8]
stamped = versions.stamp_dist(DIST, VERSION)
left = versions.check_dist(DIST, VERSION)
assert stamped and not left, 'addresses without the build version:\n  ' + '\n  '.join(left[:20])

# a real 404 (without it Pages answers unknown paths with index.html and 200); same words as Vercel's default
open(os.path.join(DIST, '404.html'), 'w').write('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found</title><p>The page could not be found</p><p>NOT_FOUND</p>\n')
# handlers: every api/*.js that is not a helper (_*.js)
names = sorted(f[:-3] for f in os.listdir(os.path.join(SRC, 'api')) if f.endswith('.js') and not f.startswith('_'))
with open(os.path.join(BUILD, 'handlers.js'), 'w') as o:
    # lazy: each handler (and the helpers it requires) is first evaluated on its first request, AFTER worker.js has set
    # process.env. Helpers read env at load (e.g. the pv: preview prefix), so loading at startup would see no env.
    o.write('/* eslint-disable */\n')
    o.write('export const HANDLERS = {\n' + ''.join(f"  '{n}': () => require('{SRC}/api/{n}.js'),\n" for n in names) + '};\n')
shutil.copy(os.path.join(SRC, 'vercel.json'), os.path.join(BUILD, 'vercel.json'))

# embedded files for fs.readFileSync (guides/, lessons/), keyed by absolute path as the handlers build it ('/guides/x')
emb = {}
for top in ('guides', 'lessons'):
    for root, _, files in os.walk(os.path.join(SRC, top)):
        for f in files:
            rel = os.path.relpath(os.path.join(root, f), SRC)
            emb['/' + rel] = base64.b64encode(open(os.path.join(root, f), 'rb').read()).decode()
# the two stylesheets the worker's own pages carry inside them (api/_room.js)
for rel in ('ww/read.css', 'ww/guide.css'):
    emb['/' + rel] = base64.b64encode(open(os.path.join(SRC, rel), 'rb').read()).decode()
with open(os.path.join(BUILD, 'fs.js'), 'w') as o:
    o.write("import { Buffer } from 'node:buffer';\nconst F = " + json.dumps(emb) + ";\n")
    o.write("const norm = p => '/' + String(p).split('/').reduce((a, s) => (s === '..' ? a.slice(0, -1) : s && s !== '.' ? [...a, s] : a), []).join('/');\n")
    o.write("export function readFileSync(p) { const k = norm(p); if (!(k in F)) { const e = new Error('ENOENT: ' + k); e.code = 'ENOENT'; throw e; } return Buffer.from(F[k], 'base64'); }\n")
    o.write("export function existsSync(p) { return norm(p) in F; }\nexport default { readFileSync, existsSync };\n")

# CommonJS require('crypto'|'path') must become static ESM imports in a Worker: tiny wrapper modules
for mod in ('crypto', 'path', 'buffer'):
    with open(os.path.join(BUILD, f'{mod}.js'), 'w') as o:
        o.write(f"import m from 'node:{mod}';\nexport default m;\nexport * from 'node:{mod}';\n")
ESB = os.environ.get('ESBUILD', '').split() or ['npx', '--yes', 'esbuild@0.24.2']
cmd = ESB + [ os.path.join(HERE, 'src/worker.js'), '--bundle', '--format=esm', '--target=es2022', '--platform=neutral',
       '--main-fields=module,main', '--conditions=workerd,worker,browser',
       f'--alias:fs={BUILD}/fs.js', f'--alias:crypto={BUILD}/crypto.js', f'--alias:path={BUILD}/path.js', f'--alias:buffer={BUILD}/buffer.js',
       '--external:node:*', '--define:__dirname="/api"', f'--define:__BUILD_REF__="{sha}"', '--loader:.json=json',
       f'--outfile={DIST}/_worker.js', '--log-level=warning']
subprocess.run(cmd, check=True)
# the deploy smoke asks for this build by name (x-teroir-build): a bundle without it could never pass
assert sha and sha in open(os.path.join(DIST, '_worker.js'), encoding='utf-8').read(), 'the worker bundle does not carry the build ref'
open(os.path.join(BUILD, 'build-ref'), 'w').write(sha + '\n')
print(f'built {"tree" if TREE else REF} {sha[:7]}: {copied} static files, {marked} email addresses marked for Cloudflare, {inlined} reading pages carry their stylesheet, {stamped} addresses carry the build ({VERSION}), handlers {names}, embedded {len(emb)} files, worker {os.path.getsize(DIST + "/_worker.js")} bytes')
