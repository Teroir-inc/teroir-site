"""Money path on the Cloudflare preview, Stripe TEST mode only: checkout -> pay with the test card -> webhook delivered.
Run with the playwright venv python. QA email/src so the funnel ignores it. The Stripe test key never prints."""
import json, subprocess, sys, time, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright

P = 'https://port-preview.teroir-site.pages.dev'
SK = subprocess.run(['bao', 'kv', 'get', '-mount=secret', '-field=key', 'org/teroir-finance/stripe-test'], capture_output=True, text=True).stdout.strip()
assert SK.startswith(('sk_test_', 'rk_test_')), 'refusing: not a test key'
def stripe(path):
    return json.load(urllib.request.urlopen(urllib.request.Request('https://api.stripe.com/v1/' + path, headers={'Authorization': 'Bearer ' + SK})))

req = urllib.request.Request(P + '/api/checkout', method='POST', headers={'Content-Type': 'application/json', 'User-Agent': 'teroir-qa/1 (site-10 cf-port test)'},
                             data=json.dumps({'item': 'claude-artifacts', 'email': (sys.argv[1] if len(sys.argv) > 1 else 'wyatt+qa-cf@teroir.com'), 'src': 'qa-cf'}).encode())
d = json.load(urllib.request.urlopen(req))
url = d.get('url') or ''
print('checkout API:', d.get('ok'), url[:40] + '…')
assert url.startswith('https://checkout.stripe.com/') and '/pay/cs_test_' in url, 'not a TEST checkout session'
sid = url.split('/pay/')[1].split('#')[0]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/root/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell')
    pg = b.new_page(viewport={'width': 1280, 'height': 1000})
    pg.goto(url, wait_until='domcontentloaded'); pg.wait_for_timeout(8000)
    def in_frames(fn):
        for _ in range(20):
            for fr in pg.frames:
                try:
                    if fn(fr): return True
                except Exception: pass
            pg.wait_for_timeout(1000)
        raise SystemExit('could not find a checkout field')
    def click_text(t): return in_frames(lambda fr: fr.get_by_text(t, exact=True).count() and (fr.get_by_text(t, exact=True).first.click(timeout=3000) or True))
    def fill_any(sels, v):
        def f(fr):
            for sel in sels:
                if fr.locator(sel).count():
                    fr.locator(sel).first.fill(v, timeout=3000); return True
            return False
        return in_frames(f)
    click_text('Card'); pg.wait_for_timeout(2000)
    fill_any(['#cardNumber', 'input[name=number]', 'input[placeholder="1234 1234 1234 1234"]'], '4242 4242 4242 4242')
    fill_any(['#cardExpiry', 'input[name=expiry]', 'input[placeholder="MM / YY"]'], '12 / 34')
    fill_any(['#cardCvc', 'input[name=cvc]', 'input[placeholder="CVC"]'], '123')
    try: fill_any(['#billingName', 'input[name=name]', 'input[autocomplete="cc-name"]'], 'QA Cloudflare')
    except SystemExit: pass
    try: fill_any(['#billingPostalCode', 'input[name=postalCode]', 'input[autocomplete="postal-code"]'], '80202')
    except SystemExit: pass
    def untick(fr):  # Link's 'Save my information' is pre-ticked and then requires a phone number
        lab = fr.get_by_text('Save my information for faster checkout')
        if not lab.count(): return False
        box = fr.get_by_role('checkbox', name='Save my information for faster checkout')
        if box.count() and not box.first.is_checked(): return True
        lab.first.click(timeout=3000); pg.wait_for_timeout(800)
        return True
    try: in_frames(untick)
    except SystemExit: pass
    in_frames(lambda fr: fr.locator('button[type=submit]').count() and (fr.locator('button[type=submit]').first.click(timeout=5000) or True))
    for _ in range(40):
        pg.wait_for_timeout(1500)
        if 'checkout.stripe.com' not in pg.url: break
    pg.screenshot(path='/tmp/claude-0/-root-orca-workspaces-teroir-site-site/7687c745-db75-4e1e-9689-41ccfa3c47c1/scratchpad/co_after.png'); print('after pay, browser at:', pg.url.split('#')[0][:60])
    b.close()

s = stripe('checkout/sessions/' + sid)
print('session', s['status'], s['payment_status'], 'livemode', s['livemode'], 'amount', s['amount_total'], 'brand', s['metadata'].get('brand'))
ok = False
for _ in range(20):
    ev = [e for e in stripe('events?type=checkout.session.completed&limit=20')['data'] if e['data']['object']['id'] == sid]
    if ev and ev[0]['pending_webhooks'] == 0: ok = True; break
    time.sleep(3)
print('webhook delivered and answered 2xx (pending_webhooks 0):', ok, '| event', ev[0]['id'] if ev else None)
sys.exit(0 if ok and s['payment_status'] == 'paid' and not s['livemode'] else 1)
