"""W 3D gate: five pass/fail checks every judge round runs before any judge scores a room (orchestrator-6d, 12-08).
A room ships only when all five pass AND the scoring judge calls its look "same family as the reference".

  (a) dots: PITCH and the dot shape in ww/3d/engine.js unchanged from the lab frame the owner approved
      (dots-u6/lab.png: "that dna lab image has dots the size i want"), and the frame itself measures 110-120 dots across
  (b) light: per dot (the brightest pixel of each cell), mean 109-148/255 and under 25% of dots below .15. Per dot, not
      per pixel: our dots have dark gaps, so a pixel mean can never reach the reference's (the lab frame the owner chose
      is 39/255 a pixel). The window is the pixel window (85-115, ~13% near-black around the reference's 109) scaled by
      the reference's own dot/pixel ratio (140/109).
  (c) a cast-shadow pattern readable on the floor        } from a BLIND describer: a fresh judge that has seen no names,
  (d) three depth layers named (near, middle, far)       } no reference and no brief, only the frame (prompt below);
  (e) at least 8 objects named correctly                 } (e) matches its words against the room's list in ww3d_rooms.json

  python3 scripts/ww3d_gate.py prompt FRAME.png [FRAME.png ...]           the blind describer's prompt, to stdout
  python3 scripts/ww3d_gate.py check ROOM FRAME.png [BLIND.json]          all five (a, b without BLIND.json; c-e need it)
  python3 scripts/ww3d_gate.py selftest                                   the instrument on cases that must pass and fail
Exit status 0 only when every gate run passed. Needs Pillow (the browser venv has it).
"""
import json, os, re, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.join(HERE, '..', 'ww', '3d', 'engine.js')
ROOMS = os.path.join(HERE, 'ww3d_rooms.json')
# the dot pitch and shape the owner approved (the lab frame, engine as of 12-07); a change here is a change to the look
LAB = ['export const PITCH = { slow: 4.2, phone: 3.4, desktop: 4 };',
       'float r = mix(0.34, 0.47, clamp(lum * 1.3, 0.0, 1.0));',
       'float m = 1.0 - smoothstep(r - 0.07, r + 0.02, length(f));']
COLS = (110, 120)
LIGHT = (109, 148, 0.25)
HEADER = 0.055   # the site's bar across the top of a phone frame, left out of the light measure


def luma(p):
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]


