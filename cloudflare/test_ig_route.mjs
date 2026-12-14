// node --no-warnings cloudflare/test_ig_route.mjs : /ig, the Instagram bio link (12-14), through the BUILT worker
// (cloudflare/.work/dist/_worker.js, so run cloudflare/build.py --tree first, as the deploy does). Static files are a
// stand-in that answers 200 for /ww/ig and records what was asked. Wyatt's bio says wyattworldwide.com/ig and stays so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '.work', 'dist');
let n = 0;
const ok = (cond, what) => { if (!cond) { console.error(`FAIL: ${what}`); process.exit(1); } n++; };
const worker = (await import(pathToFileURL(path.join(DIST, '_worker.js')).href)).default;
const asked = [];
const env = { ENV_NAME: 'test', ASSETS: { fetch: async req => { const u = new URL(req.url ?? req); asked.push(u.pathname);
  return new Response(u.pathname === '/ww/ig' ? '<!doctype html><title>ig</title>' : 'Not found', { status: u.pathname === '/ww/ig' ? 200 : 404, headers: { 'content-type': 'text/html' } }); } } };
const ctx = { waitUntil() {}, passThroughOnException() {} };
const get = async url => { asked.length = 0; return worker.fetch(new Request(url, { redirect: 'manual' }), env, ctx); };

ok(fs.existsSync(path.join(DIST, 'ww', 'ig.html')), 'the build carries ww/ig.html');
const www = await get('https://www.wyattworldwide.com/ig');
ok(www.status === 200 && asked.includes('/ww/ig') && (await www.text()).includes('<title>ig</title>'),`www /ig is served in place from ww/ig.html (got ${www.status}, asked ${asked.join(' ')})`);
const apex = await get('https://wyattworldwide.com/ig');
ok(apex.status === 308 && apex.headers.get('location') === 'https://www.wyattworldwide.com/ig', `the apex /ig goes to www /ig, path kept (got ${apex.status} ${apex.headers.get('location')})`);
const q = await get('https://www.wyattworldwide.com/ig?utm_source=ig');
ok(q.status === 200 && asked.includes('/ww/ig'), 'www /ig with a query is still the page');
const tt = await get('https://www.wyattworldwide.com/tt');
ok(tt.status === 307 && tt.headers.get('location') === '/free?src=tiktok-bio', 'control: the other bio links still redirect as before');
console.log(`ig route: ${n} checks pass`);
