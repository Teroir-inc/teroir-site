# site-street handover (12-08 night, Opus worker for orchestrator-6d)

Branch `3d-street` (Teroir-inc/teroir-site), worktree teroir-site/site-street. Not merged, not live. The hub still
shows the 2D page. The owner allows a mixed site (places flip one by one as they pass).

## What exists
- `ww/3d/world-data.js` (site-street owns it; others only read it). The world as data (brief
  /root/orchestration/briefs/2026-12-08-ww-world-tower.md):
  - `TOWER.floors`: 15 levels.
    - Anchors: shop (0), den (2), lab (5), studio (10), rooftop (14).
    - Betweens fill the gaps.
    - suite-1 (7) is an unlabelled tenant suite.
  - `STREET.slots`: guides, news, socials, and two empty fronts.
  - `EXITS`: teroir, in the hub's words.
  - Taps resolve through the page list (`spot` = li[data-spot]). Prices, copy and checkout never live here.
  - Adding a room = turning a `between` into an `anchor` with a `window.hero`.
- `ww/3d/scenes/street.js`: the hub, now THE TOWER VIEW.
  - Generated from TOWER.floors: floor heights `FH()`, anchors built by `HERO[window.hero || kind]`, betweens as grouped windows.
  - Level camera from across the way: eye 35 m, 32 m out.
  - Chips are a lift directory down the right side, with a lit tick to each anchor bay. newsletter is on the kiosk; socials is on the board on the tower's left flank.
  - The sea spot and its links stay. Links carry `spot: 'sea'`; site-0b's engine rule shows a chip only at its spot. That rule is on origin/3d-engine, merged here.
