"""W 3D gate: five pass/fail checks every judge round runs before any judge scores a room (orchestrator-6d, 12-08).
A room ships only when all five pass AND the scoring judge calls its look "same family as the reference".

  (a) dots: phone pitch 1.5 (the owner, 12-08: "the finer dots", then "even finer is good"; PITCH as below) and the
      dot shape unchanged from the lab frame he approved (dots-u6/lab.png); the frame measures 252-268 dots across
  (b) light: per dot (the brightest pixel of each cell), mean 109-148/255 and under 25% of dots below .15. Per dot, not
      per pixel: our dots have dark gaps, so a pixel mean can never reach the reference's (the lab frame the owner chose
      is 39/255 a pixel). The window is the pixel window (85-115, ~13% near-black around the reference's 109) scaled by
      the reference's own dot/pixel ratio (140/109).
  (c) a cast-shadow pattern readable on the floor        } from a BLIND describer: a fresh judge that has seen no names,
  (d) three depth layers named (near, middle, far)       } no reference and no brief, only the frame (prompt below);
  (e) at least 8 objects named correctly                 } (e) matches its words against the room's list in ww3d_rooms.json
  (f) alive: 4 frames 1 s apart (?still=1&live=1): 3-15% of dots change frame to frame (median), and a blind describer of
      the 4 frames names 4+ moving things from the room's `moving` list, its `hero` among them (owner 12-07)

  python3 scripts/ww3d_gate.py prompt FRAME.png [FRAME.png ...]           the blind describer's prompt, to stdout
  python3 scripts/ww3d_gate.py prompt-exterior FRAME.png [...]          the same for an exterior view: (c) asks about the
                                                                        main facade (rooms.json "class": "exterior")
  python3 scripts/ww3d_gate.py check ROOM FRAME.png [BLIND.json]          all five (a, b without BLIND.json; c-e need it)
  python3 scripts/ww3d_gate.py motion-prompt F0.png F1.png F2.png F3.png     gate (f)'s blind motion prompt
  python3 scripts/ww3d_gate.py motion ROOM F0.png F1.png F2.png F3.png [MOTION.json]   gate (f)
  python3 scripts/ww3d_gate.py selftest                                   the instrument on cases that must pass and fail
Exit status 0 only when every gate run passed. Needs Pillow (the browser venv has it).
"""
import json, os, re, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.join(HERE, '..', 'ww', '3d', 'engine.js')
ROOMS = os.path.join(HERE, 'ww3d_rooms.json')
# the dot pitch and shape the owner approved (the lab frame, engine as of 12-07); a change here is a change to the look
LAB = ['export const PITCH = { slow: 1.9, phone: 1.5, desktop: 1.8 };',
       'float r = mix(0.34, 0.47, clamp(lum * 1.3, 0.0, 1.0));',
       'float m = 1.0 - smoothstep(r - 0.07, r + 0.02, length(f));']
COLS = (252, 268)   # a phone at pitch 1.5: ~260 across (owner 12-08, "even finer is good")
LIGHT = (109, 148, 0.25)
LIGHT_EXTERIOR = (88, 125, 0.35)   # an outdoor view at dusk (mentor-aa 12-08): rooms.json "class": "exterior"
HEADER = 0.055   # the site's bar across the top of a phone frame, left out of the light measure


def luma(p):
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]


