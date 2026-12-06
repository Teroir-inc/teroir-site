// wyattworldwide.com/api/guide?t=<signed token> (teroir.com/api/guide still works for older emails): serves one guide PDF to the email it was sent to, until the link expires.
const fs = require('fs');
const path = require('path');
const G = require('./_guides');
const S = require('./_share');
const L = require('./_library');
const R = require('./_room');
// a download link that does not work: a page of the guides room (ww/read.css; the frame is api/_room.js)
const page = (req, res, status, msg) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Content-Security-Policy', R.CSP);
  return res.status(status).send(R.room({ b: L.base(req), title: 'Your guide', sign: 'guides', room: 'night', back: null, here: 'guides',   // the band is the page's heading: no words added
    body: `<article><p>${msg}</p><p class="plain"><a href="mailto:wyatt@teroir.com">wyatt@teroir.com</a></p>${R.door('guides', `${L.base(req)}/free`)}</article>` }));
};

const file = id => path.join(__dirname, '..', 'guides', `${id}.pdf.enc`);
// GET /api/guide?check=1: the deploy smoke's proof that this runtime can open what it sells (every guide file is
// there, and one decrypts to a PDF) and keeps the rest shut (the guide pages' lock). It answers only yes or no; no guide content leaves.
// A pass is kept for five minutes in this worker instance: the address is public, so it must not redo the work on
// every hit. A new deploy is a new instance, so the deploy's own check always runs in full. A failure is never kept.
const CHECK_KEEP = 5 * 60e3;
let passedAt = 0;
async function selfCheck(res) {
  res.setHeader('Cache-Control', 'no-store');
  const yes = () => res.status(200).json({ ok: true, guides: G.GUIDES.length, pages: G.GUIDES.length, gate: 'locked' });
  if (Date.now() - passedAt < CHECK_KEEP) return yes();
  try {
    const missing = G.GUIDES.filter(g => !fs.existsSync(file(g.id))).map(g => g.id);
    if (missing.length) throw new Error(`missing ${missing.join(',')}`);
    const pdf = await G.decrypt(fs.readFileSync(file(G.GUIDES[0].id)));
    if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('not a PDF');
    // the guide pages (/g/<id>): every page file is there, and the lock holds (api/g.js gateCheck: locked without the
    // library cookie, open with it, a pass opens only what it holds)
    const pages = G.GUIDES.filter(g => !fs.existsSync(file(g.id).replace(/\.pdf\.enc$/, '.html.enc'))).map(g => g.id);
    if (pages.length) throw new Error(`missing pages ${pages.join(',')}`);
    await require('./g').gateCheck();
    passedAt = Date.now();
    return yes();
  } catch (e) {
    console.error('guide self-check failed', e.message);
    return res.status(500).json({ ok: false });
  }
}

module.exports = async (req, res) => {
  if (req.query?.check === '1' && !req.query?.t) return selfCheck(res); // a download link is never answered by the check
  let tok;
  try { tok = G.verify(req.query?.t); } catch (e) { console.error('guide', e.message); return page(req, res, 500, 'Downloads are not available right now. Please email wyatt@teroir.com.'); }
  if (!tok || !G.BY_ID[tok.d]) return page(req, res, 404, 'This download link is not valid. Check that you copied the whole link from your email.');
  if (Date.now() > tok.x) return page(req, res, 410, 'This download link has expired. Reply to the email it came in and Wyatt will send you a fresh one.');
  await S.opened(tok.e); // a friend's guide opened: counts toward their inviter's share rewards (never throws)
  try {
    const pdf = await G.decrypt(fs.readFileSync(file(tok.d)));
    L.grant(req, res, { g: { [tok.d]: tok.x }, p: {} }); // this link also opens the guide's page on this device (api/g.js)
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="WyattWorldwide - ${G.BY_ID[tok.d].title.replace(/[^\w ,.'-]/g, '')}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    return res.status(200).send(pdf);
  } catch (e) {
    console.error('guide read failed', tok.d, e.message);
    return page(req, res, 500, 'That guide could not be opened. Please email wyatt@teroir.com and Wyatt will send it directly.');
  }
};
module.exports.recheck = () => { passedAt = 0; }; // tests: forget the kept pass
