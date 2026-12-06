// The frame of a reading room on wyattworldwide.com, for the pages the worker writes (the guide reader, a locked guide,
// confirm, unsubscribe, a download link that no longer works). The look is ww/read.css: a band of lit dots with the
// room's name in dots, one line of ways out, a cream sheet. No script, one stylesheet (two on a guide: its drawn blocks).
// The log's static pages use the same frame (scripts/blog_build.js); cloudflare/test_reading.mjs checks both.
// NOTHING a visitor typed goes into a page unescaped: callers pass their own fixed words and escaped values.
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The stylesheets ride INSIDE the page (a phone on a slow network paints after one round trip, not two; measured with
// scripts/ww_read/perf.py), exactly as cloudflare/build.py does for the log's static pages: comments out, line breaks to
// spaces, nothing else. The files are ww/read.css (every room) and ww/guide.css (an open guide's drawn blocks); the
// worker bundle carries both (build.py). A missing or odd file stops the page loudly; it never ships unstyled.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
function sheet(name) {
  const css = fs.readFileSync(path.join(__dirname, '..', 'ww', name)).toString('utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, ' ').trim();
  if (!css || css.includes('<')) throw new Error(`ww/${name} cannot be put inside a page as it is`);
  return { css, hash: `'sha256-${crypto.createHash('sha256').update(css).digest('base64')}'` };
}
const SHEETS = { read: sheet('read.css'), guide: sheet('guide.css') };
// These pages run no script and load nothing from outside. The only styles allowed are those two sheets, by their
// hashes (so nothing else on a page can style it). The dot font sits inside read.css (data:); a guide's drawn blocks
// use the PDF's fonts from this site. Forms may post to this site and follow Stripe Checkout's redirect.
const CSP = `default-src 'none'; style-src ${SHEETS.read.hash} ${SHEETS.guide.hash}; font-src 'self' data:; img-src 'self' data:; ` +
  "form-action 'self' https://checkout.stripe.com; base-uri 'none'; frame-ancestors 'none'";

const ROOMS = { guides: 'room-guides', night: 'room-night', log: 'room-log' };
// room({ b, title, sign, room, back, here, body, css }) -> the whole page
//   b      the site's base ('' on wyattworldwide.com, '/ww' on a preview host)
//   title  the tab's title (escaped here)
//   sign   the word in the band, one word, lowercase (ours, never a visitor's)
//   room   'guides' | 'night' | 'log': which sky
//   back   where the band leads (a path on this site); null: the sign is the page's h1; false: the sign is only a picture
//          (a band that leads somewhere is a big way back to tap; the bar holds the ways out for keyboard and screen reader)
//   here   'guides' | 'log' | null: the way out that is marked as where you are
//   body   the sheet's HTML (already escaped by the caller)
//   blocks true on an open guide: its drawn blocks' styles (ww/guide.css) come too
function room({ b = '', title, sign, room = 'guides', back = null, here = null, body, blocks = false }) {
  const cur = k => (here === k ? ' aria-current="page"' : '');
  const band = back ? `<a class="band band-s" href="${esc(b + back)}" aria-hidden="true" tabindex="-1"><span class="sign">${esc(sign)}</span></a>`
    : back === false ? `<div class="band band-s" aria-hidden="true"><span class="sign">${esc(sign)}</span></div>` : `<h1 class="band band-s"><span class="sign">${esc(sign)}</span></h1>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)} — wyatt worldwide</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0b0a12">
<meta name="color-scheme" content="light">
<link rel="icon" href="/ww/favicon.svg" type="image/svg+xml">
<style>${SHEETS.read.css}</style>
${blocks ? `<style>${SHEETS.guide.css}</style>\n` : ''}</head>
<body class="${ROOMS[room] || ROOMS.guides}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  ${band}
  <nav class="bar" aria-label="Pages"><a class="mark" href="${esc(b)}/">wyatt<b>.</b>worldwide</a><span><a href="${esc(b)}/free"${cur('guides')}>guides</a><a href="${esc(b)}/blog"${cur('log')}>log</a></span></nav>
</header>
<main id="main" class="sheet">
${body}
</main>
<footer class="foot">
  <nav aria-label="Elsewhere"><a href="https://teroir.com/privacy">privacy</a><a href="https://teroir.com/?src=wyattworldwide">teroir.com</a></nav>
</footer>
</body>
</html>
`;
}
// a door: the one way on, as a small lit sign. A link (href) or a form's button (no href). A long label gets smaller
// dots, so it fits a phone (the sign never wraps).
const door = (label, href) => {
  if (String(label).length > 18) throw new Error(`door label too long for a phone: ${label}`);   // 18 letters of small dots is about the sheet's width at 390 px
  const cls = String(label).length > 13 ? 'door door-s' : 'door';
  const sign = `<span class="sign">${esc(label)} <span aria-hidden="true">›</span></span>`;
  return href ? `<a class="${cls}" href="${esc(href)}">${sign}</a>` : `<button class="${cls}" type="submit">${sign}</button>`;
};
module.exports = { room, door, esc, CSP, SHEETS };
