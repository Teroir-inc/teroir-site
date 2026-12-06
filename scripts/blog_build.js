#!/usr/bin/env node
// The log (wyattworldwide.com/blog): builds ww/blog/*.html, index.html and rss.xml from ww/blog/posts/*.md.
//   node scripts/blog_build.js            rebuild ww/blog in this checkout
//   node scripts/blog_build.js --check    change nothing; fail if a committed page is not what this file builds
// THE TEMPLATE LIVES HERE, in the repo, so the look of the log is reviewed and versioned with the rest of the site.
// The daily publisher on the server (site-95/blog/publish.js) checks a post and then calls build() from the checkout
// it is about to commit; it holds no page template of its own. Never hand-edit a built page: change this file and run it.
// The page is a reading room of the dot-matrix world (ww/read.css): no script, one stylesheet, no web-font request.
// A post's words are never changed here: md() only turns its markdown into HTML and escapes everything.
const fs = require('fs'), path = require('path');
const BD = 'ww/blog';

// ---------- parse ----------
function parse(src, name) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${name}: no front matter`);
  const fm = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim()) continue;
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) throw new Error(`${name}: bad front matter line: ${line}`);
    fm[kv[1]] = kv[2].replace(/^(["'])(.*)\1$/, '$2').trim();
  }
  for (const k of ['title', 'date', 'slug', 'description']) if (!fm[k]) throw new Error(`${name}: front matter needs ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fm.date)) throw new Error(`${name}: date must be YYYY-MM-DD`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.slug) || fm.slug.length > 80) throw new Error(`${name}: slug must be lowercase-hyphens`);
  if (fm.description.length > 160) throw new Error(`${name}: description over 160 characters`);
  if (fm.og && !/^https:\/\/\S+$/.test(fm.og)) throw new Error(`${name}: og must be an https URL`);
  return { ...fm, body: m[2] };
}

