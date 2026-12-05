// wyattworldwide.com library sign-in and status (api/_library.js holds the rules; api/g.js is the gate).
// Served at /api/library: vercel.json rewrites that address to /api/g?lib=1 and api/g.js hands the request here.
// It is not a function of its own because the old Vercel project allowed 12 functions (Vercel was retired 12-05; the address stays).
//   GET  /api/library                 -> { ok, open: [guide ids this device holds], passes: [district ids] }; only ids, never guide text
//   GET  /api/library?k=<links>&to=<id>  the emailed "Open your library" link: checks the links it carries, sets the
//                                     cookie, then goes to that guide's page, or to the guide cards on /free
//   POST /api/library { k: [links] }  the same check for passes this device already keeps (ww/free.js); the answer adds
//                                     kept: [district ids those links prove]
// A link is a guide link's token or a district pass token, comma-separated. A bad or expired link adds nothing.
const G = require('./_guides');
const L = require('./_library');
const S = require('./_share');

const status = lib => ({ ok: true, open: L.openIds(lib), passes: Object.keys(lib.p) });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Referrer-Policy', 'same-origin');
  try {
    if (req.method === 'POST') {
      const b = typeof req.body === 'object' && req.body ? req.body : {};
      const k = Array.isArray(b.k) ? b.k.filter(x => typeof x === 'string').slice(0, 20).join(',') : typeof b.k === 'string' ? b.k : '';
      const more = L.fromTokens(k).lib, lib = L.grant(req, res, more);
      return res.status(200).json({ ...status(lib), kept: Object.keys(more.p) }); // kept: the passes these links prove (this device holds the link itself)
    }
    if (req.method !== 'GET') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ ok: false, error: 'method' }); }
    if (req.query?.k === undefined) return res.status(200).json(status(L.read(req)));
    const { lib: more, grants } = L.fromTokens(req.query.k);
    const lib = L.grant(req, res, more);
    for (const e of new Set(grants.filter(x => x.guide).map(x => x.email))) await S.opened(e); // a friend's guide opened (never throws)
    const to = G.BY_ID[G.clean(req.query.to, 40)];
    // the address is built from our own list, never from the request
    res.setHeader('Location', `${L.base(req)}${to && L.holds(lib, to.id) ? `/g/${to.id}` : `/free${grants.length ? '' : '?link=old'}#guides`}`);
    return res.status(303).end();
  } catch (e) {
    console.error('library', e.message);
    return res.status(500).json({ ok: false });
  }
};
