// The guide files are encrypted offline with Node (encrypt) and opened on the site with Web Crypto (decrypt).
// This proves the two agree on the file layout, that a damaged file is refused, and that the download self-check
// (GET /api/guide?check=1, asked by the deploy smoke) says yes for a good file and no for a file it cannot open.
// It runs in Node; the smoke asks the same question of the real Cloudflare runtime after each deploy.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
const require = createRequire(import.meta.url);
process.env.GUIDE_KEY = crypto.randomBytes(32).toString('hex');
const G = require('../api/_guides.js');

const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), crypto.randomBytes(5000)]);
const enc = G.encrypt(pdf);
assert.ok((await G.decrypt(enc)).equals(pdf), 'Web Crypto opens what Node encrypted');
const bad = Buffer.from(enc); bad[40] ^= 1;
await assert.rejects(G.decrypt(bad), 'a damaged file is refused');
process.env.GUIDE_KEY = crypto.randomBytes(32).toString('hex');
await assert.rejects(G.decrypt(enc), 'the wrong key is refused');

// the self-check route, with the guide files swapped for ones made under this test's key
const real = fs.readFileSync, exists = fs.existsSync;
let files = () => G.encrypt(pdf);
// the guide pages (/g/<id>) are checked by the same route; their lock has its own test (test_library.mjs)
const pageFile = () => G.encrypt(zlib.gzipSync(Array.from({ length: 6 }, (_, i) => `<section class="g-page">\n<h2>Part ${i}</h2>\n<p>Stand-in page text, part ${i}, long enough for the lock check to sample it.</p>\n</section>`).join('\n')));
fs.readFileSync = (p, ...a) => (String(p).endsWith('.pdf.enc') ? files(p) : String(p).endsWith('.html.enc') && String(p).includes('/guides/') ? pageFile() : real(p, ...a));
const handler = require('../api/guide.js');
const ask = async () => { const out = {}; const res = { setHeader() {}, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; }, send(x) { out.body = x; return res; } };
  handler.recheck(); await handler({ query: { check: '1' }, headers: {} }, res); return out; };
let r = await ask();
assert.deepEqual([r.code, r.body], [200, { ok: true, guides: G.GUIDES.length, pages: G.GUIDES.length, gate: 'locked' }]);
files = () => bad;                                   // a file this key cannot open
r = await ask(); assert.deepEqual([r.code, r.body], [500, { ok: false }]);
files = () => G.encrypt(Buffer.from('not a pdf'));   // opens, but is not a PDF
r = await ask(); assert.equal(r.code, 500);
files = () => G.encrypt(pdf); fs.existsSync = p => (String(p).endsWith(`${G.GUIDES[1].id}.pdf.enc`) ? false : exists(p)); // one guide file missing
r = await ask(); assert.equal(r.code, 500);
fs.readFileSync = real; fs.existsSync = exists;
console.log('guide_crypto: roundtrip, damaged file, wrong key and 4 self-check cases pass');
