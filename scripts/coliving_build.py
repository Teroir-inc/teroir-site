#!/usr/bin/env python3
"""teroir.com/coliving/<city>: one landing page per sales-push market (orchestration/plans/sales-push-2026-11.md),
for co-living and PadSplit operators. Each page: the More Doors, Same Team offer, the first project's result (FACTS),
a Cal.com book-a-call button and an optional "keep me posted" email field (the same list as before, tagged with the city;
the /founding page is retired and founding is call-only now, Wyatt 11-20).
No prices. The city is named only as who the page is for; the results say Texas, where they happened (no city in results, orchestrator-1a 11-29).
Pages stay noindex (meta here + X-Robots-Tag in vercel.json) until copy review passes.

    python3 scripts/coliving_build.py      # writes coliving/*.html
"""
from pathlib import Path
import html
import urllib.parse

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'coliving'
e = html.escape

CITIES = [
    # slug, name in copy, how the result line reads there
    ('atlanta', 'Atlanta', 'away'),
    ('charlotte', 'Charlotte', 'away'),
    ('houston-dfw', 'Houston and DFW', 'home'),
    ('salt-lake', 'Salt Lake', 'away'),
]


def page(slug, city, where):
    title = f'More doors, same team, for {city} co-living operators — Teroir'
    desc = (f'For co-living and PadSplit hosts in {city}. Wyatt Horton and his team answer members fast, help keep chores done and keep every repair on track. One team grew from 11 to 29 properties with no new hires.')
    result = ('They ran 218 rooms right here in Texas.' if where == 'home'
              else 'They ran 218 rooms in Texas.')
    src = f'coliving-{slug}'
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#F6F4EE">
<meta name="color-scheme" content="light">
<link rel="canonical" href="https://teroir.com/coliving/{slug}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Teroir">
<meta property="og:url" content="https://teroir.com/coliving/{slug}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="https://teroir.com/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/brand/favicon.png" type="image/png" sizes="32x32">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@1&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/pages.css">
<script>document.documentElement.classList.add('js')</script>
<script src="/main.js" defer></script>
<script>/* page-view counts: send only the page, plus src/utm_* tags (links can carry emailed tokens or lead ids) */window.va=window.va||function(){{(window.vaq=window.vaq||[]).push(arguments)}};va('beforeSend',function(e){{try{{var u=new URL(e.url),k=new URLSearchParams();u.searchParams.forEach(function(v,n){{if(/^(src|utm_[a-z]+)$/.test(n))k.set(n,v.slice(0,60))}});u.search=k.toString();u.hash='';return Object.assign({{}},e,{{url:u.href}})}}catch(x){{return null}}}});</script>
<script defer src="/_vercel/insights/script.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="nav pg-nav" id="top">
  <div class="wrap nav-in">
    <a class="brand" href="/" aria-label="Teroir — home"><img src="/brand/logo.svg" alt="Teroir" width="97" height="30">
    </a>
    <nav class="links pg" aria-label="Pages"><a href="/property-management">Case study</a><a href="/talk">Talk to us</a></nav>
    <a class="btn btn-sm btn-ghost" href="/" >Home</a>
  </div>
</header>

<main id="main">

<section class="section cta-sec" id="join" aria-labelledby="cv-h">
  <div class="wrap">
    <div class="cta">
      <div class="cta-glow" aria-hidden="true"></div>
      <span class="cta-k">More Doors, Same Team · for {e(city)} co-living operators</span>
      <h1 id="cv-h">Run more doors with the team you have.</h1>
      <p class="cta-lead">Wyatt Horton and his team take member messages and repairs off your plate.</p>

      <div class="cta-grid">
        <div><span class="cta-k">Members</span><p>We answer members fast.</p></div>
        <div><span class="cta-k">Chores</span><p>We help keep chores done in every house.</p></div>
        <div><span class="cta-k">Repairs</span><p>We keep every repair on track.</p></div>
        <div><span class="cta-k">You</span><p>We keep you posted on what needs you.</p></div>
        <div><span class="cta-k">Check-in</span><p>You work with Wyatt directly, with a check-in each week.</p></div>
      </div>

      <p class="cta-lead">One co-living team grew from 11 to 29 properties with no new hires. {e(result)} That was May to October 2026.</p>

      <div class="cta-grid">
        <div><span class="cta-k">Properties, same team</span><p><b class="cv-big">11 → 29</b> 2.6x, with no new hires</p></div>
      </div>

      <div class="cv-act">
        <a class="btn btn-primary" href="https://cal.com/wyatt-teroir/30min?utm_source=coliving">Pick a time for a phone call with Wyatt <span aria-hidden="true">→</span></a>
        <p class="tk-note">Wyatt will call you at the number you enter.</p>
      </div>

      <form class="wl cv-keep" id="cv-keep" action="/api/waitlist?list=founding&amp;mode=updates" method="post">
        <label class="wl-f"><span>Not ready to talk? Keep me posted. <i>(optional)</i></span>
          <span class="cv-row"><input name="email" type="email" required autocomplete="email" maxlength="200" placeholder="you@example.com"><button class="btn btn-sm btn-ghost" type="submit">Keep me posted</button></span></label>
        <label class="wl-hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
        <input type="hidden" name="mode" value="updates"><input type="hidden" name="src" value="{src}"><input type="hidden" name="t" id="cv-t">
        <p class="wl-msg" id="cv-msg" role="status" aria-live="polite"></p>
        <p class="rec-note">We'll only email you about More Doors, Same Team. Reply any time to leave the list.</p>
      </form>
      <script>
      (() => {{ const f = document.getElementById('cv-keep'), m = document.getElementById('cv-msg');
        document.getElementById('cv-t').value = String(Date.now());
        f.addEventListener('submit', async e => {{ e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; m.textContent = 'Sending…';
          try {{ const r = await fetch(f.action, {{ method: 'POST', headers: {{ 'Content-Type': 'application/json' }}, body: JSON.stringify(Object.fromEntries(new FormData(f))) }});
            const j = await r.json().catch(() => ({{}}));
            m.textContent = j.ok ? "Thanks. You're on the list." : j.error === 'email' || j.error === 'disposable' ? 'Please check your email address.' : 'Something went wrong. Please email wyatt@teroir.com.';
            if (j.ok) f.querySelector('input[type=email]').value = '';
          }} catch {{ m.textContent = 'Something went wrong. Please email wyatt@teroir.com.'; }}
          b.disabled = false; }}); }})();
      </script>
      <p class="rec-note">These numbers come from one team in Texas, May to October 2026. They are not typical results. Yours may differ. <a href="/property-management">See the case study</a>.</p>
    </div>
  </div>
</section>

</main>

<footer class="foot">
  <div class="wrap foot-in">
    <a class="brand" href="#top" aria-label="Back to top"><img src="/brand/logo.svg" alt="Teroir" width="84" height="26" loading="lazy">
    </a>
    <p>© 2026 Teroir</p>
    <nav class="foot-links" aria-label="Pages"><a href="/">Home</a><a href="/property-management">Property management</a><a href="/talk">Talk to us</a></nav>
    <p><a href="mailto:wyatt@teroir.com?subject=Teroir">wyatt@teroir.com</a></p>
  </div>
</footer>
</body>
</html>
'''


def main():
    OUT.mkdir(exist_ok=True)
    for slug, city, where in CITIES:
        (OUT / f'{slug}.html').write_text(page(slug, city, where))
        print(f'wrote coliving/{slug}.html')


if __name__ == '__main__':
    main()
