import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { makeRedis } from './src/redis_d1.js';
// a D1-shaped wrapper over node:sqlite
const sql = new DatabaseSync(':memory:');
for (const s of ['CREATE TABLE kv(k TEXT PRIMARY KEY, v TEXT, exp INTEGER)','CREATE TABLE hs(k TEXT, f TEXT, v TEXT, PRIMARY KEY(k,f))','CREATE TABLE zs(k TEXT, m TEXT, s REAL, PRIMARY KEY(k,m))','CREATE TABLE ke(k TEXT PRIMARY KEY, t TEXT, exp INTEGER)']) sql.exec(s);
const stmt = (q, p=[]) => ({ bind: (...b) => stmt(q, b), first: async () => sql.prepare(q).get(...p) ?? null, all: async () => ({ results: sql.prepare(q).all(...p) }), run: async () => { const r = sql.prepare(q).run(...p); return { meta: { changes: Number(r.changes) } }; } });
const db = { prepare: q => stmt(q), batch: async list => { for (const s of list) await s.run(); } };
const R = makeRedis(db);
const r = async (...c) => { const [o] = await R([c]); if (o.error) throw new Error(o.error); return o.result; };
// strings, NX, EX, INCR, EXPIRE NX, DECR
assert.equal(await r('SET','a','1','NX'),'OK'); assert.equal(await r('SET','a','2','NX'),null); assert.equal(await r('GET','a'),'1');
assert.equal(await r('INCR','a'),2); assert.equal(await r('DECR','a'),1); assert.equal(await r('INCR','n'),1);
assert.equal(await r('EXPIRE','n',100,'NX'),1); assert.equal(await r('EXPIRE','n',100,'NX'),0);
assert.equal(await r('SET','t','x','EX',-1),'OK'); assert.equal(await r('GET','t'),null); assert.equal(await r('EXISTS','t','a'),1);
// hashes
assert.equal(await r('HSET','h','f1','v1','f2','v2'),2); assert.equal(await r('HSET','h','f1','v9'),0); assert.equal(await r('HGET','h','f1'),'v9');
assert.equal(await r('HSETNX','h','f1','z'),0); assert.equal(await r('HSETNX','h','f3','z'),1);
assert.equal(await r('HINCRBY','h','friends',1),1); assert.equal(await r('HINCRBY','h','friends',2),3);
assert.deepEqual((await r('HGETALL','h')).length, 8); assert.equal(await r('HDEL','h','f3','nope'),1);
assert.deepEqual(await r('HGETALL','missing'),[]);
// sorted sets
assert.equal(await r('ZADD','z','10','a','5','b','7','c'),3); assert.equal(await r('ZADD','z','1','a'),0);
assert.deepEqual(await r('ZRANGE','z',0,-1),['a','b','c']); assert.deepEqual(await r('ZRANGE','z',0,0,'WITHSCORES'),['a','1']);
assert.equal(await r('ZRANK','z','c'),2); assert.equal(await r('ZRANK','z','q'),null); assert.equal(await r('ZCARD','z'),3);
assert.deepEqual(await r('ZRANGEBYSCORE','z',5,'+inf','LIMIT',0,1),['b']); assert.deepEqual(await r('ZRANGEBYSCORE','z','(5','+inf'),['c']);
assert.equal(await r('ZREMRANGEBYSCORE','z','-inf',5),2); assert.deepEqual(await r('ZRANGE','z',0,-1),['c']);
assert.equal(await r('ZREM','z','c'),1); assert.equal(await r('EXISTS','z'),0);
// wrong type, DEL, PTTL, unknown
await assert.rejects(r('HGET','a','x').then(v=>{ if(v!==null) throw 0; return r('HSET','a','f','v'); }));
assert.equal(await r('DEL','a','h','nope'),2); assert.equal(await r('PTTL','n') > 0, true); assert.equal(await r('PTTL','nope'),-2);
const [u] = await R([['FLUSHALL']]); assert.ok(u.error);
console.log('redis_d1: all assertions pass');
