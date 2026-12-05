"""Every guide count, upgrade card and district line on the site comes from the real lists
(api/_catalog.js, api/_districts.js, api/_lessons.json).
  python3 -I scripts/guide_counts.py           check: exit 1 and name each line that disagrees with the lists
  python3 -I scripts/guide_counts.py --write   rewrite the static pages from the lists, then check
  python3 -I scripts/guide_counts.py --selftest  prove the check catches a wrong count (run in the deploy)
The deploy runs the check, so a page can never again say "ten" when the list says four.
To add a guide: one entry in api/_catalog.js, its guides/<id>.pdf.enc, then --write.
Counted phrases (any case), in every watched file:
  all <N> upgrades | all <N> longer guides   -> guides with a price
  all <N> free guides                         -> guides without one
  $<A> to $<B> each                           -> cheapest and dearest upgrade
  "all <number>" followed by anything else, and a bare "<number> guides" or "<number> PDFs", are refused: write one of
  the phrases above, or "every guide".
Generated blocks: the upgrade buy cards on /free (between the "upgrades" comments), and each district's line on the hub
and on its own page (written once, in api/_districts.js)."""
import json, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WATCH = ['free.html', 'free.js', 'ww/index.html', 'ww/free.html', 'ww/free.js', 'ww/district.js', 'ww/d',
         'api/_nurture.js', 'api/_share.js', 'api/_districts.js', 'api/_marketing.js']
WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
         'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
NUM = '(' + '|'.join(WORDS[1:]) + r'|\d+)'


def facts(repo=REPO):
    """The real numbers and lines, read from the code the site runs."""
    js = ("const C=require('./api/_catalog'),D=require('./api/_districts');"
          "console.log(JSON.stringify({guides:C.GUIDES,words:C.WORDS,districts:D.DISTRICTS}))")
    d = json.loads(subprocess.run(['node', '-e', js], cwd=repo, capture_output=True, text=True, check=True).stdout)
    assert d['words'] == WORDS, 'number words differ between _catalog.js and this script'
    paid = [g for g in d['guides'] if g.get('price')]
    assert paid and len(paid) < len(d['guides']), 'the list must hold both upgrades and free guides'
    for g in paid: assert g.get('blurb'), f'upgrade {g["id"]} needs a blurb (its buy card line)'
    for g in d['guides']: assert os.path.exists(os.path.join(repo, 'guides', g['id'] + '.pdf.enc')), f'guides/{g["id"]}.pdf.enc is missing'
    return {'paid': len(paid), 'free': len(d['guides']) - len(paid), 'upgrades': paid,
            'lo': min(g['price'] for g in paid) // 100, 'hi': max(g['price'] for g in paid) // 100,
            'districts': [x for x in d['districts'] if x['status'] != 'link']}


def word(n, like):
    """n in the style of the text it replaces: a digit stays a digit, a word keeps its capital."""
    if like.isdigit() or n >= len(WORDS): return str(n)
    return WORDS[n].capitalize() if like[0].isupper() else WORDS[n]


def rules(f):
    return [
        (re.compile(r'\ball ' + NUM + r' (?:upgrades|longer guides)\b', re.I), [f['paid']]),
        (re.compile(r'\ball ' + NUM + r' free guides\b', re.I), [f['free']]),
        (re.compile(r'\$(\d+) to \$(\d+) each'), [f['lo'], f['hi']]),
    ]
LOOSE = re.compile(r'\ball ' + NUM + r'\b(?! (?:upgrades|longer guides|free guides)\b)|\b' + NUM + r' (?:guides|pdfs)\b', re.I)


def fix(text, f):
    """-> text with every counted phrase set to the real number."""
    for rx, want in rules(f):
        def sub(m, want=want):
            out, pos = '', m.start()
            for i, n in enumerate(want, 1):
                out += text[pos:m.start(i)] + word(n, m.group(i)); pos = m.end(i)
            return out + text[pos:m.end()]
        text = rx.sub(sub, text)
    return text


