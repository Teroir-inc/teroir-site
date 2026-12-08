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

## Gates (last frame t16, /mnt/data/ww-3d/site-street/tower-t16-dpr3.png, commit d6c4c1d)
- (a) 260 PASS.
- (b) mean 92, 18% dark: "exterior window".
  - mentor-aa 12-08: exteriors use per-dot mean 88–125, dark up to 35%, and nothing a chip points at may be dark.
  - scripts/ww3d_gate.py still gates 109–148, so it prints FAIL until it gets an exterior class (asked of the orchestrator by mentor-aa).
- (c), (d), (e), (f), (g) and the pairwise vs 2D: NOT re-run on the tower. Last full run was on the pre-building street (i4).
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
