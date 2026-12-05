// The library: which guides this device may open. No accounts and no passwords.
// A buyer's emailed link (a guide link, or a district pass) proves what they hold. The server checks it and keeps the
// result in a signed, httpOnly cookie, so the guide pages open on this device. The same link signs in any other device.
// The cookie holds no email and no guide text: only guide ids, district ids and when each one ends.
// It is signed with its own key (keys().lib), so a cookie can never pass as a download link, and a link never as a cookie.
// THE LOCK IS HERE AND IN api/g.js. The dot-matrix cards on /free are decoration: they never decide what opens.
const crypto = require('crypto');
const G = require('./_guides');
const D = require('./_districts');

const COOKIE = 'ww_lib';
const MAX_AGE = 400 * 86400;          // seconds: the longest a browser keeps a cookie; the emailed link brings it back
const MAX_COOKIE = 3000;              // bytes: 16 guides and 4 districts fit in about 900

const b64u = buf => Buffer.from(buf).toString('base64url');
const mac = body => crypto.createHmac('sha256', G.keys().lib).update(body).digest();
const empty = () => ({ g: {}, p: {} });
const isEmpty = lib => !Object.keys(lib.g).length && !Object.keys(lib.p).length;

// keep only real ids with a future end date (ms)
function tidy(lib, now = Date.now()) {
  const out = empty();
  for (const [id, x] of Object.entries((lib && lib.g) || {})) if (G.BY_ID[id] && Number.isFinite(x) && x > now) out.g[id] = x;
  for (const [id, x] of Object.entries((lib && lib.p) || {})) if (D.BY_DISTRICT[id] && Number.isFinite(x) && x > now) out.p[id] = x;
  return out;
}

const pack = lib => { const body = b64u(JSON.stringify({ v: 1, g: lib.g, p: lib.p })); return `${body}.${b64u(mac(body))}`; };
function unpack(value, now = Date.now()) {
  const s = String(value || '');
  if (!s || s.length > MAX_COOKIE) return empty();
  const [body, sig, extra] = s.split('.');
  if (!body || !sig || extra !== undefined) return empty();
  let want, got;
  try { want = mac(body); got = Buffer.from(sig, 'base64url'); } catch { return empty(); }
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return empty();
  try { const o = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return o && o.v === 1 ? tidy(o, now) : empty(); } catch { return empty(); }
}

// the library this request carries (an empty one when there is no cookie, or it does not verify)
function read(req, now = Date.now()) {
  const raw = String((req.headers && req.headers.cookie) || '');
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return unpack(part.slice(i + 1).trim(), now);
  }
  return empty();
}

// What one emailed link proves. Only two kinds count: a guide link (d = a guide id) and a district pass
// (d = 'district:<id>', for an open district). Offer links, share links and anything else prove nothing here.
function grantOf(token, now = Date.now()) {
  let t;
  try { t = G.verify(token); } catch { return null; }
  if (!t || typeof t.d !== 'string' || !Number.isFinite(t.x) || t.x <= now || !G.EMAIL_RE.test(String(t.e || ''))) return null;
  if (G.BY_ID[t.d]) return { g: { [t.d]: t.x }, p: {}, email: t.e, guide: t.d };
  const m = /^district:([a-z0-9-]{1,40})$/.exec(t.d);
  const d = m && D.BY_DISTRICT[m[1]];
  if (d && d.status === 'open') return { g: {}, p: { [d.id]: t.x }, email: t.e };
  return null;
}

// a, plus everything in b (the later end date wins)
function merge(a, b) {
  const out = { g: { ...a.g }, p: { ...a.p } };
  for (const k of ['g', 'p']) for (const [id, x] of Object.entries((b && b[k]) || {})) if (!(out[k][id] >= x)) out[k][id] = x;
  return out;
}

// the comma-separated links of one request (at most 20) -> { lib: what they prove together, grants: one per good link }
function fromTokens(list, now = Date.now()) {
  const grants = String(list || '').split(',').map(k => G.clean(k, 600)).filter(Boolean).slice(0, 20).map(k => grantOf(k, now)).filter(Boolean);
  return { lib: grants.reduce(merge, empty()), grants };
}

// what a district's pass holds, as guide ids
const guidesOf = d => (d.guides === 'all' ? G.GUIDES.map(g => g.id) : d.guides || []);
function holds(lib, id, now = Date.now()) {
  if (!G.BY_ID[id]) return false;
  if (lib.g[id] > now) return true;
  return Object.entries(lib.p).some(([did, x]) => x > now && D.BY_DISTRICT[did] && D.BY_DISTRICT[did].status === 'open' && guidesOf(D.BY_DISTRICT[did]).includes(id));
}
const openIds = (lib, now = Date.now()) => G.GUIDES.filter(g => holds(lib, g.id, now)).map(g => g.id);

function cookieFor(lib, now = Date.now()) {
  const ends = [...Object.values(lib.g), ...Object.values(lib.p)];
  const age = Math.max(60, Math.min(MAX_AGE, Math.floor((Math.max(...ends) - now) / 1000)));
  return `${COOKIE}=${pack(lib)}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
}
// Add `more` to the library this request carries and send the cookie back. Returns the new library.
// Nothing is sent when `more` adds nothing new, so a visitor with no link never gets a cookie.
function grant(req, res, more, now = Date.now()) {
  const had = read(req, now), lib = tidy(merge(had, more), now);
  if (!isEmpty(lib) && pack(lib) !== pack(had)) res.setHeader('Set-Cookie', cookieFor(lib, now));
  return lib;
}

// On a preview address (pages.dev, localhost) the wyattworldwide.com pages sit under /ww.
const base = req => (/^(www\.)?wyattworldwide\.com$/i.test(String((req.headers && req.headers.host) || '').split(':')[0]) || (req.headers && req.headers['x-ww-preview'] === '1') ? '' : '/ww');

module.exports = { COOKIE, empty, isEmpty, tidy, pack, unpack, read, grantOf, merge, fromTokens, holds, openIds, guidesOf, cookieFor, grant, base };
