#!/usr/bin/env python3
"""Build "WW Dots": the dot-matrix letters of the wyattworldwide reading pages (headings, place names, small icons).
  PYTHONPATH=<folder holding fonttools + brotli> python3 scripts/ww_read/dotfont.py [--check]
-> scripts/ww_read/dots.woff2 (kept to compare against), and the same bytes inside ww/read.css (between the DOTFONT
   marks), so a page needs no extra request and the letters are there at first paint (no swap, no layout shift).
--check builds nothing: it fails if the committed font or the copy in read.css is not what this file makes.

The font is ours, drawn here: every letter is rows of dots on the same grid the world's renderer uses (one dot per
cell, 84% of the cell wide, like ww/dots/flat.js). One em is 10 rows: 1 empty row, 7 rows of capitals, 2 rows under the
line for g j p q y. So at font-size 10 x P the dots sit on a grid of P pixels, and a line of text with line-height 1
lands on the rows of a CSS dot grid of the same pitch (the band at the top of each page does this).
Letters are as wide as they need (i is one dot, m is five), plus one empty column.
Needs fonttools (pure Python) and brotli; neither is needed to serve the site."""
import base64, hashlib, io, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(HERE, 'dots.woff2'); CSS = os.path.join(REPO, 'ww', 'read.css')   # the page only ever loads the copy inside read.css
FACE = os.path.join(REPO, 'ww', 'dotfont.css')   # the same letters for the world's own pages (hub, guides, districts), which do not load read.css
CHARS = os.path.join(HERE, 'dotfont.chars.txt')   # every character the font draws (the tests read this)

# rows from the top: 7 rows to the base line, then up to 2 below it. Shorter lists are padded with empty rows.
def low(*rows):                      # a lowercase letter with no ascender: its 5 rows sit on the base line
    return ['', ''] + list(rows)
