// node --no-warnings cloudflare/test_card_route.mjs : /card, the QR code on Wyatt's metal business card (12-14), through
// the BUILT worker (cloudflare/.work/dist/_worker.js, so run cloudflare/build.py --tree first, as the deploy does). Static
// files are a stand-in that answers 200 for /ww/card and /ww/wyatt.vcf and records what was asked. The card is engraved
// with https://wyattworldwide.com/card (the apex): it can never change, so the apex must keep landing on www /card.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '.work', 'dist');
let n = 0;
const ok = (cond, what) => { if (!cond) { console.error(`FAIL: ${what}`); process.exit(1); } n++; };
const worker = (await import(pathToFileURL(path.join(DIST, '_worker.js')).href)).default;
const asked = [];
const FILES = { '/ww/card': ['<!doctype html><title>card</title>', 'text/html'], '/ww/wyatt.vcf': ['BEGIN:VCARD\r\nEND:VCARD\r\n', 'text/x-vcard'] };
const env = { ENV_NAME: 'test', ASSETS: { fetch: async req => { const u = new URL(req.url ?? req); asked.push(u.pathname); const f = FILES[u.pathname];
  return new Response(f ? f[0] : 'Not found', { status: f ? 200 : 404, headers: { 'content-type': f ? f[1] : 'text/html' } }); } } };
const ctx = { waitUntil() {}, passThroughOnException() {} };
const get = async url => { asked.length = 0; return worker.fetch(new Request(url, { redirect: 'manual' }), env, ctx); };

ok(fs.existsSync(path.join(DIST, 'ww', 'card.html')) && fs.existsSync(path.join(DIST, 'ww', 'wyatt.vcf')), 'the build carries ww/card.html and ww/wyatt.vcf');
const www = await get('https://www.wyattworldwide.com/card');
ok(www.status === 200 && asked.includes('/ww/card') && (await www.text()).includes('<title>card</title>'), `www /card is served in place from ww/card.html (got ${www.status}, asked ${asked.join(' ')})`);
const apex = await get('https://wyattworldwide.com/card');
ok(apex.status === 308 && apex.headers.get('location') === 'https://www.wyattworldwide.com/card', `the apex /card (what the QR code says) goes to www /card (got ${apex.status} ${apex.headers.get('location')})`);
const q = await get('https://www.wyattworldwide.com/card?src=qr');
ok(q.status === 200 && asked.includes('/ww/card'), 'www /card with a query is still the page');

// "save contact": the vCard is text/vcard (so iPhone Safari opens its add-contact sheet and Android Chrome hands it to Contacts)
const vcardHeaders = r => /^text\/vcard\b/.test(r.headers.get('content-type') || '') && /^inline; filename="wyatt-horton\.vcf"$/.test(r.headers.get('content-disposition') || '');
const v = await get('https://www.wyattworldwide.com/wyatt.vcf');
ok(v.status === 200 && asked.includes('/ww/wyatt.vcf') && vcardHeaders(v), `www /wyatt.vcf is the vCard, as text/vcard (got ${v.status} ${v.headers.get('content-type')} / ${v.headers.get('content-disposition')})`);
const vp = await get('https://ci-preview.teroir-site.pages.dev/ww/wyatt.vcf');
ok(vp.status === 200 && vcardHeaders(vp), `a preview's /ww/wyatt.vcf is text/vcard too (the deploy smoke checks it there; got ${vp.headers.get('content-type')})`);
const t = await get('https://teroir.com/wyatt.vcf');
ok(t.status === 404 && !/vcard/.test(t.headers.get('content-type') || ''), 'control: the www-only header block does not touch teroir.com (no vCard type on its 404)');
const old = await get('https://teroir.com/wyatt-horton.vcf');
ok(/^text\/vcard\b/.test(old.headers.get('content-type') || ''), 'control: the header blocks with no host still apply everywhere');

// the vCard itself: 3.0, his name and links, nothing that reaches him privately (no phone, email or address), no Teroir
const vcf = fs.readFileSync(path.join(DIST, 'ww', 'wyatt.vcf'), 'utf8');
const lines = vcf.split('\r\n');
ok(lines[0] === 'BEGIN:VCARD' && lines[1] === 'VERSION:3.0' && lines.at(-2) === 'END:VCARD' && lines.at(-1) === '' && !/[^\r]\n/.test(vcf), 'the vCard is 3.0, one CRLF per line');
ok(lines.includes('FN:Wyatt Horton') && lines.includes('N:Horton;Wyatt;;;') && lines.includes('URL:https://www.wyattworldwide.com/card'), 'the vCard: his name, and this page as his address on the web');
for (const u of ['https://www.instagram.com/_wyattworldwide_/', 'https://www.youtube.com/channel/UCNuHk2QIYh6yZo_xX4RPTYA', 'https://www.tiktok.com/@wyatt.hortton', 'https://x.com/WyattHorton'])
  ok(lines.some(l => l.startsWith('X-SOCIALPROFILE;') && l.endsWith(':' + u)) && lines.some(l => /^item\d+\.URL:/.test(l) && l.endsWith(':' + u)), `the vCard carries ${u} (as a social profile and as a labelled link)`);
ok(!lines.some(l => /^(?:item\d+\.)?(?:TEL|EMAIL|ADR|LABEL|GEO|ORG|TITLE|NOTE)\b/i.test(l)) && !/@|\d[\d ().-]{6,}\d/.test(vcf.replace(/https:\/\/\S+/g, '')), 'the vCard has no phone, email, address, company or note');
ok(!/teroir|property|tenant|landlord/i.test(vcf), 'the vCard: no Teroir or property management (his personal brand)');
console.log(`card route: ${n} checks pass`);
