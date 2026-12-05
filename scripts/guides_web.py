"""Build each guide's web page text: guides/<id>.html.enc (the page api/g.js serves to a buyer at /g/<id>).
The guide sources are NOT in this repo (it is public): they live in teroir-hq docs/guides, with render.py (the PDF)
and viz.py (the drawn blocks). This script renders the same Markdown with the same rules as render.py, so the page
and the PDF say the same thing, then gzips it and encrypts it like the PDFs (api/_guides.js encrypt()).

  <python with `markdown`> scripts/guides_web.py --key <file holding GUIDE_KEY> --viz <folder with viz.py> id=path.md [id=path.md ...]
  ... --check   build nothing; exit 1 unless every guide in api/_catalog.js has a page that opens with this key

Every id must be in api/_catalog.js. To add a guide: its catalog entry, its PDF (guides/<id>.pdf.enc), this script for
its page, then `python3 -I scripts/guide_counts.py --write`. The deploy fails while a guide has no page (guide_counts.py).
A page is one <section> per PDF page. Allowed markup is what Markdown and viz.py make; a <script>, an event handler,
an inline style or a javascript: link stops the build (the guide page's policy forbids scripts and inline styles)."""
import gzip, html, json, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def arg(name):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv and sys.argv.index(name) + 1 < len(sys.argv) else None


def node(js, data=b'', key=''):
    """Run a line of Node in the repo with GUIDE_KEY set (never on the command line). -> stdout bytes"""
    r = subprocess.run(['node', '-e', js], cwd=REPO, input=data, capture_output=True, env={**os.environ, 'GUIDE_KEY': key})
    if r.returncode: raise SystemExit('node failed: ' + r.stderr.decode()[-400:])
    return r.stdout


def split_pages(src):
    """render.py's rule: a line that is exactly '---' (outside a code fence) starts a new page."""
    out, cur, fence = [], [], False
    for ln in src.split('\n'):
        if ln.lstrip().startswith('```'): fence = not fence
        if not fence and re.fullmatch(r'---\s*', ln):
            out.append('\n'.join(cur)); cur = []
        else: cur.append(ln)
    out.append('\n'.join(cur))
    return [p.strip() for p in out if p.strip()]


def md(s, viz, markdown):
    """render.py's md(), unchanged in what it accepts; only the wrapper classes are named for the web page."""
    toks = []
    def keep(m):
        toks.append(viz.block(m.group(1), m.group(2)))
        return f'VZTOKEN{len(toks) - 1}END'
    s = re.sub(r'\[\[(viz|gallery|flow|big|do):(.+?)\]\]', keep, s)
    h = markdown.markdown(s, extensions=['fenced_code', 'tables'])
    for i, b in enumerate(toks):
        h = h.replace(f'<p>VZTOKEN{i}END</p>', b).replace(f'VZTOKEN{i}END', b)
    h = re.sub(r'(<figure class="vf">.*?</figure>)\s*(<figure class="vf">.*?</figure>)', r'<div class="gal">\1\2</div>', h, flags=re.S)
    h = re.sub(r'==(.+?)==', r'<span class="k">\1</span>', h)
    h = re.sub(r'(?<![/\w])(teroir\.com/talk)', r'<a href="https://teroir.com/talk">\1</a>', h)
    h = re.sub(r'<p><strong>(Template[^<]*)</strong></p>\s*<pre><code>', r'<div class="tpl"><div class="tl">\1</div><pre><code>', h)
    h = re.sub(r'(<div class="tpl">.*?</code></pre>)', r'\1</div>', h, flags=re.S)
    h = h.replace('<pre><code>', '<pre class="box"><code>') if '<div class="tpl">' not in h else h
    h = re.sub(r'<li>\s*\[ \]\s*', '<li class="cb">', h)
    h = h.replace('<table>', '<div class="tw"><table>').replace('</table>', '</table></div>')   # a wide table scrolls inside its own box
    return h


