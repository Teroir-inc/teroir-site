// /api/footer: the proof the server's footer job (cloudflare/footer_postal.py) asks for after it changes the postal
// address under marketing email. It must never show the address, and must say nothing to a caller without the secret.
//   node cloudflare/test_footer.mjs
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const handler = require('../api/footer.js');
let n = 0, bad = 0;
const ok = (cond, what) => { n++; if (!cond) { bad++; console.error('FAIL', what); } };
const ask = async (query, auth) => { const out = { headers: {} };
  const res = { setHeader(k, v) { out.headers[k.toLowerCase()] = v; return res; }, status(c) { out.code = c; return res; }, json(j) { out.body = j; return res; } };
  await handler({ method: 'GET', query, headers: auth === undefined ? {} : { authorization: auth } }, res); return out; };
const ADDR = '500 Main St Ste 210, Anytown, UT 84000', N = '0'.repeat(32);
const logged = []; const [l, e, w] = [console.log, console.error, console.warn]; console.log = console.warn = (...a) => logged.push(a.join(' '));

// no secret on this deployment (every preview): nobody gets an answer, whatever they send
delete process.env.CRON_SECRET; process.env.FOOTER_POSTAL = ADDR;
for (const auth of [undefined, '', 'Bearer ', 'Bearer undefined', 'Bearer x']) ok((await ask({ n: N }, auth)).code === 401, `no secret set: 401 for ${JSON.stringify(auth)}`);
process.env.CRON_SECRET = 's3';
for (const auth of [undefined, '', 'Bearer ', 'Bearer s', 'Bearer s33', 'bearer s3', 'Bearer S3', 's3', 'Basic s3']) { const r = await ask({ n: N }, auth); ok(r.code === 401 && JSON.stringify(r.body) === '{"ok":false}', `wrong or missing secret: 401 and nothing else (${JSON.stringify(auth)})`); }
for (const q of [{}, { n: '' }, { n: 'abc' }, { n: 'Z'.repeat(32) }, { n: '0'.repeat(31) }, { n: '0'.repeat(65) }, { n: [N, N] }]) ok((await ask(q, 'Bearer s3')).code === 400, `a bad nonce is refused (${JSON.stringify(q).slice(0, 30)})`);

// the answer: the pinned vector the Python job pins too, and nothing that shows the address
const good = await ask({ n: N }, 'Bearer s3');
const pinned = /^PINNED = '([0-9a-f]{64})'/m.exec(fs.readFileSync(path.join(HERE, 'footer_postal.py'), 'utf8'))[1];
ok(good.code === 200 && good.body.ok === true && good.body.set === true && good.body.proof === pinned, `the proof is the one the job works out (${good.body.proof})`);
ok(good.body.proof === crypto.createHmac('sha256', 's3').update(`${N}\n${ADDR}`).digest('hex'), 'it is an HMAC over the nonce and the address, keyed with the secret');
ok(JSON.stringify(Object.keys(good.body).sort()) === '["ok","proof","set"]' && !JSON.stringify(good).includes('Main') && !JSON.stringify(good).includes('84000'), 'the answer holds no part of the address');
ok(good.headers['cache-control'] === 'no-store', 'the answer is never cached');
ok((await ask({ n: '1'.repeat(32) }, 'Bearer s3')).body.proof !== good.body.proof, 'a new nonce gives a new proof (no replay)');
process.env.FOOTER_POSTAL = ADDR + ' '; ok((await ask({ n: N }, 'Bearer s3')).body.proof === good.body.proof, 'spaces around the address do not matter (the emails trim it too)');
process.env.FOOTER_POSTAL = '501 Main St Ste 210, Anytown, UT 84000'; ok((await ask({ n: N }, 'Bearer s3')).body.proof !== good.body.proof, 'another address gives another proof');
delete process.env.FOOTER_POSTAL; { const r = await ask({ n: N }, 'Bearer s3'); ok(r.code === 200 && r.body.set === false, 'no address set: it says so'); }
console.log = l; console.warn = w;
ok(logged.length === 0, 'nothing is logged');
// the emails read the same variable the same way
for (const f of ['_marketing.js', '_founding.js']) ok(fs.readFileSync(path.join(HERE, '../api', f), 'utf8').includes("String(process.env.FOOTER_POSTAL || '').trim()"), `${f} reads the address the way the proof does`);

console.log(bad ? `${bad} of ${n} footer checks FAILED` : `footer: ${n} checks pass`);
process.exit(bad ? 1 : 0);
