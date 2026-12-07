#!/usr/bin/env python3
"""The first-paint picture of a room (and of the hub) that is built into ww/room.css and ww/world.css, so a page's very first paint is never a black
screen: the stylesheet is there before anything is painted; the still picture is a file, and even a stored one is
decoded a frame late (WebKit paints the page first and the picture after). So it is not a picture file at all: it is the
room's colours from top to bottom as a CSS gradient (ten bands, each the average of that slice of the still), which the
browser paints at once. The real still covers it as soon as it is ready.
  <python with Pillow> scripts/still_tiny.py            says what it would write for every room's still and the hub's two
  <python with Pillow> scripts/still_tiny.py --write    and puts them into ww/room.css and ww/world.css (after remaking a still)
It also writes each still again as AVIF (12-07: the same picture in about 60% of the bytes) and the @supports line that
hands it to the browsers that take it (CSS image-set); the rest keep the JPEG. The line carries the JPEG's hash, so
cloudflare/test_budget.mjs fails when a still was remade and this was not run."""
import hashlib, io, os, re, sys
from PIL import Image, ImageChops, ImageStat
AVIF_Q = 62   # 12-07: at 45 to 55 the dots start to run together; at 62 the picture reads the same, side by side
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def bands(src):
    im = Image.open(os.path.join(ROOT, src.lstrip('/'))).convert('RGB').resize((1, 10), Image.BOX)
    return 'linear-gradient(' + ','.join('#%02x%02x%02x' % im.getpixel((0, k)) for k in range(10)) + ')'
def avif(src):   # the AVIF bytes of a still, refused if it drifts from the JPEG (a mean of more than 5 of 255 on any colour)
    im = Image.open(os.path.join(ROOT, src.lstrip('/'))).convert('RGB'); b = io.BytesIO(); im.save(b, 'AVIF', quality=AVIF_Q, speed=4)
    d = max(ImageStat.Stat(ImageChops.difference(im, Image.open(io.BytesIO(b.getvalue())).convert('RGB'))).mean)
    if d > 5: sys.exit(f'still_tiny: the AVIF of {src} drifts from its JPEG by {d:.1f}: nothing written')
    return b.getvalue()
def tag(src): return hashlib.sha1(open(os.path.join(ROOT, src.lstrip('/')), 'rb').read()).hexdigest()[:12]
def iset(src): return f'image-set(url({src[:-4]}.avif) type("image/avif"),url({src}) type("image/jpeg"))'
n = 0; out = {}; pics = {}
for name in ('ww/room.css', 'ww/world.css'):   # the rooms, and the hub (which has a tall still and a wide one)
    path = os.path.join(ROOT, name); css = open(path).read()
    use = re.search(r'^html:not\(\.arriving\) \.portal\.(room|world):not\(\.is-live\) \.portal-screen\{', css, re.M)   # the rule that shows them: the gradients are kept just above it
    if not use: sys.exit(f'still_tiny: {name} has no rule that shows the first-paint gradient')
    for m in re.finditer(r'^(\.portal\[[^{]+)\{--portal-tall:url\((/ww/portal/[a-z-]+\.jpg)\);--portal-wide:url\((/ww/portal/[a-z-]+\.jpg)\)\}', css, re.M):
        sel, tall, wide = m.groups()
        line = f'{sel}{{--portal-tiny:{bands(tall)}' + (f';--portal-tiny-wide:{bands(wide)}' if wide != tall else '') + '}\n'
        print(f'{name} {sel}: {len(line)} characters'); n += 1
        old = re.search('^' + re.escape(sel) + r'\{--portal-tiny:[^\n]*\n', css, re.M)
        css = css.replace(old.group(0), line, 1) if old else css.replace(use.group(0), line + use.group(0), 1)
        line = f'@supports (background-image:image-set(url(/x.avif) type("image/avif"))){{{sel}{{--portal-tall:{iset(tall)};--portal-wide:{iset(wide)}}}}}/* jpg {tag(tall)} {tag(wide)} */\n'
        old = re.search(r'^@supports \(background-image:image-set\(url\(/x\.avif\) type\("image/avif"\)\)\)\{' + re.escape(sel) + r'\{[^\n]*\n', css, re.M)
        css = css.replace(old.group(0), line, 1) if old else css.replace(use.group(0), line + use.group(0), 1)
        for src in {tall, wide}: pics[src] = avif(src)
    out[path] = css
if n != 5: sys.exit(f'still_tiny: found {n} stills, expected 5 (four rooms and the hub): nothing written')
if '--write' in sys.argv:
    for path, css in out.items(): open(path, 'w').write(css); print(f'{os.path.relpath(path, ROOT)} written')
    for src, data in pics.items():
        open(os.path.join(ROOT, src.lstrip('/'))[:-4] + '.avif', 'wb').write(data); print(f'{src[1:-4]}.avif written ({len(data) / 1e3:.0f} kB)')
