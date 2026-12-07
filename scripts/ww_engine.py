"""Shared by the browser walks (world_e2e, shop_e2e, rooms_e2e, read_e2e, ww_journey): which engine runs the walk, how
it is launched, the phone it pretends to be, and REAL finger gestures on both engines.
  --engine chromium   (default) the headless Chromium this server has always used; the phone is a plain Android phone
  --engine webkit     Playwright's WebKit build as an iPhone: 390x844, touch, mobile Safari's user agent, 2 px per px
                      (an iPhone has 3; the scenes cap theirs at 1.5 either way, and 3 costs this server's shared
                      heavy-job memory: screenshots nine times the size took the page process past 800 MB)
What WebKit here IS: the WebKit engine (the same layout, script, canvas, WebGL and page-history code Safari is built on),
headless, on Linux. What it is NOT: iOS Safari on a real phone. No Safari toolbar that slides, no rubber band, no iOS
gesture arbitration, no in-app browser, no Apple GPU (WebGL runs on the CPU here, so frame rates mean nothing).
Fingers: on Chromium a touch goes through the DevTools protocol; on WebKit through the engine's own touch command, which
Playwright does not use (scripts/ww_touch.cjs adds it to Playwright's driver). Both give TRUSTED touch and pointer events
with every move in between, so a drag is a drag, not a tap or a script calling the page's handlers.
The WebKit build lives on the data disk: PLAYWRIGHT_BROWSERS_PATH=/mnt/data/pw-browsers (set here unless already set)."""
import asyncio, os, shutil, sys, time

# ONE BROWSER JOB AT A TIME, INSIDE THE HEAVY-JOB POOL, for every walk however it is started (server-hardening 12-07: about 70
# walks in 90 minutes ran without the lock, both engines at once, and the server ran out of memory). Importing this file does it:
#  1. outside the heavy-job pool (not in an agents slice), the walk starts itself again under the server's line,
#     `env -u DISPLAY -u WAYLAND_DISPLAY heavy-run -m 1500M`, so a walk that grows past 1.5 GB stops itself, not a neighbour;
#  2. then it holds the server's browser lock until it ends (waits up to an hour, then exits 75: never ran), unless one of
#     its own parents holds it (the server's line `flock <lock> heavy-run ... -- <walk>`): the kernel's table of locks
#     (/proc/locks) says who holds it, so a walk never waits for its own parent and never shares the lock with a stranger.
# WW_BROWSER_LOCK_PATH names another lock file (scripts/ww_lock_selftest.sh).
LOCK = os.environ.get('WW_BROWSER_LOCK_PATH', '/run/lock/headless-browser.lock')
_held = None
def _parent_holds(path):
    """does a process this one descends from hold an flock on `path`?"""
    try:
        st = os.stat(path); want = (os.major(st.st_dev), os.minor(st.st_dev), st.st_ino); holders = set()
        for line in open('/proc/locks'):
            f = line.split()
            if len(f) > 5 and f[1] == 'FLOCK' and f[0][-1] == ':':   # (a "->" line is a waiter, not a holder)
                mj, mn, ino = f[5].split(':'); holders.add((int(f[4]), (int(mj, 16), int(mn, 16), int(ino))))
        pid = os.getppid()
        while pid > 1:
            if (pid, want) in holders: return True
            pid = int(next(l.split()[1] for l in open(f'/proc/{pid}/status') if l.startswith('PPid:')))
        if any(k == want for _, k in holders):   # held, by a pid not among our parents: maybe a parent's file locked by a helper
            import fcntl                          # (`exec 9>lock; flock 9; walk`: /proc/locks names the gone `flock`). Then the
            for n in os.listdir('/proc/self/fd'): # file we were handed holds it, and locking it again succeeds; a stranger's fails
                try:
                    st = os.fstat(int(n))
                    if (os.major(st.st_dev), os.minor(st.st_dev), st.st_ino) == want: fcntl.flock(int(n), fcntl.LOCK_EX | fcntl.LOCK_NB); return True
                except OSError: pass
    except (OSError, ValueError, StopIteration): pass
    return False
