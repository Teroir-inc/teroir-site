// A web address written out in a lesson becomes a real link (owner 12-06: "urls ... should be clickable links not static
// urls"). Input is the lesson's rendered, escaped HTML. Only text is touched: never a tag, never text already inside a
// link, and never a code block (those are prompts to copy as they are).
// https only. Our own names may be written bare (wyattworldwide.com/free). A link inside wyattworldwide.com becomes a
// plain path and opens in place; any other link opens in a new tab.
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// A bare name must end where the name ends: teroir.com.other.site and teroir.community are not ours, so they are left alone.
const ADDR = /https:\/\/[^\s<>"']+|(?:www\.)?(?:wyattworldwide|teroir)\.com(?:\/[^\s<>"']*|(?![\w-]|\.\w))/gi;
const WW = /^(?:www\.)?wyattworldwide\.com$/i;

function linkText(text) {
  return text.replace(ADDR, (m, at, all) => {
    const bare = !/^https:\/\//i.test(m);
    if (bare && /[\w@.\/-]/.test(all[at - 1] || '')) return m;                      // part of an email address or a longer name
    let raw = m;
    const cut = raw.search(/&(?:quot|#39|#x27|lt|gt);/i); if (cut >= 0) raw = raw.slice(0, cut);   // an escaped quote or bracket ends the address
    raw = raw.replace(/[.,;:!?)\]]+$/, '');                                          // so does the sentence's own punctuation
    let u;
    try { u = new URL((bare ? 'https://' : '') + raw.replace(/&amp;/g, '&')); } catch { return m; }
    if (u.protocol !== 'https:' || !u.hostname.includes('.') || u.username || u.password) return m;
    if (bare && !/^(?:www\.)?(?:wyattworldwide|teroir)\.com$/i.test(u.hostname)) return m;
    const inside = WW.test(u.hostname);
    // a path inside our site starts with ONE slash: "//other.site" (also written "/\\other.site" or "/..//other.site") would leave it
    const href = inside ? (u.pathname.replace(/^\/+/, '/') + u.search + u.hash) : u.href;
    const label = u.hostname.replace(/^www\./i, '') + (u.pathname === '/' ? '' : u.pathname.replace(/\/$/, ''));
    return `<a href="${esc(href)}"${inside ? '' : ' rel="noopener" target="_blank"'}>${esc(label)}</a>${m.slice(raw.length)}`;
  });
}

function linkify(html) {
  let skip = 0;
  return String(html).split(/(<[^>]*>)/).map(part => {
    if (part[0] === '<') {
      const t = /^<(\/)?(a|pre|code)\b/i.exec(part);
      if (t) skip = Math.max(0, skip + (t[1] ? -1 : 1));
      return part;
    }
    return skip ? part : linkText(part);
  }).join('');
}

module.exports = { linkify };
