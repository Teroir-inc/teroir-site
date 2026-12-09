# HANDOVER lines trimmed 2026-12-09 (verbatim; superseded detail)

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

## (from W in real 3D)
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

## (from The W world, drag detail)
  door prices), ww/world.css. DRAG (owner 12-06, #188): the world goes with the finger, touch and mouse alike (pull down =
  climb, pull up = come down, pull left = go right); one settle rule every way; walk: world_e2e.py section 10. WebKit says
  "lost capture" late, inside the NEXT touch: only a capture this touch took (ptr.cap) ends it. A finger tap on a chevron is
  pressed in up() (WebKit sends no click after a wobble); the browser's click after it is swallowed (never a key's).
  Exit sign (beach, left, points LEFT/up-left, owner): text `small: true` (3x5) on a `plate` with `posts`, ~30% of an iPhone.

## (from WebKit walks)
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

## Reading rooms (12-06; brief 2026-12-06-ww-reading)
- Log, guide reader, locked guide, confirm, unsubscribe, dead link and 404 share ww/read.css (dots band, ways out, cream
  sheet; inlined by cloudflare/build.py and api/_room.js). Dot font: scripts/ww_read/dotfont.py; test_reading.mjs guards it.
  Log template scripts/blog_build.js (server publisher site-95/blog/publish.js calls it).

