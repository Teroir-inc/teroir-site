// wyattworldwide.com/g/<guide id> (rewritten to /api/g?id=<id>): one guide as a web page, plus its PDF (?pdf=1) and
// what its card on /free shows once it is unlocked (?card=1: the tips and the page text, as JSON).
// THE GATE. A FREE guide (no price in api/_catalog.js) is open to everyone: no email, no cookie.
// A PAID guide's text is opened only for a request whose library cookie holds it (api/_library.js). Everyone else gets
// the locked answer: the title, the one-line blurb and the price, which are already public on /free. No guide text,
// no tips, no PDF and no link to any of them is in a locked answer. All guide text is stored encrypted (guides/<id>.html.enc).
// ?k=<emailed link token> signs the device in first, then redirects to the clean address so the token is not kept in the URL.
const fs = require('fs');
const path = require('path');
const G = require('./_guides');
const L = require('./_library');
const S = require('./_share');

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const file = (id, ext) => path.join(__dirname, '..', 'guides', `${id}.${ext}.enc`);
async function gunzip(buf) {
  return Buffer.from(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
// the guide's page text (HTML made at build time by scripts/guides_web.py, never from a visitor)
const pageText = async id => (await gunzip(await G.decrypt(fs.readFileSync(file(id, 'html'))))).toString('utf8');

// No script runs on these pages. Forms may post to this site and follow Stripe Checkout's redirect.
const CSP = "default-src 'none'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; " +
  "form-action 'self' https://checkout.stripe.com; base-uri 'none'; frame-ancestors 'none'";
function headers(res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', CSP);
}

const shell = (b, title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} — wyatt worldwide</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#FFF3E3">
<meta name="color-scheme" content="light">
<link rel="icon" href="/ww/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Inter:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/ww/tokens.css">
<link rel="stylesheet" href="/ww/realm.css">
<link rel="stylesheet" href="/ww/guide.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="hud"><a class="mark" href="${b}/">wyatt<b>.</b>worldwide</a><nav aria-label="Pages"><a href="${b}/">hub</a><a href="${b}/free" aria-current=page>guides</a><a href="${b}/blog">log</a></nav></header>
<main id="main" class="stage g-stage">
${body}
</main>
<footer class="foot">
  <p>AI for your business → <a href="https://teroir.com/?src=wyattworldwide">teroir.com</a></p>
</footer>
</body>
</html>
`;

// the locked page (paid guides only): what /free already shows for this guide
function locked(b, g) {
  const usd = `$${Math.round(g.price / 100)}`;
  return shell(b, g.title, `  <p class="label"><a href="${b}/free#guides">← all guides</a></p>
  <article class="card g-locked">
    <p class="label">guide · locked</p>
    <h1>${esc(g.title)}</h1>
    <p>${esc(g.blurb)}</p>
    <p class="price">${esc(usd)}</p>
    <form action="/api/checkout" method="post"><input type="hidden" name="item" value="${esc(g.id)}"><input type="hidden" name="src" value="guide-page">
      <button class="btn wide" type="submit">unlock · ${esc(usd)} <span aria-hidden="true">→</span></button></form>
    <p class="note">Already have it? Open the link in your email on this device.</p>
  </article>`);
}

// The card's tips: one per section of the guide, in the guide's own words (the section's heading and its first line).
// Plain text. The cover, the checklist and the closing page are not tips.
const TEXT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
const plainText = h => String(h).replace(/<[^>]+>/g, '').replace(/&(#39|[a-z]+);/g, (m, k) => TEXT[k] ?? m).replace(/\s+/g, ' ').trim();
function tipsOf(html) {
  const out = [];
  for (const sec of String(html).split(/<section class="g-page/).slice(1)) {
    const h = /<h2>([\s\S]*?)<\/h2>/.exec(sec), p = h && /<p>([\s\S]*?)<\/p>/.exec(sec.slice(h.index));
    if (!h || !p) continue;
    const head = plainText(h[1]), line = plainText(p[1]);
    if (!head || !line || /^checklist$/i.test(head) || /teroir/i.test(head + ' ' + line)) continue;   // a tip is a tip: the closing page about Teroir is not one
    out.push({ h: head, p: line });
  }
  return out;
}
const open = (b, g, html) => shell(b, g.title, `  <p class="label"><a href="${b}/free#guides">← all guides</a></p>
  <article class="card post g-open">
    <p class="label">${g.paidOnly ? 'your guide' : 'free guide'}</p>
    <h1>${esc(g.title)}</h1>
    <p class="g-get"><a class="btn-ghost" href="/api/g?id=${esc(g.id)}&amp;pdf=1">download the PDF <span aria-hidden="true">↓</span></a></p>
    <div class="post-body g-body">
${html}
    </div>
    <p class="g-get"><a class="btn-ghost" href="/api/g?id=${esc(g.id)}&amp;pdf=1">download the PDF <span aria-hidden="true">↓</span></a></p>
  </article>`);
const plain = (b, title, msg) => shell(b, title, `  <article class="card"><h1>${esc(title)}</h1><p>${esc(msg)}</p><p><a href="${b}/free#guides">Back to the guides</a></p></article>`);

module.exports = async (req, res) => {
  if (req.query?.lib === '1') return require('./_library_route')(req, res); // /api/library (see that file)
  headers(res);
  const html = (status, body) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.status(status).send(body); };
  const b = L.base(req);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET'); return html(405, plain(b, 'Guide', 'This page only opens with a normal visit.')); }
  const id = G.clean(req.query?.id, 40), g = Object.hasOwn(G.BY_ID, id) ? G.BY_ID[id] : null;   // hasOwn: "constructor" is not a guide
  if (!g) return html(404, plain(b, 'Guide not found', 'There is no guide at this address.'));
  let lib;
  try {
    if (req.query?.k) {
      // an emailed link: sign the device in, then send the visitor to the clean address (the token leaves the URL)
      const { lib: more, grants } = L.fromTokens(req.query.k);
      L.grant(req, res, more);
      for (const e of new Set(grants.filter(x => x.guide).map(x => x.email))) await S.opened(e); // a friend's guide opened (never throws)
      res.setHeader('Location', `${b}/g/${g.id}`);
      return res.status(303).end();
    }
    lib = L.read(req);
  } catch (e) { console.error('guide page', e.message); return html(500, plain(b, 'Guides are not available right now', 'Please email wyatt@teroir.com.')); }
  const card = req.query?.card === '1';
  // THE LOCK: a paid guide needs the library cookie; a free one is open to everyone
  if (g.paidOnly && !L.holds(lib, g.id)) return card ? res.status(403).json({ ok: false, error: 'locked' }) : html(403, locked(b, g));
  try {
    if (card) {
      const text = await pageText(g.id);
      return res.status(200).json({ ok: true, id: g.id, name: g.name, title: g.title, tips: tipsOf(text), html: text });
    }
    if (req.query?.pdf === '1') {
      const pdf = await G.decrypt(fs.readFileSync(file(g.id, 'pdf')));
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="WyattWorldwide - ${g.title.replace(/[^\w ,.'-]/g, '')}.pdf"`);
      res.removeHeader('Content-Security-Policy'); // browsers' own PDF viewers need their defaults
      return res.status(200).send(pdf);
    }
    return html(200, open(b, g, await pageText(g.id)));
  } catch (e) {
    console.error('guide page read failed', g.id, e.message);
    if (card) return res.status(500).json({ ok: false, error: 'read' });
    return html(500, plain(b, 'That guide could not be opened', 'Please email wyatt@teroir.com and Wyatt will send it directly.'));
  }
};
// The deploy's self-check of the lock (GET /api/guide?check=1 runs it inside the real runtime, with the real key and
// files). It asks this handler the way a visitor would, in memory only: no cookie leaves, no guide text leaves.
// Paid guides must be shut without the cookie (page, card, PDF) and open with it; a free guide must be open to everyone.
// -> true, or throws naming the step that failed.
async function gateCheck() {
  const D = require('./_districts');
  const ask = async (id, cookie, extra = {}) => {
    const out = { headers: {} };
    const res = { setHeader(k, v) { out.headers[k.toLowerCase()] = v; return res; }, removeHeader(k) { delete out.headers[k.toLowerCase()]; return res; },
      status(c) { out.code = c; return res; }, send(x) { out.body = x; return res; }, json(x) { out.body = JSON.stringify(x); return res; }, end() { return res; } };
    await module.exports({ method: 'GET', query: { id, ...extra }, headers: { host: 'www.wyattworldwide.com', ...(cookie ? { cookie } : {}) } }, res);
    return out;
  };
  const must = (ok, step) => { if (!ok) throw new Error(`gate check: ${step}`); };
  const soon = Date.now() + 60e3, cookie = lib => `${L.COOKIE}=${L.pack({ g: {}, p: {}, ...lib })}`;
  const lab = D.BY_DISTRICT['the-lab'], paid = G.GUIDES.filter(g => g.price), free = G.GUIDES.find(g => !g.price);   // by the list's price, not by what the lock thinks
  const inLab = paid.find(g => lab.guides.includes(g.id)), notLab = paid.find(g => !lab.guides.includes(g.id));
  must(inLab && notLab && free, 'the list holds a Lab upgrade, another upgrade and a free guide');
  // sentences of the guide itself (not its public title or blurb)
  const samplesOf = async g => {
    const runs = (await pageText(g.id)).split(/<[^>]+>/).map(x => x.trim()).filter(x => x.length >= 48 && !x.includes(g.title) && !x.includes(g.blurb));
    const samples = [0.15, 0.4, 0.65, 0.9].map(f => runs[Math.floor(runs.length * f)]).filter(Boolean).map(x => x.slice(0, 48));
    must(samples.length === 4, `${g.id} has page text`);
    return samples;
  };
  const cardOf = out => { try { return JSON.parse(out.body); } catch { return {}; } };
  // PAID: nothing of the guide leaves without the cookie; everything opens with it
  for (const g of [inLab, notLab]) {
    const samples = await samplesOf(g), leaks = body => typeof body !== 'string' || samples.some(x => body.includes(x)) || /pdf=1|"tips"|"html"/.test(body);
    const shut = await ask(g.id);
    must(shut.code === 403 && !leaks(shut.body), `${g.id} is locked without a cookie`);
    const noPdf = await ask(g.id, null, { pdf: '1' });
    must(noPdf.code === 403 && !leaks(noPdf.body), `${g.id} PDF is locked without a cookie`);
    const noCard = await ask(g.id, null, { card: '1' });
    must(noCard.code === 403 && !leaks(noCard.body), `${g.id} card (tips and text) is locked without a cookie`);
    const mine = cookie({ g: { [g.id]: soon } });
    const yes = await ask(g.id, mine);
    must(yes.code === 200 && samples.every(x => yes.body.includes(x)), `${g.id} opens for its buyer`);
    const card = await ask(g.id, mine, { card: '1' }), cj = cardOf(card);
    must(card.code === 200 && cj.ok && cj.tips.length >= 3 && cj.tips.every(t => t.h && t.p && !/<[a-z\/!]/i.test(t.h + t.p)) && samples.every(x => cj.html.includes(x)), `${g.id} card opens for its buyer`);
    const pdf = await ask(g.id, mine, { pdf: '1' });
    must(pdf.code === 200 && Buffer.from(pdf.body).subarray(0, 5).toString('latin1') === '%PDF-', `${g.id} PDF opens for its buyer`);
    const forged = mine.slice(0, -2) + (mine.endsWith('AA') ? 'BB' : 'AA');
    must((await ask(g.id, forged)).code === 403 && (await ask(g.id, forged, { card: '1' })).code === 403, `${g.id} refuses a changed cookie`);
    must((await ask(g.id, cookie({ g: { [g.id]: Date.now() - 1000 } }))).code === 403, `${g.id} refuses an ended grant`);
  }
  // FREE: open to everyone, with no cookie (page, card, PDF)
  {
    const samples = await samplesOf(free), page = await ask(free.id), card = cardOf(await ask(free.id, null, { card: '1' })), pdf = await ask(free.id, null, { pdf: '1' });
    must(page.code === 200 && samples.every(x => page.body.includes(x)), `${free.id} (free) opens with no cookie`);
    must(card.ok && card.tips.length >= 3 && samples.every(x => card.html.includes(x)), `${free.id} (free) card opens with no cookie`);
    must(pdf.code === 200 && Buffer.from(pdf.body).subarray(0, 5).toString('latin1') === '%PDF-', `${free.id} (free) PDF opens with no cookie`);
  }
  const pass = cookie({ p: { 'the-lab': soon } });
  must((await ask(inLab.id, pass)).code === 200, 'a Lab pass opens a Lab guide');
  must((await ask(notLab.id, pass)).code === 403, 'a Lab pass does not open a guide outside The Lab');
  must((await ask(notLab.id, cookie({ p: { 'rooftop-hq': soon } }))).code === 200, 'the all-access pass opens every guide');
  must((await ask(notLab.id, cookie({ g: { [inLab.id]: soon } }))).code === 403, 'one guide does not open another');
  return true;
}
Object.assign(module.exports, { pageText, locked, CSP, gateCheck, tipsOf });
