// /api/footer?n=<nonce>: proves which postal address this deployment puts under marketing email (FOOTER_POSTAL), without
// ever showing it. The server's footer job (cloudflare/footer_postal.py) asks after it changes the address, and compares the
// answer with one it works out itself. Owner 12-06: his home address is never shown; a mailbox address replaces it.
// The answer is an HMAC keyed with CRON_SECRET over the caller's nonce and the address, so it says nothing to anyone who
// does not hold the secret, and it cannot be replayed. No secret set (previews): always 401. Never logs, never caches.
const crypto = require('crypto');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET || '';
  const want = Buffer.from(`Bearer ${secret}`), got = Buffer.from(String(req.headers.authorization || ''));
  if (!secret || got.length !== want.length || !crypto.timingSafeEqual(got, want)) return res.status(401).json({ ok: false });
  const n = String(req.query.n || '');
  if (!/^[0-9a-f]{32,64}$/.test(n)) return res.status(400).json({ ok: false });
  const postal = String(process.env.FOOTER_POSTAL || '').trim();
  return res.status(200).json({ ok: true, set: postal !== '', proof: crypto.createHmac('sha256', secret).update(`${n}\n${postal}`).digest('hex') });
};
