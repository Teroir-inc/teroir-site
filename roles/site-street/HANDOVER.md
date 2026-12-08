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
