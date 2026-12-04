// TEMPORARY (Cloudflare move, orchestrator ruling 11-30, option B): the FINAL one-time export of the whole Upstash store, taken
// right before the DNS switch so D1 gets every change since the first copy (11-30, #129/#130). Removed by the next PR the same day.
// Same code as #129 except the used-marker name (run 1's marker has not expired yet) and a NEW single-use secret.
//   POST /api/waitlist?list=export   Authorization: Bearer <EXPORT_SECRET>  (a single-use secret made for this export only)
// Returns every key under the ALLOW prefixes (production data only, never pv: preview keys) with its type, value and
// remaining TTL (ms; -1 = none) as JSON. Works ONCE: the first good call sets a used-marker, every later call is a 404.
// No caching. Nothing is logged except key counts. Any other method or a wrong/missing secret: 404, so the route looks absent.
const crypto = require('crypto');
const Q = require('./_queue');

const sha = v => crypto.createHash('sha256').update(String(v)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const ALLOW = ['fq:', 'wr:', 'bk:', 'yard:']; // founding list, share referrals, bookings, yard usage caps
const USED = 'export:used:2'; // run 2 (12-04, final copy at the cutover); run 1's marker 'export:used' is still set and expires by itself
const pairs = arr => { const o = {}; for (let i = 0; arr && i < arr.length; i += 2) o[arr[i]] = arr[i + 1]; return o; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.EXPORT_SECRET || '';
  const auth = String(req.headers.authorization || '');
  if (req.method !== 'POST' || secret.length < 32 || !auth.startsWith('Bearer ') || !same(auth.slice(7), secret)) {
    return res.status(404).end();
  }
  try {
    const [first] = await Q.pipe([['SET', USED, new Date().toISOString(), 'NX', 'EX', 7 * 86400]]);
    if (first !== 'OK') return res.status(404).end(); // already used once
    const keys = [];
    for (const prefix of ALLOW) {
      let cursor = '0';
      do {
        const [[next, batch]] = await Q.pipe([['SCAN', cursor, 'MATCH', prefix + '*', 'COUNT', 1000]]);
        cursor = String(next);
        keys.push(...batch.filter(k => ALLOW.some(a => k.startsWith(a))));
      } while (cursor !== '0' && keys.length < 200000);
    }
    const out = [];
    for (let i = 0; i < keys.length; i += 200) {
      const chunk = keys.slice(i, i + 200);
      const meta = await Q.pipe(chunk.flatMap(k => [['TYPE', k], ['PTTL', k]]));
      const reads = chunk.map((k, j) => {
        const t = meta[j * 2];
        return t === 'string' ? ['GET', k] : t === 'hash' ? ['HGETALL', k] : t === 'zset' ? ['ZRANGE', k, 0, -1, 'WITHSCORES']
          : t === 'set' ? ['SMEMBERS', k] : t === 'list' ? ['LRANGE', k, 0, -1] : ['EXISTS', k];
      });
      const vals = await Q.pipe(reads);
      chunk.forEach((k, j) => {
        const type = meta[j * 2], v = vals[j];
        out.push({ key: k, type, ttl_ms: Number(meta[j * 2 + 1]),
          value: type === 'hash' ? pairs(v) : type === 'zset' ? pairs(v) : v });
      });
    }
    const byType = out.reduce((a, r) => (a[r.type] = (a[r.type] || 0) + 1, a), {});
    console.log('export: keys', out.length, JSON.stringify(byType)); // counts only, never values
    return res.status(200).json({ ok: true, at: new Date().toISOString(), count: out.length, by_type: byType, keys: out });
  } catch (e) {
    console.error('export failed', e.code || 'error');
    try { await Q.pipe([['DEL', USED]]); } catch {} // a failed run may be retried once more
    return res.status(503).json({ ok: false });
  }
};