- THE STREET VIEW (the Tokyo lane with the tower looming) is NOT here. It lives in `ww/3d/scenes/alley.js` on branch `3d-alley` (mentor-aa's worker). It reads world-data.js.
- `scripts/ww3d_rooms.json` "street" lists objects for the building (helix, screen, bookshelves, vault ring, hoop…).

## Gates (last still t17, commit after 371ec07; files in /mnt/data/ww-3d/site-street/gates/)
- (a) 260 PASS.
- (b) mean 103, 14% dark: inside the "exterior window".
  - mentor-aa 12-08: exteriors use per-dot mean 88–125, dark up to 35%, and nothing a chip points at may be dark.
  - scripts/ww3d_gate.py still gates 109–148 and prints FAIL until it gets an exterior class.
- (f) motion FAILS on two counts:
  - Dots changed per second: 2.2% median (want 3–15%). It was 0.7% before the windows switched faster (30–45% of windows on a 2.6 s / 1.7 s blink) and the searchlights went back to ×0.9. Tuning stopped for budget.
  - The blind describer named 6 changes; the gate matched only 2 (windows switch, searchlights sweep). Its answer is in gates/motion-blind.json.
  - Fix: update the `moving` list in ww3d_rooms.json for the tower (beacon blink, helix turning, screen flicker), then add visible motion big enough to cross 3%, e.g. a swaying blade sign, steam from the setback plant, or a traffic light at the base.
- Pairwise vs the 2D capture (live2d.png): 3 of 3 blind judges (sonnet; order swapped for one) prefer the 3D tower, confidence 4, 5 and 4.
  - All three gave the same reason: the tappable chips are clear, and the 2D frame shows almost nothing to tap.
  - Their shared weak point for the 3D: a busy, muddy brown tower and no site title.
  - Caveat: live2d.png is a local capture that looks like the home page (the gulf at dusk, the WYATT WORLDWIDE title, the teroir.com sign), not the 2D hub's labelled view. Re-run against a fresh capture of the live 2D hub before trusting it.
- (c), (d), (e), (g) not re-run on the tower.
- test_3d: 479 checks pass.

## What reads wrong next (mentor-aa on t16, in order)
1. The wall is one flat terracotta sheet. It needs relief:
   - ribs with a lit edge and a shadowed edge;
   - recessed bays, so the rooms sit in the building;
   - a darker stone base course under a lighter shaft;
   - streaks under the sills.
   It should also lose its warmth away from the sun: a warm rim on the left edge only, the rest a cooler dark stone. (Fill is 0.6 and exposure 2.9; going darker drops the mean under 88, so more sky or brighter emitters are needed.)
   The sun's shadow camera covers only x ±17, y −14..22, so the tower casts almost no shadows; widen it.
2. The base:
   - FREE and the red curtain brighter;
   - the entrance and canopy the brightest warm thing in the bottom fifth;
   - the pavement catching its spill.
   The canopy has no name or W; that would be new public wording, which Wyatt reviews.
3. Ordinary windows one dot larger each way, and a few more lit low down where the building meets the street.
4. Neighbours (the same windows at smaller scale) and haze between them and the tower.
5. Still cards for the anchor bays from site-0b's ww3d_stills.py.
6. The crane move between the street view (alley.js) and this one.
7. Then re-run gates (c)–(g) on the tower: a blind describer on a chip-free still, the label reader, and motion. Then the pairwise against the live 2D hub.

## Upgrades (for whoever picks this up)
- facade.js: a shared window generator (groups under sills, lit share, colours, blinds, dusk glass) for the tower, the neighbours and alley.js. Today it is inline in street.js (the `between` branch and `wins`/`paintWin`).
- raea timed out on the four street props (lamp, kiosk, palm, parasol); their sources were removed. The props are hand-built in street.js.
- Room stills through the windows (site-0b's `ww3d_stills.py`) would let anchors show real room renders instead of live emitters. The budget is ≤24 textures per scene; street.js is near it.
- kit.city nits (site-0b): a header note that a scene needs camera far ≥900; C.textures should list all 5; club castShadow false.
- Gate script: add an exterior light class (above).

## Rules that bit
- Lint: walls ≥1.5 m need albedo ≥0x60, so darkness comes from light, not paint.
- Inventory names must be visible.
- Motion goes in `liveUps` (they stop under reduced motion).
- Captures and raea run one at a time under their locks (DIRECTORY).

## 12-08 afternoon (site-0b, for orchestrator-62): main merged in, suite, motion, gates
- Branch 3d-street now carries main (engine, shop, den, gate, rooms from main; street-owned files kept). Worktree
  teroir-site/site-tower (local branch 3d-street-0b, pushed to origin/3d-street). Sea things carry `place: 'sea'` for
  main's chip rule (#220).
- suite-1 (level 7) is rented to vermillioncityexotics, not moved in: empty floor, sealed boxes, a work lamp, and the
  sign "vermillioncityexotics / new tenant coming 2027" in 5x7 dot letters (instanced blocks; no texture, the street is
  at its 24) on clear glass (no mullions; the inner ribs stop round it). No chip, no link, no door. Text in world-data.js.
- Motion: two tower searchlights behind it sweep the dusk (share the city beams' texture); the studio screen cuts
  between three shots every ~1.3 s.
- Gate (b) has an exterior class: rooms.json "class": "exterior" -> mean 88-125, dark under 35% (street has it).
- Gates DPR 3 (still t6, clip m3 in /mnt/data/ww-3d/site-0b/tw): a 260; b exterior 106; d, e pass (blind describer);
  f PASS (median 5.8%, blind: searchlights sweep, neon, windows, stars); g 6 chips. Pairwise vs the REAL live 2D street
  (www.wyattworldwide.com/#free-street, live2d-street.png): 3 of 3 for 3D (conf 4, 5, 4).
- (c) FAILS: the level facade view shows only a sliver of ground. Asked orchestrator-62 (12-08): exterior reads (c) on
  the facade, or reframe, or stay 2D. Not flipped; the hub flip also touches ww/index.html (the home page): owner rule.
- Capture: shot3dp.py (scratch w3) with SEC=world PAGE=/ww/index.html; clip needs "&live=1".

## THE ALLEY (free.street at lane level; 12-08 afternoon, site-0b for orchestrator-62)
- What it is: ww/3d/scenes/alley.js, the Tokyo backstreet with the tower looming in the sky slot (brief
  2026-12-08-ww-world-tower.md "THE STREET"; mentor's 2026-12-08-ww-3d-street.md for light and life). Written by
  mentor-aa's worker on 3d-alley (c6e6a1d), which had no handover. Reads world-data.js (TOWER, STREET, EXITS).
- Now on branch 3d-alley-0b (worktree teroir-site/site-alley2), cut from 3d-street (main + the tower) with alley.js and
  its rooms.json entry copied over unchanged (word lists frozen as written), plus "class": "exterior".
- Wiring: the hub opts it in as a second scene: ww/index.html data-3d="street alley"; ?room=alley picks it (a preview
  or ?3d=1). No data-3d-on: production unchanged. Spots: street (the fixed view, CAM at eye 1.55 m) and up (the crane
  to the tower). Chips: the tower, socials, teroir.com (the exit), guides, newsletter.
- Fix: the crane's way back ('street' thing, hit box behind the camera) carries place: 'up' (main's chip rule), so it
  is not a chipless tappable at the street view.
- Capture: shot3dp.py with SEC=world PAGE=/ww/index.html and "&room=alley" (clip: "&room=alley&live=1").
- Motion work: the club's searchlights (kit.city) read from the lane as a solid white V; here they are x0.38 and 3x
  long (scene-local). Steam fuller and brighter, the train's windows brighter.
- Gates DPR 3 (/mnt/data/ww-3d/site-0b/al): a 260; b exterior 114, 10% dark; (c)-(e) PASS blind (a2 still: 11 objects,
  3 layers; (c) borderline: the reader saw the pattern mostly on the pavement and called the facade shadows "only
  partly readable"); f PASS on the 3rd clip (median 4.2%; searchlights, windows, neon, cables; "cables" matched on
  lights on the hanging wires: weak); g 5 chips. Pairwise vs the live 2D street (/#free-street): 3 of 3 for the alley
  (conf 5, 4, 4). Not re-described after the steam change (small).
- Preview: https://alley-0b.teroir-site.pages.dev/ww/?room=alley (f1d27c1; boots 3D, 5 chips). Not flipped.
- Open for a decision: the alley and the tower are two views of one hub (brief: the street first, the tower one tap
  up). Today data-3d="street alley" starts at the tower; making the alley first = "alley street", and its
  "the tower ›" chip should then move to the tower scene (now its own 'up' crane spot inside alley.js).
- 12-08 later (orchestrator's decisions): the alley FIRST, the tower one tap up: data-3d="alley street"; the alley's
  "the tower ›" cranes up (spot up) then opens the tower view (to: scene street); the tower's "‹ the street" (id lane,
  place street) goes back down. Three big lanterns strung across the lane ahead of you swing wide (the 4th mover; the
  frozen list has "lantern", not scooter or headlight). Blind (f) on m4: 5 movers (searchlights, lanterns, neon,
  windows, cables), median 5.3%. Final still a5: a 260, b 116, g 5 chips. (c) stands as passed (orchestrator).
- Fixed on both branches: the studio screen's shot index wraps for negative t (it threw early on).
- ONE combined preview (alley start, tower up): https://hub-0b.teroir-site.pages.dev/ww/ (a0a251a). Walk both ways
  pass, no page errors. Not flipped: Wyatt looks first. Branch 3d-alley-0b holds both views (supersedes 3d-street for
  the flip PR).
- The screen bug is NOT live: it was in street.js (the tower's studio bay), which is not on main; main's studio.js has
  no shot code (checked 12-08). It fires only when the tower view is entered through a door (negative t), not on a
  direct load, so a plain load probe cannot show it.

