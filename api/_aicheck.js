// The free "Can AI find your business?" check (P5 lead magnet, teroir.com/ai-check).
// Reads ONE public home page, its robots.txt and its sitemap, the way a visitor's browser would, and reports 7 plain checks.
// It states only what it saw on the page. It never claims how any assistant ranks or answers.
// Safety (the URL comes from a stranger): http/https only, ports 80/443 only, a hostname (never a bare IP). Every connection,
// redirects included (max 3), resolves the name ONCE through a lookup that refuses private or reserved addresses, and that
// same address is the one connected to (no second lookup, so DNS rebinding can't swap it). One deadline (DEADLINE_MS) covers
// the whole check; each request also stops at MAX_BYTES.
// Vercel (Node) today. On the Cloudflare port, Workers fetch can't reach private networks; swap get() for fetch there.
// Runtime: Cloudflare Workers (fetch; Workers cannot reach private networks at all) or Node on Vercel (http/https with
// a pinned, checked DNS lookup). Node modules load only on Node, so the Workers bundle never needs them.
const ON_WORKERS = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
const nodeMods = () => ({ dns: require('dns'), http: require('http'), https: require('https') });
const V4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const isIPv4 = x => V4.test(String(x));
const isIPv6 = x => /^[0-9a-f:.]+$/i.test(String(x)) && String(x).includes(':') && (String(x).match(/::/g) || []).length <= 1;
const net = { isIPv4, isIPv6, isIP: x => (isIPv4(x) ? 4 : isIPv6(x) ? 6 : 0) };

const UA = 'TeroirAICheck/1.0 (+https://teroir.com/ai-check)';
const MAX_BYTES = 600_000;
const DEADLINE_MS = 15000;
const REQ_MS = 6000; // per request, inside the overall deadline
// the crawlers the big assistants publish for reading the web (each vendor's own docs name these user agents)
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Google-Extended'];

function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b, c] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19))
      || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113) || (a === 192 && b === 88 && c === 99);
  }
  const x = String(ip).toLowerCase();
  if (!net.isIPv6(x)) return true;
  const v4 = x.match(/^(?:::ffff:|::)(\d+\.\d+\.\d+\.\d+)$/); // mapped and old compatible forms
  if (v4) return privateIp(v4[1]);
  // only global unicast (2000::/3) is allowed, minus documentation, 6to4 and Teredo (they can wrap a private v4 address)
  return !/^[23][0-9a-f]{3}:/.test(x) || x.startsWith('2001:db8') || /^2002:/.test(x) || /^2001:(0{0,4}:|:)/.test(x);
}

// a typed address -> a URL, or null. "joesplumbing.com" becomes https://joesplumbing.com/
function normalize(input) {
  let s = String(input || '').trim().slice(0, 300);
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  let u; try { u = new URL(s); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  if (u.port && u.port !== '80' && u.port !== '443') return null;
  const host = u.hostname.toLowerCase();
  if (net.isIP(host.replace(/^\[|\]$/g, '')) || !/^[a-z0-9.-]+\.(?:[a-z]{2,24}|xn--[a-z0-9-]{1,59})$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|arpa|test|invalid|example)$/.test(host)) return null;
  return new URL(`${u.protocol}//${host}/`);
}

// the connection's own DNS lookup: refuses private or reserved answers, so the checked address is the connected one
function safeLookup(hostname, opts, cb) {
  nodeMods().dns.lookup(hostname, { ...opts, all: true }, (err, addrs) => {
    if (err) return cb(Object.assign(err, { aiCheck: 'nodns' }));
    const ok = (addrs || []).filter(a => !privateIp(a.address));
    if (!ok.length || ok.length !== addrs.length) return cb(Object.assign(new Error('private address'), { aiCheck: 'blocked' }));
    return opts && opts.all ? cb(null, ok) : cb(null, ok[0].address, ok[0].family);
  });
}