G = {
 'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
 'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
 'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
 'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
 'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
 'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
 'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
 'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
 'I': ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
 'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
 'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
 'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
 'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
 'N': ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
 'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
 'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
 'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
 'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
 'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
 'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
 'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
 'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
 'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
 'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
 'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
 'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
 'a': low('.###.', '....#', '.####', '#...#', '.####'),
 'b': ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
 'c': low('.###', '#...', '#...', '#...', '.###'),
 'd': ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
 'e': low('.###.', '#...#', '#####', '#....', '.###.'),
 'f': ['..##', '.#..', '###.', '.#..', '.#..', '.#..', '.#..'],
 'g': low('.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'),
 'h': ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
 'i': ['#', '.', '#', '#', '#', '#', '#'],
 'j': ['..#', '...', '..#', '..#', '..#', '..#', '..#', '#.#', '.#.'],
 'k': ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
 'l': ['#.', '#.', '#.', '#.', '#.', '#.', '.#'],
 'm': low('##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'),
 'n': low('####.', '#...#', '#...#', '#...#', '#...#'),
 'o': low('.###.', '#...#', '#...#', '#...#', '.###.'),
 'p': low('####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'),
 'q': low('.####', '#...#', '#...#', '#...#', '.####', '....#', '....#'),
 'r': low('#.##', '##..', '#...', '#...', '#...'),
 's': low('.####', '#....', '.###.', '....#', '####.'),
 't': ['.#..', '.#..', '####', '.#..', '.#..', '.#..', '..##'],
 'u': low('#...#', '#...#', '#...#', '#...#', '.####'),
 'v': low('#...#', '#...#', '#...#', '.#.#.', '..#..'),
 'w': low('#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'),
 'x': low('#...#', '.#.#.', '..#..', '.#.#.', '#...#'),
 'y': low('#...#', '#...#', '#...#', '#...#', '.####', '....#', '.###.'),
 'z': low('#####', '...#.', '..#..', '.#...', '#####'),
 '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
 '1': ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
 '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
 '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
 '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
 '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
 '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
 '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
 '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
 '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
 '.': ['', '', '', '', '', '', '#'],
 ',': ['', '', '', '', '', '', '.#', '#.'],
 ':': ['', '', '', '#', '', '', '#'],
 ';': ['', '', '', '.#', '', '', '.#', '#.'],
 '!': ['#', '#', '#', '#', '#', '', '#'],
 '?': ['.###.', '#...#', '....#', '...#.', '..#..', '', '..#..'],
 "'": ['#', '#'],
 '"': ['#.#', '#.#'],
 '-': ['', '', '', '###'],
 '_': ['', '', '', '', '', '', '', '#####'],
 '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
 ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
 '[': ['##', '#.', '#.', '#.', '#.', '#.', '##'],
 ']': ['##', '.#', '.#', '.#', '.#', '.#', '##'],
 '{': ['..#', '.#.', '.#.', '#..', '.#.', '.#.', '..#'],
 '}': ['#..', '.#.', '.#.', '..#', '.#.', '.#.', '#..'],
 '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
 '\\': ['#....', '#....', '.#...', '..#..', '...#.', '....#', '....#'],
 '|': ['#', '#', '#', '#', '#', '#', '#'],
 '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
 '+': ['', '', '.#.', '###', '.#.'],
 '=': ['', '', '###', '', '###'],
 '*': ['', '#.#', '.#.', '#.#'],
 '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'],
 '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
 '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
 '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
 '<': ['', '..#', '.#.', '#..', '.#.', '..#'],
 '>': ['', '#..', '.#.', '..#', '.#.', '#..'],
 '^': ['.#.', '#.#'],
 '~': ['', '', '', '.#..#', '#.##.'],
 '`': ['#.', '.#'],
 '·': ['', '', '', '#'],                                   # middle dot
 '•': ['', '', '', '##', '##'],                             # bullet
 '…': ['', '', '', '', '', '', '#.#.#'],                    # ellipsis
 '‘': ['.#', '#.'], '’': ['.#', '#.'],                 # single quotes
 '“': ['.#.#', '#.#.'], '”': ['.#.#', '#.#.'],         # double quotes
 '–': ['', '', '', '####'], '—': ['', '', '', '######'],   # dashes
 '→': ['', '..#..', '...#.', '#####', '...#.', '..#..'],    # arrows: right, left, down, up
 '←': ['', '..#..', '.#...', '#####', '.#...', '..#..'],
 '↓': ['', '..#..', '..#..', '#.#.#', '.###.', '..#..'],
 '↑': ['', '..#..', '.###.', '#.#.#', '..#..', '..#..'],
 '›': ['', '#..', '.#.', '..#', '.#.', '#..'],              # single angle quotes: the "go" and "back" marks
 '‹': ['', '..#', '.#.', '#..', '.#.', '..#'],
 '✓': ['', '', '....#', '...#.', '#.#..', '.#...'],         # check
 '×': ['', '', '#.#', '.#.', '#.#'],                        # times
}
SPACE = {' ': 3, ' ': 3}   # advance, in dots
CELL, R, UPM = 100, 42, 1000