BAD = re.compile(r'<\s*(script|iframe|object|embed|style|link|meta|base|form|input)\b|<[^>]+\s(on\w+|style)\s*=|javascript:', re.I)


def page(title, src, viz, markdown):
    pages = split_pages(src)
    out = []
    for i, p in enumerate(pages):
        h = md(p, viz, markdown)
        if i == 0:
            # the cover's own title is the page's <h1> already (api/g.js); the same words are not printed twice
            m = re.match(r'\s*<h1>(.*?)</h1>', h, re.S)
            own = html.unescape(re.sub(r'<[^>]+>', '', m.group(1))).strip() if m else None
            if own and (own == title or title.startswith(own + ':')): h = h[m.end():]
        h = re.sub(r'<(/?)h1>', r'<\1h2>', h)      # the page has one h1
        cls = 'g-page g-cover' if i == 0 else ('g-page g-end' if i == len(pages) - 1 else 'g-page')
        out.append(f'<section class="{cls}">\n{h.strip()}\n</section>')
    text = '\n'.join(out) + '\n'
    bad = BAD.search(text)
    if bad: raise SystemExit(f'refused: "{bad.group(0)}" in {title}')
    return text, len(pages)


def main():
    key_file = arg('--key')
    if not key_file: raise SystemExit(__doc__)
    key = open(key_file, encoding='utf-8').read().strip()
    cat = json.loads(node("console.log(JSON.stringify(require('./api/_catalog').GUIDES))"))
    by_id = {g['id']: g for g in cat}
    opens = ("const G=require('./api/_guides'),fs=require('fs'),z=require('zlib');(async()=>{const id=process.argv[1];"
             "process.stdout.write(z.gunzipSync(await G.decrypt(fs.readFileSync('guides/'+id+'.html.enc'))))})()"
             ".catch(e=>{console.error(e.message);process.exit(1)})")
    if '--check' in sys.argv:
        bad = 0
        for g in cat:
            p = os.path.join(REPO, 'guides', g['id'] + '.html.enc')
            if not os.path.exists(p): print('MISSING', g['id']); bad += 1; continue
            r = subprocess.run(['node', '-e', opens, g['id']], cwd=REPO, capture_output=True, env={**os.environ, 'GUIDE_KEY': key})
            ok = r.returncode == 0 and b'<section class="g-page' in r.stdout
            print('ok  ' if ok else 'FAIL', g['id'], len(r.stdout), 'bytes of page'); bad += not ok
        sys.exit(1 if bad else 0)
    viz_dir = arg('--viz')
    if not viz_dir: raise SystemExit('--viz <folder with viz.py> is needed')
    sys.path.insert(0, viz_dir)
    import markdown, viz
    jobs = [a.split('=', 1) for a in sys.argv[1:] if re.match(r'^[a-z0-9-]+=', a)]
    if not jobs: raise SystemExit('nothing to build: give id=path.md')
    seal = ("const G=require('./api/_guides'),fs=require('fs');(async()=>{const b=fs.readFileSync(0),e=G.encrypt(b);"
            "if(!(await G.decrypt(e)).equals(b))throw new Error('roundtrip');fs.writeFileSync(process.argv[1],e)})()"
            ".catch(e=>{console.error(e.message);process.exit(1)})")
    for gid, src in jobs:
        if gid not in by_id: raise SystemExit(f'{gid} is not in api/_catalog.js')
        text, n = page(by_id[gid]['title'], open(src, encoding='utf-8').read(), viz, markdown)
        out = os.path.join(REPO, 'guides', gid + '.html.enc')
        gz = gzip.compress(text.encode('utf-8'), 9, mtime=0)
        r = subprocess.run(['node', '-e', seal, out], cwd=REPO, input=gz, capture_output=True, env={**os.environ, 'GUIDE_KEY': key})
        if r.returncode: raise SystemExit(f'{gid}: could not encrypt: ' + r.stderr.decode()[-300:])
        print(f'{gid}: {n} pages, {len(text)} chars, {os.path.getsize(out)} bytes encrypted')


if __name__ == '__main__':
    main()
