"""Every guide count, upgrade card and district line on the site comes from the real lists
(api/_catalog.js, api/_districts.js, api/_lessons.json).
  python3 -I scripts/guide_counts.py           check: exit 1 and name each line that disagrees with the lists
  python3 -I scripts/guide_counts.py --write   rewrite the static pages from the lists, then check
  python3 -I scripts/guide_counts.py --selftest  prove the check catches a wrong count (run in the deploy)
The deploy runs the check, so a page can never again say "ten" when the list says four.
To add a guide: one entry in api/_catalog.js (name, title, blurb, price or none), its guides/<id>.pdf.enc and .html.enc, then --write.
Counted phrases (any case), in every watched file:
  all <N> upgrades | all <N> longer guides   -> guides with a price
  all <N> free guides                         -> guides without one
  $<A> to $<B> each                           -> cheapest and dearest upgrade
  "all <number>" followed by anything else, and a bare "<number> guides" or "<number> PDFs", are refused: write one of
  the phrases above, or "every guide".
Generated blocks: the guide cards in the /free carousel (between the "guides" comments: every guide, then the all-access
pass), the plain list on /ig (the Instagram bio link, between the "ig" comments; no property-management guide there),
the upgrade buy cards on the old teroir.com/free page (the "upgrades" comments), and each district's line on the
hub and on its own page (written once, in api/_districts.js).
Every guide also needs its two files: guides/<id>.pdf.enc and guides/<id>.html.enc (scripts/guides_web.py)."""
import json, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WATCH = ['free.html', 'free.js', 'ww/index.html', 'ww/free.html', 'ww/free.js', 'ww/ig.html', 'ww/district.js', 'ww/d',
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
    for g in d['guides']: assert g.get('blurb'), f'guide {g["id"]} needs a blurb (its one line)'
    for g in d['guides']: assert re.fullmatch(r'[a-z]+( [a-z]+)?', g.get('name', '')), f'guide {g["id"]} needs a name of one or two words (the front of its card)'
    assert len({g['name'] for g in d['guides']}) == len(d['guides']), 'two guides share a name'
    for g in d['guides']:
        for ext in ('pdf', 'html'): assert os.path.exists(os.path.join(repo, 'guides', f'{g["id"]}.{ext}.enc')), f'guides/{g["id"]}.{ext}.enc is missing'
    return {'paid': len(paid), 'free': len(d['guides']) - len(paid), 'upgrades': paid, 'guides': d['guides'],
            'pass': next(x['price'] for x in d['districts'] if x['id'] == 'rooftop-hq') // 100,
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
CARD = {  # the old teroir.com/free page (it redirects to wyattworldwide.com/free on the real host)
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


# ---- the /free carousel (ww/free.html): one slide per guide, in list order (minus the property-management guide), then the all-access pass.
# Each slide is the FRONT of a card: the dot-matrix screen, the guide's short name, its long title, one button.
# The back (the tips, the way into the full guide) is made by ww/free.js when the card is unlocked: a paid guide's
# tips are guide text, so they are never in the page.
SCREEN = ('            <div class="gc-screen"><canvas aria-hidden="true"></canvas>'
          '<p class="gc-status"><b>{strip}</b><span class="gc-lock">locked</span><i class="gd-price">{tag}</i></p></div>\n'
          '            <div class="gc-body"><h2>{name}</h2><p>{title}</p>\n')
SLIDE_FREE = ('      <div class="gc-slide" role="group" aria-roledescription="slide" aria-label="{n} of {N}: {name}" data-guide="{id}" data-label="{nn}" data-free>\n'
              '        <div class="gc-flip">\n          <div class="gc-card gc-front">\n' + SCREEN +
              '            <a class="btn-ghost gc-go" href="/g/{id}">unlock <span aria-hidden="true">→</span></a></div>\n'
              '          </div>\n        </div>\n      </div>\n')
SLIDE_PAID = ('      <div class="gc-slide" role="group" aria-roledescription="slide" aria-label="{n} of {N}: {name}" data-guide="{id}" data-label="{nn}">\n'
              '        <div class="gc-flip">\n          <form class="gc-card gc-front gd-card" action="/api/checkout" method="post" data-guide="{id}">\n'
              '            <input type="hidden" name="item" value="{id}"><input type="hidden" name="src" class="gd-src">\n' + SCREEN +
              '            <button class="btn-ghost gc-go" type="submit"><span>{cta} · <span class="gc-amt">{tag}</span></span> <span aria-hidden="true">→</span></button></div>\n'
              '          </form>\n        </div>\n      </div>\n')
GUIDES_BLOCK = re.compile(r'(<!-- guides:[^>]*-->\n)(.*?)( *<!-- /guides -->)', re.S)


def slides(text, f):
    """-> ww/free.html with the carousel slides rebuilt from the list (None: the marker pair is missing)."""
    if len(GUIDES_BLOCK.findall(text)) != 1: return None
    shelf = [g for g in f['guides'] if not IG_SKIP.search(g['title'] + ' ' + g['blurb'])]   # the personal-brand shelf leaves property management out, like /ig
    N, out = len(shelf) + 1, ''
    for n, g in enumerate(shelf, 1):
        paid = bool(g.get('price'))
        out += (SLIDE_PAID if paid else SLIDE_FREE).format(n=n, N=N, nn=f'{n:02d}', strip=f'guide.{n:02d}', id=g['id'], name=esc(g['name']), title=esc(g['title']),
                                                           tag=f'${g["price"] // 100}' if paid else 'free', cta='unlock')
    out += SLIDE_PAID.format(n=N, N=N, nn='ALL', strip='all.access', id='bundle', name='all access', cta='unlock all', tag=f'${f["pass"]}',
                             title=f'All {WORDS[f["paid"]]} upgrades in one pass.').replace('data-label="ALL"', 'data-label="ALL" data-pass="rooftop-hq"')
    return GUIDES_BLOCK.sub(lambda m: m.group(1) + out + m.group(3), text)


# ---- /ig (ww/ig.html, 12-14): the Instagram bio link's page. Plain HTML, no script: each free guide links to its own
# page (/g/<id>); each upgrade and the all-access pass is a one-tap form to Checkout with src ig-bio (what the old /ig
# redirect set). Wyatt's social brand leaves property management out, so a guide written for property managers is not listed.
IG_SKIP = re.compile(r'property manag|tenant|landlord', re.I)
IG_FREE = '    <li><a href="/g/{id}"><small>{name} · free</small><b>{title}</b><span>{blurb}</span></a></li>\n'
IG_PAID = ('    <li><form action="/api/checkout" method="post"><input type="hidden" name="item" value="{id}"><input type="hidden" name="src" value="ig-bio">'
           '<button type="submit"><small>{name} · {tag}</small><b>{title}</b>{blurb}</button></form></li>\n')
IG_BLOCK = re.compile(r'(<!-- ig:[^>]*-->\n)(.*?)( *<!-- /ig -->)', re.S)


def ig_list(text, f):
    """-> ww/ig.html with its two lists rebuilt from the list (None: the marker pair is missing)."""
    if len(IG_BLOCK.findall(text)) != 1: return None
    gs = [g for g in f['guides'] if not IG_SKIP.search(' '.join((g['name'], g['title'], g['blurb'])))]
    row = lambda g, t: t.format(id=g['id'], name=esc(g['name']), title=esc(g['title']), tag=f'${g.get("price", 0) // 100}',
                                blurb=f'<span>{esc(g["blurb"])}</span>' if t == IG_PAID and g['blurb'] else esc(g['blurb']))
    out = ('  <h2 class="shelf-h" id="free-h">free</h2>\n  <ul class="shelf" aria-labelledby="free-h">\n' + ''.join(row(g, IG_FREE) for g in gs if not g.get('price')) + '  </ul>\n'
           '  <h2 class="shelf-h" id="up-h">upgrades</h2>\n  <ul class="shelf" aria-labelledby="up-h">\n' + ''.join(row(g, IG_PAID) for g in gs if g.get('price'))
           + row({'id': 'bundle', 'name': 'all access', 'title': f'All {WORDS[f["paid"]]} upgrades in one pass.', 'blurb': '', 'price': f['pass'] * 100}, IG_PAID)
           + '  </ul>\n')
    return IG_BLOCK.sub(lambda m: m.group(1) + out + m.group(3), text)


def lines(name, text, f):
    """-> text with each district's line (hub panel, district page) set from api/_districts.js."""
    for d in f['districts']:
        line = esc(d['line'])
        if name == 'ww/index.html':   # the hub is the world (12-06): no descriptions there, only each place's link and, where it is sold, its price at the door
            if d.get('price'): text = re.sub(r'(<a href="/d/%s">[^<]*</a> <span class="lock">)(.*?)(</span>)' % re.escape(d['id']), lambda m: m.group(1) + f'${d["price"] // 100}' + m.group(3), text)
        elif name == f'ww/d/{d["id"]}.html':
            text = re.sub(r'(content="%s: )([^"]*)(")' % re.escape(esc(d['name'])), lambda m: m.group(1) + line + m.group(3), text)
            text = re.sub(r'(<span class="gate-body"><span class="label">[^<]*</span><b>)(.*?)(</b>)', lambda m: m.group(1) + line + m.group(3), text)
    return text


def built(name, text, f):
    """-> the page as the lists say it should read."""
    if name in CARD: text = cards(name, text, f) or text
    if name == 'ww/free.html': text = slides(text, f) or text
    if name == 'ww/ig.html': text = ig_list(text, f) or text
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
        if name == 'ww/free.html' and slides(text, f) is None: bad.append(f'{name}: the carousel markers (the "guides" comment pair) are missing')
        elif name == 'ww/free.html' and slides(text, f) != text: bad.append(f'{name}: the carousel cards differ from api/_catalog.js (run --write)')
        if name == 'ww/ig.html' and ig_list(text, f) is None: bad.append(f'{name}: the list markers (the "ig" comment pair) are missing')
        elif name == 'ww/ig.html' and ig_list(text, f) != text: bad.append(f'{name}: the guide list differs from api/_catalog.js (run --write)')
        if lines(name, text, f) != text: bad.append(f'{name}: a district line differs from api/_districts.js (run --write)')
    # every district with its own page shows its line there; the hub (one world, few words) links to it and shows its price
    hub = open(os.path.join(repo, 'ww/index.html'), encoding='utf-8').read()
    for d in f['districts']:
        page = os.path.join(repo, 'ww/d', d['id'] + '.html')
        if d['status'] == 'open' and not os.path.exists(page): bad.append(f'ww/d/{d["id"]}.html is missing for an open district'); continue
        if f'<a href="/d/{d["id"]}">' not in hub: bad.append(f'ww/index.html: the list of places has no link to {d["name"]} (/d/{d["id"]})')
        if d['price'] and not re.search(r'<a href="/d/%s">[^<]*</a> <span class="lock">\$%d</span>' % (re.escape(d['id']), d['price'] // 100), hub):
            bad.append(f'ww/index.html: {d["name"]} must show its price at the door (${d["price"] // 100})')
        if os.path.exists(page):
            text = open(page, encoding='utf-8').read()
            gate = 'class="gate-body"' in text      # a page with a portal (Free Street, 12-06) has no gate card: 3 descriptions only
            if text.count(esc(d['line'])) < (4 if gate else 3):
                bad.append(f'ww/d/{d["id"]}.html: the {d["name"]} line should appear {4 if gate else 3} times (3 descriptions' + (' and the gate)' if gate else ')'))
            way_in = "location.replace(" in text and "'/free'" in text   # Free Street is the guide shop (12-06): its old address is a way in to that room
            if not gate and 'class="portal"' not in text and 'class="portal room"' not in text and not way_in:
                bad.append(f'ww/d/{d["id"]}.html: the page has neither a gate card nor a portal, and is not a way in to a room')
    if not seen: bad.append('no counted phrase found in any watched page: the check itself is broken')
    return f, bad, seen


def selftest():
    up = [{'id': 'a-b', 'name': 'ab', 'title': 'A & B: one', 'blurb': 'Do <it>.', 'price': 4900}, {'id': 'c', 'name': 'sea', 'title': 'C', 'blurb': 'See.', 'price': 9700}]
    f = {'paid': 1, 'free': 1, 'lo': 49, 'hi': 97, 'upgrades': up[:1], 'pass': 499, 'guides': [{'id': 'f-1', 'name': 'free one', 'title': 'Free & <easy>', 'blurb': 'A <b>.'}, up[0]]}
    car = 'a\n      <!-- guides: generated -->\n      <div class="gc-slide" data-guide="old">gone</div>\n      <!-- /guides -->\nb'
    out = slides(car, f)
    assert out.count('class="gc-slide"') == 3 and 'old' not in out and 'aria-label="1 of 3: free one" data-guide="f-1" data-label="01" data-free>' in out, out
    assert '<h2>free one</h2><p>Free &amp; &lt;easy&gt;</p>' in out and '<a class="btn-ghost gc-go" href="/g/f-1">unlock ' in out and out.count('data-free') == 1, out
    assert '<form class="gc-card gc-front gd-card" action="/api/checkout" method="post" data-guide="a-b">' in out and '<span>unlock · <span class="gc-amt">$49</span></span>' in out and '<b>all.access</b>' in out, out
    assert 'data-guide="bundle" data-label="ALL" data-pass="rooftop-hq"' in out and 'All one upgrades in one pass.' in out and '<span>unlock all · <span class="gc-amt">$499</span></span>' in out, out
    assert 'A &lt;b&gt;' not in out and 'pick this guide' not in out and '<option' not in out, out      # the blurb and the old form are not on a card
    assert slides(out, f) == out and slides('no markers', f) is None
    pm = slides(car, dict(f, guides=f['guides'] + [{'id': 'pm-x', 'name': 'pm', 'title': 'For property managers', 'blurb': 'x'}]))
    assert pm == out and 'pm-x' not in pm, pm     # the property-management guide stays off the personal shelf
    ig = ig_list('a\n  <!-- ig: generated -->\n  <li>old</li>\n  <!-- /ig -->\nb', dict(f, guides=f['guides'] + [{'id': 'pm-x', 'name': 'pm', 'title': 'For property managers', 'blurb': 'x'}]))
    assert 'old' not in ig and 'pm-x' not in ig and ig.count('<li>') == 3, ig
    assert '<li><a href="/g/f-1"><small>free one · free</small><b>Free &amp; &lt;easy&gt;</b><span>A &lt;b&gt;.</span></a></li>' in ig, ig
    assert '<input type="hidden" name="item" value="a-b"><input type="hidden" name="src" value="ig-bio"><button type="submit"><small>ab · $49</small><b>A &amp; B: one</b><span>Do &lt;it&gt;.</span></button>' in ig, ig
    assert '<small>all access · $499</small><b>All one upgrades in one pass.</b></button>' in ig and ig_list(ig, f) == ig and ig_list('none', f) is None, ig
    f = {'paid': 4, 'free': 6, 'lo': 49, 'hi': 97, 'upgrades': up,
         'districts': [{'id': 'the-lab', 'name': 'The Lab', 'status': 'open', 'price': 9700, 'line': 'two lessons, plus one deep guide: A & B.'}]}
    good = 'The pass is all four upgrades, plus all six free guides. $49 to $97 each.'
    assert not problems(good, f, 't'), problems(good, f, 't')
    for wrong in ('all ten upgrades', 'All Ten longer guides', 'all 10 upgrades', 'all five free guides', '$49 to $99 each',
                  'all ten guides', 'get all ten for $499', 'the ten guides', 'ten PDFs'):
        assert problems(wrong, f, 't'), f'the check missed: {wrong}'
    assert fix('All ten longer guides, all 5 free guides, $1 to $2 each', f) == 'All four longer guides, all 6 free guides, $49 to $97 each'
    assert not problems('every guide. all of them. call ten friends. 10 prompts for small business. 16 AI lessons and 2 deep guides', f, 't')
    page = 'x\n      <!-- upgrades: generated -->\n      <form data-guide="old">gone</form>\n      <!-- /upgrades -->\ny'
    out = cards('free.html', page, f)
    assert out.count('<form') == 2 and 'data-guide="a-b"' in out and '<b>A &amp; B: one</b><span>Do &lt;it&gt;.</span>' in out and '$97' in out and 'old' not in out, out
    assert cards('free.html', out, f) == out and cards('free.html', 'no markers', f) is None
    hub = '<li data-spot="lab" data-id="the-lab"><a href="/d/the-lab">the lab</a> <span class="lock">$1</span></li>'
    assert '<span class="lock">$97</span>' in lines('ww/index.html', hub, f), lines('ww/index.html', hub, f)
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
