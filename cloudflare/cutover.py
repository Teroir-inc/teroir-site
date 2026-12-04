"""Cutover steps as commands (runbook C0-C7 and the rollback). Secrets are read from the vault or mode-600 files and never printed.
  python3 -I cloudflare/cutover.py ttl60                 C0  lower the TTL of the 4 web records to 60 s (20 min before)
  python3 -I cloudflare/cutover.py secret-set            C1a new single-use EXPORT_SECRET: mode-600 file + Vercel production env
  python3 -I cloudflare/cutover.py store                 C1b export -> truncate D1 store tables -> import -> proof -> shred
  python3 -I cloudflare/cutover.py secret-del            C1c delete EXPORT_SECRET in Vercel, shred the file, check the route is a 404
  python3 -I cloudflare/cutover.py snapshot before|after C7  status + redirect + body hash of every public URL (before = Vercel)
  python3 -I cloudflare/cutover.py domains-add           C2  add the 4 custom domains to the Pages project (pending until DNS)
  python3 -I cloudflare/cutover.py switch <host>         C3  DNS -> Pages for one host, one re-check, wait until it serves
  python3 -I cloudflare/cutover.py stripe                C4  new live webhook endpoint, secret on Pages, redeploy, old endpoint off
  python3 -I cloudflare/cutover.py cron                  C6  rotate CRON_SECRET (file + Pages), redeploy, run the nurture tick
  python3 -I cloudflare/cutover.py rollback              all DNS back from the save, old Stripe endpoint on / new off, old cron secret
State (ids and times only, no secrets): site-95/cfport/cutover_state.json."""
import hashlib, json, os, secrets, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cutover_dns as D

S95 = '/root/.local/share/site-95'
CFP = S95 + '/cfport'
STATE = CFP + '/cutover_state.json'
EXPORT_FILE = CFP + '/export_secret'
CRON_FILE = S95 + '/cron_secret'
IDS = json.load(open(S95 + '/cf_ids.json'))
ACC, PROJECT = IDS['account'], 'teroir-site'
VERCEL_PROJECT = 'prj_OHxdyV2puoTqfbKUmwfIenIBdu41'
HOSTS = ['wyattworldwide.com', 'www.teroir.com', 'teroir.com', 'www.wyattworldwide.com']   # canary first, busiest last
HOOK_EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.expired']

now = lambda: time.strftime('%FT%TZ', time.gmtime())
vault = lambda path, field: subprocess.run(['bao', 'kv', 'get', '-mount=secret', f'-field={field}', path], capture_output=True, text=True).stdout.strip()
def state(**kw):
    s = json.load(open(STATE)) if os.path.exists(STATE) else {}
    if kw:
        s.update(kw); json.dump(s, open(STATE, 'w'), indent=1)
    return s
def write600(path, text):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, text.encode()); os.close(fd); os.chmod(path, 0o600)
def http(method, url, headers=None, body=None, form=None):
    data = json.dumps(body).encode() if body is not None else urllib.parse.urlencode(form, doseq=True).encode() if form else None
    h = dict(headers or {})
    if body is not None: h['Content-Type'] = 'application/json'
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, method=method, data=data, headers=h), timeout=60); return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
def stripe(method, path, form=None):
    c, b = http(method, 'https://api.stripe.com/v1/' + path, {'Authorization': 'Bearer ' + vault('org/teroir-finance/stripe', 'key')}, form=form)
    j = json.loads(b)
    if c != 200: raise SystemExit(f'FAILED stripe {method} {path}: {c} {j.get("error", {}).get("message", "")[:200]}')
    return j
def vercel(method, path, body=None):
    c, b = http(method, 'https://api.vercel.com' + path, {'Authorization': 'Bearer ' + vault('org/teroir/vercel', 'token')}, body=body)
    j = json.loads(b or b'{}')
    if c >= 300: raise SystemExit(f'FAILED vercel {method} {path}: {c} {json.dumps(j.get("error"))[:200]}')
    return j