def _guard():
    global _held
    try: pooled = '/agents' in open('/proc/self/cgroup').read()
    except OSError: pooled = True   # not Linux: nothing to join
    if not pooled:
        if not shutil.which('heavy-run'): print('ww_engine: no heavy-run on this machine: the walk runs outside a memory pool', file=sys.stderr, flush=True)
        elif os.environ.get('WW_POOL_TRIED'): sys.exit('FAIL ww_engine: started again under heavy-run but still not in the heavy-job pool (no /agents in /proc/self/cgroup): not trying a third time')
        elif sys.argv[0] != '-c' and not os.path.isfile(sys.argv[0]): sys.exit('FAIL ww_engine: this walk was read from stdin, so it cannot start itself again in the pool: run it as  env -u DISPLAY -u WAYLAND_DISPLAY flock /run/lock/headless-browser.lock heavy-run -m 1500M -- <walk>')
        else:
            os.environ['WW_POOL_TRIED'] = '1'; sys.stdout.flush(); sys.stderr.flush()
            os.execvp('env', ['env', '-u', 'DISPLAY', '-u', 'WAYLAND_DISPLAY', 'heavy-run', '-m', os.environ.get('WW_WALK_MEM', '1500M'), '--', sys.executable, *sys.orig_argv[1:]])   # the same interpreter flags and arguments
    if not os.path.isdir(os.path.dirname(LOCK)): print(f'ww_engine: no {os.path.dirname(LOCK)} on this machine: the walk runs without the browser lock', file=sys.stderr, flush=True); return
    if _parent_holds(LOCK): return
    import fcntl, time
    fd = os.open(LOCK, os.O_RDWR | os.O_CREAT, 0o666); t0 = time.time(); said = False
    while True:
        try: fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB); break
        except BlockingIOError:
            if not said: print(f'ww_engine: another browser job holds {LOCK}; this walk waits its turn (up to an hour)', file=sys.stderr, flush=True); said = True
            if time.time() - t0 > 3600: print('FAIL ww_engine: waited an hour for the browser lock: this walk never ran', file=sys.stderr, flush=True); sys.exit(75)
            time.sleep(2)
    _held = fd
_guard()

def _opt(name, default=''):
    a = sys.argv
    if name in a:
        i = a.index(name)
        if i + 1 >= len(a): sys.exit(f'{name} needs a value')
        v = a[i + 1]; del a[i:i + 2]; return v
    return default
ENGINE = (_opt('--engine') or os.environ.get('WW_ENGINE') or 'chromium').lower()
if ENGINE not in ('chromium', 'webkit'): sys.exit(f'--engine is chromium or webkit, not {ENGINE!r}')
WEBKIT = ENGINE == 'webkit'
CHROME = os.environ.get('CHROME', '/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell')
IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
if WEBKIT:   # before Playwright starts its driver: where the browser is, and the finger bridge
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/mnt/data/pw-browsers')
    os.environ.setdefault('PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS', '1')   # the check also wants the windowed (GTK) build's libraries; only the headless build is used
    _bridge = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ww_touch.cjs')
    if ' ' in _bridge: sys.exit('ww_engine: the path to scripts/ww_touch.cjs has a space in it; NODE_OPTIONS cannot carry it')
    os.environ['NODE_OPTIONS'] = (os.environ.get('NODE_OPTIONS', '') + ' --require ' + _bridge).strip()

def phone(scale=1, **more):
    """context settings for the phone: an iPhone on WebKit (2 px per px; see the top of this file), the old plain phone on Chromium"""
    d = dict(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2 if WEBKIT else scale)
    if WEBKIT: d['user_agent'] = IPHONE_UA
    d.update(more); return d
def backend(gl=False):
    """which renderer the page should pick: WebKit never names its graphics card, so the page takes WebGL there (as it
    does on an iPhone); Chromium on this server names a software one and the page falls back to the plain canvas."""
    return 'gl' if (WEBKIT or gl) else '2d'
def css(**more):
    """screenshot settings: one picture px per page px on every engine, so a crop means the same place"""
    return dict(scale='css', **more)

