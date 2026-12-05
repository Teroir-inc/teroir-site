// wyattworldwide.com/free?paid=<session>: after Stripe Checkout, check the payment, show the download links, and email them once.
// The Stripe webhook (api/stripe-webhook) also delivers, so a buyer who closes the tab still gets the email.
const G = require('./_guides');
const L = require('./_library');

module.exports = async (req, res) => {
  const id = G.clean(req.query?.session, 200);
  if (!/^cs_(test|live)_\w+$/.test(id)) return res.status(400).json({ ok: false, error: 'session' });
  try {
    const s = await G.stripe('GET', `checkout/sessions/${id}`, { expand: ['payment_intent'] });
    if (s.payment_status !== 'paid') return res.status(402).json({ ok: false, error: 'unpaid' });
    const { email, links, pass } = await G.deliver(s);
    // the buyer is back from Stripe on this device: sign it into the library, so the cards open without the email
    L.grant(req, res, L.fromTokens([...links.map(l => G.tokenOf(l.url)), ...(pass ? [G.tokenOf(pass.url)] : [])].join(',')).lib);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, email, links, pass });
  } catch (e) {
    console.error('order failed', e.message);
    return res.status(502).json({ ok: false, error: 'stripe' });
  }
};
