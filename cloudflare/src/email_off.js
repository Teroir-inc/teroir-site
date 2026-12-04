// Cloudflare rewrites email addresses in every HTML page it proxies (readers without JavaScript see "[email protected]").
// Its documented opt-out is a comment pair around each address. build.py marks the static pages; this marks the pages
// a handler writes (error pages and the like). Only comments are added: stripping them gives the input back.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
// in order: blocks left as they are | comments | a whole mailto link (group 2) | any other tag
const PIECE = /<(script|style|textarea|noscript|xmp|template|title)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->|(<a\b[^>]*\bhref\s*=\s*["']mailto:[^>]*>[\s\S]*?<\/a\s*>)|<[^>]*>/gi;
const wrap = x => '<!--email_off-->' + x + '<!--/email_off-->';

export function emailOff(html) {
  const m = /<body\b[^>]*>/i.exec(html);
  const at = m ? m.index + m[0].length : 0, body = html.slice(at);
  let out = '', pos = 0;
  for (const t of body.matchAll(PIECE)) {
    out += body.slice(pos, t.index).replace(EMAIL, wrap) + (t[2] ? wrap(t[0]) : t[0]);
    pos = t.index + t[0].length;
  }
  return html.slice(0, at) + out + body.slice(pos).replace(EMAIL, wrap);
}
