// teroir-site on Cloudflare Pages (advanced mode _worker.js). Re-implements what Vercel did for this project:
//   vercel.json redirects (in order, case-sensitive, host conditions), headers, rewrites (/yard, /api/booking),
//   middleware.js host routing (wyattworldwide.com -> /ww/*, never /api/), cleanUrls (Pages assets do this),
//   and runs the unchanged api/*.js Node handlers through a small Vercel-style req/res shim.
// The store: the handlers POST Upstash-style "/pipeline" calls; here KV_REST_API_URL points at an internal host and
// fetch() for it is answered from D1 (redis_d1.js), so no handler code changes.
import { makeRedis } from './redis_d1.js';
import { emailOff } from './email_off.js';
import { rangedVideo } from './range.js';
import VJ from '../.work/build/vercel.json';
import { HANDLERS } from '../.work/build/handlers.js';

const STORE = 'https://store.internal';
const LEARN_SRC = new Set(['teroir-li', 'teroir-ig', 'teroir-yt']);
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|instagram|whatsapp|embedly|quora link|outbrain|pinterest|vkshare|w3c_validator|curl|wget|python|httpclient|headless/i;
let srccReady = false;
async function countLearn(db, src) {
  if (!srccReady) { await db.prepare('CREATE TABLE IF NOT EXISTS srcc(day TEXT, src TEXT, n INTEGER, PRIMARY KEY(day, src))').run(); srccReady = true; }
  const day = new Date().toISOString().slice(0, 10);
  await db.prepare('INSERT INTO srcc(day, src, n) VALUES (?, ?, 1) ON CONFLICT(day, src) DO UPDATE SET n = n + 1').bind(day, src).run();
}
const WW = /^(www\.)?wyattworldwide\.com$/i;
const BUILD_V = typeof __BUILD_REF__ === 'string' ? __BUILD_REF__.slice(0, 8) : '';   // the version the build stamps on addresses (cloudflare/versions.py)

// ---- vercel.json source patterns -> RegExp (":name", ":name*", "(.*)")
function compile(src) {
  let re = '', keys = [];
  for (const part of src.split(/(:[a-zA-Z_]+\*?|\(\.\*\))/)) {
    if (!part) continue;
    if (part === '(.*)') { re += '(.*)'; keys.push(String(keys.length)); }
    else if (part.startsWith(':')) { const star = part.endsWith('*'); keys.push(part.slice(1).replace('*', '')); re += star ? '(.*)' : '([^/]+)'; }
    else re += part.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return { re: new RegExp('^' + re + '$'), keys };
}
const REDIRECTS = VJ.redirects.map(r => ({ ...r, ...compile(r.source) }));
const HEADERS = VJ.headers.map(h => ({ ...h, ...compile(h.source) }));
const REWRITES = VJ.rewrites.map(r => ({ ...r, ...compile(r.source) }));
const hostOk = (r, host) => !r.has || r.has.every(h => h.type !== 'host' || h.value.toLowerCase() === host);
function fill(dest, keys, m) {
  let out = dest;
  keys.forEach((k, i) => { out = out.replace(new RegExp(':' + k + '\\*?', 'g'), m[i + 1] || ''); out = out.replace('$' + (i + 1), m[i + 1] || ''); });
  return out;
}

// ---- Vercel-style req/res over a Fetch Request
async function vercelCall(handler, request, url, extraQuery) {
  const raw = request.method === 'GET' || request.method === 'HEAD' ? new Uint8Array() : new Uint8Array(await request.arrayBuffer());
  const headers = {}; request.headers.forEach((v, k) => { headers[k] = v; });
  headers['x-vercel-ip-country'] = headers['cf-ipcountry'] || '';
  if (headers['cf-connecting-ip']) headers['x-forwarded-for'] = headers['cf-connecting-ip']; // the client IP, not a client-set header
  const query = {}; url.searchParams.forEach((v, k) => { query[k] = v; }); Object.assign(query, extraQuery || {});
  const ct = (headers['content-type'] || '').toLowerCase();
  let body;
  const text = () => new TextDecoder().decode(raw);
  if (!raw.length) body = undefined;
  else if (ct.includes('application/json')) { try { body = JSON.parse(text()); } catch { body = text(); } }
  else if (ct.includes('application/x-www-form-urlencoded')) { body = {}; new URLSearchParams(text()).forEach((v, k) => { body[k] = v; }); }
  else body = text();
  const listeners = {};
  const req = {
    method: request.method, url: url.pathname + url.search, headers, query, body,
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn);
      if (ev === 'end') queueMicrotask(() => { (listeners.data || []).forEach(f => f(Buffer.from(raw))); (listeners.end || []).forEach(f => f()); });
      return req; },
  };
  return await new Promise((resolve, reject) => {
    let status = 200, done = false; const h = new Headers();
    const finish = payload => {
      if (done) return; done = true;
      if (typeof payload === 'string' && (h.get('content-type') || '').includes('text/html')) payload = emailOff(payload); // see src/email_off.js
      resolve(new Response(request.method === 'HEAD' ? null : payload, { status, headers: h }));
    };
    const res = {
      statusCode: 200,
      status(c) { status = c; res.statusCode = c; return res; },
      setHeader(k, v) { if (Array.isArray(v)) { h.delete(k); v.forEach(x => h.append(k, x)); } else h.set(k, String(v)); return res; },
      getHeader(k) { return h.get(k); },
      removeHeader(k) { h.delete(k); },
      json(o) { if (!h.has('content-type')) h.set('content-type', 'application/json; charset=utf-8'); finish(JSON.stringify(o)); return res; },
      send(b) {
        if (b === undefined || b === null) return finish(null);
        if (typeof b === 'object' && !(b instanceof Uint8Array) && !(b instanceof ArrayBuffer)) return res.json(b);
        if (typeof b === 'string' && !h.has('content-type')) h.set('content-type', 'text/html; charset=utf-8');
        finish(b); return res;
      },
      end(b) { finish(b === undefined ? null : b); return res; },
      redirect(a, b) { const [c, loc] = typeof a === 'number' ? [a, b] : [307, a]; status = c; h.set('Location', loc); finish(null); return res; },
    };
    Promise.resolve().then(() => handler(req, res)).then(() => finish(null), reject);
  });
}

