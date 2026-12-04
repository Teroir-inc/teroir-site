"""Cutover DNS tool: switch the four web records to Cloudflare Pages, or put them back exactly as saved (rollback).
  python3 -I cloudflare/cutover_dns.py plan                     show saved vs current vs target for the web records
  python3 -I cloudflare/cutover_dns.py switch <host> [...]      point the named web records at Pages (proxied CNAME)
  python3 -I cloudflare/cutover_dns.py rollback [<host> ...]    restore the web records from the save (default: all four)
  python3 -I cloudflare/cutover_dns.py verify                   every NON-web record must equal the save, field for field
  python3 -I cloudflare/cutover_dns.py selftest                 full switch + rollback on a throwaway record in each zone
The save (runbook P4) is site-95/cfport/dns_before.json. It touches ONLY the records named in WEB (and, in selftest,
records it creates and deletes itself). Never TXT, MX or anything else. Token: org/teroir/cloudflare-site (never printed)."""
import json, subprocess, sys, time, urllib.request, urllib.error

SAVE = '/root/.local/share/site-95/cfport/dns_before.json'
TARGET = 'teroir-site.pages.dev'
WEB = {'teroir.com': 'teroir.com', 'www.teroir.com': 'teroir.com',
       'wyattworldwide.com': 'wyattworldwide.com', 'www.wyattworldwide.com': 'wyattworldwide.com'}   # record name -> zone
KEEP = ('type', 'name', 'content', 'proxied', 'ttl', 'comment', 'tags')   # what defines a record when restoring

