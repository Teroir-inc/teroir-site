# Handover: site (teroir-site)

Edited in place; under 150 lines. Old notes go to roles/site/archive/ (never delete; 11-19 version archived there).
roles/ and CLAUDE.md are in .vercelignore, so nothing here is published. Last updated 2026-12-07 (guides suite: BACKROOM, THE DEN, glow, chain; hub drag; room sheet dialog, open-room padlock, beach sign, a11y audit; WebKit walks + the first-frame fix; the W world; /privacy v1.5; footer address job; Vercel deleted). Session-level detail and runbooks: /root/.local/share/site-95/CHECKPOINT.md (server, not in git).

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
- Vercel is GONE (12-06, owner asked; brief 2026-12-06-vercel-delete): the project and its Upstash store were deleted
  through the API after one more export (every data key identical in D1). An encrypted copy of that export is on the
  server (place in CHECKPOINT; it holds booking emails: delete it once nobody needs it). vercel.json STAYS: the worker
  reads its redirects, headers and rewrites. Left for the owner: uninstall the Vercel GitHub app from the org.
- Nurture: the server's hourly tick (site-95/nurture_tick.sh). Stripe live webhook: www.wyattworldwide.com/api/stripe-webhook.
- Scripts that call the site must send a named user agent (Cloudflare answers the default Python one with 403). The Cloudflare token cannot read or change zone settings; Cloudflare's email rewriting is handled in build.py.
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
  /root/orchestration/scoreboard/funnel-<sunday>.md. Counts only, test rows excluded. Self-test bookings (ref starting "site-selftest") are skipped by ops' booking_poll (ops #76).

## Rooms: a place is a setting you are INSIDE (12-06, brief 2026-12-06-ww-inside.md; reports to the orchestrator)
- Owner's rule: a door tap goes IN (the zoom continues into a full-screen room, never a blank frame), then UP (ladder,
  lift, hatch). What a place offers = THINGS in the room. The cream sheet opens only from a thing and closes back.
- Part (a), the guide shop = Free Street: /free. Scene ww/portal/scenes/shop.js (DATA ONLY). 12-07 guides suite (brief 2026-12-07-ww-guides-suite):
  three parts in a row, the camera walks them (drag, or a `pan` hotspot = a curtain): free room (6 free books, FREE sign, bell = news, note =
  "start here", door out, ladder up) | red curtain + buzzing neon BACKROOM: 10 upgrades in lit cases | black curtain, gold chain, THE DEN: the
  pass in a vault. Glow `g-<id>`: free = ww-opened, paid = /api/library `open`; chain drops on `passes` rooftop-hq. No new stored keys.
  Page shell ww/room.css + ww/room.js (shared, for every room page): `<section class="portal room" data-scene>`, a list
  of things (`#things`, built from the cards; keyboard and screen readers), `<main class="sheet">`. A thing is a hotspot
  with `pick: true`; the page maps it to `data-open` (a part of the sheet) or a link. The address keeps step: #g=<id>,
  #news, #start, #buy, #read=<id>; back closes the sheet (history.state.sheet counts steps, also after a reload). An open
  sheet is a modal dialog; the plain page (html.no-room at 7 s) never is. /d/free-street leads into the shop (?l= note).
- The door's light is carried between pages: sessionStorage `ww-arrive` {c, p, t}; the next page's first inline script
  paints it (`html.arriving`), boot.js hands it to the renderer and clears the key. Reduced motion: a cut.
- Part (b): /d/the-lab, /d/the-studio, /d/rooftop-hq are rooms too (scenes/rooms.js: l1.. = lessons, g1.. = deep guides,
  lock = the terminal with the price, up/down = ladder, dish, hatch). ww/district.js asks the server, then names and
  lights the things; locked = dark, every thing opens the buy form; open = no padlock (lights lock, lock-pad, lock-key off).
  UP: shop, lab, studio, rooftop, /#sky. The lock is server-side. Pages previews: a W step stays under /ww/ (worker.js 0b).
- Proof: test_street.mjs (deploy), shop_e2e.py, rooms_e2e.py (`--pass <token>`; preview: `<address>/ww`). New scene stills:
  `street_still.py ... room`. Lesson text: addresses become links (api/_linkify.js). Start page read: localStorage ww-walk.

