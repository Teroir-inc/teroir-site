// wyattworldwide.com/d/<district>: GET /api/district?d=<id>&k=<pass token>.
// Without a valid pass it returns only what the locked panel shows (name, price). With one, the lessons and signed
// download links for that email. A free district (Free Street) is open without a pass: its lessons, and no downloads. Tokens are the same HMAC links as guide downloads; nothing is stored.
const G = require('./_guides');
const D = require('./_districts');
const L = require('./_lessons.json');
const LIB = require('./_library');
const C = require('./_catalog');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, error: 'method' }); }
  const d = D.BY_DISTRICT[G.clean(req.query?.d, 40)];
  if (!d || d.status === 'link') return res.status(404).json({ ok: false, error: 'district' });
  const pub = { id: d.id, name: d.name, status: d.status, kind: d.kind, line: d.line, price: d.price };
  const keys = String(req.query?.k || '').split(',').map(k => G.clean(k, 600)).filter(Boolean).slice(0, 6);
  let pass = null;
  for (const k of keys) {
    const t = G.verify(k);
    if (t && /^district:/.test(t.d) && t.x > Date.now() && G.EMAIL_RE.test(t.e) && D.opens(t.d.slice(9), d.id)) { pass = t; break; }
  }
  // every good pass this device sent also signs it into the library: the guide cards on /free open (api/_library.js)
  LIB.grant(req, res, LIB.fromTokens(keys.join(',')).lib);
  const free = d.free === true && d.status === 'open'; // Free Street: open to everyone, with or without a pass
  if ((!pass && !free) || d.status !== 'open') return res.status(200).json({ ok: true, open: false, district: pub });
  const email = pass ? pass.e : ''; // no pass: nobody to sign download links for (a free district holds no guides)
  const guides = !email ? [] : (d.guides === 'all' ? G.GUIDES.map(g => g.id) : d.guides).map(id => G.BY_ID[id]).filter(Boolean).map(g => ({ id: g.id, title: g.title, url: G.linkFor(g.id, email, 30) }));
  const reads = (L[d.id] || []).map(({ slug, title, description }) => ({ slug, title, description }));
  // where the page sends a visitor next, so no button has to lead back to the page it is on: a free district's first
  // step out is the first free guide; every district names the open district after it (the last one names none)
  const after = D.BY_DISTRICT[D.OPEN[D.OPEN.indexOf(d.id) + 1]], first = free ? C.FREE[0] : null;
  const next = { guide: first ? { id: first.id, name: first.name } : null, district: after ? { id: after.id, name: after.name } : null };
  return res.status(200).json({ ok: true, open: true, district: pub, email, guides, lessons: d.lessons, reads, next });
};