def pages_secret(name, value):
    r = D.cf('PATCH', f'accounts/{ACC}/pages/projects/{PROJECT}', {'deployment_configs': {'production': {'env_vars': {name: {'type': 'secret_text', 'value': value}}}}})
    assert name in r['deployment_configs']['production']['env_vars'], f'{name} not set on Pages'
    print(f'pages production secret {name}: set')
def pages_deploy():
    """Redeploy the already built production bundle (.work/dist) so new secrets take effect; then smoke pages.dev."""
    ref = open(HERE + '/.work/build/build-ref').read().strip()
    env = {**os.environ, 'CLOUDFLARE_API_TOKEN': vault('org/teroir/cloudflare-deploy', 'token'), 'CLOUDFLARE_ACCOUNT_ID': ACC,
           'XDG_CONFIG_HOME': CFP + '/.wcfg', 'WRANGLER_SEND_METRICS': 'false'}
    r = subprocess.run([CFP + '/tools/node_modules/.bin/wrangler', 'pages', 'deploy', '.work/dist', '--project-name', PROJECT, '--branch', 'main',
                        '--commit-hash', ref, '--commit-dirty=true'], cwd=HERE, env=env, capture_output=True, text=True)
    if r.returncode: raise SystemExit('FAILED pages deploy: ' + (r.stdout + r.stderr)[-400:])
    print('pages production redeployed', ref[:7], [l.strip() for l in r.stdout.splitlines() if 'Deployment complete' in l])
    time.sleep(15)
    if subprocess.run([sys.executable, '-I', HERE + '/smoke.py', 'https://teroir-site.pages.dev'], capture_output=True).returncode: raise SystemExit('FAILED smoke on pages.dev after the redeploy')
    print('smoke on pages.dev: pass')

def edge_ip(host):
    """The address public DNS gives NOW (asked over HTTPS at 1.1.1.1, so this server's resolver cache does not matter)."""
    c, b = http('GET', f'https://1.1.1.1/dns-query?name={host}&type=A', {'Accept': 'application/dns-json'})
    a = [x['data'] for x in json.loads(b).get('Answer', []) if x['type'] == 1]
    return a[0] if a else None
def fetch(host, path, ip=None, ua='teroir-cutover/1', extra=()):
    """One GET without following redirects -> (status, location, server header, body sha). Pinned to ip when given."""
    cmd = ['curl', '-s', '-m', '20', '-o', '-', '-D', '/dev/stderr', '-A', ua] + list(extra) + (['--resolve', f'{host}:443:{ip}'] if ip else []) + [f'https://{host}{path}']
    r = subprocess.run(cmd, capture_output=True)
    head = r.stderr.decode(errors='replace').lower()
    line = lambda k: next((l.split(':', 1)[1].strip() for l in head.splitlines() if l.startswith(k + ':')), '')
    status = int(head.split()[1]) if head.startswith('http/') else 0
    return status, line('location'), line('server'), hashlib.sha256(r.stdout).hexdigest()[:12]

def url_list():
    """Every public URL of the build (same list as parity.py) as (host, path)."""
    dist, out = HERE + '/.work/dist', []
    for root, _, files in os.walk(dist):
        for f in files:
            rel = '/' + os.path.relpath(os.path.join(root, f), dist)
            if rel == '/_worker.js': continue
            if rel.endswith('.html'):
                rel = rel[:-5]
                if rel.endswith('/index'): rel = rel[:-5]
            out.append(rel)
    checks = [('teroir.com', p) for p in out if not p.startswith('/ww/') and p != '/ww'] + [('www.wyattworldwide.com', p[3:] or '/') for p in out if p.startswith('/ww/')]
    for r in json.load(open(HERE + '/.work/build/vercel.json'))['redirects']:
        src = r['source'].replace(':path*', 'x/y').replace(':path', 'x')
        for h in [x['value'] for x in r.get('has', []) if x['type'] == 'host'] or ['teroir.com']: checks.append((h, src))
    checks += [('teroir.com', p) for p in ('/plan', '/learn', '/nope-404', '/api/nope', '/vision', '/robots.txt', '/sitemap.xml')]
    checks += [('www.wyattworldwide.com', p) for p in ('/', '/free', '/blog', '/nope-404')] + [('www.teroir.com', '/'), ('wyattworldwide.com', '/')]
    return sorted(set(checks))

