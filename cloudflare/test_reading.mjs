// node cloudflare/test_reading.mjs : the READING pages of wyattworldwide.com (ww/read.css; the log built by
// scripts/blog_build.js). Run in the deploy. It keeps four promises:
//   one look    read.css's palette holds the same values as ww/tokens.css and the dot world's own colours
//   efficient   a reading page is its HTML plus ONE stylesheet: no script file, no web-font or other outside request,
//               and both stay inside a size budget
//   comfortable every heading and sign can be drawn by the dot font (no letter falls back to another font); motion
//               is off under reduced motion
//   his words   every built log page is exactly what the template makes from its post (nothing hand-edited, nothing stale)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (cond, what) => { if (!cond) { console.error(`FAIL: ${what}`); process.exit(1); } n++; };

const css = read('ww/read.css'), tokens = read('ww/tokens.css'), portal = read('ww/portal/portal.css');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const valueOf = (sheet, name) => { const m = new RegExp(`(?:^|[;{\\s])${name}\\s*:\\s*([^;}]+)`).exec(noComments(sheet)); return m ? m[1].trim().replace(/\s+/g, ' ').toLowerCase() : null; };

// ---- one look
for (const name of ['--ink', '--cream', '--muted', '--coral', '--peach', '--pink', '--cyan', '--line-dim', '--edge', '--text-label', '--track-label']) {
  const a = valueOf(css, name), b = valueOf(tokens, name);
  ok(a && b && a.replace(/ /g, '') === b.replace(/ /g, ''), `read.css ${name} (${a}) is ww/tokens.css's (${b})`);
}
ok(valueOf(css, '--dot-night') === '#0b0a12' && portal.includes('#0b0a12'), "the night is the portal screen's own colour");
// the status line's colours, once the world's portal.css carries a status line (shared renderer, 12-06)
if (portal.includes('.portal-status')) for (const name of ['--dot-dim', '--dot-amber', '--dot-lit']) ok(portal.includes(valueOf(css, name)), `read.css ${name} is a colour of the portal's status line`);

// ---- efficient: the stylesheet
const bare = noComments(css);
ok(!/@import/.test(bare) && [...bare.matchAll(/url\(([^)]*)\)/g)].every(m => m[1].startsWith('data:font/woff2;base64,')), 'read.css asks for nothing: no @import, no url() but the font inside it');
const font = /url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/.exec(css);
ok(font && Buffer.from(font[1], 'base64').equals(fs.readFileSync(path.join(ROOT, 'scripts/ww_read/dots.woff2'))), 'the dot font inside read.css is scripts/ww_read/dots.woff2 (made by dotfont.py)');
const gz = s => zlib.gzipSync(s, { level: 9 }).length;
ok(css.length <= 24000 && gz(css) <= 8000, `read.css stays small (${css.length} bytes, ${gz(css)} gzipped; budget 24000 / 8000)`);
ok(/prefers-reduced-motion:\s*reduce\)\s*\{[^}]*view-transition[^}]*animation:none/.test(bare), 'reduced motion: the room-to-room transition is off');
ok(!/animation:[^;}]*infinite/.test(bare), 'nothing on a reading page moves on its own');
ok(/@view-transition\{navigation:auto\}/.test(bare), 'rooms opt in to the page transition (browsers without it load the page plainly)');

