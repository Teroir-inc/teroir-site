"""Every same-site script, stylesheet and scene file a page pulls in carries the build in its address (?v=<first 8 of the
commit>), stamped here at build time (cloudflare/build.py). Why: those files had plain addresses and a four-hour browser
cache, so after a deploy a phone that had visited earlier ran NEW pages with OLD scripts and styles (12-06: the owner
saw a deploy as "not deployed"). With the build in the address, new HTML (never cached) pulls new files at once on
every device; the worker (src/worker.js, 4c) then lets a versioned file be kept for good and makes any unversioned
script or stylesheet be asked for again every time.
  stamp_html / stamp_js / stamp_css(text, v) -> text      the three kinds of file
  stamp_dist(dist, v) -> how many addresses were stamped   every served file under dist (not _worker.js)
  check_dist(dist, v) -> [problems]                        what a deploy must not ship: an address with no version, or another one
A script that imports another must name it exactly as every other importer does (one address = one copy of the module in
the page), so imports inside scripts are stamped too, and check_dist refuses a script address left plain."""
import os, re

CODE = r'(?:js|mjs|css|json)'
PICS = r'(?:jpe?g|png|webp|avif|gif|svg)'
def _local(u):
    """same-site: not another site, not data:, not a fragment"""
    return not re.match(r'(?:[a-z][a-z0-9+.-]*:|//|#)', u, re.I)
def _with(u, v):
    """/x.js -> /x.js?v=V ; /x.js?a=1#h -> /x.js?a=1&v=V#h ; an address that has a version already is left alone"""
    u, _, frag = u.partition('#'); path, _, q = u.partition('?')
    if re.search(r'(?:^|&)v=', q): return u + (('#' + frag) if frag else '')
    return path + '?' + (q + '&' if q else '') + 'v=' + v + (('#' + frag) if frag else '')

TAG = re.compile(r'(<(?:script|link)\b[^>]*?\s(?:src|href)\s*=\s*)(["\'])([^"\']+)\2', re.I)
def stamp_html(text, v):
    n = [0]
    def sub(m):
        u = m.group(3)
        if not _local(u) or not re.search(r'\.' + CODE + r'(?:[?#]|$)', u, re.I): return m.group(0)
        w = _with(u, v); n[0] += w != u
        return m.group(1) + m.group(2) + w + m.group(2)
    return TAG.sub(sub, text), n[0]

# import ... from './x.js' | import './x.js' | import('./x.js') | import(`./scenes/${name}.js`)
IMPORT = re.compile(r'''(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"`])((?:\.{1,2}/|/)[^'"`\n]*?\.(?:js|mjs))\2''')
def stamp_js(text, v):
    out, n = IMPORT.subn(lambda m: m.group(1) + m.group(2) + m.group(3) + '?v=' + v + m.group(2), text)
    return out, n

URL = re.compile(r'''(url\(\s*)(['"]?)((?:\.{1,2}/|/)[^'")\s?#]+\.(?:%s|css))\2(\s*\))''' % PICS, re.I)
CSS_IMPORT = re.compile(r'''(@import\s+)(['"])((?:\.{1,2}/|/)[^'"\s?#]+\.css)\2''', re.I)
def stamp_css(text, v):
    out, a = URL.subn(lambda m: m.group(1) + m.group(2) + m.group(3) + '?v=' + v + m.group(2) + m.group(4), text)
    out, b = CSS_IMPORT.subn(lambda m: m.group(1) + m.group(2) + m.group(3) + '?v=' + v + m.group(2), out)
    return out, a + b

def _served(dist):
    for root, _, files in os.walk(dist):
        for f in sorted(files):
            p = os.path.join(root, f); rel = os.path.relpath(p, dist)
            if rel != '_worker.js' and f.rsplit('.', 1)[-1] in ('html', 'js', 'mjs', 'css'): yield p, rel
def stamp_dist(dist, v):
    total = 0
    for p, rel in _served(dist):
        src = open(p, encoding='utf-8').read()
        new, n = (stamp_html if rel.endswith('.html') else stamp_css if rel.endswith('.css') else stamp_js)(src, v)
        if n:
            st = os.stat(p); open(p, 'w', encoding='utf-8').write(new); os.utime(p, (st.st_atime, st.st_mtime)); total += n
    return total

# what must not be left: in a page, a same-site script or stylesheet with no version (or another build's); in a script,
# ANY quoted same-site address of a script, stylesheet or data file with no version (an import this module does not
# know how to stamp, a fetch, a worker); in a stylesheet, a same-site picture or @import with none.
VER = re.compile(r'[?&]v=([0-9a-f]+)')
QUOTED = re.compile(r'''(['"`])((?:\.{1,2}/|/)[^'"`\n?#]*?\.%s)((?:\?[^'"`\n]*)?)\1''' % CODE)
def check_dist(dist, v):
    bad = []
    def ver(u, where, what):
        m = VER.search(u)
        if not m: bad.append(f'{where}: {what} has no version: {u}')
        elif m.group(1) != v: bad.append(f'{where}: {what} carries another build ({m.group(1)}, this is {v}): {u}')
    for p, rel in _served(dist):
        s = open(p, encoding='utf-8').read()
        if rel.endswith('.html'):
            for m in TAG.finditer(s):
                u = m.group(3)
                if _local(u) and re.search(r'\.' + CODE + r'(?:[?#]|$)', u, re.I): ver(u, rel, 'a script or stylesheet')
            for m in re.finditer(r'<(?:script|link)\b[^>]*?\s(?:src|href)\s*=\s*([^"\'\s>]+)', s, re.I):   # written without quotes: the stamper does not read those
                if _local(m.group(1)) and re.search(r'\.' + CODE + r'(?:[?#]|$)', m.group(1), re.I): bad.append(f'{rel}: a script or stylesheet address has no quotes (it cannot be given a version): {m.group(1)}')
            for body in re.findall(r'<script\b[^>]*>(.*?)</script\s*>', s, re.I | re.S):
                for m in QUOTED.finditer(body): ver(m.group(2) + m.group(3), rel, 'an address inside an inline script')
        elif rel.endswith('.css'):
            for m in re.finditer(r'''url\(\s*['"]?((?:\.{1,2}/|/)[^'")\s]+)''', s):
                if re.search(r'\.(?:%s|css)(?:[?#]|$)' % PICS, m.group(1), re.I): ver(m.group(1), rel, 'a picture')
            for m in re.finditer(r'''@import\s+['"]((?:\.{1,2}/|/)[^'"]+)''', s): ver(m.group(1), rel, 'an @import')
        else:
            for m in QUOTED.finditer(s): ver(m.group(2) + m.group(3), rel, 'a script, stylesheet or data address')
    return bad
