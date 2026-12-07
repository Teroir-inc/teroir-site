#!/usr/bin/env python3
"""The first-paint picture of a room (and of the hub) that is built into ww/room.css and ww/world.css, so a page's very first paint is never a black
screen: the stylesheet is there before anything is painted; the still picture is a file, and even a stored one is
decoded a frame late (WebKit paints the page first and the picture after). So it is not a picture file at all: it is the
room's colours from top to bottom as a CSS gradient (ten bands, each the average of that slice of the still), which the
browser paints at once. The real still covers it as soon as it is ready.
  <python with Pillow> scripts/still_tiny.py            says what it would write for every room's still and the hub's two
  <python with Pillow> scripts/still_tiny.py --write    and puts them into ww/room.css and ww/world.css (after remaking a still)"""
import os, re, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def bands(src):
    im = Image.open(os.path.join(ROOT, src.lstrip('/'))).convert('RGB').resize((1, 10), Image.BOX)
    return 'linear-gradient(' + ','.join('#%02x%02x%02x' % im.getpixel((0, k)) for k in range(10)) + ')'
n = 0; out = {}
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
    out[path] = css
if n != 5: sys.exit(f'still_tiny: found {n} stills, expected 5 (four rooms and the hub): nothing written')
if '--write' in sys.argv:
    for path, css in out.items(): open(path, 'w').write(css); print(f'{os.path.relpath(path, ROOT)} written')
