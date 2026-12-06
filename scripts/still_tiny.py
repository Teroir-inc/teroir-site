#!/usr/bin/env python3
"""The first-paint picture of a room that is built into ww/room.css, so a room page's very first paint is never a black
screen: the stylesheet is there before anything is painted; the still picture is a file, and even a stored one is
decoded a frame late (WebKit paints the page first and the picture after). So it is not a picture file at all: it is the
room's colours from top to bottom as a CSS gradient (ten bands, each the average of that slice of the still), which the
browser paints at once. The real still covers it as soon as it is ready.
  <python with Pillow> scripts/still_tiny.py            prints the --portal-tiny value for every room's still
  <python with Pillow> scripts/still_tiny.py --write    and puts them into ww/room.css (after remaking a still)"""
import os, re, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
css_path = os.path.join(ROOT, 'ww/room.css'); css = open(css_path).read(); n = 0
USE = 'html:not(.arriving) .portal.room:not(.is-live) .portal-screen{'   # the rule that shows them: the tiny pictures are kept just above it
if USE not in css: sys.exit('still_tiny: ww/room.css has no rule that shows the tiny picture')
for m in re.finditer(r'^(\.portal\[[^{]+)\{--portal-tall:url\((/ww/portal/[a-z-]+-tall\.jpg)\)', css, re.M):
    sel, src = m.group(1), m.group(2)
    bands = Image.open(os.path.join(ROOT, src.lstrip('/'))).convert('RGB').resize((1, 10), Image.BOX)
    line = f"{sel}{{--portal-tiny:linear-gradient({','.join('#%02x%02x%02x' % bands.getpixel((0, k)) for k in range(10))})}}\n"
    print(f'{src}: {len(line)} characters'); n += 1
    old = re.search('^' + re.escape(sel) + r'\{--portal-tiny:[^\n]*\n', css, re.M)
    css = css.replace(old.group(0), line) if old else css.replace(USE, line + USE)
if not n: sys.exit('still_tiny: found no room still in ww/room.css')
if '--write' in sys.argv: open(css_path, 'w').write(css); print('ww/room.css written')