def problems(text, f, name):
    out = []
    for n, line in enumerate(text.split('\n'), 1):
        if fix(line, f) != line:
            got = [m.group(0) for rx, _ in rules(f) for m in rx.finditer(line)]
            out.append(f'{name}:{n}: a count disagrees with the list: {" | ".join(got)}')
        for m in LOOSE.finditer(line):
            out.append(f'{name}:{n}: "{m.group(0)}" is a bare count; say what is counted (upgrades, longer guides, free guides) or "every guide"')
    return out


esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
CARD = {  # the two /free pages style a buy card differently
    'ww/free.html': ('      <form class="card gd-card boot" action="/api/checkout" method="post" data-guide="{id}">\n'
                     '        <input type="hidden" name="item" value="{id}"><input type="hidden" name="src" class="gd-src">\n'
                     '        <b>{title}</b><span>{blurb}</span>\n'
                     '        <span class="price gd-price">${price}</span>\n'
                     '        <button class="btn-ghost" type="submit">get this upgrade</button>\n'
                     '      </form>\n'),
    'free.html': ('      <form class="pg-card gd-card" action="/api/checkout" method="post" data-guide="{id}">\n'
                  '        <input type="hidden" name="item" value="{id}"><input type="hidden" name="src" class="gd-src">\n'
                  '        <b>{title}</b><span>{blurb}</span>\n'
                  '        <span class="gd-price">${price}</span>\n'
                  '        <button class="btn btn-ghost" type="submit">Buy this guide</button>\n'
                  '      </form>\n'),
}
BLOCK = re.compile(r'(<!-- upgrades:[^>]*-->\n)(.*?)( *<!-- /upgrades -->)', re.S)


