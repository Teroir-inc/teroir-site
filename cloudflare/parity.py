"""Static + redirect parity: live Vercel vs a Cloudflare target. Compares status, Location and body bytes (sha256).
  python3 parity.py [target_base] [host_mode]
  target_base default http://127.0.0.1:8788 with Host headers (local wrangler); or https://<x>.teroir-site.pages.dev
Only GET of public URLs; never posts anything."""
import hashlib, json, os, sys, urllib.request, http.client, urllib.parse

TARGET = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8788'
DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.work', 'dist')
VJ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '.work', 'build', 'vercel.json')))

def get(base, host, path):
    u = urllib.parse.urlsplit(base)
    C = http.client.HTTPSConnection if u.scheme == 'https' else http.client.HTTPConnection
    c = C(u.hostname, u.port, timeout=30)
    hdr = {'User-Agent': 'teroir-parity/1'}
    if u.hostname in ('127.0.0.1', 'localhost'): hdr['Host'] = host
    c.request('GET', path, headers=hdr)
    r = c.getresponse(); b = r.read()
    loc = r.getheader('location') or ''
    return r.status, loc, hashlib.sha256(b).hexdigest()[:12], dict(r.getheaders())

def live(host, path): return get(f'https://{host}', host, path)
def tgt(host, path): return get(TARGET, host, path)

paths = []
for root, _, files in os.walk(DIST):
    for f in files:
        rel = '/' + os.path.relpath(os.path.join(root, f), DIST)
        if rel in ('/_worker.js',): continue
        if rel.endswith('.html'):
            rel = rel[:-5]
            if rel.endswith('/index'): rel = rel[:-5]
        paths.append(rel)
paths.sort()
checks = [('teroir.com', p) for p in paths if not p.startswith('/ww/') and p != '/ww']
checks += [('www.wyattworldwide.com', p[3:] or '/') for p in paths if p.startswith('/ww/')]
for r in VJ['redirects']:
    src = r['source'].replace(':path*', 'x/y').replace(':path', 'x')
    hosts = [h['value'] for h in r.get('has', []) if h['type'] == 'host'] or ['teroir.com']
    for h in hosts: checks.append((h, src))
checks += [('teroir.com', p) for p in ('/plan', '/plan.html', '/learn', '/nope-404', '/api/nope', '/vision', '/demo/x', '/wyatt-horton.vcf', '/robots.txt', '/sitemap.xml')]
checks += [('www.wyattworldwide.com', p) for p in ('/', '/free', '/blog', '/nope-404')]
checks = sorted(set(checks))

WATCH = ('content-type', 'x-robots-tag', 'cache-control')
bad = 0
for host, p in checks:
    a, b = live(host, p), tgt(host, p)
    same = a[0] == b[0] and a[1].replace('https://' + host, '') == b[1].replace('https://' + host, '') and (a[0] != 200 or a[2] == b[2])
    hdr_diff = [k for k in ('content-type', 'x-robots-tag') if (a[3].get(k) or '').split(';')[0] != (b[3].get(k) or '').split(';')[0]]
    if not same or hdr_diff:
        bad += 1
        print(f'DIFF {host}{p}: live {a[0]} {a[1]} {a[2]} | cf {b[0]} {b[1]} {b[2]}' + (f' | headers {hdr_diff}: {[a[3].get(k) for k in hdr_diff]} vs {[b[3].get(k) for k in hdr_diff]}' if hdr_diff else ''))
print(f'checked {len(checks)} URLs; {bad} differ')