// one request, no redirects followed. Resolves { status, headers, body } or { error }
function request(u, deadline) {
  return new Promise(resolve => {
    const left = Math.min(deadline - Date.now(), REQ_MS);
    if (left <= 0) return resolve({ error: 'timeout' });
    let done = false;
    const finish = v => { if (!done) { done = true; clearTimeout(timer); resolve(v); } };
    const { http, https } = nodeMods();
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.request(u, { method: 'GET', lookup: safeLookup, agent: false, headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5', 'Accept-Encoding': 'identity' } }, res => {
      const parts = []; let size = 0;
      res.on('data', c => {
        if (size >= MAX_BYTES) return;
        size += c.length; parts.push(size > MAX_BYTES ? c.subarray(0, c.length - (size - MAX_BYTES)) : c);
        if (size >= MAX_BYTES) { finish({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString('utf8') }); req.destroy(); }
      });
      res.on('end', () => finish({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString('utf8') }));
      res.on('error', () => finish({ error: 'fetch' }));
    });
    const timer = setTimeout(() => { finish({ error: 'timeout' }); req.destroy(); }, left);
    req.on('error', e => finish({ error: e.aiCheck || 'fetch' }));
    req.end();
  });
}

// Workers: one request with fetch, no redirects followed; same { status, headers, body } | { error } contract.
async function requestWorkers(u, deadline) {
  const left = Math.min(deadline - Date.now(), REQ_MS);
  if (left <= 0) return { error: 'timeout' };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), left);
  try {
    const r = await fetch(u.href, { redirect: 'manual', signal: ctl.signal, headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5' } });
    const parts = []; let size = 0;
    if (r.body) {
      const reader = r.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > MAX_BYTES) { parts.push(value.slice(0, value.length - (size - MAX_BYTES))); ctl.abort(); break; }
        parts.push(value);
      }
    }
    const buf = new Uint8Array(Math.min(size, MAX_BYTES)); let o = 0;
    for (const p of parts) { buf.set(p, o); o += p.length; }
    return { status: r.status, headers: { location: r.headers.get('location'), 'content-type': r.headers.get('content-type') }, body: new TextDecoder().decode(buf) };
  } catch (e) {
    return { error: e && e.name === 'AbortError' ? 'timeout' : 'fetch' };
  } finally {
    clearTimeout(timer);
  }
}

// GET one URL safely, following up to 3 redirects. { status, url, type, body } or { error }
async function get(start, deadline) {
  let url = start;
  for (let hop = 0; hop <= 3; hop++) {
    let u; try { u = new URL(url); } catch { return { error: 'bad_url' }; }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && u.port !== '80' && u.port !== '443')) return { error: 'blocked' };
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, '')) || /(^|\.)(localhost|local|internal|arpa)$/i.test(u.hostname)) return { error: 'blocked' };
    const r = await (ON_WORKERS ? requestWorkers : request)(u, deadline);
    if (r.error) return r;
    const loc = r.headers.location;
    if (r.status >= 300 && r.status < 400 && loc) { try { url = new URL(loc, u).href; } catch { return { error: 'bad_url' }; } continue; }
    return { status: r.status, url: u.href, type: String(r.headers['content-type'] || ''), body: r.body };
  }
  return { error: 'redirects' };
}

// robots.txt: which of AI_BOTS are shut out of the whole site (a "Disallow: /" in the group that applies to them)
function blockedBots(robots) {
  const groups = []; let cur = null; let lastWasAgent = false;
  for (const raw of String(robots || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') {
      if (!lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(v.toLowerCase()); lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (k === 'disallow' || k === 'allow')) cur.rules.push([k, v]);
    }
  }
  const shut = g => g && g.rules.some(([k, v]) => k === 'disallow' && (v === '/' || v === '/*')) && !g.rules.some(([k, v]) => k === 'allow' && (v === '/' || v === '/$'));
  const star = groups.find(g => g.agents.includes('*'));
  return AI_BOTS.filter(bot => {
    const own = groups.filter(g => g.agents.includes(bot.toLowerCase()));
    return own.length ? own.some(shut) : shut(star);
  });
}