// ---- the pages
const chars = new Set([...read('scripts/ww_read/dotfont.chars.txt')]);
const TEXT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
const text = h => h.replace(/<[^>]+>/g, '').replace(/&(#39|[a-z]+);/g, (m, k) => TEXT[k] ?? m);
function checkPage(name, html, { budget = 14000 } = {}) {
  const head = html.slice(0, html.indexOf('</head>'));
  const sheets = [...head.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map(m => /href="([^"]+)"/.exec(m[0])[1]);
  ok(sheets.length === 1 && sheets[0] === '/ww/read.css', `${name}: one stylesheet, /ww/read.css (found ${sheets.join(', ') || 'none'})`);
  ok(!/<script(?![^>]*type="application\/ld\+json")/.test(html), `${name}: no script`);
  ok(!/fonts\.g(oogleapis|static)\.com|rel="preconnect"/.test(html), `${name}: no web-font request`);
  ok(!/<img\b|<video\b|<canvas\b|<iframe\b/.test(html.replace(/<div class="post-body[\s\S]*?<\/div>\s*(?:<a class="door|<\/article>)/, '')), `${name}: no image, video or canvas in the page's frame`);
  ok(!/\sstyle="/.test(html), `${name}: no inline styles`);
  ok(html.length <= budget || /class="post-body/.test(html), `${name}: the frame is small (${html.length} bytes)`);
  ok(/<header class="top">[\s\S]*class="band[\s\S]*class="sign"[\s\S]*<nav class="bar"/.test(html) && /<main id="main" class="sheet">/.test(html) && /<a class="skip" href="#main">/.test(html), `${name}: the room's frame (band, ways out, sheet, skip link)`);
  ok((html.match(/<h1\b/g) || []).length === 1, `${name}: one h1`);
  // words in the frame: one or two each
  for (const nav of html.match(/<nav\b[\s\S]*?<\/nav>/g) || []) for (const a of nav.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) || []) {
    const words = text(a).trim().split(/\s+/).filter(Boolean);
    ok(words.length >= 1 && words.length <= 2, `${name}: a way out is one or two words ("${text(a).trim()}")`);
  }
  // every letter a dot heading or sign needs is in the dot font
  const dotted = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>|<h2\b[^>]*>([\s\S]*?)<\/h2>|class="sign">([\s\S]*?)<\/span>\s*<\/(?:a|h1|button)>|class="(?:price|dots)">([\s\S]*?)<\/p>/g)].map(m => text(m[1] ?? m[2] ?? m[3] ?? m[4]));
  ok(dotted.length >= 1, `${name}: has dot letters`);
  for (const t of dotted) { const miss = [...t].filter(c => c !== '\n' && !chars.has(c)); ok(!miss.length, `${name}: the dot font draws every letter of "${t.trim().slice(0, 60)}" (missing ${JSON.stringify(miss.join(''))})`); }
}

// ---- the log: built pages are exactly what the template makes from the posts
const B = require('../scripts/blog_build.js');
const bad = B.stale(ROOT);
ok(bad.length === 0, `every built log page matches its post and the template (not: ${bad.join(', ')}); run node scripts/blog_build.js`);
{ // a post that does not parse changes nothing on disk (the pages are made before any is removed); a page with no post goes
  const os = require('node:os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-log-')), bd = path.join(tmp, B.BD);
  try {
    fs.cpSync(path.join(ROOT, B.BD), bd, { recursive: true });
    const all = () => fs.readdirSync(bd).filter(f => /\.(html|xml)$/.test(f)).sort().map(f => `${f}:${fs.readFileSync(path.join(bd, f), 'utf8').length}`).join();
    const before = all();
    fs.writeFileSync(path.join(bd, 'posts', '2099-01-01-broken.md'), 'no front matter here\n');
    let threw = false; try { B.build(tmp); } catch { threw = true; }
    ok(threw && all() === before, 'a broken post stops the build and every page is still there');
    fs.unlinkSync(path.join(bd, 'posts', '2099-01-01-broken.md'));
    fs.writeFileSync(path.join(bd, 'gone-post.html'), 'x');
    B.build(tmp);
    ok(!fs.existsSync(path.join(bd, 'gone-post.html')) && all() === before && B.stale(tmp).length === 0, 'a good build removes a page with no post and leaves the rest as built');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// on a post the band is a big way back to tap; it is the same link as the bar's "log", so it is out of the keyboard's and a screen reader's way
ok(/<a class="band band-s" href="\/blog" aria-hidden="true" tabindex="-1">/.test(read(`${B.BD}/${B.pages(ROOT).posts[0].slug}.html`)), 'a post: the band link is not a second "log" for keyboard or screen reader');
const { files, posts } = B.pages(ROOT);
ok(posts.length >= 13, 'the log has its posts');
for (const [name, html] of Object.entries(files)) if (name.endsWith('.html')) checkPage(`blog/${name}`, html);
for (const p of posts) {
  const html = files[`${p.slug}.html`];
  ok(html.includes(`<div class="post-body">\n${B.md(p.body)}\n  </div>`), `blog/${p.slug}: the post's words are its markdown, untouched`);
  ok(files['index.html'].includes(`<a href="/blog/${p.slug}">`), `blog index links ${p.slug}`);
}
// the instrument: a page that breaks the promises is caught
{
  const good = files['index.html'];
  const caught = fn => { const exit = process.exit, err = console.error; let hit = false; process.exit = () => { hit = true; throw new Error('x'); }; console.error = () => {};
    try { fn(); } catch { } process.exit = exit; console.error = err; return hit; };
  const before = n;
  ok(caught(() => checkPage('x', good.replace('</head>', '<script src="/ww/realm.js" defer></script></head>'))), 'control: a script is caught');
  ok(caught(() => checkPage('x', good.replace('</head>', '<link rel="stylesheet" href="/ww/tokens.css"></head>'))), 'control: a second stylesheet is caught');
  ok(caught(() => checkPage('x', good.replace('>guides</a>', '>all the free guides</a>'))), 'control: a wordy way out is caught');
  ok(caught(() => checkPage('x', good.replace('<span class="sign">log</span>', '<span class="sign">lög</span>'))), 'control: a letter the dot font lacks is caught');
  n = before + 4;
}
ok(/\.bar a\{[^}]*min-width:44px;min-height:44px/.test(css) && /\.foot a\{[^}]*min-width:44px;min-height:44px/.test(css), 'every way out is at least 44 px to tap, both ways');
ok(/\.sheet :focus-visible[^{]*\{outline-color:var\(--ink\)\}/.test(css), 'on the cream sheet the focus ring is ink (cyan is lost on cream)');
console.log(`reading pages: ${n} checks passed`);