def period(im):
    """the dot period in pixels: the strongest frequency (60-360 cycles across) of the column profile, the mean
    brightness of each pixel column (the dots sit on a grid, so the profile repeats once a dot)"""
    import math
    W, H = im.size; g = im.convert('L'); px = g.load()
    ys = range(int(H * 0.15), int(H * 0.9), max(1, H // 200))
    prof = [sum(px[x, y] for y in ys) / len(ys) for x in range(W)]; m = sum(prof) / W; prof = [v - m for v in prof]
    def power(f):
        w = 2 * math.pi * f / W
        return math.hypot(sum(v * math.cos(w * x) for x, v in enumerate(prof)), sum(v * math.sin(w * x) for x, v in enumerate(prof)))
    f = max((k / 4 for k in range(240, 1441)), key=power)
    return W / f


def phase(prof, p):
    """the offset (0..p) of the dot centres along a profile: where brightness at every p-th pixel sums highest"""
    return max(range(int(p)), key=lambda o: sum(prof[int(o + k * p)] for k in range(int((len(prof) - o) / p))))


def grid(im, cols, top=0.0):
    """where the dot centres sit: (ox, oy), from the column and row profiles"""
    W, H = im.size; g = im.convert('L').load(); c = W / cols; y0 = int(H * top)
    colp = [sum(g[x, y] for y in range(y0, H, 7)) for x in range(W)]; rowp = [sum(g[x, y] for x in range(0, W, 7)) for y in range(H)]
    return phase(colp, c), phase(rowp[y0:], c) + y0


def dots(im, cols, top=0.0, at=None):
    """each dot's value: the brightest pixel within the cell centred on it (the grid found from this frame, or given)"""
    W, H = im.size; im = im.convert('RGB'); px = im.load(); c = W / cols
    ox, oy = at or grid(im, cols, top)
    out = []
    for j in range(int((H - oy) / c)):
        for i in range(int((W - ox) / c)):
            cx, cy = ox + i * c, oy + j * c; b = 0
            for y in range(max(0, int(cy - c / 2)), min(H, int(cy + c / 2)), 2):
                for x in range(max(0, int(cx - c / 2)), min(W, int(cx + c / 2)), 2):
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


def pixel_mean(im, top=HEADER):
    im = im.convert('L'); W, H = im.size; px = im.load(); ys = range(int(H * top), H, 3); xs = range(0, W, 3)
    return sum(px[x, y] for y in ys for x in xs) / (len(ys) * len(xs))


def gate_b(frame, cols, room=None):
    L = LIGHT
    try: L = LIGHT_EXTERIOR if room and json.load(open(ROOMS)).get(room, {}).get('class') == 'exterior' else LIGHT
    except (OSError, ValueError): pass
    im = Image.open(frame); D = dots(im, round(cols), HEADER); n = len(D)
    mean = sum(D) / n; dark = sum(1 for v in D if v < 0.15 * 255) / n
    return L[0] <= mean <= L[1] and dark < L[2], (f'per dot{" (exterior)" if L is LIGHT_EXTERIOR else ""}: mean {mean:.0f}/255 (want {L[0]}-{L[1]}{"" if L is LIGHT_EXTERIOR else ", aim 130+"}), {dark:.0%} below .15 '
        f'(want under {L[2]:.0%}); per pixel {pixel_mean(im):.0f}/255 (shown, not gated)')


def word(syn, text):
    return re.search(r'\b' + re.escape(syn) + r'(s|es)?\b', text) is not None


def blind_checks(room, B):
    R = json.load(open(ROOMS))[room]
    if not isinstance(B, dict): B = {}
    ext = R.get('class') == 'exterior'
    # (c) rooms: a readable light-and-shadow pattern on the floor. Exterior views (orchestrator 12-08, exterior only): a
    # readable cast light-and-shadow pattern on the main facade (e.g. rib or sill shadows from the low sun), named blind.
    sh = B.get('facade_shadow_pattern' if ext else 'floor_shadow_pattern'); sh = sh if isinstance(sh, dict) else {}
    where = str(sh.get('where', '')).lower()
    SURF = ('facade', 'front', 'wall', 'walls', 'building', 'tower', 'face', 'side') if ext else ('floor', 'rug', 'carpet', 'carpeted', 'ground', 'floorboard', 'tile', 'runner', 'street', 'pavement', 'road', 'sidewalk', 'paving', 'cobble')
    c = sh.get('readable') is True and any(word(w, where) for w in SURF)
    L = B.get('layers'); L = L if isinstance(L, dict) else {}
    names = [str(L.get(k, '')).strip().lower() for k in ('near', 'middle', 'far')]
    d = all(len(x) > 2 for x in names) and len(set(names)) == 3
    said = [str(o).lower() for o in (B.get('objects') or []) if isinstance(o, (str, int, float))] if isinstance(B.get('objects'), list) else []
    hit = []
    for o in said:   # each phrase names at most one of the room's objects, and each object counts once
        k = next((k for k, syn in R['objects'].items() if k not in hit and any(word(s_, o) for s_ in syn)), None)
        if k: hit.append(k)
    e = len(hit) >= 8
    return [('c', c, f"{'facade' if ext else 'floor'} shadow pattern: {'readable' if sh.get('readable') is True else 'not readable'} ({sh.get('where', '-')}: {sh.get('what', '-')})"),
            ('d', d, 'depth layers: ' + ' / '.join(names)),
            ('e', e, f"{len(hit)} objects named correctly (want 8+): {', '.join(sorted(hit))}")]


def answer_for(path, frame):
    """the describer's answer for this frame: one JSON object a line (as the prompt asks), a list, or a dict keyed by image"""
    txt = open(path).read(); base = os.path.basename(frame); items = []
    try:
        J = json.loads(txt); items = J if isinstance(J, list) else [dict(v, image=k) for k, v in J.items() if isinstance(v, dict)] if 'objects' not in J else [J]
    except json.JSONDecodeError:
        for line in txt.splitlines():
            line = line.strip()
            if line.startswith('{'):
                try: items.append(json.loads(line))
                except json.JSONDecodeError: pass
    items = [x for x in items if isinstance(x, dict)]
    mine = [x for x in items if os.path.basename(str(x.get('image', ''))) == base]
    if mine: return mine[0]
    if len(items) == 1 and not items[0].get('image'): return items[0]
    sys.exit(f'{path}: no answer for {base} (images answered: {[os.path.basename(str(x.get("image", ""))) for x in items]})')


CHANGE = (0.03, 0.15)


def changed(prev, cur):
    """the share of dots whose brightness changed visibly between two frames: by 15% of the brighter value and 12/255 or more"""
    return sum(1 for a_, b_ in zip(prev, cur) if abs(a_ - b_) >= max(12, 0.15 * max(a_, b_))) / max(1, min(len(prev), len(cur)))


def gate_f(room, frames, answer=None):
    if len(frames) != 4: return [('f', False, f'gate (f) takes exactly 4 frames, 1 s apart ({len(frames)} given)')]
    f0 = Image.open(frames[0]); cols = round(f0.size[0] / period(f0)); at = grid(f0, cols, HEADER)   # one grid for all four frames
    D = [dots(Image.open(f), cols, HEADER, at) for f in frames]
    if len({len(d) for d in D}) != 1: return [('f', False, 'the four frames are not the same size')]
    shares = [changed(D[i], D[i + 1]) for i in range(len(D) - 1)]; mid = sorted(shares)[len(shares) // 2]
    res = [('f', CHANGE[0] <= mid <= CHANGE[1], f"dots changed frame to frame: {', '.join(f'{x:.1%}' for x in shares)} (median {mid:.1%}, want {CHANGE[0]:.0%}-{CHANGE[1]:.0%})")]
    if answer is None: return res + [('f', False, 'no blind motion answer given')]
    R = json.load(open(ROOMS))[room]; mv = R.get('moving', {}); hero = R.get('hero')
    said = [str(o).lower() for o in (answer.get('moving') or []) if isinstance(o, str)] if isinstance(answer, dict) and isinstance(answer.get('moving'), list) else []
    hit = []
    for o in said:
        k = next((k for k, syn in mv.items() if k not in hit and any(word(s_, o) for s_ in syn)), None)
        if k: hit.append(k)
    return res + [('f', len(hit) >= 4 and hero in hit, f"{len(hit)} moving things named (want 4+, the hero '{hero}' among them): {', '.join(hit)}")]


MOTION_PROMPT = """You are describing images only. Do not read, list or search any file except the images named here, and do not
guess what the scene is meant to be. These four images are frames of one scene taken one second apart, in order:
{frames}
Open each with your Read tool and compare them. Reply with one JSON object and nothing else:
{{"moving": ["<each distinct thing you can SEE change or move between the frames, one short noun phrase each, e.g. 'flickering sign'>"],
 "most_eye_catching": "<the one movement that draws the eye most>"}}
List only changes you can actually see between frames."""


PROMPT = """You are describing images only. Do not read, list or search any file except the images named here, and do not
guess what the images are meant to be: say only what you can actually see.
Open each image with your Read tool: {frames}
For EACH image, reply with one JSON object on its own line, in this exact shape and nothing else:
{{"image": "<file name>", "objects": ["<every distinct object you can name with confidence, one short noun phrase each>"],
 "layers": {{"near": "<what is nearest the viewer>", "middle": "<what is in the middle distance>", "far": "<what is furthest away>"}},
 "floor_shadow_pattern": {{"readable": <true if light falls on the floor or a rug in a pattern of light and cast shadow you can make out, else false>,
   "where": "<where in the frame>", "what": "<what casts it, if you can tell>"}}}}
Name an object only if a stranger would name it the same way. Leave a layer as "" if there is none."""
# exterior views (rooms.json "class": "exterior"): (c) asks about the main facade instead of the floor
PROMPT_EXTERIOR = PROMPT.replace('"floor_shadow_pattern": {{"readable": <true if light falls on the floor or a rug in a pattern of light and cast shadow you can make out, else false>,',
    '"facade_shadow_pattern": {{"readable": <true if light falls on the main building front in a pattern of light and cast shadow you can make out (for example shadows of ribs, ledges or sills), else false>,')


G_PROMPT = """You are shown one still from a website, a picture of a room drawn in dots. The rounded chips with text are
things a visitor can tap. Read every chip you can see and say what tapping it would do or where it would go, from the
picture alone. Frame: {frame}
Answer with one JSON object and nothing else:
{{"tappable": [{{"label": "the chip's words", "does": "what tapping it does or where it goes"}}]}}"""


def gate_g(state, answer=None):
    """(g) labelled taps (brief ww-3d-fixed-view, 12-08): from the capture's _state(): every tappable thing in the frame
    is covered by a visible chip; each chip inside the frame, at least 44 x 44 CSS px, none overlapping, at most 6; and a
    blind reader shown only the still names each chip and what it does"""
    F, L = state['frame'], [l for l in state.get('labels', []) if l.get('on')]
    fx0, fy0, fx1, fy1 = F['x'], F['y'], F['x'] + F['w'], F['y'] + F['h']
    inside = lambda x, y: fx0 <= x <= fx1 and fy0 <= y <= fy1
    covered = {c for l in L for c in l.get('covers', [l['id']])}
    bare = [h['id'] for h in state.get('hot', []) if h.get('seen', True) and inside(h['x'] + h['w'] / 2, h['y'] + h['h'] / 2) and h['id'] not in covered]
    out = [l['text'] for l in L if not (inside(l['x'], l['y']) and inside(l['x'] + l['w'], l['y'] + l['h']))]
    small = [l['text'] for l in L if l['w'] < 44 or l['h'] < 44]
    over = [(a['text'], b['text']) for i, a in enumerate(L) for b in L[i + 1:]
            if a['x'] < b['x'] + b['w'] and b['x'] < a['x'] + a['w'] and a['y'] < b['y'] + b['h'] and b['y'] < a['y'] + a['h']]
    why = []
    if not L: why.append('no chip on screen')
    if bare: why.append(f'tappable with no chip: {bare}')
    if out: why.append(f'chips outside the frame: {out}')
    if small: why.append(f'chips under 44 px: {small}')
    if over: why.append(f'chips overlap: {over}')
    if len(L) > 6: why.append(f'{len(L)} chips (at most 6)')
    res = [('g', not why, '; '.join(why) or f'{len(L)} chips, every tappable thing covered, none overlapping, all 44 px+')]
    if answer is None: return res + [('g-blind', False, 'no blind reader answer given')]
    key = lambda t: {w for w in re.findall(r'[a-z]{3,}', t.lower())}
    got = [x for x in (answer.get('tappable') or []) if isinstance(x, dict) and str(x.get('does', '')).strip()]
    miss = [l['text'] for l in L if not any(key(l['text']) & key(str(x.get('label', ''))) for x in got)]
    return res + [('g-blind', not miss and bool(L), f'the blind reader named {len(L) - len(miss)}/{len(L)} chips with what they do' + (f'; missed {miss}' if miss else ''))]


def main(a):
    if not a or a[0] not in ('prompt', 'prompt-exterior', 'check', 'selftest', 'motion-prompt', 'motion', 'g-prompt', 'g'): print(__doc__); return 2
    if a[0] == 'g-prompt': print(G_PROMPT.format(frame=os.path.abspath(a[1]))); return 0
    if a[0] == 'g':   # g STATE.json [BLIND.json]: the capture's _state() (shot with the still)
        st = json.load(open(a[1])); ans = None
        if len(a) > 2:
            txt = open(a[2]).read()
            try: ans = json.loads(txt[txt.find('{'): txt.rfind('}') + 1])
            except json.JSONDecodeError as e: sys.exit(f'{a[2]}: not one JSON object ({e})')
        res = gate_g(st, ans)
        for k, ok, why in res: print(f"  {'PASS' if ok else 'FAIL'} ({k}) {why}")
        allok = all(ok for _, ok, _ in res); print(f"labels: {'PASS' if allok else 'GATE FAILED'}"); return 0 if allok else 1
    if a[0] == 'motion-prompt': print(MOTION_PROMPT.format(frames='\n'.join(os.path.abspath(f) for f in a[1:]))); return 0
    if a[0] == 'motion':
        room, fr = a[1], [x for x in a[2:] if not x.endswith('.json')]; js = [x for x in a[2:] if x.endswith('.json')]
        ans = None
        if js:
            txt = open(js[0]).read()
            try: ans = json.loads(txt[txt.find('{'): txt.rfind('}') + 1])
            except json.JSONDecodeError as e: sys.exit(f'{js[0]}: not one JSON object ({e})')
        res = gate_f(room, fr, ans)
        for k, ok, why in res: print(f"  {'PASS' if ok else 'FAIL'} ({k}) {why}")
        print(f"{room}: motion {'PASS' if all(ok for _, ok, _ in res) else 'GATE FAILED'}"); return 0 if all(ok for _, ok, _ in res) else 1
    if a[0] == 'prompt': print(PROMPT.format(frames=', '.join(os.path.abspath(f) for f in a[1:]))); return 0
    if a[0] == 'prompt-exterior': print(PROMPT_EXTERIOR.format(frames=', '.join(os.path.abspath(f) for f in a[1:]))); return 0
    if a[0] == 'selftest': return selftest()
    room, frame = a[1], a[2]
    res = []
    ok, why, cols = gate_a(frame); res.append(('a', ok, why))
    res.append(('b',) + gate_b(frame, cols, room))
    if len(a) > 3:
        B = answer_for(a[3], frame)
        res += blind_checks(room, B)
    else:
        res += [(k, False, 'no blind describer answer given') for k in 'cde']
    for k, ok, why in res: print(f"  {'PASS' if ok else 'FAIL'} ({k}) {why}")
    allok = all(ok for _, ok, _ in res)
    print(f"{room}: {'ALL FIVE PASS' if allok else 'GATE FAILED'}")
    return 0 if allok else 1


def selftest():
    """the instrument on known cases: a synthetic dot frame at 260 across must measure 260; a dark one must fail (b);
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
    # the lit frame's dots run 60..220 (mean 140); the dark one is mostly 20
    frame(lit, 260, lambda u, w: int(60 + 160 * u)); frame(dark, 260, lambda u, w: 20 if u < 0.7 else 200)
    ok, why, cols = gate_a(lit); (abs(cols - 260) <= 2 and ok) or fails.append(f'(a) should measure 260 across and pass: {why}')
    ok, why = gate_b(lit, cols); ok or fails.append(f'(b) a lit frame should pass: {why}')
    ok, why = gate_b(dark, cols); (not ok) or fails.append(f'(b) a dark frame should fail: {why}')
    rooms = json.load(open(ROOMS)); room = next(iter(rooms)); objs = [s[0] for s in rooms[room]['objects'].values()][:9]
    good = {'objects': objs, 'layers': {'near': 'a rug', 'middle': 'a table', 'far': 'a window'}, 'floor_shadow_pattern': {'readable': True, 'where': 'on the floor', 'what': 'window bars'}}
    all(ok for _, ok, _ in blind_checks(room, good)) or fails.append('(c-e) a full answer should pass')
    (not any(ok for _, ok, _ in blind_checks(room, {}))) or fails.append('(c-e) an empty answer should fail')
    weak = {'objects': ['bookcase', 'design on the wall', 'ceiling light', 'floor', 'doormat'], 'layers': 'x', 'floor_shadow_pattern': {'readable': 'false', 'where': 'baseboard'}}
    r = {k: ok for k, ok, _ in blind_checks('shop-front', weak)}; (not r['e'] and not r['c'] and not r['d']) or fails.append(f'(c-e) a weak, malformed answer should fail: {r}')
    lines = os.path.join(t, 'ans.txt'); open(lines, 'w').write('\n'.join(json.dumps(dict(good, image=f'/x/{n}')) for n in ('a.png', 'b.png')))
    (answer_for(lines, 'b.png').get('image') == '/x/b.png') or fails.append('answers one a line, by full path, should be found by file name')
    global LAB
    keep = LAB; LAB = LAB[:1] + ['float r = 0.5;']; ok, _, _ = gate_a(lit); LAB = keep
    (not ok) or fails.append('(a) a changed dot shape should fail')
    still4 = [lit] * 4; r = gate_f(room, still4, {}); (not r[0][1]) or fails.append('(f) four identical frames should fail the change share')
    moved = os.path.join(t, 'moved.png'); frame(moved, 260, lambda u, w: int(60 + 160 * u) if not (0.3 < u < 0.6 and 0.3 < w < 0.6) else 250)
    r = gate_f(room, [lit, moved, lit, moved], {}); r[0][1] or fails.append(f'(f) a 9% patch changing should pass the change share: {r[0][2]}')
    mv = rooms['shop-front']['moving']; names = [s[0] for s in mv.values()]
    r = gate_f('shop-front', [lit, moved, lit, moved], {'moving': names[:4]}); hero_in = rooms['shop-front']['hero'] in list(mv)[:4]
    (r[1][1] == hero_in) or fails.append(f'(f) four moving things should pass only with the hero among them: {r[1][2]}')
    r = gate_f('shop-front', [lit, moved, lit, moved], {'moving': [n for k, n in zip(mv, names) if k != rooms['shop-front']['hero']]}); (not r[1][1]) or fails.append('(f) moving things without the hero should fail')
    (not gate_f(room, [lit, moved], {})[0][1]) or fails.append('(f) two frames should fail')
    st = {'frame': {'x': 0, 'y': 44, 'w': 390, 'h': 800}, 'hot': [{'id': 'a', 'x': 100, 'y': 300, 'w': 40, 'h': 40}, {'id': 'b', 'x': 200, 'y': 400, 'w': 40, 'h': 40}, {'id': 'c', 'x': 500, 'y': 400, 'w': 40, 'h': 40}],
          'labels': [{'id': 'a', 'text': 'newsletter ›', 'covers': ['a'], 'on': True, 'x': 80, 'y': 250, 'w': 120, 'h': 44}, {'id': 'b', 'text': 'the lab', 'covers': ['b'], 'on': True, 'x': 200, 'y': 350, 'w': 90, 'h': 44}]}
    blind = {'tappable': [{'label': 'Newsletter', 'does': 'sign up'}, {'label': 'The lab', 'does': 'goes up to the lab'}]}
    r = gate_g(st, blind); (r[0][1] and r[1][1]) or fails.append(f'(g) a clean labelled frame should pass: {r}')
    import copy
    s2 = copy.deepcopy(st); s2['labels'][1]['on'] = False; gate_g(s2)[0][1] and fails.append('(g) a tappable thing without a chip should fail')
    s2 = copy.deepcopy(st); s2['labels'][1].update(x=150, y=260); gate_g(s2)[0][1] and fails.append('(g) overlapping chips should fail')
    s2 = copy.deepcopy(st); s2['labels'][0]['h'] = 30; gate_g(s2)[0][1] and fails.append('(g) a 30 px chip should fail')
    gate_g(st, {'tappable': [{'label': 'Newsletter', 'does': 'sign up'}]})[1][1] and fails.append('(g) a blind reader missing a chip should fail')
    for f in fails: print('SELFTEST FAIL', f)
    print('selftest:', 'all cases behave' if not fails else f'{len(fails)} failed')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
