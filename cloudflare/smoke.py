"""Post-deploy smoke for teroir-site: GETs only, no secrets, no live money calls. Exit 1 on any miss.
  python3 cloudflare/smoke.py https://<host>"""
import sys, urllib.request, urllib.error
BASE = sys.argv[1].rstrip('/')
CHECKS = [('/', 200), ('/plan', 200), ('/packs', 200), ('/learn', 200), ('/privacy', 200), ('/terms', 200), ('/robots.txt', 200),
          ('/nope-smoke-404', 404), ('/api/nope', 404), ('/api/waitlist', 405), ('/api/booking?since=2099-01-01', 401)]
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
op = urllib.request.build_opener(NoRedirect)
bad = 0
for path, want in CHECKS:
    try:
        code = op.open(urllib.request.Request(BASE + path, headers={'User-Agent': 'teroir-site-smoke/1'}), timeout=30).status
    except urllib.error.HTTPError as e:
        code = e.code
    except Exception as e:
        code = f'error {type(e).__name__}'
    ok = code == want
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), path, code, '(want', want, ')')
sys.exit(1 if bad else 0)
