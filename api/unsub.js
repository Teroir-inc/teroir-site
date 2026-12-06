// wyattworldwide.com/api/unsub?t=<signed token>: unsubscribe from the marketing emails (not receipts or deliveries).
// GET shows a confirm button (link scanners in mail filters follow GETs, so a GET alone never unsubscribes).
// POST does it: mail apps' one-click (RFC 8058, body List-Unsubscribe=One-Click) and the confirm button both POST.
// The opt-out is stored on every Stripe customer with that email (metadata unsub, unsub_at, unsub_how).
const G = require('./_guides');
const M = require('./_marketing');

const R = require('./_room');
const L = require('./_library');
// a page of the night room (ww/read.css): the words are ours, the frame is api/_room.js. No script, nothing from outside.
const page = (req, title, body) => R.room({ b: L.base(req), title, sign: 'email', room: 'night', back: false, body: `<article>${body}</article>` });

module.exports = async (req, res) => {
  const t = G.clean(req.query?.t, 600);
  const v = G.verify(t);
  const ok = v && v.d === 'unsub' && v.x > Date.now() && G.EMAIL_RE.test(v.e);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy', R.CSP);
  if (!ok) return res.status(400).send(page(req, 'Link not valid', '<h1>That link is not valid.</h1><p>Reply to any of our emails and we will take you off the list by hand.</p>'));
  if (req.method === 'GET') {
    return res.status(200).send(page(req, 'Unsubscribe', `<h1>Unsubscribe?</h1><p>You will stop getting the guide tips and offers. Receipts and the guides you bought still work.</p>
<form method="post" action="/api/unsub?t=${encodeURIComponent(t)}">${R.door('Unsubscribe')}</form>`));
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).end(); }
  const oneClick = /List-Unsubscribe=One-Click/.test(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));
  const meta = { unsub: 'true', unsub_at: new Date().toISOString(), unsub_how: 'link' };
  try {
    const found = await M.customersOf(v.e);
    for (const c of found) if (c.metadata?.unsub !== 'true') await G.stripe('POST', `customers/${c.id}`, { metadata: meta });
    if (!found.length) await G.stripe('POST', 'customers', { email: v.e, description: 'Unsubscribed (wyattworldwide.com)', metadata: { brand: G.BRAND, ...meta } });
  } catch (e) {
    console.error('unsub failed', e.message); // loud: the person asked to stop and we could not record it
    await G.notify('UNSUBSCRIBE FAILED', [`Could not record an unsubscribe: ${e.message}`, `Email: ${v.e}`, 'Take them off by hand (Stripe customer metadata unsub=true).'], undefined, { kind: 'failure' });
    return res.status(502).send(page(req, 'Try again', '<h1>Something went wrong.</h1><p>Please reply to any of our emails and we will take you off the list by hand.</p>'));
  }
  if (oneClick) return res.status(200).send('ok');
  return res.status(200).send(page(req, 'Unsubscribed', `<h1>You are unsubscribed.</h1><p>No more tips or offers. Your guides and passes still work.</p><p class="plain"><a href="${L.base(req)}/">wyattworldwide.com</a></p>`));
};
