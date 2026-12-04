// node cloudflare/test_email_off.mjs : the handler-page email marking (src/email_off.js)
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { emailOff } from './src/email_off.js';
const strip = s => s.replaceAll('<!--email_off-->', '').replaceAll('<!--/email_off-->', '');
const left = s => { // what Cloudflare would still rewrite: addresses in text or in a link target, outside the marked parts
  const b = s.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, '').replace(/<(script|style|textarea|noscript|xmp|title)\b[\s\S]*?<\/\1\s*>/gi, '');
  return [...b.replace(/<[^>]*>/g, ' ').matchAll(/[\w.%+-]+@[\w-]+(\.[\w-]+)+/g), ...b.matchAll(/<a\b[^>]*href\s*=\s*["'][^"']*[\w.%+-]+@[\w-]+(\.[\w-]+)+/gi)].length;
};
const cases = [
  ['<!doctype html><title>Your guide a@b.co</title><body style="x"><p>Email <a href="mailto:wyatt@teroir.com">wyatt@teroir.com</a>.</p>', 1],
  ['Something went wrong. Please email wyatt@teroir.com.', 1],
  ['<body><input placeholder="you@example.com"><script>var a="x@y.zz"</script><style>@media (x){}</style><!-- c@d.ee --><p>(wyatt+qa@mail.teroir.com)</p></body>', 1],
  ["<body><a class=x HREF='MAILTO:a@b.co?subject=Hi'><b>write\nus</b></a> or <a href=\"https://x.com/@handle\">@handle</a></body>", 1],
  ['<body><p>No address here.</p></body>', 0],
];
for (const [html, n] of cases) {
  const out = emailOff(html);
  assert.equal(strip(out), html, 'only comments may be added');
  assert.equal(out.split('<!--email_off-->').length - 1, n, 'marked count: ' + html.slice(0, 50));
  assert.equal(left(out), 0, 'an address is still unmarked: ' + out);
}
assert.ok(emailOff(cases[1][0]).includes('email <!--email_off-->wyatt@teroir.com<!--/email_off-->.'));
// every page in the repo: same result as the build's Python marking is not required, but nothing may be left unmarked
let pages = 0;
for (const f of readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.html'))) {
  const html = readFileSync(new URL('../' + f, import.meta.url), 'utf8'), out = emailOff(html);
  assert.equal(strip(out), html, f); assert.equal(left(out), 0, f); pages++;
}
console.log('email_off: ' + cases.length + ' cases and ' + pages + ' repo pages pass');
