// node --no-warnings cloudflare/test_aircats_route.mjs : /aircats, the AirCats bio link (12-16), and /aircats/thanks, where
// the Stripe Payment Link sends a buyer after paying, through the BUILT worker (cloudflare/.work/dist/_worker.js, so run
// cloudflare/build.py --tree first, as the deploy does). Static files are a stand-in that answers 200 for the two pages
// and the pictures and records what was asked. Both addresses are written outside this repo (his bio, the Payment Link).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '.work', 'dist');
let n = 0;
const ok = (cond, what) => { if (!cond) { console.error(`FAIL: ${what}`); process.exit(1); } n++; };
const worker = (await import(pathToFileURL(path.join(DIST, '_worker.js')).href)).default;
const asked = [];
const FILES = { '/ww/aircats': ['<!doctype html><title>aircats</title>', 'text/html'], '/ww/aircats/thanks': ['<!doctype html><title>thanks</title>', 'text/html'],
  '/ww/aircats/beanie.webp': ['RIFF', 'image/webp'] };
const env = { ENV_NAME: 'test', ASSETS: { fetch: async req => { const u = new URL(req.url ?? req); asked.push(u.pathname); const f = FILES[u.pathname];
  return new Response(f ? f[0] : 'Not found', { status: f ? 200 : 404, headers: { 'content-type': f ? f[1] : 'text/html' } }); } } };
const ctx = { waitUntil() {}, passThroughOnException() {} };
const get = async url => { asked.length = 0; return worker.fetch(new Request(url, { redirect: 'manual' }), env, ctx); };

for (const f of ['aircats.html', 'aircats/thanks.html', 'aircats/beanie.webp', 'aircats/wrap.webp', 'aircats/wrap-on.webp'])
  ok(fs.existsSync(path.join(DIST, 'ww', f)), `the build carries ww/${f}`);
const page = await get('https://www.wyattworldwide.com/aircats');
ok(page.status === 200 && asked.includes('/ww/aircats') && (await page.text()).includes('<title>aircats</title>'), `www /aircats is served in place from ww/aircats.html (got ${page.status}, asked ${asked.join(' ')})`);
const apex = await get('https://wyattworldwide.com/aircats');
ok(apex.status === 308 && apex.headers.get('location') === 'https://www.wyattworldwide.com/aircats', `the apex /aircats goes to www /aircats (got ${apex.status} ${apex.headers.get('location')})`);
const q = await get('https://www.wyattworldwide.com/aircats?utm_source=ig');
ok(q.status === 200 && asked.includes('/ww/aircats'), 'www /aircats with a query is still the page');
const thanks = await get('https://www.wyattworldwide.com/aircats/thanks');
ok(thanks.status === 200 && asked.includes('/ww/aircats/thanks') && (await thanks.text()).includes('<title>thanks</title>'), `www /aircats/thanks (the Payment Link's redirect) is served from ww/aircats/thanks.html (got ${thanks.status})`);
const pic = await get('https://www.wyattworldwide.com/ww/aircats/beanie.webp');
ok(pic.status === 200 && asked.includes('/ww/aircats/beanie.webp'), 'a picture, as the page names it (/ww/aircats/…), is served');
const t = await get('https://teroir.com/aircats');
ok(!asked.includes('/ww/aircats'), 'control: teroir.com/aircats is not the AirCats page');
console.log(`aircats route: ${n} checks pass`);
