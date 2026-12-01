// A Redis-subset over Cloudflare D1, answering the Upstash REST "/pipeline" shape: [[cmd, ...args], ...] -> [{result}|{error}].
// Only the commands teroir-site uses. Tables (filled by d1_import.py): ke(k,t,exp) one row per key with its type and expiry
// (epoch ms or NULL); kv(k,v) strings; hs(k,f,v) hashes; zs(k,m,s) sorted sets. Expired keys are purged when touched.
// Commands in one pipeline run in order (like Redis); each is a few small queries.

const num = v => (v === null || v === undefined ? 0 : Number(v));
const intOrErr = v => { if (v === null || v === undefined) return 0; if (!/^-?\d+$/.test(String(v))) throw new Error('ERR value is not an integer or out of range'); return parseInt(v, 10); };
const bound = (x, low) => {
  const s = String(x);
  if (s === '-inf') return [-Infinity, false];
  if (s === '+inf' || s === 'inf') return [Infinity, false];
  if (s.startsWith('(')) return [Number(s.slice(1)), true];
  return [Number(s), false];
};
const fmtScore = s => (Number.isInteger(s) ? String(s) : String(s));

export function makeRedis(db) {
  const now = () => Date.now();
  const one = (sql, ...p) => db.prepare(sql).bind(...p).first();
  const all = async (sql, ...p) => (await db.prepare(sql).bind(...p).all()).results || [];
  const run = (sql, ...p) => db.prepare(sql).bind(...p).run();

  async function purge(k) {
    await db.batch(['kv', 'hs', 'zs', 'ke'].map(t => db.prepare(`DELETE FROM ${t} WHERE k = ?`).bind(k)));
  }
  async function alive(k) {
    const row = await one('SELECT t, exp FROM ke WHERE k = ?', k);
    if (row && row.exp !== null && row.exp <= now()) { await purge(k); return null; }
    return row;
  }
  async function ensure(k, t) {
    const row = await alive(k);
    if (row && row.t !== t) throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value');
    if (!row) await run('INSERT INTO ke(k, t, exp) VALUES (?, ?, NULL)', k, t);
    return row;
  }
  async function dropIfEmpty(k, table) {
    const c = await one(`SELECT COUNT(*) AS n FROM ${table} WHERE k = ?`, k);
    if (!c || !c.n) await purge(k);
  }
  async function zsorted(k) {
    return all('SELECT m, s FROM zs WHERE k = ? ORDER BY s ASC, m ASC', k);
  }

  const C = {
    async GET(k) {
      const row = await alive(k);
      if (!row) return null;
      if (row.t !== 'string') throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value');
      const r = await one('SELECT v FROM kv WHERE k = ?', k);
      return r ? r.v : null;
    },
    async SET(k, v, ...opts) {
      const up = opts.map(o => String(o).toUpperCase());
      let exp = null;
      for (let i = 0; i < up.length; i++) {
        if (up[i] === 'EX') exp = now() + num(opts[i + 1]) * 1000;
        if (up[i] === 'PX') exp = now() + num(opts[i + 1]);
      }
      const row = await alive(k);
      if (up.includes('NX') && row) return null;
      if (up.includes('XX') && !row) return null;
      await purge(k);
      await db.batch([
        db.prepare('INSERT INTO kv(k, v) VALUES (?, ?)').bind(k, String(v)),
        db.prepare('INSERT INTO ke(k, t, exp) VALUES (?, ?, ?)').bind(k, 'string', exp),
      ]);
      return 'OK';
    },
    async INCRBY(k, by) {
      const cur = intOrErr(await C.GET(k));
      const next = cur + intOrErr(by);
      const row = await alive(k);
      if (!row) await run('INSERT INTO ke(k, t, exp) VALUES (?, ?, NULL)', k, 'string');
      await run('INSERT INTO kv(k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, String(next));
      return next;
    },
    INCR: k => C.INCRBY(k, 1),
    DECR: k => C.INCRBY(k, -1),
    DECRBY: (k, by) => C.INCRBY(k, -intOrErr(by)),
    async EXPIRE(k, secs, flag) {
      const row = await alive(k);
      if (!row) return 0;
      const f = String(flag || '').toUpperCase();
      if (f === 'NX' && row.exp !== null) return 0;
      if (f === 'XX' && row.exp === null) return 0;
      await run('UPDATE ke SET exp = ? WHERE k = ?', now() + num(secs) * 1000, k);
      return 1;
    },
    async PTTL(k) {
      const row = await alive(k);
      if (!row) return -2;
      return row.exp === null ? -1 : Math.max(0, row.exp - now());
    },
    async DEL(...ks) {
      let n = 0;
      for (const k of ks) if (await alive(k)) { await purge(k); n++; }
      return n;
    },
    async EXISTS(...ks) {
      let n = 0;
      for (const k of ks) if (await alive(k)) n++;
      return n;
    },
    async HSET(k, ...fv) {
      if (!fv.length || fv.length % 2) throw new Error('ERR wrong number of arguments for HSET');
      await ensure(k, 'hash');
      let added = 0;
      for (let i = 0; i < fv.length; i += 2) {
        const had = await one('SELECT 1 AS x FROM hs WHERE k = ? AND f = ?', k, String(fv[i]));
        if (!had) added++;
        await run('INSERT INTO hs(k, f, v) VALUES (?, ?, ?) ON CONFLICT(k, f) DO UPDATE SET v = excluded.v', k, String(fv[i]), String(fv[i + 1]));
      }
      return added;
    },
    async HSETNX(k, f, v) {
      await ensure(k, 'hash');
      const had = await one('SELECT 1 AS x FROM hs WHERE k = ? AND f = ?', k, String(f));
      if (had) return 0;
      await run('INSERT INTO hs(k, f, v) VALUES (?, ?, ?)', k, String(f), String(v));
      return 1;
    },
    async HGET(k, f) {
      const row = await alive(k);
      if (!row) return null;
      const r = await one('SELECT v FROM hs WHERE k = ? AND f = ?', k, String(f));
      return r ? r.v : null;
    },
    async HGETALL(k) {
      const row = await alive(k);
      if (!row) return [];
      return (await all('SELECT f, v FROM hs WHERE k = ?', k)).flatMap(r => [r.f, r.v]);
    },
    async HINCRBY(k, f, by) {
      await ensure(k, 'hash');
      const r = await one('SELECT v FROM hs WHERE k = ? AND f = ?', k, String(f));
      const next = intOrErr(r ? r.v : 0) + intOrErr(by);
      await run('INSERT INTO hs(k, f, v) VALUES (?, ?, ?) ON CONFLICT(k, f) DO UPDATE SET v = excluded.v', k, String(f), String(next));
      return next;
    },
    async HDEL(k, ...fs) {
      if (!(await alive(k))) return 0;
      let n = 0;
      for (const f of fs) n += (await run('DELETE FROM hs WHERE k = ? AND f = ?', k, String(f))).meta.changes || 0;
      await dropIfEmpty(k, 'hs');
      return n;
    },
    async ZADD(k, ...args) {
      const flags = [];
      while (args.length && ['NX', 'XX', 'GT', 'LT', 'CH'].includes(String(args[0]).toUpperCase())) flags.push(String(args.shift()).toUpperCase());
      if (!args.length || args.length % 2) throw new Error('ERR syntax error');
      await ensure(k, 'zset');
      let added = 0;
      for (let i = 0; i < args.length; i += 2) {
        const s = Number(args[i]), m = String(args[i + 1]);
        const had = await one('SELECT s FROM zs WHERE k = ? AND m = ?', k, m);
        if (had && flags.includes('NX')) continue;
        if (!had && flags.includes('XX')) continue;
        if (!had) added++;
        await run('INSERT INTO zs(k, m, s) VALUES (?, ?, ?) ON CONFLICT(k, m) DO UPDATE SET s = excluded.s', k, m, s);
      }
      await dropIfEmpty(k, 'zs');
      return added;
    },
    async ZCARD(k) {
      if (!(await alive(k))) return 0;
      return num((await one('SELECT COUNT(*) AS n FROM zs WHERE k = ?', k)).n);
    },
    async ZRANK(k, m) {
      if (!(await alive(k))) return null;
      const i = (await zsorted(k)).findIndex(r => r.m === String(m));
      return i < 0 ? null : i;
    },
    async ZRANGE(k, start, stop, ...opts) {
      if (!(await alive(k))) return [];
      const rows = await zsorted(k);
      const n = rows.length;
      let a = parseInt(start, 10), b = parseInt(stop, 10);
      if (a < 0) a = Math.max(0, n + a);
      if (b < 0) b = n + b;
      b = Math.min(b, n - 1);
      if (a > b || a >= n) return [];
      const pick = rows.slice(a, b + 1);
      return opts.map(o => String(o).toUpperCase()).includes('WITHSCORES') ? pick.flatMap(r => [r.m, fmtScore(r.s)]) : pick.map(r => r.m);
    },
    async ZRANGEBYSCORE(k, min, max, ...opts) {
      if (!(await alive(k))) return [];
      const [lo, loX] = bound(min), [hi, hiX] = bound(max);
      let rows = (await zsorted(k)).filter(r => (loX ? r.s > lo : r.s >= lo) && (hiX ? r.s < hi : r.s <= hi));
      const up = opts.map(o => String(o).toUpperCase());
      const li = up.indexOf('LIMIT');
      if (li >= 0) { const off = parseInt(opts[li + 1], 10), cnt = parseInt(opts[li + 2], 10); rows = rows.slice(off, cnt < 0 ? undefined : off + cnt); }
      return up.includes('WITHSCORES') ? rows.flatMap(r => [r.m, fmtScore(r.s)]) : rows.map(r => r.m);
    },
    async ZREMRANGEBYSCORE(k, min, max) {
      if (!(await alive(k))) return 0;
      const [lo, loX] = bound(min), [hi, hiX] = bound(max);
      const gone = (await zsorted(k)).filter(r => (loX ? r.s > lo : r.s >= lo) && (hiX ? r.s < hi : r.s <= hi));
      for (const r of gone) await run('DELETE FROM zs WHERE k = ? AND m = ?', k, r.m);
      await dropIfEmpty(k, 'zs');
      return gone.length;
    },
    async ZREM(k, ...ms) {
      if (!(await alive(k))) return 0;
      let n = 0;
      for (const m of ms) n += (await run('DELETE FROM zs WHERE k = ? AND m = ?', k, String(m))).meta.changes || 0;
      await dropIfEmpty(k, 'zs');
      return n;
    },
  };

  return async function pipeline(cmds) {
    const out = [];
    for (const c of cmds) {
      const [name, ...args] = c;
      const fn = C[String(name).toUpperCase()];
      if (!fn) { out.push({ error: `ERR unknown command '${name}'` }); continue; }
      try { out.push({ result: await fn(...args) }); }
      catch (e) { out.push({ error: String(e.message || e) }); }
    }
    return out;
  };
}
