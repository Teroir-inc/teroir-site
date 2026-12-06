# Handover: site (teroir-site)

Edited in place; under 150 lines. Old notes go to roles/site/archive/ (never delete; 11-19 version archived there).
roles/ and CLAUDE.md are in .vercelignore, so nothing here is published. Last updated 2026-12-06 (the W world job, in progress; footer address job; Free Street's portal; Vercel project and Upstash store deleted).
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
  Visits: Cloudflare dashboard. /privacy v1.4 (12-06) names Cloudflare as host and store, says how visits are counted and
  describes the ww_lib cookie. The dated "Vercel and Upstash" row left with v1.4, after both were deleted.

## Live (as of 11-29)
- teroir.com: home, /property-management and /coliving/* lead with the five SERVICE_V1 phrases (#110, #111);
  /talk (Cal.com booking); /vision; /integrations; /privacy v1.4; /demo/repair with the re-recorded
  "ask about your houses" video (#112; sales calls + this page only, never on service pages).
- wyattworldwide.com: /free guide claim (Stripe customer metadata), guide shop, districts, lessons, blog (daily
  publisher ~/.local/share/site-95/blog/publish.js), nurture emails (cron), share links.
- Funnel tracking (#108): every cal.com link carries ref= (lead id passes through as-is,
  else site-<source>); guide email ref=ww-email, /free ref=ww-free. Booking feed: teroir.com/api/booking (ops polls).
- Monday funnel line: /root/orchestration/jobs/funnel_line.py (root cron Mon 14:00 UTC) ->
  /root/orchestration/scoreboard/funnel-<sunday>.md. Counts only, test rows excluded. Visits: Cloudflare dashboard.
- Self-test bookings: ref starting "site-selftest" are skipped by ops' booking_poll (no store, no ping; ops #76).

## Free Street's portal (12-06, owner: "the first room of a world"; brief 2026-12-06-free-street + addendum)
- /d/free-street opens with a dot-matrix street you can move in. Files: ww/portal/portal.js (the renderer: parallax
  layers, pointer glow, tap ring + burst, lights that switch, zoom through a hotspot, sound off until its button, tilt
  after a tap), ww/portal/scenes/free-street.js (SCENE DATA ONLY: layers of plain shapes, lights, hotspots, the lit
  trail; two rooms, street and inside), portal.css, boot.js, free-street-tall/wide.jpg (the still: first paint and no script).
- A new district scene = one file in ww/portal/scenes/<id>.js exporting `rooms`, plus on its page
  `<section class="portal" data-scene="<id>">` (copy Free Street's markup) and a still (`scripts/street_still.py`).
  The renderer says `portal:hit` {id}; the page decides what a hotspot does (ww/district.js `act`).
- The path: step 1 opens the start page in place (?l=start-here, no reload), step 2 = the first free guide
  (/free?src=street#read=<first free id>, from api/district.js `next`), step 3 = the next open district. The step you
  are on is marked, never a link. Done steps are remembered on the device (localStorage ww-walk).
- Every district: a lesson opens in place; its row is marked, not linked; "next lesson" / "next district" at its end.
  Addresses written out in lesson text come back as links (api/_linkify.js; https only; code blocks left alone).
- Proof: cloudflare/test_street.mjs (deploy step), scripts/street_e2e.py (a real browser walk: phone, reduced motion,
  keyboard, no script, a paid district with --lab-pass; needs requests marked `x-ww-preview: 1`, which it sends).
  Changing the scene? Re-run street_still.py (the still must match) and both tests.
- Not done: scenes for The Lab, The Studio and Rooftop HQ; the hub's Free Street card still shows the drawn door.

## The W world job (12-06, IN PROGRESS; brief /root/orchestration/briefs/2026-12-06-ww-world.md; report to orchestrator-eb)
Phases, in order: 1 performance; 2 the hub becomes one swipeable world (merge by 12-07 06:00Z); 3 whole-site audit
(cohesive / efficient / immersive), list done / left. Report after each: live?, build ref, fps at 4x throttle.
- PHASE 1 state: branch `ww-perf` (pushed). Built: ONE renderer, two backends. ww/dots/gl.js = WebGL2, one point per
  dot, layers composed in the vertex shader (refuses a software GPU). ww/dots/flat.js = the fallback, one canvas pixel
  per dot under a CSS mask of round holes. ww/portal/portal.js draws through either (`?dots=gl|2d` or `window.__dots`
  forces one, for tests). Pixel ratio 1.5 max; a governor drops to 1, then to 20% fewer dots, if frames stay slow.
  The hub hero is now scene data (ww/portal/scenes/gulf.js; shared pieces in scenes/kit.js); the videos are deleted.
  Guide cards (ww/cards.js) use flat.js. Phones get no live blur (tokens.css). Stills regenerated.
- Numbers (headless phone 390x844, CPU throttle; this server has NO GPU, so only the fallback path's fps is real;
  the WebGL path is measured by main-thread cost only): roles/site/perf/2026-12-06-phase1.json. Fallback path 4x:
  street swipe 56 -> 59.7 fps, guides swipe 53.6 -> 60, dropped frames street 4.2% -> 0, guides 18% -> 5.7%;
  6x: street swipe 40.6 -> 59.9, guides swipe 43.8 -> 59.4. Tools: scripts/ww_perf/{perf,trace,shot}.py.
- Headless WebGL needs swiftshader flags AND an env without DISPLAY: street_e2e.py `--gl` and street_still.py do it.
- Left in phase 1: PR, independent review (archive copy), merge via teroir-gh, verify production, report, LOG line.
- Local preview: `python3 cloudflare/build.py --tree`, then `wrangler pages dev cloudflare/.work/dist` (header `x-ww-preview: 1`).
- Phase 2: guide_counts.py fails if a district line is missing from the hub's panels (change it with the cards).

## Footer address job (12-06; owner: home address never shown, a mailbox address replaces it; brief 2026-12-06-site-footer-postal)
- ops' mailbox trigger queues the new address on the server; `cloudflare/footer_postal.py` (installed copy
  site-95/footer_postal.py, root crontab every 15 min, no model) sets the FOOTER_POSTAL secret on the Pages project,
  redeploys the LIVE build (Pages binds secrets at deploy time), smokes it, and proves all three hosts hold it through
  `/api/footer` (an HMAC keyed with the cron secret; the address is never shown, printed or logged).
- It waits while the deploy pipeline runs and never rolls back over a newer build. Failure = server-alert p4; three tries.
- Check by hand: `python3 -I /root/.local/share/site-95/footer_postal.py check` (yes/no per host). Details: CHECKPOINT
  ("FOOTER ADDRESS JOB"), LIMP-STATE section B. After changing the source, install the copy again.
- The job does not write the vault; after an apply server-hardening updates org/teroir/site-runtime FOOTER_POSTAL.

## Reading rooms (12-06, owner: "cohesive, efficient, immersive leaning into the dot.matrix world"; brief 2026-12-06-ww-reading)
- The log, the guide reader (`/g/<id>`), a locked guide, confirm, unsubscribe, a dead download link and the W 404 are
  one look: `ww/read.css` (a band of lit dots with the room's name, one line of ways out, a cream sheet). No script,
  no web fonts, no images in the frame. Body text is the phone's own font; the dots frame, never sit behind text.
- Static pages link `/ww/read.css`; `cloudflare/build.py` puts it inside each page. The worker's pages are built on
  `api/_room.js`, which does the same and allows the styles by hash in the page's policy. First paint on a throttled
  phone: about one round trip (numbers: `roles/site/perf/2026-12-06-reading-*.json`; probe: `scripts/ww_read/perf.py`).
- The dot letters are our own font, "WW Dots", inside read.css. Edit the glyphs in `scripts/ww_read/dotfont.py` and run
  it (needs fonttools + brotli; `--check` runs without writing). A heading needing a letter the font lacks fails
  `cloudflare/test_reading.mjs` (in the deploy), which also holds read.css's colours equal to `ww/tokens.css`.
- The log's template is `scripts/blog_build.js` (`--check` in the test). The server publisher
  (`/root/.local/share/site-95/blog/publish.js`) calls it; its own template is only a fallback. Change the look there.
- Not done, in the world worker's files: lesson pages and the order/thanks state open in place on `/free` and the
  district pages (`ww/free.js`, `ww/district.js`, `ww/realm.css`). The hub, `/free` and district pages need
  `@view-transition{navigation:auto}` for the room-to-room transition to run from them.

## In progress / holds
- PRODUCTION IS ROLLED BACK (owner, 11-29): teroir.com + wyattworldwide.com serve the 11-28 deploy dpl_DJkT6X47 (d84fc2d,
  #103), promoted by hand (Hobby can't instant-rollback further). Auto-assign of production domains is OFF: main merges
  build but do NOT go live. Fix forward: one preview with phone-first screenshots to Wyatt via the PA; promote only on
  his yes, then set autoAssignCustomDomains back to true. Everything below "Live" describes main, not production.
- THE LOOP (teroir.com/world), PR #104, branch loop-world, worktree /root/scratch-site/loop/wt. HELD for merge.
  Wyatt's notes (11-29): "scrolling through the monitor of the PC is not immersive enough and the internal matrix zone
  puts the camera way too close to the action". Fixing now:
  - monitor dive: screen fills the frame, scanlines + bloom, FOV kick, fall onto the grid;
  - network leg high and wide (no close-ups), glide between beats;
  - story: tenant leak -> house -> door (rules) -> owner's person approves -> plumber's agent -> signed
    receipt; cleaner/insurer dimmed as "coming".
  - Optional first-node tag: ?node=<partner tag> (strict ^[A-Z]{2,4}\.BOS$; the tag lives only in the link; the
    orchestrator has it). Approved by orchestrator-1a 11-29.
  - Then: independent review, phone + desktop recordings to orchestrator-1a; merge after Wyatt's OK.
  - After #104 merges: small PR adding "See where we're headed ->" on /vision to /world.
- HOMEPAGE restructure (next after the Loop): three parts: (1) the service, Wyatt as your person, outcomes first;
  (2) proof: case study 11 -> 29; (3) vision: network, links to /vision and /world. Reviewed PR + screenshots.
- Demo video re-cut (lead-dev): phone cut lacks the end card, caption lag at ~35 s, phone caption covers the header.
  When new files arrive, swap demo/repair-media/talk-*.mp4 (re-encode phone to 720x1280 H.264 High@3.1).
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
- Reviewers get `git archive` copies, never the live worktree.
- Log DONE/FYI lines to /root/orchestration/LOG.md.