_tok = None
def cf(method, path, body=None):
    global _tok
    if _tok is None:
        _tok = subprocess.run(['bao', 'kv', 'get', '-mount=secret', '-field=token', 'org/teroir/cloudflare-site'], capture_output=True, text=True).stdout.strip()
        assert _tok, 'no Cloudflare token (vault sealed?)'
    req = urllib.request.Request('https://api.cloudflare.com/client/v4/' + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': 'Bearer ' + _tok, 'Content-Type': 'application/json'})
    try:
        r = json.load(urllib.request.urlopen(req, timeout=30))
    except urllib.error.HTTPError as e:
        raise SystemExit(f'FAILED {method} {path}: http {e.code} {e.read().decode()[:400]}')
    if not r.get('success'): raise SystemExit(f'FAILED {method} {path}: {json.dumps(r.get("errors"))[:400]}')
    return r['result']

def load_save():
    s = json.load(open(SAVE))
    return s, {z: v['zone_id'] for z, v in s['zones'].items()}

def current(zid, name):
    r = [x for x in cf('GET', f'zones/{zid}/dns_records?name={name}&per_page=50') if x['type'] in ('A', 'AAAA', 'CNAME')]
    assert len(r) == 1, f'{name}: expected exactly one web record, found {len(r)}: {[(x["type"], x["content"]) for x in r]}'
    return r[0]

def show(x): return f"{x['type']} {x['content']} {'proxied' if x.get('proxied') else 'dns-only'} ttl {x['ttl']}"

def put(zid, rec_id, want):
    """Overwrite one record in place (the type may change, e.g. A -> CNAME). Reads it back and checks every kept field."""
    cf('PUT', f'zones/{zid}/dns_records/{rec_id}', want)
    got = cf('GET', f'zones/{zid}/dns_records/{rec_id}')
    bad = [k for k in want if got.get(k) != want[k]]
    if bad: raise SystemExit(f'FAILED read-back {want["name"]}: {bad} differ: {[(got.get(k), want[k]) for k in bad]}')
    return got

def to_pages(zid, name):
    cur = current(zid, name)
    want = {'type': 'CNAME', 'name': name, 'content': TARGET, 'proxied': True, 'ttl': 1, 'comment': cur.get('comment'), 'tags': cur.get('tags') or []}
    print(f'switch   {name}: {show(cur)}  ->  {show(put(zid, cur["id"], want))}')

def restore(zid, name, saved):
    cur = current(zid, name)
    want = {k: saved.get(k) for k in KEEP}; want['tags'] = want['tags'] or []
    print(f'rollback {name}: {show(cur)}  ->  {show(put(zid, cur["id"], want))}')

def saved_web(s):
    out = {}
    for name, zone in WEB.items():
        r = [x for x in s['zones'][zone]['records'] if x['name'] == name and x['type'] in ('A', 'AAAA', 'CNAME')]
        assert len(r) == 1, f'save has {len(r)} web records for {name}'
        out[name] = r[0]
    return out

def verify(s, zids):
    """Every record that is not one of the four web records must be identical to the save (all fields, incl. modified_on)."""
    bad = 0
    for zone, zid in zids.items():
        now = {x['id']: x for x in cf('GET', f'zones/{zid}/dns_records?per_page=500')}
        was = {x['id']: x for x in s['zones'][zone]['records']}
        web_ids = {x['id'] for x in was.values() if x['name'] in WEB and x['type'] in ('A', 'AAAA', 'CNAME')}
        for i in sorted(set(now) | set(was)):
            if i in web_ids: continue
            if i not in now: bad += 1; print(f'MISSING  {zone}: {was[i]["type"]} {was[i]["name"]}')
            elif i not in was: bad += 1; print(f'NEW      {zone}: {now[i]["type"]} {now[i]["name"]}')
            elif now[i] != was[i]: bad += 1; print(f'CHANGED  {zone}: {was[i]["type"]} {was[i]["name"]}: {[k for k in was[i] if was[i][k] != now[i].get(k)]}')
        print(f'verify {zone}: {len(was) - len(web_ids)} non-web records checked, web records now: ' + '; '.join(f"{x['name']} {show(x)}" for x in now.values() if x['id'] in web_ids))
    print('VERIFY', 'PASS: every non-web record is identical to the save' if not bad else f'FAIL: {bad} record(s) differ')
    return bad == 0

def selftest(s, zids):
    """The same to_pages() and restore() code on a throwaway record in each zone: one apex-shaped (A), one www-shaped (CNAME)."""
    ok = True
    for n, (zone, shape) in enumerate((('wyattworldwide.com', {'type': 'A', 'content': '192.0.2.1', 'ttl': 1, 'comment': 'cutover selftest, safe to delete'}),
                                       ('teroir.com', {'type': 'CNAME', 'content': 'cname.vercel-dns.com', 'ttl': 1, 'comment': 'cutover selftest, safe to delete'}),
                                       ('teroir.com', {'type': 'A', 'content': '192.0.2.1', 'ttl': 600}))):    # no comment, fixed TTL: the shape of the real records
        zid, name = zids[zone], f'cutover-selftest-{int(time.time())}-{n}.{zone}'
        rec = cf('POST', f'zones/{zid}/dns_records', {**shape, 'name': name, 'proxied': False})
        try:
            before = cf('GET', f'zones/{zid}/dns_records/{rec["id"]}')
            to_pages(zid, name)
            mid = current(zid, name)
            assert (mid['type'], mid['content'], mid['proxied']) == ('CNAME', TARGET, True), 'switch did not take'
            restore(zid, name, before)
            after = current(zid, name)
            same = all(after.get(k) == before.get(k) for k in KEEP) and after['id'] == before['id']
            print(f'selftest {zone} ({shape["type"]}-shaped): switch ok, rollback {"IDENTICAL to the snapshot" if same else "DIFFERS"}')
            ok = ok and same
        finally:
            cf('DELETE', f'zones/{zid}/dns_records/{rec["id"]}')
            gone = not cf('GET', f'zones/{zid}/dns_records?name={name}')
            print(f'selftest {zone}: throwaway record deleted: {gone}'); ok = ok and gone
    print('SELFTEST', 'PASS' if ok else 'FAIL')
    return ok

if __name__ == '__main__':
    mode, hosts = (sys.argv[1] if len(sys.argv) > 1 else 'plan'), sys.argv[2:]
    s, zids = load_save()
    web = saved_web(s)
    for h in hosts: assert h in WEB, f'{h} is not one of the four web records'
    if mode == 'plan':
        print('save taken', s['saved_at'])
        for name, zone in WEB.items():
            print(f'{name}: saved {show(web[name])} | now {show(current(zids[zone], name))} | target CNAME {TARGET} proxied')
    elif mode == 'switch':
        assert hosts, 'name the records to switch'
        for h in hosts: to_pages(zids[WEB[h]], h)
    elif mode == 'rollback':
        for h in hosts or list(WEB): restore(zids[WEB[h]], h, web[h])
    elif mode == 'verify':
        sys.exit(0 if verify(s, zids) else 1)
    elif mode == 'selftest':
        sys.exit(0 if selftest(s, zids) else 1)
    else:
        raise SystemExit(__doc__)
