// The free "Can AI find your business?" check (P5 lead magnet, teroir.com/ai-check).
// Reads ONE public home page, its robots.txt and its sitemap, the way a visitor's browser would, and reports 7 plain checks.
// It states only what it saw on the page. It never claims how any assistant ranks or answers.
// Safety (the URL comes from a stranger): http/https only, ports 80/443 only, a hostname (never a bare IP) that must
// resolve to public addresses only, re-checked on every redirect (max 3); 6 s per request; at most MAX_BYTES read.
const dns = require('dns').promises;
const net = require('net');

const UA = 'TeroirAICheck/1.0 (+https://teroir.com/ai-check)';
const MAX_BYTES = 600_000;
const TIMEOUT_MS = 6000;
// the crawlers the big assistants publish for reading the web (each vendor's own docs name these user agents)
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Google-Extended'];

function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  const x = String(ip).toLowerCase();
  if (x.startsWith('::ffff:')) return privateIp(x.slice(7));
  return x === '::' || x === '::1' || /^(fc|fd|fe[89ab]|ff)/.test(x) || x.startsWith('64:ff9b') || x.startsWith('2001:db8') || !net.isIPv6(x);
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
  if (net.isIP(host.replace(/^\[|\]$/g, '')) || !/^[a-z0-9.-]+\.[a-z]{2,24}$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|arpa|test|invalid|example)$/.test(host)) return null;
  return new URL(`${u.protocol}//${host}/`);
}

async function publicHost(u) {
  const host = u.hostname;
  if (net.isIP(host.replace(/^\[|\]$/g, '')) || /(^|\.)(localhost|local|internal|arpa)$/i.test(host)) return 'private';
  let addrs; try { addrs = await dns.lookup(host, { all: true }); } catch { return 'none'; }
  if (!addrs.length) return 'none';
  return addrs.some(a => privateIp(a.address)) ? 'private' : 'ok';
}

// GET one URL safely. { status, url, type, body } or { error }
async function get(start) {
  let url = start;
  for (let hop = 0; hop <= 3; hop++) {
    let u; try { u = new URL(url); } catch { return { error: 'bad_url' }; }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && u.port !== '80' && u.port !== '443')) return { error: 'blocked' };
    const pub = await publicHost(u);
    if (pub !== 'ok') return { error: pub === 'none' ? 'nodns' : 'blocked' };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(u, { redirect: 'manual', signal: ctl.signal, headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5' } });
      const loc = r.headers.get('location');
      if (r.status >= 300 && r.status < 400 && loc) { url = new URL(loc, u).href; continue; }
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
      return { status: r.status, url: u.href, type: String(r.headers.get('content-type') || ''), body: Buffer.concat(parts.map(p => Buffer.from(p))).toString('utf8') };
    } catch (e) {
      return { error: e && e.name === 'AbortError' ? 'timeout' : 'fetch' };
    } finally {
      clearTimeout(timer);
    }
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
  const shut = g => g && g.rules.some(([k, v]) => k === 'disallow' && v === '/') && !g.rules.some(([k, v]) => k === 'allow' && (v === '/' || v === '/$'));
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
  const home = await get(start.href);
  if (home.error || home.status >= 400 || !/html|text\/plain|^$/i.test(home.type)) {
    return { ok: false, error: home.error === 'blocked' ? 'url' : 'unreachable' };
  }
  const base = new URL(home.url);
  const origin = `${base.protocol}//${base.host}`;
  const robots = await get(`${origin}/robots.txt`);
  const robotsTxt = !robots.error && robots.status === 200 && !/html/i.test(robots.type) ? robots.body : '';
  const named = (robotsTxt.match(/^\s*sitemap\s*:\s*(\S+)/im) || [])[1];
  const sm = await get(named && /^https?:\/\//i.test(named) ? named : `${origin}/sitemap.xml`);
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
