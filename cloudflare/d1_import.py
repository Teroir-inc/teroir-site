"""Load the one-time Upstash export into D1 teroir-site-db and prove it by key count and per-type counts.
Usage: python3 d1_import.py <export.json> [--truncate]   (the export file is mode 600; delete it after the proof)
Schema (Redis-subset shim tables; the Pages Functions port reads and writes these):
  kv(k TEXT PRIMARY KEY, v TEXT, exp INTEGER)              strings, exp = epoch ms or NULL
  hs(k TEXT, f TEXT, v TEXT, PRIMARY KEY(k,f))              hashes
  zs(k TEXT, m TEXT, s REAL, PRIMARY KEY(k,m))              sorted sets
  ke(k TEXT PRIMARY KEY, t TEXT, exp INTEGER)               every key's type and expiry (hash/zset expiry lives here)
Values never printed. Token from the vault (cloudflare-site), never printed."""
import json, os, stat, subprocess, sys, time, urllib.request

IDS = json.load(open('/root/.local/share/site-95/cf_ids.json'))
TOKEN = subprocess.run(['bao', 'kv', 'get', '-mount=secret', '-field=token', 'org/teroir/cloudflare-site'],
                       capture_output=True, text=True).stdout.strip()
URL = f"https://api.cloudflare.com/client/v4/accounts/{IDS['account']}/d1/database/{IDS['d1_teroir_site_db']}/query"

SCHEMA = [
    'CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT, exp INTEGER)',
    'CREATE TABLE IF NOT EXISTS hs(k TEXT, f TEXT, v TEXT, PRIMARY KEY(k, f))',
    'CREATE TABLE IF NOT EXISTS zs(k TEXT, m TEXT, s REAL, PRIMARY KEY(k, m))',
    'CREATE INDEX IF NOT EXISTS zs_score ON zs(k, s)',
    'CREATE TABLE IF NOT EXISTS ke(k TEXT PRIMARY KEY, t TEXT, exp INTEGER)',
]

def q(sql, params=None):
    body = json.dumps({'sql': sql, 'params': params or []}).encode()
    req = urllib.request.Request(URL, data=body, method='POST',
                                 headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json'})
    r = json.load(urllib.request.urlopen(req))
    if not r.get('success'):
        raise SystemExit(f"D1 error: {r.get('errors')}")
    return r['result'][0]['results']

def main(path):
    mode = stat.S_IMODE(os.stat(path).st_mode)
    assert mode == 0o600, f'export file must be mode 600, is {oct(mode)}'
    dump = json.load(open(path))
    keys = dump['keys']
    assert dump['count'] == len(keys), 'export count mismatch'
    for s in SCHEMA:
        q(s)
    if '--truncate' in sys.argv:   # final copy at the cutover: the store tables must hold exactly the export (drops the 11-30 copy and pv: test keys; srcc is kept)
        for t in ('kv', 'hs', 'zs', 'ke'):
            q(f'DELETE FROM {t}')
        print('store tables truncated (kv, hs, zs, ke)')
    now = int(time.time() * 1000)
    skipped, gone = {}, 0
    for r in keys:
        k, t, ttl, v = r['key'], r['type'], r['ttl_ms'], r['value']
        exp = now + ttl if ttl and ttl > 0 else None
        if t == 'string':
            q('INSERT OR REPLACE INTO kv(k, v, exp) VALUES (?, ?, ?)', [k, v, exp])
        elif t == 'hash':
            for f, fv in v.items():
                q('INSERT OR REPLACE INTO hs(k, f, v) VALUES (?, ?, ?)', [k, f, fv])
        elif t == 'zset':
            for m, s in v.items():
                q('INSERT OR REPLACE INTO zs(k, m, s) VALUES (?, ?, ?)', [k, m, float(s)])
        elif t == 'none':     # the key expired between the export's scan and its read: it no longer exists, nothing to copy
            gone += 1
            continue
        else:
            skipped[t] = skipped.get(t, 0) + 1
            continue
        q('INSERT OR REPLACE INTO ke(k, t, exp) VALUES (?, ?, ?)', [k, t, exp])
    # proof: per-type key counts and member counts must match the export
    want = {}
    for r in keys:
        if r['type'] in ('string', 'hash', 'zset'):
            want[r['type']] = want.get(r['type'], 0) + 1
    got = {row['t']: row['n'] for row in q('SELECT t, COUNT(*) AS n FROM ke GROUP BY t')}
    want_hf = sum(len(r['value']) for r in keys if r['type'] == 'hash')
    want_zm = sum(len(r['value']) for r in keys if r['type'] == 'zset')
    got_hf = q('SELECT COUNT(*) AS n FROM hs')[0]['n']
    got_zm = q('SELECT COUNT(*) AS n FROM zs')[0]['n']
    print('export total', len(keys), 'by type', dump['by_type'], 'skipped (unsupported types)', skipped, '| expired during the export', gone)
    print('keys   want', want, 'got', got)
    print('hash fields want', want_hf, 'got', got_hf, '| zset members want', want_zm, 'got', got_zm)
    ok = want == got and want_hf == got_hf and want_zm == got_zm and not skipped
    print('PROOF', 'PASS' if ok else 'FAIL')
    sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main(sys.argv[1])
