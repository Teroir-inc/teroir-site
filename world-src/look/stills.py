# usage: stills.py <repo root> <out dir> [shots...]  -- renders /world/?shot=X at phone + desktop sizes  (look-test era; the current page uses ?o= and ?capture, see stillset/record)
import sys, os, threading, http.server, functools
from playwright.sync_api import sync_playwright
root, out = sys.argv[1], sys.argv[2]; shots = sys.argv[3:] or ['street', 'bedroom', 'network']
os.makedirs(out, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start(); port = srv.server_address[1]; bad = 0
with sync_playwright() as p:
    env = {k: v for k, v in os.environ.items() if k not in ('DISPLAY', 'WAYLAND_DISPLAY')}  # else ANGLE tries X11
    b = p.chromium.launch(env=env, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--no-first-run'])
    for w, h, dpr, tag in [(390, 844, 1.5, 'phone'), (1440, 900, 1, 'desktop')]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        for s in shots:
            pg = ctx.new_page(); errs = []
            pg.on('console', lambda m, e=errs: m.type == 'error' and e.append(m.text)); pg.on('pageerror', lambda x, e=errs: e.append(str(x)))
            pg.goto(f'http://127.0.0.1:{port}/world/?shot={s}'); pg.wait_for_function('window.__ready === true', timeout=180000); pg.wait_for_timeout(500)
            pg.screenshot(timeout=180000, path=f'{out}/{s}-{tag}.png'); print(s, tag, 'errors', errs[:3]); bad += len(errs)
        ctx.close()
    b.close()
sys.exit(1 if bad else 0)
