"""python3 -I cloudflare/test_smoke.py : the deploy smoke against a local stand-in for a pages.dev address.
The stand-in answers from the OLD build (no /packs, as on 12-04) for its first `lag` requests, then from the new one."""
import http.server, os, subprocess, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from smoke import CHECKS, BUILD_HEADER
SMOKE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'smoke.py')
OLD, NEW = 'a' * 40, 'b' * 40

def site(lag, new_status=None, old_named=True, new_named=True, packs_late=0):
    """-> (base url, counter). new_status overrides a path's status on the new build, e.g. {'/packs': 404}.
    packs_late: the new build answers /packs with 404 that many times first (a new file that is not readable yet)."""
    seen = {'n': 0, 'packs': 0}
    want = dict(CHECKS); want.update(new_status or {})
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            seen['n'] += 1
            old = seen['n'] <= lag
            if old: code = 404 if self.path == '/packs' else dict(CHECKS).get(self.path, 404)
            else:
                code = want.get(self.path, 404)
                if self.path == '/packs':
                    seen['packs'] += 1
                    if seen['packs'] <= packs_late: code = 404
            self.send_response(code)
            if (old_named if old else new_named): self.send_header(BUILD_HEADER, OLD if old else NEW)
            self.send_header('content-length', '0'); self.end_headers()
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}', seen

def smoke(base, *args):
    t = time.monotonic()
    r = subprocess.run([sys.executable, '-I', SMOKE, base, *args], capture_output=True, text=True, timeout=60)
    return r.returncode, r.stdout + r.stderr, time.monotonic() - t

FAST = ['--wait', '3', '--every', '0.05']
n = 0
def case(name, got, want, out):
    global n
    assert got == want, f'{name}: exit {got}, want {want}\n{out}'
    n += 1

# 1. the 12-04 failure, reproduced: the old smoke (no --ref) asks while the previous deploy still answers -> /packs 404
base, _ = site(lag=6)
code, out, _ = smoke(base)
case('no --ref, address not switched yet', code, 1, out); assert 'FAIL /packs 404' in out, out

# 2. the same lag with --ref: it waits for the new build, then every path passes
base, seen = site(lag=6)
code, out, _ = smoke(base, '--ref', NEW, *FAST)
case('--ref waits for the new build', code, 0, out)
assert 'ok   /packs 200' in out and 'FAIL' not in out and 'asked again 6 times' in out, out
assert f'wait /: 200 from build {OLD[:7]}' in out, out
assert seen['n'] == 6 + len(CHECKS), (seen, out)   # every path was answered once by the new build, none skipped

# 3. the previous deploy has no build header at all (the first deploy after this change): still waits, then passes
base, _ = site(lag=4, old_named=False)
code, out, _ = smoke(base, '--ref', NEW, *FAST)
case('--ref, old build has no name', code, 0, out); assert 'a build with no name' in out, out

# 3b. the address has switched, but the file that is new in the build answers 404 a few more times: waits, then passes,
#     and the log says which build answered the 404
base, _ = site(lag=0, packs_late=5)
code, out, _ = smoke(base, '--ref', NEW, *FAST)
case('--ref, new file not readable yet', code, 0, out)
assert f'wait /packs: 404 from build {NEW[:7]}' in out and 'ok   /packs 200' in out and 'asked again 5 times' in out, out

# 3c. the address switches when the wait is nearly used up, and the new file is still late: the paths after the switch
#     are not left with one try each (half of --wait is left from the first answer by the named build)
#     Timing, with room on both sides for a slow machine: the switch comes after 15 x 0.1 s = 1.5 s of a 2 s wait;
#     /packs then needs 0.7 s more: over the 0.5 s that was left, under the 1 s (half of --wait) it now gets.
base, _ = site(lag=15, packs_late=7)
code, out, _ = smoke(base, '--ref', NEW, '--wait', '2', '--every', '0.1')
case('--ref, late switch and a late new file', code, 0, out)
assert f'wait /packs: 404 from build {NEW[:7]}' in out and 'ok   /packs 200' in out, out

# 4. a page really missing from the new build is a miss once the wait is used up, and the line names the build
base, _ = site(lag=0, new_status={'/packs': 404})
code, out, took = smoke(base, '--ref', NEW, '--wait', '1', '--every', '0.05')
case('--ref, /packs missing from the new build', code, 1, out)
assert f'FAIL /packs 404 (want 200 ) from build {NEW[:7]}' in out and out.count('FAIL /') == 1 and took < 20, (took, out)

# 5. the address never switches: a loud miss that names the build that answered, never a pass on the old build
base, _ = site(lag=10 ** 9)
code, out, took = smoke(base, '--ref', NEW, '--wait', '1', '--every', '0.05')
case('--ref, never switches', code, 1, out)
assert f'from build {OLD[:7]}, want build {NEW[:7]}' in out and 'ok  ' not in out and took < 20, (took, out)

# 6. the new build answers without the header (the worker lost it): a miss, not a pass
base, _ = site(lag=0, new_named=False)
code, out, _ = smoke(base, '--ref', NEW, '--wait', '1', '--every', '0.05')
case('--ref, no build header', code, 1, out); assert 'a build with no name' in out, out

# 7. no --ref against a healthy site still passes (cutover.py uses it this way); an empty --ref is refused
base, _ = site(lag=0)
code, out, _ = smoke(base)
case('no --ref, healthy', code, 0, out)
code, out, _ = smoke(base, '--ref', '')
case('empty --ref', code, 2, out)
code, out, _ = smoke(base, '--ref')
case('--ref without a value', code, 2, out)
code, out, _ = smoke(base, '--ref', NEW, '--wait', 'abc')
case('--wait is not a number', code, 2, out); assert 'Traceback' not in out, out

# 8. nothing answers: a miss
code, out, _ = smoke('http://127.0.0.1:9', '--ref', NEW, '--wait', '1', '--every', '0.05')
case('nothing listening', code, 1, out); assert 'error' in out, out
print(f'smoke: {n} cases pass')