def cmd_snapshot(which):
    ips = {h: edge_ip(h) for h in HOSTS}
    snap = {f'{h}{p}': list(fetch(h, p, ips[h])) for h, p in url_list()}
    servers = sorted({v[2] for v in snap.values()})
    json.dump(snap, open(f'{CFP}/snapshot_{which}.json', 'w'))
    print(f'snapshot {which}: {len(snap)} URLs, served by {servers}, statuses {sorted({v[0] for v in snap.values()})}')
    if which == 'after':
        before = json.load(open(f'{CFP}/snapshot_before.json'))
        bad = [(k, before[k], snap.get(k)) for k in before if not snap.get(k) or before[k][0] != snap[k][0] or before[k][1] != snap[k][1] or (before[k][0] == 200 and before[k][3] != snap[k][3])]
        for k, a, b in bad[:20]: print(f'DIFF {k}: before {a} | after {b}')
        print(f'COMPARE: {len(before)} URLs, {len(bad)} differ; all served by cloudflare: {servers == ["cloudflare"]}')
        sys.exit(1 if bad or servers != ['cloudflare'] else 0)

def cmd_ttl60():
    s, zids = D.load_save()
    for name, zone in D.WEB.items():
        cur = D.current(zids[zone], name)
        assert not cur['proxied'], f'{name} is already proxied'
        want = {k: cur.get(k) for k in D.KEEP}; want['ttl'] = 60; want['tags'] = want['tags'] or []
        print(f'ttl60 {name}: {D.show(cur)} -> {D.show(D.put(zids[zone], cur["id"], want))}')
    state(ttl60_at=now())

def cmd_secret_set():
    sec = secrets.token_urlsafe(48)
    write600(EXPORT_FILE, sec)
    r = vercel('POST', f'/v10/projects/{VERCEL_PROJECT}/env?upsert=true', {'key': 'EXPORT_SECRET', 'value': sec, 'type': 'sensitive', 'target': ['production']})
    eid = (r.get('created') or r).get('id')
    state(export_env_id=eid, export_secret_set_at=now())
    print('EXPORT_SECRET: file mode', oct(os.stat(EXPORT_FILE).st_mode & 0o777), '| Vercel env id', eid, '| takes effect on the NEXT Vercel deploy (the #144 merge)')

def cmd_store():
    assert not (time.gmtime().tm_wday == 2 and 12 <= time.gmtime().tm_hour < 16), 'inside the Wed send window, refusing'
    out = CFP + '/store_export.json'
    r = subprocess.run(['curl', '-s', '-m', '120', '-o', out, '-w', '%{http_code}', '-X', 'POST', '-H', '@-', 'https://teroir.com/api/waitlist?list=export'],
                       input='Authorization: Bearer ' + open(EXPORT_FILE).read().strip(), capture_output=True, text=True, preexec_fn=lambda: os.umask(0o077))
    os.chmod(out, 0o600)
    code = r.stdout.strip()
    print(f'export HTTP {code}, file mode {oct(os.stat(out).st_mode & 0o777)}, bytes {os.path.getsize(out)}')
    if code != '200':
        subprocess.run(['shred', '-u', out]); raise SystemExit('export failed (not live yet, or already used); dump shredded; D1 untouched')
    d = json.load(open(out)); print('export count', d['count'], 'by type', d['by_type'], 'taken at', d.get('at'))
    state(export_at=d.get('at'), export_count=d['count'])
    r = subprocess.run([sys.executable, HERE + '/d1_import.py', out, '--truncate'])
    if r.returncode: raise SystemExit(f'IMPORT/PROOF FAILED. The dump is kept at {out} (mode 600) for one retry: python3 cloudflare/d1_import.py {out} --truncate ; then shred -u it')
    subprocess.run(['shred', '-u', out], check=True)
    print('DUMP GONE:', not os.path.exists(out)); state(store_imported_at=now())