def build():
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    import math
    names = {c: f'u{ord(c):04X}' for c in list(G) + list(SPACE)}
    order = ['.notdef', 'dot'] + [names[c] for c in sorted(names)]
    glyphs, metrics = {}, {}
    pen = TTGlyphPen(None)                      # the dot: a circle of 8 curves around the middle of the cell at the origin
    k = R / math.cos(math.pi / 8)
    pen.qCurveTo(*[(round(CELL / 2 + k * math.cos(math.pi / 8 + i * math.pi / 4)), round(CELL / 2 + k * math.sin(math.pi / 8 + i * math.pi / 4))) for i in range(8)][::-1], None)
    pen.closePath(); glyphs['dot'] = pen.glyph(); metrics['dot'] = (CELL, CELL // 2 - R)
    glyphs['.notdef'] = TTGlyphPen(None).glyph(); metrics['.notdef'] = (4 * CELL, 0)
    for c, rows in G.items():
        w = max(len(r) for r in rows)
        assert 1 <= w <= 6 and len(rows) <= 9 and all(set(r) <= {'#', '.'} for r in rows), f'bad glyph {c!r}'
        assert any(r[:1] == '#' for r in rows) and any(len(r) == w and r[-1] == '#' for r in rows), f'glyph {c!r} has an empty edge column'
        pen = TTGlyphPen(glyphs); n = 0
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == '#': pen.addComponent('dot', (1, 0, 0, 1, x * CELL, (6 - y) * CELL)); n += 1
        assert n, f'empty glyph {c!r}'
        glyphs[names[c]] = pen.glyph(); metrics[names[c]] = ((w + 1) * CELL, CELL // 2 - R)
    for c, adv in SPACE.items():
        glyphs[names[c]] = TTGlyphPen(None).glyph(); metrics[names[c]] = (adv * CELL, 0)
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({ord(c): n for c, n in names.items()})
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=8 * CELL, descent=-2 * CELL, lineGap=0)
    fb.setupNameTable({'familyName': 'WW Dots', 'styleName': 'Regular', 'uniqueFontIdentifier': 'WW Dots 1', 'fullName': 'WW Dots', 'psName': 'WWDots-Regular', 'version': 'Version 1.0'})
    fb.setupOS2(version=4, sTypoAscender=8 * CELL, sTypoDescender=-2 * CELL, sTypoLineGap=0, usWinAscent=8 * CELL, usWinDescent=2 * CELL, sxHeight=5 * CELL, sCapHeight=7 * CELL, fsSelection=0x40 | 0x80, achVendID='WW  ')
    fb.setupPost(isFixedPitch=0)
    fb.setupHead(created=0, modified=0)       # no clock in the file: the same source always gives the same bytes
    fb.font.flavor = 'woff2'
    buf = io.BytesIO(); fb.save(buf)
    return buf.getvalue(), ''.join(sorted(names))

MARK = re.compile(r'(/\* DOTFONT:start[^*]*\*/\n)(?:[^\n]*\n)?(/\* DOTFONT:end \*/)')
def face(data):
    return ('@font-face{font-family:"WW Dots";font-display:block;src:url(data:font/woff2;base64,' + base64.b64encode(data).decode() + ') format("woff2")}')

def sheet(data):
    return '/* dotfont.css: the dot letters "WW Dots" for the pages that do not load read.css. Made by scripts/ww_read/dotfont.py; never edit by hand. */\n' + face(data) + '\n'

def main():
    data, chars = build()
    css = open(CSS, encoding='utf-8').read() if os.path.exists(CSS) else ''
    if '--check' in sys.argv:
        ok = os.path.exists(OUT) and open(OUT, 'rb').read() == data and face(data) in css and open(CHARS, encoding='utf-8').read() == chars and os.path.exists(FACE) and open(FACE, encoding='utf-8').read() == sheet(data)
        print('dot font:', 'matches its source' if ok else 'NOT what scripts/ww_read/dotfont.py builds (run it again)'); sys.exit(0 if ok else 1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True); open(OUT, 'wb').write(data); open(CHARS, 'w', encoding='utf-8').write(chars); open(FACE, 'w', encoding='utf-8').write(sheet(data))
    if css:
        assert MARK.search(css), 'ww/read.css has no DOTFONT marks'
        open(CSS, 'w', encoding='utf-8').write(MARK.sub(lambda m: m.group(1) + face(data) + '\n' + m.group(2), css))
    print(f'dots.woff2 {len(data)} bytes, sha256 {hashlib.sha256(data).hexdigest()[:12]}, {len(chars)} characters' + ('' if css else ' (no read.css yet: not embedded)'))
if __name__ == '__main__': main()
