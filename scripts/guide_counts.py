"""Every guide count on the site comes from the real list (api/_catalog.js, api/_districts.js, lessons/).
  python3 -I scripts/guide_counts.py           check: exit 1 and name each line that disagrees with the list
  python3 -I scripts/guide_counts.py --write   rewrite the counts in the static pages, then check
  python3 -I scripts/guide_counts.py --selftest  prove the check catches a wrong count (run in the deploy)
The deploy runs the check, so a page can never again say "ten" when the list says four.
Counted phrases (any case), in every watched page:
  all <N> upgrades | all <N> longer guides   -> guides with a price
  all <N> free guides                         -> guides without one
  $<A> to $<B> each                           -> cheapest and dearest upgrade
  <N> AI lessons                              -> files in lessons/the-lab
  plus <N> deep guides | and <N> deep guides  -> guides in The Lab's pass
  "all <number>" followed by anything else, and a bare "<number> guides" or "<number> PDFs", are refused: write one of
  the phrases above, or "every guide"."""
import json, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WATCH = ['free.html', 'free.js', 'ww/index.html', 'ww/free.html', 'ww/free.js', 'ww/district.js', 'ww/d',
         'api/_nurture.js', 'api/_share.js', 'api/_districts.js', 'api/_marketing.js']
WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
         'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
NUM = '(' + '|'.join(WORDS[1:]) + r'|\d+)'


def facts(repo=REPO):
    """The real numbers, read from the code the site runs."""
    js = ("const C=require('./api/_catalog'),D=require('./api/_districts');"
          "console.log(JSON.stringify({guides:C.GUIDES,words:C.WORDS,lab:D.BY_DISTRICT['the-lab'].guides,hq:D.BY_DISTRICT['rooftop-hq'].line}))")
    d = json.loads(subprocess.run(['node', '-e', js], cwd=repo, capture_output=True, text=True, check=True).stdout)
    assert d['words'] == WORDS, 'number words differ between _catalog.js and this script'
    paid = [g for g in d['guides'] if g.get('price')]
    assert paid and len(paid) < len(d['guides']), 'the list must hold both upgrades and free guides'
    lab = os.path.join(repo, 'lessons', 'the-lab')
    return {'paid': len(paid), 'free': len(d['guides']) - len(paid),
            'lo': min(g['price'] for g in paid) // 100, 'hi': max(g['price'] for g in paid) // 100,
            'lessons': len([f for f in os.listdir(lab) if f.endswith('.enc')]), 'lab': len(d['lab']), 'hq': d['hq']}


def word(n, like):
    """n in the style of the text it replaces: a digit stays a digit, a word keeps its capital."""
    if like.isdigit() or n >= len(WORDS): return str(n)
    return WORDS[n].capitalize() if like[0].isupper() else WORDS[n]


def rules(f):
    return [
        (re.compile(r'\ball ' + NUM + r' (?:upgrades|longer guides)\b', re.I), [f['paid']]),
        (re.compile(r'\ball ' + NUM + r' free guides\b', re.I), [f['free']]),
        (re.compile(r'\$(\d+) to \$(\d+) each'), [f['lo'], f['hi']]),
        (re.compile(r'\b' + NUM + r' AI lessons\b', re.I), [f['lessons']]),
        (re.compile(r'\b(?:plus|and) ' + NUM + r' deep guides\b', re.I), [f['lab']]),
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


def files(repo=REPO):
    for w in WATCH:
        p = os.path.join(repo, w)
        for q in ([os.path.join(p, x) for x in sorted(os.listdir(p))] if os.path.isdir(p) else [p]):
            if q.endswith(('.html', '.js')): yield os.path.relpath(q, repo), q


def run(write=False, repo=REPO):
    f, bad, seen = facts(repo), [], 0
    for name, p in files(repo):
        text = open(p, encoding='utf-8').read()
        if write and fix(text, f) != text:
            text = fix(text, f); open(p, 'w', encoding='utf-8').write(text); print('rewrote', name)
        seen += sum(len(rx.findall(text)) for rx, _ in rules(f))
        bad += problems(text, f, name)
    # the all-access line is written once in code; the pages that show it must show the same words
    for name in ('ww/index.html', 'ww/d/rooftop-hq.html'):
        if f['hq'] not in open(os.path.join(repo, name), encoding='utf-8').read():
            bad.append(f'{name}: the Rooftop HQ line differs from api/_districts.js: "{f["hq"]}"')
    if not seen: bad.append('no counted phrase found in any watched page: the check itself is broken')
    return f, bad, seen


def selftest():
    f = {'paid': 4, 'free': 6, 'lo': 49, 'hi': 97, 'lessons': 16, 'lab': 2, 'hq': ''}
    good = 'The pass is all four upgrades, plus all six free guides. $49 to $97 each. Sixteen AI lessons, plus two deep guides.'
    assert not problems(good, f, 't'), problems(good, f, 't')
    for wrong in ('all ten upgrades', 'All Ten longer guides', 'all 10 upgrades', 'all five free guides', '$49 to $99 each',
                  'fifteen AI lessons', 'plus three deep guides', '16 AI lessons and 3 deep guides', 'all ten guides',
                  'get all ten for $499', 'the ten guides', 'ten PDFs'):
        assert problems(wrong, f, 't'), f'the check missed: {wrong}'
    assert fix('All ten longer guides, all 5 free guides, $1 to $2 each', f) == 'All four longer guides, all 6 free guides, $49 to $97 each'
    assert not problems('every guide. all of them. call ten friends. 10 prompts for small business. 16 AI lessons and 2 deep guides', f, 't')
    print('guide_counts selftest: ok')


if __name__ == '__main__':
    if '--selftest' in sys.argv: selftest(); sys.exit(0)
    f, bad, seen = run(write='--write' in sys.argv)
    for b in bad: print(b)
    print(f'guide counts: {f["paid"]} upgrades (${f["lo"]} to ${f["hi"]}), {f["free"]} free, {f["lessons"]} Lab lessons, '
          f'{f["lab"]} Lab guides; {seen} counted phrases in the pages; {"FAIL: " + str(len(bad)) + " problem(s)" if bad else "all agree"}')
    sys.exit(1 if bad else 0)