const textOf = html => String(html).replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const metaContent = (html, name) => {
  const re = new RegExp(`<meta\\b[^>]*\\b(?:name|property)\\s*=\\s*["']${name}["'][^>]*>`, 'i');
  const tag = (String(html).match(re) || [])[0] || '';
  return ((tag.match(/\bcontent\s*=\s*"([^"]*)"/i) || tag.match(/\bcontent\s*=\s*'([^']*)'/i) || [])[1] || '').trim();
};

// business details in structured data: a JSON-LD thing with a name plus an address, phone or opening hours
function hasBusinessData(html) {
  const blocks = String(html).match(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>[\s\S]*?<\/script>/gi) || [];
  const seen = [];
  const walk = x => {
    if (!x || typeof x !== 'object' || seen.length > 500) return false;
    seen.push(1);
    if (Array.isArray(x)) return x.some(walk);
    if (x.name && (x.address || x.telephone || x.openingHours || x.openingHoursSpecification)) return true;
    return Object.values(x).some(v => typeof v === 'object' && walk(v));
  };
  return blocks.some(b => { try { return walk(JSON.parse(b.replace(/^<script[^>]*>|<\/script>$/gi, ''))); } catch { return false; } });
}

const PHONE_RE = /(?:\+?1[\s.-]?)?\(?\b[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;

// every check: what we saw, in plain words (grade 6-8). ok = good news.
const LINES = {
  secure: ['Your site opens on a secure link (https).', "Your site didn't open on a secure link (https)."],
  readers: ['Your site lets the AI assistants’ readers in.', 'Your site’s robots.txt file shuts out these AI readers: {bots}.'],
  title: ['Your home page has a title and a short description.', 'Your home page is missing a title or a short description (the lines that show up in search results).'],
  details: ['Your business details (name, address, phone or hours) are written in a format made for machines to read.', 'Your business details (name, address, phone, hours) aren’t written in a format made for machines to read.'],
  text: ['Your home page has real words on it, not just pictures.', 'Your home page shows very few words without running scripts. Some AI readers don’t run scripts, so they may see a nearly empty page.'],
  contact: ['We found a phone number or email on your home page.', 'We couldn’t find a phone number or email on your home page.'],
  sitemap: ['Your site has a sitemap (a list of its pages).', 'We couldn’t find a sitemap, the list of pages that helps readers find all of them.'],
};
const ORDER = ['secure', 'readers', 'title', 'details', 'text', 'contact', 'sitemap'];

// run the check. { ok:true, site, items:[{key, ok, line}], passed, total } or { ok:false, error }
async function check(input) {
  const start = normalize(input);
  if (!start) return { ok: false, error: 'url' };
  const deadline = Date.now() + DEADLINE_MS;
  let home = await get(start.href, deadline);
  if (home.error && home.error !== 'blocked' && home.error !== 'nodns' && start.protocol === 'https:') {
    home = await get(`http://${start.host}/`, deadline); // no working https: try plain http, and the "secure" line fails
  }
  if (home.error || home.status >= 400 || !/html|text\/plain|^$/i.test(home.type)) {
    return { ok: false, error: home.error === 'blocked' ? 'url' : 'unreachable' };
  }
  const base = new URL(home.url);
  const origin = `${base.protocol}//${base.host}`;
  const robots = await get(`${origin}/robots.txt`, deadline);
  const robotsTxt = !robots.error && robots.status === 200 && !/html/i.test(robots.type) ? robots.body : '';
  const named = (robotsTxt.match(/^\s*sitemap\s*:\s*(\S+)/im) || [])[1];
  const sm = await get(named && /^https?:\/\//i.test(named) ? named : `${origin}/sitemap.xml`, deadline);
  const html = home.body;
  const bots = blockedBots(robotsTxt);
  const words = textOf(html).split(' ').filter(w => /[a-z]/i.test(w)).length;
  const title = ((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
  const result = {
    secure: base.protocol === 'https:',
    readers: bots.length === 0,
    title: Boolean(title) && Boolean(metaContent(html, 'description') || metaContent(html, 'og:description')),
    details: hasBusinessData(html),
    text: words >= 120,
    contact: /href\s*=\s*["']?(tel:|mailto:)/i.test(html) || PHONE_RE.test(textOf(html)),
    sitemap: !sm.error && sm.status === 200 && /<(urlset|sitemapindex)\b/i.test(sm.body),
  };
  const items = ORDER.map(key => ({ key, ok: result[key], line: LINES[key][result[key] ? 0 : 1].replace('{bots}', bots.join(', ')) }));
  return { ok: true, site: base.host, items, passed: items.filter(i => i.ok).length, total: items.length };
}

module.exports = { check, normalize, blockedBots, hasBusinessData, privateIp, AI_BOTS };