## W in real 3D (12-07; brief /root/orchestration/briefs/2026-12-07-ww-3d.md; owner: walk INTO places, fine dots, raea ALWAYS)
- LIVE IN 3D (12-08, data-3d-on per page): FREE + den (#216), studio (#218), lab (#221 c29bbf5, after chip fix #220
  18bfe2d: a chip hides only for a thing with `place` naming another place), rooftop (#219 1827518). Prod Chromium walks
  pass (FREE 6 chips, den 2, studio 5, lab 4, rooftop 5; lab<->studio, lab<->guides, rooftop<->studio). BACKROOM stays
  2D (flat: ['backroom'] in shop.js; ?flat=1 doors). ?3d=0 forces all 2D. Doors take two taps (walk up, then go).
- BACKROOM is LIVE in 3D (#222 ed9551b): own searchlights across the back glass (gate f blind 7.6%, 4 movers); THE DEN's
  curtain always enters the den scene. Prod walk FREE 6 -> backroom 3 -> den 2 -> back -> FREE pass. flat list now empty.
- HUB (12-09, #225 99a6b44): #223 opened / straight in the 3D alley; rolled back (#224) on Wyatt's rule: the home
  MUST open on the 2D dusk beach with the Teroir sign. Now ww/index.html has data-3d-at="free-street": boot.js starts
  the hub's 3D only at /#free-street (the FREE street door), on ?room=alley|street, or on the 2D step onto the street
  (beach stays under it in history). Alley "‹ the beach" (blue sign, right wall) goes to /. Prod walks all pass.
  Any future hub change: walkbeach.py BASE PREFIX OUTDIR first (screenshots / = beach), then walkall.py.
- DOORS (12-09, #226 2c2dd25): ONE door speed. ww/portal/motion.js DOOR_S 0.8 s + doorEase (cubic in-out; CSS
  --door-s/--door-ease). Engine walks/leans/arrive, cross-scene `to:` doors (now lean+dissolve, were instant), 2D in/out
  and place-to-place glide, boot hand-off all read it; test_3d pins it. 3D doors: html.leaving fades the canvas into the
  door's dot light; next page fades in (canvas .in) while the camera glides on. Lab: the DNA column is "↑ the studio"
  (lift removed; its warm lamp + shaft kept; exposure 1.6). Floor order stays guides→lab→studio→rooftop (reorder withdrawn).
- IG IN-APP (12-09, #227 73d1042): room stills (ww/portal/{shop,lab,studio,rooftop}-tall) are now the 3D start views
  (stillcap.py in scratch; then scripts/still_tiny.py --write); 3D pages modulepreload engine/kit/three/gltf/scene.
  No real-iPhone check possible here; WebKit (Playwright WPE, PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1) + IG UA: 2.9 s.
- Gate (b) drift: live lab reads 106 (<109) in today's swiftshader captures; follow-up in handoff/UPGRADES.md.
- Owner rule 12-08: a W 3D place that passes its gates goes live without his look (freeze checks + prod walks still).
- Walk tools (scratch w3): walkall.py BASE PREFIX (all start views + doors), walkurl.py (address-checked taps; trust
  it over walkall's chip-count OK), nogl.py (no-WebGL fallback), shot3dp.py (SEC/PAGE env).
- Previews: wrangler is tools/node_modules/.bin/wrangler; bao needs -mount=secret.
- Contract ww/3d/SCENE-API.md (not published). three 0.187 + GLTFLoader vendored (scripts/three_vendor.sh). Engine
  ww/3d/engine.js (HDR, bloom, round-dot pass, walks, curtains, page API = the 2D portal's). Kit ww/3d/kit.js. Test
  cloudflare/test_3d.mjs (chained from test_world). Scenes ww/3d/scenes/<id>.js; shop = FREE / BACKROOM / THE DEN (mine);
  rooftop, studio, lab = site-qa-e7 (branch 3d-rooms, rooms-kit.js). Props = raea solids ww/3d/models/src/*.ts ->
  `node scripts/raea_models.mjs NAME` -> ww/3d/models/NAME.glb (<= 200 kB), listed in the scene's `models`.
- raea loop: workspace ~/Documents/raea/teroir, project ww-shop (brief.ts, NOTES.md, judge.md). `review4.sh N` renders
  each room's hero + corner in colour and clay (raea, via <Three program> on the live module; 3 GB cap, 2.5 GB is
  OOM-killed silently; skips tiles already there) and the browser dot frames (local server scratch w3/serve.py :8743);
  output in review/ -> /mnt/data/ww-3d/site-0b. Judge = a fresh agent on judge.md (raea's prompt + the owner's bar),
  verdict saved as review/rN/verdict.json. No paid judge (clef-omni) without an OK. `node models.gen.mjs` after any model change.
- 12-08 state (site-0b): on main, all opt-in (no data-3d-on anywhere; production 2D): engine #209 (fixed view, labelled
  taps + gate (g), pitch 1.5, quarter bloom, kit.city, kit.surface), lab #210 (site-qa-e7), shop #211 (data-3d="shop").
  Den (site-den-d4) stacks on main. kit.city sky defaults to the home page's gulf.dusk stops (owner: one cohesive site).
- Shop ownership: FREE block = site-0b; BACKROOM block (red curtain's far side .. black curtain, the backroom spot, its
  rooms.json entry) = mentor-aa's worker on branch 3d-backroom; whoever merges second rebases within its own block.
- FREE = double-height penthouse (7.5 m), camera cut-away stage set, right wall + clerestory glass on kit.city (15 m up,
  facing -pi/4), cool window spot = mullion pattern, warm lantern = key; reading table, sleeping cat, welcome stand.
- Flip rule: all gates a-g, no visible defect to mentor, 2 of 3 fresh judges prefer 3D over the live 2D blind.
  Capture: /mnt/data/ww-3d/site-0b/tools/shot3d.py (+serve.py; DPR, CLIP=1, ONLY=front), gates scripts/ww3d_gate.py.
- Lesson (bit twice 12-08): a `//` appended mid-line commented out `root.add(city.group)`; the city silently vanished.
- Follow-ups from #209 review: hot-seen uses spots[at].pos not view(at).pos; turn during a walk not re-framed; chip
  width measured before the font loads; clamp after push-down can re-overlap.

## The W world (12-06; brief /root/orchestration/briefs/2026-12-06-ww-world.md; reports to the orchestrator)
- ONE renderer, two backends: ww/dots/gl.js (WebGL2, one point per dot, at most 8 layers; refuses a software GPU) and
  ww/dots/flat.js (one canvas pixel per dot under a mask of round holes). ww/portal/portal.js draws through either
  (`?dots=gl|2d` or `window.__dots` forces one). Pixel ratio 1.5 max; a governor lowers it, then the dot count.
- The hub IS the world: ww/portal/scenes/world.js (DATA ONLY: rooms `world` and `sky`; `places` = the camera's road:
  home, free-street, lab, studio, rooftop, socials; doors = hotspots with `href` or `room`). Page ww/index.html (scene +
  a plain list of every place, always in the page), ww/world.js (address #lab etc., chevrons, dot map, keys, doors,
  door prices), ww/world.css. DRAG (owner 12-06, #188): the world goes with the finger, touch and mouse alike (pull down =
  climb, pull up = come down, pull left = go right); one settle rule every way; walk: world_e2e.py section 10. WebKit says
  "lost capture" late, inside the NEXT touch: only a capture this touch took (ptr.cap) ends it. A finger tap on a chevron is
  pressed in up() (WebKit sends no click after a wobble); the browser's click after it is swallowed (never a key's).
  Exit sign (beach, left, points LEFT/up-left, owner): text `small: true` (3x5) on a `plate` with `posts`, ~30% of an iPhone.
- ONE FRAME (phase 3): ww/realm.css = night page, dark bar, cream sheet, dot letters (ww/dotfont.css, written by
  scripts/ww_read/dotfont.py), no web fonts: the look of ww/read.css. (The engine's strip mode is unused now.)
  Weight budget: cloudflare/test_budget.mjs (deploy; `--print` for the table). Raise a budget only with a reason.
- Door prices: the list in ww/index.html (scripts/guide_counts.py keeps it equal to api/_districts.js). Proof: test_world
  + test_street (deploy), world_e2e.py, shop_e2e.py (`--gl`), scripts/ww_perf/{perf,compare,shot}.py. Stills: street_still.py.
- THIS SERVER HAS NO GPU: every fps number is the fallback renderer; WebGL is checked for correctness only (swiftshader
  flags AND an env without DISPLAY). Nothing is measured on a real phone. Numbers: roles/site/perf/2026-12-06-*.json.
- Local preview: `cloudflare/build.py --tree`, `wrangler pages dev cloudflare/.work/dist`, header `x-ww-preview: 1`.
- VERSIONS (12-06, #184): the build stamps ?v=<build> on every same-site script, stylesheet, import and stylesheet
  picture (cloudflare/versions.py; the build fails on a plain one); worker 4c: versioned = immutable, plain = max-age=0.
  Both Cloudflare zones must keep Browser Cache TTL = "Respect Existing Headers" (0; orchestrator set it 12-06): a
  plain script answering max-age=14400 on a real domain means someone changed it back.

## WebKit walks (12-06; brief 2026-12-06-ww-webkit-qa.md)
- ONE COMMAND, no session: `scripts/ww_webkit.sh` (production; or give an address; `--only hub,finger,shop,rooms,read,trip`;
  `--engine chromium`; `WW_PASS=<pass token>` walks the open rooms too; `--only a11y` = axe audit, on demand). One line per
  walk, then `WEBKIT WALK: PASS`/`FAIL`, exit 1 on a miss. About 30 min. Logs: /mnt/data/ww-webkit/ (a running run's folder
  is never cleared; `WW_OUT=` for your own). Runner self-test, no browser: `scripts/ww_webkit_selftest.sh`.
- IS: Playwright's WebKit build (/mnt/data/pw-browsers), headless, as an iPhone (390x844, touch, Safari's name), WebGL on
  the CPU. IS NOT iOS Safari on a phone: no sliding toolbar, rubber band, iOS gesture arbitration, in-app browser or
  Apple GPU; frame rates mean nothing; a finger scroll of a page cannot be tested. One real-phone look still closes a fix.
- scripts/ww_engine.py: `--engine webkit`; REAL fingers on both engines (`E.drag/swipe/flick/finger`); WebKit touch via
  scripts/ww_touch.cjs (Playwright 1.64). EVERY walk joins the pool (heavy-run 1500M) and holds the browser lock (ww_lock_selftest.sh).
- scripts/ww_journey.py records the trip plus a plain open and reload of every page, judging EVERY frame: fails on a
  black, flat or white one (`--opens N`: only the plain opens, N rounds; a first paint is a race).
- First frame (12-06): the WebGL canvas is see-through until it has drawn (`dots:drawn`); boot.js keeps the door's light
  (html.arriving: dots as full as the scene's, world_e2e section 11) or the still until then; first paint = the still's
  colours as a CSS gradient (new still: old size and weight, then `scripts/still_tiny.py --write`: AVIFs too).
- Walks read scripts from the tree (switching branches? run a `git archive` copy). A request held back for seconds wedges WebKit.

## Footer address job (12-06; owner: home address never shown, a mailbox address replaces it; brief 2026-12-06-site-footer-postal)
- `cloudflare/footer_postal.py` (installed copy site-95/footer_postal.py, root crontab every 15 min, no model) sets the
  FOOTER_POSTAL secret on the Pages project when ops queues a new address, redeploys the LIVE build, smokes it and proves
  all three hosts through `/api/footer` (the address is never shown, printed or logged). Failure = server-alert p4.
- Check by hand: `python3 -I /root/.local/share/site-95/footer_postal.py check`. Details: CHECKPOINT ("FOOTER ADDRESS
  JOB"). After changing the source, install the copy again. server-hardening updates the vault copy after an apply.

## Reading rooms (12-06; brief 2026-12-06-ww-reading)
- Log, guide reader, locked guide, confirm, unsubscribe, dead link and 404 share ww/read.css (dots band, ways out, cream
  sheet; inlined by cloudflare/build.py and api/_room.js). Dot font: scripts/ww_read/dotfont.py; test_reading.mjs guards it.
  Log template scripts/blog_build.js (server publisher site-95/blog/publish.js calls it).

## In progress / holds
- THE LOOP (teroir.com/world), PR #104, branch loop-world, worktree /root/scratch-site/loop/wt. HELD for merge. Wyatt
  (11-29): the monitor dive is not immersive enough and the matrix zone is too close. To do: the dive fills the frame;
  the network leg high and wide; the story as one repair; optional `?node=<TAG>.BOS`. Then review, recordings, his OK.
- HOMEPAGE restructure (after the Loop): (1) the service, Wyatt as your person, outcomes first; (2) proof: 11 -> 29;
  (3) vision: network, links to /vision and /world. Reviewed PR + screenshots.

## Build and QA notes
- Site checks: scripts/check_copy.py (needs a git repo), scripts/check_links.py; builders coliving_build.py, vision_build.py,
  integrations_build.py (rebuild, never hand-edit). Headless Chromium can't play H.264: check codec/faststart + one phone tap.

## Hard rules
- /root/.claude/CLAUDE.md guardrails. AGENTS.md (no date or permanence promises; verify; fail loudly; loop guard: builder never judges own work, max 3 rounds).
- VAULT: read only DIRECTORY Keys paths: teroir-finance/stripe, personal/gemini, teroir/yard, teroir/booking, teroir/cloudflare-site, teroir/cloudflare-deploy, teroir/site-runtime, teroir/resend. Never browse the vault. SEARCH: no secret/key sweeps across /root, /etc, /srv.
- Never print or commit secrets. Never copy pmbos data (property registry) anywhere public. Publish as Wyatt Horton via teroir-gh, the REQUIRED wrapper for every gh action on Teroir-inc repos (orchestrator, 12-04);
  main is PR-only; force pushes blocked (new branch name instead). Never read the GitHub token from the vault yourself.
- Reviewers get `git archive` copies, never the live worktree. Log DONE/FYI lines to /root/orchestration/LOG.md.
