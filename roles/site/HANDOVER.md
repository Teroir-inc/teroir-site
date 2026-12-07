# Handover: site (teroir-site)

Edited in place; under 150 lines. Old notes go to roles/site/archive/ (never delete; 11-19 version archived there).
roles/ and CLAUDE.md are in .vercelignore, so nothing here is published. Last updated 2026-12-06 (the W world: phases 1 to 3 + polish #175; /privacy v1.5; footer address job; Free Street's portal; Vercel project and Upstash store deleted).
Session-level detail and runbooks: /root/.local/share/site-95/CHECKPOINT.md (server, not in git).

## Mission (11-29: goal 3 of the first-client brief)
Run Teroir-inc/teroir-site: teroir.com and www.wyattworldwide.com (one Cloudflare Pages project, teroir-site, since 12-04).
Own the MARKETING MACHINE: teroir.com, wyattworldwide.com (/free guide, blog), the booking funnel and /world.
Measure the whole funnel; every week tune the weakest step with one reviewed PR.
Brief: /root/orchestration/briefs/2026-11-29-first-client-focus.md. Orchestrator: orchestrator-1a (instructs, merges).

## Owner decisions 11-25 to 11-29 that bind this repo
- PRODUCT FREEZE until the first paying client. Site work = marketing, fixes to broken public paths, security/privacy.
- IDENTITY canon: orchestration/IDENTITY.md. "Teroir is building a trusted network where businesses and AI agents
  work together." Being-built items say "we're building"/"coming". Never "Teroir network". The internal product codename never appears in public copy
  (check_copy bans it); say HouKee / .BOS / "property management is our first market".
- HUMAN ROLE (rewritten 11-29, owner): in public/sales copy Wyatt is the person who handles the client's work
  ("weekly check-in with Wyatt" is fine). Don't lead with or emphasize AI, agents or tools on service pages
  (/property-management, /talk, /coliving). /vision and /world may tell the network/agent story.
- Service wording = teroir-hq docs/outreach/templates/SERVICE_V1.md (five phrases confirmed by Wyatt 11-29). Pages
  and cold email must say the same thing.
- BREVITY (11-29): new copy short, blunt, Wyatt's voice.
- No city for Wyatt's or the client's location; target-market city pages (/coliving/*) keep their city (11-29 ruling).
- No workload numbers (11-28). The one result line: 11 -> 29 properties, same team, no new hires (+ "Not typical").
- COST: free tiers only. Nothing new connected or paid without Wyatt's yes ($0 rule).
- Owner to-dos go to the PA nag list only (personal-assistant, one line + link). Never ask Wyatt directly.
- Copy changes: PR + independent review (fresh agent, archive copy) + orchestrator merge. No raise/fundraising talk.

## Hosting (since the 12-04 cutover)
- Cloudflare Pages project teroir-site serves all four hosts; the store is D1 (teroir-site-db). How it is built and what
  was done: cloudflare/CUTOVER_RUNBOOK.md. Every push to main deploys (.github/workflows/deploy.yml: preview, smoke,
  production, smoke, automatic rollback). By hand from the server: cloudflare/build.py, then `wrangler pages deploy`.
- Vercel is GONE (12-06, owner asked; brief 2026-12-06-vercel-delete). Deleted through the Vercel API: the Upstash store
  (upstash-kv-indigo-kite) and its integration, then the project (was prj_OHxdyV2puoTqfbKUmwfIenIBdu41). teroir.vercel.app
  answers 404 DEPLOYMENT_NOT_FOUND. Before the delete the whole store was exported once more: 14 keys (13 + this run's
  marker; 6 bookings, 1 share sign-up, the founding counter, a yard counter, 2 old export markers), every data key identical
  in D1, nothing to copy. An encrypted copy (team sops keys, mode 600, never in git) is on the server with the project's
  env var NAMES; its place is in CHECKPOINT. It holds booking emails and D1 has the same rows: delete it once nobody needs it.
  vercel.json STAYS: the Cloudflare worker reads its redirects, headers and rewrites (its `git` and `github` keys do nothing now).
  Left for the owner: uninstall the Vercel GitHub app from the Teroir-inc org (our GitHub token cannot see app installs).
  The vault's teroir/vercel token is retired (revoked through the API 12-06).
- Nurture runs from one place: the server's hourly tick (site-95/nurture_tick.sh). Stripe live webhook: one endpoint on
  www.wyattworldwide.com/api/stripe-webhook (created 12-04; the Vercel-era one is disabled, not deleted).
- Scripts that call the site must send a named user agent (Cloudflare answers the default Python one with 403).
- The Cloudflare token cannot read or change zone settings. Cloudflare's email rewriting is handled in build.py.
- Vercel Web Analytics stopped counting at the cutover; its script tag was removed from every page and builder 12-05.
  Visits: Cloudflare dashboard. /privacy v1.5 (12-06) lists EVERY cookie and stored key (ww_lib, yard_s; ww-passes, ww-opened, ww-walk, lead-ref): a new one goes on the page in the same PR.

## Live (as of 11-29)
- teroir.com: home, /property-management and /coliving/* lead with the five SERVICE_V1 phrases (#110, #111);
  /talk (Cal.com booking); /vision; /integrations; /privacy v1.5; /demo/repair with the re-recorded
  "ask about your houses" video (#112; sales calls + this page only, never on service pages).
- wyattworldwide.com: /free guide claim (Stripe customer metadata), guide shop, districts, lessons, blog (daily
  publisher ~/.local/share/site-95/blog/publish.js), nurture emails (cron), share links.
- Funnel tracking (#108): every cal.com link carries ref= (lead id passes through as-is,
  else site-<source>); guide email ref=ww-email, /free ref=ww-free. Booking feed: teroir.com/api/booking (ops polls).
- Monday funnel line: /root/orchestration/jobs/funnel_line.py (root cron Mon 14:00 UTC) ->
  /root/orchestration/scoreboard/funnel-<sunday>.md. Counts only, test rows excluded. Visits: Cloudflare dashboard.
- Self-test bookings: ref starting "site-selftest" are skipped by ops' booking_poll (no store, no ping; ops #76).

## Rooms: a place is a setting you are INSIDE (12-06, brief 2026-12-06-ww-inside.md; reports to the orchestrator)
- Owner's rule: a door tap goes IN (the zoom continues into a full-screen room, never a blank frame), then UP (ladder,
  lift, hatch). What a place offers = THINGS in the room. The cream sheet opens only from a thing and closes back.
- Part (a), the guide shop = Free Street: /free. Scene ww/portal/scenes/shop.js (DATA ONLY; books = the catalog's guides,
  ticket = the pass, bell = news, note = "start here", door = out, ladder = up; the format is described in scenes/kit.js).
  Page shell ww/room.css + ww/room.js (shared, for every room page): `<section class="portal room" data-scene>`, a list
  of things (`#things`, built from the cards; keyboard and screen readers), `<main class="sheet">`. A thing is a hotspot
  with `pick: true`; the page maps it to `data-open` (a part of the sheet) or a link. The address keeps step: #g=<id>,
  #news, #start, #buy, #read=<id>; back closes the sheet. /d/free-street only leads into the shop (?l= opens the note).
- The door's light is carried between pages: the leaving page writes sessionStorage `ww-arrive` {c, p, t}; the next
  page's first inline script paints dots in that colour (`html.arriving`); boot.js hands it to the renderer, which opens
  out of it. Reduced motion: a cut. boot.js always clears the key, so the light is for the very next page only.
- Part (b): /d/the-lab, /d/the-studio, /d/rooftop-hq are rooms too (scenes/rooms.js: l1.. = lessons, g1.. = deep guides,
  lock = the terminal with the price, up/down = ladder, dish, hatch). ww/district.js asks the server, then names and
  lights the things; locked = dark, every thing opens the buy form. UP: shop, lab, studio, rooftop, /#sky. The strip
  is retired. The lock is server-side and was not touched. Previews: on a pages.dev host a step from a W page stays under /ww/ (worker.js 0b).
- Proof: cloudflare/test_street.mjs (deploy step; sections 5 and 6), scripts/shop_e2e.py and rooms_e2e.py (browser walks;
  rooms `--pass <token>`; on a Pages preview give `<address>/ww`). New scene? `scripts/street_still.py ... room`.
- Lesson text: written-out addresses come back as links (api/_linkify.js). The start page read: localStorage ww-walk.

## The W world (12-06; brief /root/orchestration/briefs/2026-12-06-ww-world.md; reports to the orchestrator)
- ONE renderer, two backends: ww/dots/gl.js (WebGL2, one point per dot, at most 8 layers; refuses a software GPU) and
  ww/dots/flat.js (one canvas pixel per dot under a mask of round holes). ww/portal/portal.js draws through either
  (`?dots=gl|2d` or `window.__dots` forces one). Pixel ratio 1.5 max; a governor lowers it, then the dot count.
- The hub IS the world: ww/portal/scenes/world.js (DATA ONLY: rooms `world` and `sky`; `places` = the camera's road:
  home, free-street, lab, studio, rooftop, socials; doors = hotspots with `href` or `room`). Page ww/index.html (scene +
  a plain list of every place, always in the page), ww/world.js (address #lab etc., chevrons, dot map, keys, doors,
  door prices), ww/world.css. DRAG (owner 12-06, this PR): the world goes with the finger, touch and mouse alike (pull
  down = climb, pull up = come down, pull left = go right); one settle rule every way; walk: world_e2e.py section 10.
- ONE FRAME (phase 3): ww/realm.css = night page, dark bar, cream sheet, dot letters (ww/dotfont.css, written by
  scripts/ww_read/dotfont.py), no web fonts: the look of ww/read.css. (The engine's strip mode is unused now.)
  Weight budget: cloudflare/test_budget.mjs (deploy; `--print` for the table). Raise a budget only with a reason.
- Prices at the doors come from the list in ww/index.html; scripts/guide_counts.py keeps them equal to api/_districts.js.
- Proof: cloudflare/test_world.mjs + test_street.mjs (deploy), scripts/world_e2e.py and shop_e2e.py (browser walks,
  `--gl` for WebGL), scripts/ww_perf/{perf,compare,shot}.py (frame rates at a CPU throttle). Stills: street_still.py.
- THIS SERVER HAS NO GPU: every fps number is the fallback renderer; WebGL is checked for correctness only. Nothing is
  measured on a real phone. WebKit as an iPhone: scripts/ww_webkit.sh, or `--engine webkit` on a walk (ww_engine.py).
- Local preview: `cloudflare/build.py --tree`, `wrangler pages dev cloudflare/.work/dist`, header `x-ww-preview: 1`.
- VERSIONS (12-06, #184): the build stamps ?v=<build> on every same-site script, stylesheet, import and stylesheet
  picture (cloudflare/versions.py; the build fails on a plain one); worker 4c: versioned = immutable, plain = max-age=0.
  Both Cloudflare zones must keep Browser Cache TTL = "Respect Existing Headers" (0; orchestrator set it 12-06): a
  plain script answering max-age=14400 on a real domain means someone changed it back.

## Footer address job (12-06; owner: home address never shown, a mailbox address replaces it; brief 2026-12-06-site-footer-postal)
- ops' mailbox trigger queues the new address on the server; `cloudflare/footer_postal.py` (installed copy
  site-95/footer_postal.py, root crontab every 15 min, no model) sets the FOOTER_POSTAL secret on the Pages project,
  redeploys the LIVE build (Pages binds secrets at deploy time), smokes it, and proves all three hosts hold it through
  `/api/footer` (an HMAC keyed with the cron secret; the address is never shown, printed or logged).
- It waits while the deploy pipeline runs and never rolls back over a newer build. Failure = server-alert p4; three tries.
- Check by hand: `python3 -I /root/.local/share/site-95/footer_postal.py check` (yes/no per host). Details: CHECKPOINT
  ("FOOTER ADDRESS JOB"), LIMP-STATE section B. After changing the source, install the copy again.
- The job does not write the vault; after an apply server-hardening updates org/teroir/site-runtime FOOTER_POSTAL.

## Reading rooms (12-06; brief 2026-12-06-ww-reading)
- The log, the guide reader (`/g/<id>`), a locked guide, confirm, unsubscribe, a dead download link and the W 404 share
  one look, `ww/read.css`: a band of lit dots, one line of ways out, a cream sheet. No script, no web fonts.
- The stylesheet rides inside each page: `cloudflare/build.py` for static pages, `api/_room.js` for the worker's pages
  (allowed by hash in the page's policy). Numbers: `roles/site/perf/2026-12-06-reading-*.json`; probe `scripts/ww_read/perf.py`.
- Dot letters = our font "WW Dots" (in read.css): edit `scripts/ww_read/dotfont.py`, run it with PYTHONPATH=site-95/pdfpkgs.
  `cloudflare/test_reading.mjs` (deploy) fails on a missing letter and holds read.css's colours equal to tokens.css.
- The log's template is `scripts/blog_build.js`; the server publisher (`site-95/blog/publish.js`) calls it.

## In progress / holds
- THE LOOP (teroir.com/world), PR #104, branch loop-world, worktree /root/scratch-site/loop/wt. HELD for merge.
  Wyatt's notes (11-29) and the fix list are in the PR. Then: independent review, recordings, merge after Wyatt's OK.
- HOMEPAGE restructure (next after the Loop): three parts: (1) the service, Wyatt as your person, outcomes first;
  (2) proof: case study 11 -> 29; (3) vision: network, links to /vision and /world. Reviewed PR + screenshots.
- Demo video re-cut (lead-dev): when new files arrive, swap demo/repair-media/talk-*.mp4 (phone: 720x1280 H.264 High@3.1).
- Weekly tune: whichever step the first Monday funnel line shows weakest.

## Build and QA notes
- Loop: source world-src/ (vercelignored), build to world/ (committed):
  `cd world-src && heavy-run -- node node_modules/vite/bin/vite.js build`. Stills/recordings: scripts in
  /root/scratch-site/loop (headless WebGL: unset DISPLAY, --use-angle=swiftshader --enable-unsafe-swiftshader,
  PLAYWRIGHT_BROWSERS_PATH=/opt/browser/ms-playwright, flock /run/lock/headless-browser.lock, heavy-run -m 2G).
  ?o=<offset> renders one frame; ?capture drives recordings.
- Site checks: scripts/check_copy.py (needs a git repo), scripts/check_links.py; builders coliving_build.py,
  vision_build.py, integrations_build.py (rebuild, never hand-edit generated pages). Headless Chromium can't play
  H.264: check video by codec/profile/faststart and ask for one real-phone tap.

## Hard rules
- /root/.claude/CLAUDE.md guardrails. AGENTS.md (no date or permanence promises; verify; fail loudly; loop guard:
  builder never judges own work, max 3 rounds).
- VAULT: read only DIRECTORY Keys paths: teroir-finance/stripe, personal/gemini, teroir/yard,
  teroir/booking, teroir/cloudflare-site, teroir/cloudflare-deploy, teroir/site-runtime, teroir/resend. Never browse the vault. SEARCH: no secret/key sweeps across /root, /etc, /srv.
- Never print or commit secrets. Never copy pmbos data (property registry) anywhere public.
- Publish as Wyatt Horton via teroir-gh, the REQUIRED wrapper for every gh action on Teroir-inc repos (orchestrator, 12-04);
  main is PR-only; force pushes blocked (new branch name instead). Never read the GitHub token from the vault yourself.
- Reviewers get `git archive` copies, never the live worktree. Log DONE/FYI lines to /root/orchestration/LOG.md.