// ---------- markdown (small, escapes everything; no raw HTML) ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeUrl = u => /^(https?:\/\/|\/|#|mailto:)/i.test(u) ? u : '#';
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img src="${esc(safeUrl(u.replace(/&amp;/g, '&')))}" alt="${a}" loading="lazy">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => {
    const url = safeUrl(u.replace(/&amp;/g, '&')); const ext = /^https?:\/\//.test(url) && !/^https:\/\/(www\.)?teroir\.com/.test(url);
    return `<a href="${esc(url)}"${ext ? ' rel="noopener" target="_blank"' : ''}>${a}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>').replace(/(^|\W)_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}
function md(src) {
  const lines = src.replace(/\r/g, '').split('\n'), out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^```/))) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    if ((m = l.match(/^(#{2,4})\s+(.*)$/))) { const n = m[1].length; out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^#\s/.test(l)) { i++; continue; } // the title is the page h1
    if (/^(-{3,}|\*{3,})\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote><p>${inline(buf.join(' '))}</p></blockquote>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ol = /^\s*\d+\./.test(l), items = [];
      while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (/^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, '')); else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push(`<${ol ? 'ol' : 'ul'}>${items.map(x => `<li>${inline(x)}</li>`).join('')}</${ol ? 'ol' : 'ul'}>`); continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|>|\s*([-*]|\d+\.)\s+|-{3,}\s*$)/.test(lines[i])) buf.push(lines[i++].trim());
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

// ---------- pages ----------
const SITE = 'https://www.wyattworldwide.com';
const DESC = 'A short daily note from Wyatt Horton on building Teroir and using AI.';
// the ways out, one word each (the same accounts the hub links)
const OUT = [['instagram', 'https://www.instagram.com/_wyattworldwide_/'], ['tiktok', 'https://www.tiktok.com/@wyatt.hortton'],
  ['youtube', 'https://www.youtube.com/channel/UCNuHk2QIYh6yZo_xX4RPTYA'], ['x', 'https://x.com/WyattHorton']];
const fmtDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).toLowerCase();
// top: the band of sky with the room's name in dots (the page's h1 on the index; the way back to the index on a post), then the ways out
function page({ title, desc, url, og, body, type = 'website', extraHead = '', band }) {
  const T = esc(title), D = esc(desc), img = esc(og || `${SITE}/ww/og.jpg`);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${T}</title>
<meta name="description" content="${D}">
<meta name="theme-color" content="#0b0a12">
<meta name="color-scheme" content="light">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="wyatt worldwide">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${T}">
<meta property="og:description" content="${D}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@WyattHorton">
<meta name="twitter:title" content="${T}">
<meta name="twitter:description" content="${D}">
<meta name="twitter:image" content="${img}">
<link rel="alternate" type="application/rss+xml" title="wyatt worldwide blog" href="${SITE}/blog/rss.xml">
${extraHead}<link rel="icon" href="/ww/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/ww/read.css">
</head>
<body class="room-log">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  ${band}
  <nav class="bar" aria-label="Pages"><a class="mark" href="/">wyatt<b>.</b>worldwide</a><span><a href="/free">guides</a><a href="/blog" aria-current="page">log</a></span></nav>
</header>
<main id="main" class="sheet">
${body}
</main>
<footer class="foot">
  <nav aria-label="Elsewhere">${OUT.map(([n, u]) => `<a href="${u}" rel="me noopener" target="_blank">${n}</a>`).join('')}<a href="/blog/rss.xml">rss</a><a href="https://teroir.com/privacy">privacy</a><a href="https://teroir.com/?src=wyattworldwide">teroir.com</a></nav>
</footer>
</body>
</html>
`;
}
function postPage(p) {
  const url = `${SITE}/blog/${p.slug}`;
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description, datePublished: p.date,
    author: { '@type': 'Person', name: 'Wyatt Horton', url: `${SITE}/` }, image: p.og || `${SITE}/ww/og.jpg`, url, mainEntityOfPage: url }).replace(/</g, '\\u003c');
  const body = `<article aria-labelledby="post-h">
  <h1 id="post-h">${esc(p.title)}</h1>
  <p class="meta">wyatt horton · <time datetime="${p.date}">${fmtDate(p.date)}</time></p>
  <div class="post-body">
${md(p.body)}
  </div>
  <a class="door" href="/free?src=blog-${p.slug}"><span class="sign">free guides <span aria-hidden="true">›</span></span></a>
</article>`;
  return page({ title: `${p.title} — wyatt worldwide`, desc: p.description, url, og: p.og, body, type: 'article', band: '<a class="band band-s" href="/blog" aria-hidden="true" tabindex="-1"><span class="sign">log</span></a>',   // a big way back to tap; the bar's "log" is the same link for keyboard and screen reader
    extraHead: `<meta property="article:published_time" content="${p.date}">\n<script type="application/ld+json">${ld}</script>\n` });
}
function indexPage(posts) {
  const items = posts.map(p => `  <li><a href="/blog/${p.slug}"><time datetime="${p.date}">${fmtDate(p.date)}</time><b>${esc(p.title)}</b></a></li>`).join('\n');
  return page({ title: 'blog — wyatt worldwide', desc: DESC, url: `${SITE}/blog`, band: '<h1 class="band"><span class="sign">log</span></h1>', body: `<ul class="post-list">\n${items}\n</ul>` });
}
function rss(posts) {
  const x = s => esc(s).replace(/'/g, '&apos;');
  const items = posts.slice(0, 50).map(p => `  <item>
    <title>${x(p.title)}</title>
    <link>${SITE}/blog/${p.slug}</link>
    <guid isPermaLink="true">${SITE}/blog/${p.slug}</guid>
    <pubDate>${new Date(p.date + 'T13:00:00Z').toUTCString()}</pubDate>
    <description>${x(p.description)}</description>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>wyatt worldwide blog</title>
  <link>${SITE}/blog</link>
  <atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml"/>
  <description>${DESC}</description>
  <language>en-us</language>
${items}
</channel>
</rss>
`;
}

// every file the log is made of, from the posts in a checkout: { 'slug.html' | 'index.html' | 'rss.xml': text }, and the posts (newest first)
function pages(dir) {
  const pd = path.join(dir, BD, 'posts');
  const posts = fs.readdirSync(pd).filter(f => f.endsWith('.md')).map(f => parse(fs.readFileSync(path.join(pd, f), 'utf8'), f));
  const seen = new Set();
  for (const p of posts) { if (seen.has(p.slug)) throw new Error(`duplicate slug ${p.slug}`); seen.add(p.slug); }
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  const files = {};
  for (const p of posts) files[`${p.slug}.html`] = postPage(p);
  files['index.html'] = indexPage(posts); files['rss.xml'] = rss(posts);
  return { files, posts };
}
// Build ww/blog in a checkout. Returns the posts (newest first).
// Every page is made BEFORE anything on disk changes: a post that does not parse stops here and the old pages stay.
// A page whose post is gone is removed (a post is taken down by deleting its .md).
function build(dir) {
  const { files, posts } = pages(dir);
  for (const f of fs.readdirSync(path.join(dir, BD))) if (f.endsWith('.html') && !(f in files)) fs.unlinkSync(path.join(dir, BD, f));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, BD, name), text);
  return posts;
}
// -> the names of built pages that are missing, stale, or have no post behind them
function stale(dir) {
  const { files } = pages(dir), have = fs.readdirSync(path.join(dir, BD)).filter(f => /\.(html|xml)$/.test(f));
  const read = f => { try { return fs.readFileSync(path.join(dir, BD, f), 'utf8'); } catch { return null; } };
  return [...Object.keys(files).filter(f => read(f) !== files[f]), ...have.filter(f => !(f in files))];
}
module.exports = { parse, md, build, pages, stale, postPage, indexPage, rss, BD };

if (require.main === module) {
  const dir = path.join(__dirname, '..');
  if (process.argv.includes('--check')) {
    const bad = stale(dir);
    if (bad.length) { console.error(`log: not what scripts/blog_build.js builds (run it): ${bad.join(', ')}`); process.exit(1); }
    console.log('log: every built page matches its post and the template');
  } else {
    console.log(`log: built ${build(dir).length} posts`);
  }
}
