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
       '--external:node:*', '--define:__dirname="/api"', '--loader:.json=json',
       f'--outfile={DIST}/_worker.js', '--log-level=warning']
subprocess.run(cmd, check=True)
open(os.path.join(BUILD, 'build-ref'), 'w').write(sha + '\n')
print(f'built {"tree" if TREE else REF} {sha[:7]}: {copied} static files, handlers {names}, embedded {len(emb)} files, worker {os.path.getsize(DIST + "/_worker.js")} bytes')