def period(im):
    """the dot period in pixels: the strongest frequency (60-170 cycles across) of the column profile, the mean
    brightness of each pixel column (the dots sit on a grid, so the profile repeats once a dot)"""
    import math
    W, H = im.size; g = im.convert('L'); px = g.load()
    ys = range(int(H * 0.15), int(H * 0.9), max(1, H // 200))
    prof = [sum(px[x, y] for y in ys) / len(ys) for x in range(W)]; m = sum(prof) / W; prof = [v - m for v in prof]
    def power(f):
        w = 2 * math.pi * f / W
        return math.hypot(sum(v * math.cos(w * x) for x, v in enumerate(prof)), sum(v * math.sin(w * x) for x, v in enumerate(prof)))
    f = max((k / 4 for k in range(240, 681)), key=power)
    return W / f


def dots(im, cols, top=0.0):
    W, H = im.size; im = im.convert('RGB'); y0 = int(H * top); px = im.load(); c = W / cols; out = []
    for j in range(int((H - y0) / c)):
        for i in range(cols):
            b = 0
            for y in range(y0 + int(j * c), y0 + int((j + 1) * c), 2):
                for x in range(int(i * c), int((i + 1) * c), 2):
                    v = luma(px[x, y])
                    if v > b: b = v
            out.append(b)
    return out


def gate_a(frame):
    src = open(ENGINE).read()
    missing = [l for l in LAB if l not in src]
    im = Image.open(frame); cols = im.size[0] / period(im)
    ok = not missing and COLS[0] <= cols <= COLS[1]
    why = f'{cols:.0f} dots across (want {COLS[0]}-{COLS[1]})' + (f'; engine changed: {missing[0][:50]}...' if missing else '; pitch and shape as the lab frame')
    return ok, why, cols


def gate_b(frame, cols):
    D = dots(Image.open(frame), round(cols), HEADER); n = len(D)
    mean = sum(D) / n; dark = sum(1 for v in D if v < 0.15 * 255) / n
    return LIGHT[0] <= mean <= LIGHT[1] and dark < LIGHT[2], f'per dot: mean {mean:.0f}/255 (want {LIGHT[0]}-{LIGHT[1]}), {dark:.0%} below .15 (want under {LIGHT[2]:.0%})'


def blind_checks(room, B):
    R = json.load(open(ROOMS))[room]
    sh = B.get('floor_shadow_pattern') or {}
    c = bool(sh.get('readable')) and bool(re.search(r'floor|rug|carpet|ground|board|tile|runner', f"{sh.get('where', '')} {sh.get('what', '')}", re.I))
    L = B.get('layers') or {}
    names = [str(L.get(k, '')).strip().lower() for k in ('near', 'middle', 'far')]
    d = all(len(x) > 2 for x in names) and len(set(names)) == 3
    said = [str(o).lower() for o in (B.get('objects') or [])]
    hit = sorted(k for k, syn in R['objects'].items() if any(any(s in o for s in syn) for o in said))
    e = len(hit) >= 8
    return [('c', c, f"floor shadow pattern: {'readable' if sh.get('readable') else 'not readable'} ({sh.get('where', '-')}: {sh.get('what', '-')})"),
            ('d', d, 'depth layers: ' + ' / '.join(names)),
            ('e', e, f"{len(hit)} objects named correctly (want 8+): {', '.join(hit)}")]


PROMPT = """You are describing images only. Do not read, list or search any file except the images named here, and do not
guess what the images are meant to be: say only what you can actually see.
Open each image with your Read tool: {frames}
For EACH image, reply with one JSON object on its own line, in this exact shape and nothing else:
{{"image": "<file name>", "objects": ["<every distinct object you can name with confidence, one short noun phrase each>"],
 "layers": {{"near": "<what is nearest the viewer>", "middle": "<what is in the middle distance>", "far": "<what is furthest away>"}},
 "floor_shadow_pattern": {{"readable": <true if light falls on the floor or a rug in a pattern of light and cast shadow you can make out, else false>,
   "where": "<where in the frame>", "what": "<what casts it, if you can tell>"}}}}
Name an object only if a stranger would name it the same way. Leave a layer as "" if there is none."""


def main(a):
    if not a or a[0] not in ('prompt', 'check', 'selftest'): print(__doc__); return 2
    if a[0] == 'prompt': print(PROMPT.format(frames=', '.join(os.path.abspath(f) for f in a[1:]))); return 0
    if a[0] == 'selftest': return selftest()
    room, frame = a[1], a[2]
    res = []
    ok, why, cols = gate_a(frame); res.append(('a', ok, why))
    res.append(('b',) + gate_b(frame, cols))
    if len(a) > 3:
        B = json.load(open(a[3])); B = B.get(os.path.basename(frame), B) if 'objects' not in B else B
        res += blind_checks(room, B)
    else:
        res += [(k, False, 'no blind describer answer given') for k in 'cde']
    for k, ok, why in res: print(f"  {'PASS' if ok else 'FAIL'} ({k}) {why}")
    allok = all(ok for _, ok, _ in res)
    print(f"{room}: {'ALL FIVE PASS' if allok else 'GATE FAILED'}")
    return 0 if allok else 1


def selftest():
    """the instrument on known cases: a synthetic dot frame at 115 across must measure 115; a dark one must fail (b);
    a good blind answer must pass (c-e) and an empty one fail; a changed engine line must fail (a)"""
    import tempfile
    t = tempfile.mkdtemp(); fails = []
    def frame(path, cols, val):
        W, H = 1170, 2532; im = Image.new('RGB', (W, H), (8, 8, 10)); p = W / cols; px = im.load()
        for j in range(int(H / p)):
            for i in range(cols):
                cx, cy = (i + 0.5) * p, (j + 0.5) * p; v = val(i / cols, j * p / H)
                for y in range(int(cy - p * 0.4), int(cy + p * 0.4)):
                    for x in range(int(cx - p * 0.4), int(cx + p * 0.4)):
                        if 0 <= x < W and 0 <= y < H and (x - cx) ** 2 + (y - cy) ** 2 < (p * 0.4) ** 2: px[x, y] = (v, v, v)
        im.save(path)
    lit, dark = os.path.join(t, 'lit.png'), os.path.join(t, 'dark.png')
    frame(lit, 115, lambda u, w: int(60 + 160 * u)); frame(dark, 115, lambda u, w: 20 if u < 0.7 else 200)
    ok, why, cols = gate_a(lit); (abs(cols - 115) <= 2 and ok) or fails.append(f'(a) should measure 115 across and pass: {why}')
    ok, why = gate_b(lit, cols); ok or fails.append(f'(b) a lit frame should pass: {why}')
    ok, why = gate_b(dark, cols); (not ok) or fails.append(f'(b) a dark frame should fail: {why}')
    rooms = json.load(open(ROOMS)); room = next(iter(rooms)); objs = [s[0] for s in rooms[room]['objects'].values()][:9]
    good = {'objects': objs, 'layers': {'near': 'a rug', 'middle': 'a table', 'far': 'a window'}, 'floor_shadow_pattern': {'readable': True, 'where': 'on the floor', 'what': 'window bars'}}
    all(ok for _, ok, _ in blind_checks(room, good)) or fails.append('(c-e) a full answer should pass')
    (not any(ok for _, ok, _ in blind_checks(room, {}))) or fails.append('(c-e) an empty answer should fail')
    global LAB
    keep = LAB; LAB = LAB[:1] + ['float r = 0.5;']; ok, _, _ = gate_a(lit); LAB = keep
    (not ok) or fails.append('(a) a changed dot shape should fail')
    for f in fails: print('SELFTEST FAIL', f)
    print('selftest:', 'all cases behave' if not fails else f'{len(fails)} failed')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