def cmd_secret_del():
    eid = state().get('export_env_id')
    if eid: vercel('DELETE', f'/v9/projects/{VERCEL_PROJECT}/env/{eid}'); print('Vercel EXPORT_SECRET deleted')
    left = [e['key'] for e in vercel('GET', f'/v9/projects/{VERCEL_PROJECT}/env').get('envs', []) if e['key'] == 'EXPORT_SECRET']
    old = open(EXPORT_FILE).read().strip() if os.path.exists(EXPORT_FILE) else ''
    if old:
        for host in ('teroir.com', 'teroir.vercel.app'):
            print(f'export route with the old secret on {host}: http', http('POST', f'https://{host}/api/waitlist?list=export', {'Authorization': 'Bearer ' + old, 'User-Agent': 'teroir-cutover/1'})[0], '(want 404, or 400 once the route is removed)')
        subprocess.run(['shred', '-u', EXPORT_FILE], check=True)
    print('EXPORT_SECRET left in Vercel:', left, '| file gone:', not os.path.exists(EXPORT_FILE)); state(export_secret_deleted_at=now())

def cmd_domains_add():
    have = {d['name']: d['status'] for d in D.cf('GET', f'accounts/{ACC}/pages/projects/{PROJECT}/domains')}
    for h in HOSTS:
        if h not in have: have[h] = D.cf('POST', f'accounts/{ACC}/pages/projects/{PROJECT}/domains', {'name': h})['status']
    print('pages custom domains:', have); state(domains_added_at=now())

def cmd_switch(host):
    s, zids = D.load_save()
    assert host in D.WEB
    names = [d['name'] for d in D.cf('GET', f'accounts/{ACC}/pages/projects/{PROJECT}/domains')]
    assert host in names, 'run domains-add first'
    t0 = time.time(); D.to_pages(zids[D.WEB[host]], host)
    time.sleep(2)
    D.cf('PATCH', f'accounts/{ACC}/pages/projects/{PROJECT}/domains/{host}')     # ONE re-check (rehearsed 12-04: serves in ~7 s; repeated re-checks leave an error status)
    ok_since, last = None, None
    while time.time() - t0 < 120:
        ip = edge_ip(host)
        st, loc, server, _ = fetch(host, '/robots.txt', ip) if ip else (0, '', '', '')
        good = server == 'cloudflare' and st in (200, 301, 308)
        if (st, server) != last: print(f'  t+{round(time.time() - t0)}s {host}: http {st} server {server or "-"} ip {ip}'); last = (st, server)
        if good and ok_since is None: ok_since = time.time()
        if not good: ok_since = None
        if ok_since and time.time() - ok_since >= 12: break
        time.sleep(2)
    else:
        raise SystemExit(f'FAILED: {host} is not serving from Cloudflare after 120 s. ROLL BACK: python3 -I cloudflare/cutover_dns.py rollback {host}')
    d = D.cf('GET', f'accounts/{ACC}/pages/projects/{PROJECT}/domains/{host}')
    print(f'switched {host}: serving from Cloudflare, steady 12 s, {round(time.time() - t0)} s after the DNS change | pages domain {d["status"]}')
    sw = state().get('switched', {}); sw[host] = now(); state(switched=sw)