const worker = {
  // every answer names the build that served it, so the deploy smoke can tell a new deploy from the one before it
  // (a pages.dev address keeps answering from the previous deploy for a few seconds after an upload)
  async fetch(request, env, ctx) {
    const resp = await worker.handle(request, env, ctx);
    if (typeof __BUILD_REF__ !== 'string') return resp;
    const out = new Response(resp.body, resp); out.headers.set('x-teroir-build', __BUILD_REF__);
    return out;
  },
  async handle(request, env, ctx) {
    // runtime secrets and the store address for the unchanged handlers
    globalThis.process = globalThis.process || {}; process.env = { ...(process.env || {}), ...env, KV_REST_API_URL: STORE, KV_REST_API_TOKEN: 'd1', VERCEL_ENV: env.ENV_NAME || 'production' };
    if (!globalThis.__realFetch) {
      globalThis.__realFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const u = typeof input === 'string' ? input : input.url;
        if (u === STORE + '/pipeline') {
          const cmds = JSON.parse(init.body);
          return new Response(JSON.stringify(await makeRedis(globalThis.__db)(cmds)), { headers: { 'content-type': 'application/json' } });
        }
        return globalThis.__realFetch(input, init);
      };
    }
    globalThis.__db = env.DB;

    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    const path = url.pathname;

    // 0. canonical hosts (Vercel domain settings, not vercel.json): www.teroir.com -> teroir.com, wyattworldwide.com -> www
    if (host === 'www.teroir.com' || host === 'wyattworldwide.com') {
      const to = host === 'www.teroir.com' ? 'teroir.com' : 'www.wyattworldwide.com';
      return new Response(null, { status: 308, headers: { Location: `https://${to}${path}${url.search}` } });
    }

    // 0b. a preview address (*.pages.dev) serves the W pages under /ww/, but their links are written for the real domain
    // ("/", "/free", "/d/the-lab"). A step taken from a W page stays in the W pages: /x -> /ww/x. Production hosts never get here.
    if (host.endsWith('.pages.dev') && request.method === 'GET' && path !== '/ww' && !path.startsWith('/ww/') && !path.startsWith('/api/') && request.headers.get('x-ww-preview') !== '1') {
      let from = null; try { from = new URL(request.headers.get('referer') || ''); } catch {}
      if (from && from.hostname.toLowerCase() === host && from.pathname.startsWith('/ww/')) return new Response(null, { status: 302, headers: { Location: `/ww${path}${url.search}`, 'Cache-Control': 'no-store' } });
    }

    // 1. redirects (vercel.json order)
    for (const r of REDIRECTS) {
      if (!hostOk(r, host)) continue;
      const m = path.match(r.re);
      if (!m) continue;
      let dest = fill(r.destination, r.keys, m);
      const d = new URL(dest, url);
      if (url.search && !d.search) d.search = url.search;
      const code = r.statusCode || (r.permanent ? 308 : 307);
      return new Response(null, { status: code, headers: { Location: /^https?:/.test(r.destination) ? d.toString() : d.pathname + d.search } });
    }

    // 2. host routing (middleware.js): wyattworldwide.com is served from /ww/, never /api/
    let p = path;
    if (!p.startsWith('/api/') && (WW.test(host) || request.headers.get('x-ww-preview') === '1') && !p.startsWith('/ww/')) p = p === '/' ? '/ww/' : '/ww' + p;

    // 3. rewrites (only when no static file would match; these sources have none)
    let extraQuery = {};
    for (const r of REWRITES) {
      const m = p.match(r.re);
      if (!m) continue;
      const d = new URL(fill(r.destination, r.keys, m), url);
      p = d.pathname; d.searchParams.forEach((v, k) => { extraQuery[k] = v; });
      break;
    }

    // 4. API or static
    let resp;
    if (p.startsWith('/api/')) {
      const name = p.slice(5).replace(/\/$/, '');
      const load = !name.startsWith('_') && Object.prototype.hasOwnProperty.call(HANDLERS, name) ? HANDLERS[name] : null;
      const h = load ? load() : null;
      resp = typeof h === 'function' ? await vercelCall(h, request, url, extraQuery) : new Response('Not found', { status: 404 });
    } else {
      const aurl = new URL(p + url.search, url);
      resp = await env.ASSETS.fetch(new Request(aurl, request));
      if (/^\/(ww\/)?404(\.html)?$/.test(p) && resp.ok) resp = new Response(resp.body, { status: 404, headers: resp.headers }); // the 404 page is never a 200
      // Vercel (cleanUrls) serves a folder's index.html at /folder; Pages redirects to /folder/. Serve it in place.
      if ((resp.status === 308 || resp.status === 301) && !p.endsWith('/')) {
        const loc = resp.headers.get('location') || '';
        if (new URL(loc, aurl).pathname === p + '/') resp = await env.ASSETS.fetch(new Request(new URL(p + '/' + url.search, url), request));
      }
      if (resp.status >= 300 && resp.status < 400 && p !== path) {
        // keep the visitor on their own host when an asset redirect (cleanUrls) comes back under /ww/
        const loc = resp.headers.get('location');
        if (loc) { const l = new URL(loc, aurl); if (l.pathname.startsWith('/ww/')) { const r2 = new Response(null, resp); r2.headers.set('location', l.pathname.slice(3) + l.search); resp = r2; } }
      }
    }

    // 4a. a ranged request for a video gets its slice (iPhone Safari plays nothing without ranges): src/range.js
    resp = await rangedVideo(request, resp, p);

    // 4c. how long a browser may keep a file. The build stamps ?v=<build> on every script, stylesheet and scene file a page
    // pulls in (cloudflare/versions.py): asked for with THIS build's version, a file never changes, so it is kept for good.
    // A script or stylesheet asked for any other way (no version, or an old page's) is checked again every time: Pages'
    // own four hours let a phone run a new page with old scripts (12-06). Pages and pictures keep what Pages gives them.
    if (!p.startsWith('/api/') && (request.method === 'GET' || request.method === 'HEAD') && (resp.status === 200 || resp.status === 304) && /\.(?:js|mjs|css|json|jpe?g|png|webp|gif|svg)$/i.test(p)) {
      const mine = BUILD_V && url.searchParams.get('v') === BUILD_V, code = /\.(?:js|mjs|css|json)$/i.test(p);
      if (mine || code) { resp = new Response(resp.body, resp); resp.headers.set('Cache-Control', mine ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate'); }
    }

    // 4b. per-src counts for /learn (pipeline's social posts): a daily counter, nothing about the visitor is kept
    if (request.method === 'GET' && path === '/learn' && resp.status === 200 && env.DB && (env.ENV_NAME || 'production') === 'production') {
      const src = url.searchParams.get('src') || '';
      const ua = request.headers.get('user-agent') || '';
      if (LEARN_SRC.has(src) && !BOT_UA.test(ua)) ctx.waitUntil(countLearn(env.DB, src).catch(() => {}));
    }

    // 5. headers (vercel.json), on the visitor's path and host ("has": a header block for one host only, as on Vercel)
    const extra = HEADERS.filter(hd => hostOk(hd, host) && path.match(hd.re));
    if (extra.length) { resp = new Response(resp.body, resp); extra.forEach(hd => hd.headers.forEach(x => resp.headers.set(x.key, x.value))); }
    return resp;
  },

  // the daily nurture send (vercel.json crons: /api/nurture at 17:00 UTC) -- wired in the cron Worker, not Pages
};
export default worker;