async def launch(pw, gl=False):
    env = {k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')}
    if WEBKIT:
        b = await pw.webkit.launch(env=env)
        await _prove_fingers(b)
        return b
    flags = ['--no-sandbox', '--disable-dev-shm-usage'] + (['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] if gl else [])
    return await pw.chromium.launch(executable_path=CHROME, args=flags, env=env)

_KIND = {'start': 1, 'move': 2, 'end': 3, 'cancel': 4}
_CDP = {'start': 'touchStart', 'move': 'touchMove', 'end': 'touchEnd', 'cancel': 'touchCancel'}
_sessions = {}
async def finger(pg, kind, x, y, t=None):
    """one step of one finger: 'start', 'move', 'end' or 'cancel' at page x, y. t: when the finger was there (seconds since
    the epoch, like time.time()). On Chromium the event carries that time (the page reads a touch's speed from its events'
    own times), so a gesture's speed is the walk's, not the load's: on a busy server the events still arrive late, but they
    say when they happened (12-07: flicks timed by the wall clock missed in 2 of 8 runs at load 6-7). WebKit's touch command
    takes no time: there the event is stamped when the engine makes it (WebKit never missed one)."""
    if WEBKIT: await pg.touchscreen.tap(-(_KIND[kind] * 10000 + max(0, min(9999, round(x)))), round(y)); return
    c = _sessions.get(pg)
    if c is None: c = _sessions[pg] = await pg.context.new_cdp_session(pg)
    pts = [] if kind in ('end', 'cancel') else [{'x': x, 'y': y, 'id': 1, 'radiusX': 4, 'radiusY': 4, 'force': 1}]
    await c.send('Input.dispatchTouchEvent', {'type': _CDP[kind], 'touchPoints': pts, **({'timestamp': t} if t is not None else {})})
async def drag(pg, path, ms=16, lift=True):
    """a finger down at path[0], through every point after it (ms between moves), then up (unless lift=False: it stays down).
    Each event says it came exactly ms after the one before, however late the busy server delivers it. Returns the last
    event's time: a caller that lifts the finger itself (lift=False) stamps its end from it (finger(..., t=last + rest)),
    or the lift reads the load's delay as a rest (review 12-07)."""
    t0 = time.time(); await finger(pg, 'start', *path[0], t=t0)
    for k, (x, y) in enumerate(path[1:], 1):
        await asyncio.sleep(ms / 1000); await finger(pg, 'move', x, y, t=t0 + k * ms / 1000)
    last = t0 + (len(path) - 1) * ms / 1000
    if lift: await finger(pg, 'end', *path[-1], t=last)
    return last
async def swipe(pg, dx, dy, x0=195, y0=470, steps=8, ms=16):
    """a finger swipe by (dx, dy) px in `steps` moves"""
    await drag(pg, [(x0, y0)] + [(x0 + dx * k / steps, y0 + dy * k / steps) for k in range(1, steps + 1)], ms)
async def flick(pg, dx, dy, x0=195, y0=470):
    """a short, fast swipe: three moves, 8 ms apart"""
    await swipe(pg, dx, dy, x0, y0, steps=3, ms=8)

async def _prove_fingers(b):
    """test the instrument before trusting it: a drag on a blank page must arrive as trusted touch pointer events"""
    ctx = await b.new_context(**phone()); pg = await ctx.new_page()
    await pg.set_content("""<meta name=viewport content="width=device-width,initial-scale=1"><body style="margin:0"><div id=a style="width:100vw;height:100vh;touch-action:none"></div><script>
      window.log = []; for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) document.getElementById('a').addEventListener(t, e => log.push([t, e.isTrusted, e.pointerType, Math.round(e.clientX), Math.round(e.clientY)]));</script>""")
    await swipe(pg, 120, 0, 100, 300, steps=4); await pg.wait_for_timeout(150)
    await finger(pg, 'start', 50, 50); await finger(pg, 'cancel', 50, 50); await pg.wait_for_timeout(150)
    log = await pg.evaluate('log'); await ctx.close()
    want = [['pointerdown', True, 'touch', 100, 300]] + [['pointermove', True, 'touch', 100 + 30 * k, 300] for k in range(1, 5)] + [['pointerup', True, 'touch', 220, 300], ['pointerdown', True, 'touch', 50, 50], ['pointercancel', True, 'touch', 50, 50]]
    if log != want:
        sys.exit(f'ww_engine: the finger bridge (scripts/ww_touch.cjs) did not give a real drag on WebKit.\n  wanted {want}\n  got    {log}\nPlaywright may have changed (written for 1.64); nothing was tested.')