def cards(name, text, f):
    """-> text with the upgrade cards between the markers rebuilt from the list (None: the markers are missing)."""
    want = ''.join(CARD[name].format(id=g['id'], title=esc(g['title']), blurb=esc(g['blurb']), price=g['price'] // 100) for g in f['upgrades'])
    return BLOCK.sub(lambda m: m.group(1) + want + m.group(3), text) if len(BLOCK.findall(text)) == 1 else None


def lines(name, text, f):
    """-> text with each district's line (hub panel, district page) set from api/_districts.js."""
    for d in f['districts']:
        line = esc(d['line'])
        if name == 'ww/index.html':
            text = re.sub(r'(<li class="ring-item" id="p-%s".*?</h2><p>)(.*?)(</p>)' % re.escape(d['id']), lambda m: m.group(1) + line + m.group(3), text)
        elif name == f'ww/d/{d["id"]}.html':
            text = re.sub(r'(content="%s: )([^"]*)(")' % re.escape(esc(d['name'])), lambda m: m.group(1) + line + m.group(3), text)
            text = re.sub(r'(<span class="gate-body"><span class="label">[^<]*</span><b>)(.*?)(</b>)', lambda m: m.group(1) + line + m.group(3), text)
    return text


def built(name, text, f):
    """-> the page as the lists say it should read."""
    if name in CARD: text = cards(name, text, f) or text
    return fix(lines(name, text, f), f)


def files(repo=REPO):
    for w in WATCH:
        p = os.path.join(repo, w)
        for q in ([os.path.join(p, x) for x in sorted(os.listdir(p))] if os.path.isdir(p) else [p]):
            if q.endswith(('.html', '.js')): yield os.path.relpath(q, repo), q


def run(write=False, repo=REPO):
    f, bad, seen = facts(repo), [], 0
    for name, p in files(repo):
        text = open(p, encoding='utf-8').read()
        if write and built(name, text, f) != text:
            text = built(name, text, f); open(p, 'w', encoding='utf-8').write(text); print('rewrote', name)
        seen += sum(len(rx.findall(text)) for rx, _ in rules(f))
        bad += problems(text, f, name)
        if name in CARD and cards(name, text, f) is None: bad.append(f'{name}: the upgrades block (its two comment markers) is missing')
        elif name in CARD and cards(name, text, f) != text: bad.append(f'{name}: the upgrade cards differ from api/_catalog.js (run --write)')
        if lines(name, text, f) != text: bad.append(f'{name}: a district line differs from api/_districts.js (run --write)')
    # every district with its own page shows its line there and on the hub (so a missing page or panel is caught too)
    hub = open(os.path.join(repo, 'ww/index.html'), encoding='utf-8').read()
    for d in f['districts']:
        page = os.path.join(repo, 'ww/d', d['id'] + '.html')
        if d['status'] == 'open' and not os.path.exists(page): bad.append(f'ww/d/{d["id"]}.html is missing for an open district'); continue
        if esc(d['line']) not in hub: bad.append(f'ww/index.html: no panel shows the {d["name"]} line: "{d["line"]}"')
        if os.path.exists(page) and open(page, encoding='utf-8').read().count(esc(d['line'])) < 4:
            bad.append(f'ww/d/{d["id"]}.html: the {d["name"]} line should appear 4 times (3 descriptions and the gate)')
    if not seen: bad.append('no counted phrase found in any watched page: the check itself is broken')
    return f, bad, seen


def selftest():
    up = [{'id': 'a-b', 'title': 'A & B: one', 'blurb': 'Do <it>.', 'price': 4900}, {'id': 'c', 'title': 'C', 'blurb': 'See.', 'price': 9700}]
    f = {'paid': 4, 'free': 6, 'lo': 49, 'hi': 97, 'upgrades': up,
         'districts': [{'id': 'the-lab', 'name': 'The Lab', 'status': 'open', 'line': 'two lessons, plus one deep guide: A & B.'}]}
    good = 'The pass is all four upgrades, plus all six free guides. $49 to $97 each.'
    assert not problems(good, f, 't'), problems(good, f, 't')
    for wrong in ('all ten upgrades', 'All Ten longer guides', 'all 10 upgrades', 'all five free guides', '$49 to $99 each',
                  'all ten guides', 'get all ten for $499', 'the ten guides', 'ten PDFs'):
        assert problems(wrong, f, 't'), f'the check missed: {wrong}'
    assert fix('All ten longer guides, all 5 free guides, $1 to $2 each', f) == 'All four longer guides, all 6 free guides, $49 to $97 each'
    assert not problems('every guide. all of them. call ten friends. 10 prompts for small business. 16 AI lessons and 2 deep guides', f, 't')
    page = 'x\n      <!-- upgrades: generated -->\n      <form data-guide="old">gone</form>\n      <!-- /upgrades -->\ny'
    out = cards('ww/free.html', page, f)
    assert out.count('<form') == 2 and 'data-guide="a-b"' in out and '<b>A &amp; B: one</b><span>Do &lt;it&gt;.</span>' in out and '$97' in out and 'old' not in out, out
    assert cards('ww/free.html', out, f) == out and cards('ww/free.html', 'no markers', f) is None
    hub = '<li class="ring-item" id="p-the-lab" data-name="the lab"><article><h2>The Lab</h2><p>old line</p></article></li>'
    assert '<p>two lessons, plus one deep guide: A &amp; B.</p>' in lines('ww/index.html', hub, f)
    dp = '<meta name="description" content="The Lab: old"><span class="gate-body"><span class="label">The Lab · upgrade</span><b>old</b>'
    got = lines('ww/d/the-lab.html', dp, f)
    assert got.count('two lessons, plus one deep guide: A &amp; B.') == 2 and 'old' not in got, got
    print('guide_counts selftest: ok')


if __name__ == '__main__':
    if '--selftest' in sys.argv: selftest(); sys.exit(0)
    f, bad, seen = run(write='--write' in sys.argv)
    for b in bad: print(b)
    print(f'guide counts: {f["paid"]} upgrades (${f["lo"]} to ${f["hi"]}), {f["free"]} free; {len(f["districts"])} district lines; '
          f'{seen} counted phrases in the pages; {"FAIL: " + str(len(bad)) + " problem(s)" if bad else "all agree"}')
    sys.exit(1 if bad else 0)