def cmd_stripe():
    eps = stripe('GET', 'webhook_endpoints?limit=100')['data']
    old = [e for e in eps if e['status'] == 'enabled' and e['url'].endswith('/api/stripe-webhook') and (e.get('metadata') or {}).get('purpose') != 'cloudflare-cutover']
    assert len(old) == 1, f'expected exactly one enabled live endpoint, found {[(e["id"][-6:], e["url"]) for e in old]}'
    old = old[0]; assert sorted(old['enabled_events']) == sorted(HOOK_EVENTS), 'the old endpoint has different events: ' + str(old['enabled_events'])
    new = stripe('POST', 'webhook_endpoints', {'url': old['url'], 'description': 'teroir-site on Cloudflare Pages (cutover 2026-12-04)', 'metadata[purpose]': 'cloudflare-cutover', 'enabled_events[]': HOOK_EVENTS})
    assert new['livemode'] and new.get('secret')
    state(stripe_old=old['id'], stripe_new=new['id'], stripe_new_at=now(), stripe_window_from=state().get('switched', {}).get('www.wyattworldwide.com'))
    print('new live endpoint', new['id'][-6:], new['url'])
    pages_secret('STRIPE_WEBHOOK_SECRET', new['secret'])
    pages_deploy()
    c, _ = http('POST', old['url'], {'User-Agent': 'teroir-cutover/1', 'stripe-signature': 't=1,v1=bad'}, body={})
    print('junk post to the webhook on the real host: http', c, '(want 400; the handler re-reads real events from Stripe, so a wrong signature can never fulfil twice or lose a sale)')
    off = stripe('POST', 'webhook_endpoints/' + old['id'], {'disabled': 'true'})
    print('old endpoint', old['id'][-6:], off['status']); state(stripe_old_disabled_at=now())
    frm = state().get('stripe_window_from')
    if frm:
        t = int(time.mktime(time.strptime(frm, '%Y-%m-%dT%H:%M:%SZ')) - time.timezone)
        ev = stripe('GET', f'events?type=checkout.session.completed&created[gte]={t - 120}&limit=100')['data']
        print(f'checkout.session.completed events since the switch (hand to ops if any): {len(ev)}', [(e['id'][-6:], e['pending_webhooks']) for e in ev])

def cmd_cron():
    old = open(CRON_FILE).read()
    write600(CFP + '/cron_secret.before', old)
    new = secrets.token_hex(32)
    pages_secret('CRON_SECRET', new)
    pages_deploy()
    write600(CRON_FILE, new + '\n'); state(cron_rotated_at=now())
    r = subprocess.run([S95 + '/nurture_tick.sh'], capture_output=True, text=True)
    print('nurture tick:', r.stdout.strip()[-160:])
    ok = ' http=200' in r.stdout and '"ok":true' in r.stdout
    c, _ = http('GET', 'https://www.wyattworldwide.com/api/nurture', {'Authorization': 'Bearer ' + old.strip(), 'User-Agent': 'curl/8.5.0'})
    print('NURTURE', 'PASS (http=200 ok:true)' if ok else 'FAIL', '| old secret now gets http', c, '(want 401)')
    sys.exit(0 if ok else 1)

def cmd_rollback():
    """Everything back to Vercel. DNS first (that is what visitors feel), then Stripe, then the cron secret."""
    s, zids = D.load_save(); web = D.saved_web(s)
    for h in D.WEB: D.restore(zids[D.WEB[h]], h, web[h])
    st = state()
    if st.get('stripe_new'):
        print('old stripe endpoint:', stripe('POST', 'webhook_endpoints/' + st['stripe_old'], {'disabled': 'false'})['status'], '| new:', stripe('POST', 'webhook_endpoints/' + st['stripe_new'], {'disabled': 'true'})['status'])
    if os.path.exists(CFP + '/cron_secret.before') and st.get('cron_rotated_at'):
        write600(CRON_FILE, open(CFP + '/cron_secret.before').read()); print('cron secret file restored (Vercel still holds the old one)')
    state(rolled_back_at=now())
    D.verify(s, zids)
    print('ROLLED BACK. Old resolvers may hold the Cloudflare address for up to 5 min; Pages keeps serving them meanwhile.',
          'Store rows written on Cloudflare since the switch are NOT in the old store: list them from D1 by time and hand them to ops.')

if __name__ == '__main__':
    a = sys.argv[1:] or ['help']
    cmds = {'ttl60': cmd_ttl60, 'secret-set': cmd_secret_set, 'store': cmd_store, 'secret-del': cmd_secret_del, 'domains-add': cmd_domains_add,
            'stripe': cmd_stripe, 'cron': cmd_cron, 'rollback': cmd_rollback}
    if a[0] == 'snapshot' and len(a) == 2 and a[1] in ('before', 'after'): cmd_snapshot(a[1])
    elif a[0] == 'switch' and len(a) == 2: cmd_switch(a[1])
    elif a[0] in cmds and len(a) == 1: cmds[a[0]]()
    else: raise SystemExit(__doc__)
