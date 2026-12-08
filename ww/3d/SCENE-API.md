# W world 3D: the scene interface (v1, 12-07)

Brief: /root/orchestration/briefs/2026-12-07-ww-3d.md. Owner: "go into the curtained rooms, not just scroll sideways;
3d immersion is good; stop cutting corners". The bar is the reference picture: a real lit 3D room seen through a fine
dot grid (briefs/img/ww-3d-dot-reference.jpg).

The engine (site-0b) owns the renderer, the dot pass, the camera and walking, and the page glue. A scene module owns
only its place: geometry, materials, lights, where you can stand, what you can tap. Scenes are DATA plus a little
animation code, like the 2D scenes were.

## Files

| path | owner | what |
|---|---|---|
| `ww/3d/vendor/three.min.js` | engine | three.js **0.187.0**, the whole library, one minified ESM file (built by `scripts/three_vendor.sh`, sha512 checked). Never import it from a scene. |
| `ww/3d/engine.js` | engine | mounts a scene on a page: renderer, shadows, the dot pass, bloom, walking, look-around, taps, the status line, the page API |
| `ww/3d/kit.js` | engine (scenes may add helpers by PR) | shared builders: materials, textures drawn in code, neon text, a curtain, a display case, a plinth, dust |
| `ww/3d/scenes/<id>.js` | its scene's worker | one place. `shop` (FREE, BACKROOM, THE DEN) = site-0b; `street` (the hub) = site-street; `rooftop`, `studio`, `lab` = site-3d-rooms |
| `cloudflare/test_3d.mjs` | engine | builds every scene in node (no WebGL) and holds it to this contract (runs in the deploy) |

## A scene module

```js
// ww/3d/scenes/rooftop.js
export const meta = { id: 'rooftop', name: 'rooftop.hq' };   // name = the status line's first word
export async function build(ctx) {   // (build may be async: it can await ctx.load)
  const { THREE, kit, tier, reduced } = ctx;
  const root = new THREE.Group();
  // ... meshes, lights, materials ...
  return { root, spots, start: 'club', things, lights, passages, update, status, dispose };
}
```

`ctx` (from the engine):
- `THREE`: the three.js namespace. The only way a scene gets three.js.
- `kit`: `ww/3d/kit.js` (see below).
- `tier`: 0 (slow phone or a still), 1 (phone), 2 (desktop). Use it to scale particle counts and shadow-casting lights. The engine sets pixel and dot density itself.
- `reduced`: true under prefers-reduced-motion. Keep the place lit and still: no flicker, no sweeping.
- `rand(seed)`: a seeded random in [0, 1). Use it instead of Math.random so stills and tests repeat.
- `canvas(w, h)`: a 2D canvas for drawn textures (works in node tests too). Use it instead of document.createElement.
- `load(name)`: a modelled prop, `ww/3d/models/<name>.glb` (name: a-z, 0-9, -), resolves to its THREE.Group. Models carry geometry and mesh names only; the scene gives them its own materials by name. At most 200 kB a file. The engine fetches it with the build's version; the tests read it from disk.

`build` may be async. The engine and the tests await it.

Units: **metres, y up, the floor at y = 0.** A person's eye is at y = 1.6. The engine keeps the horizontal field of view at least 50 degrees, so a portrait phone sees about as wide as a desktop. Lay a place out along **-z** (forward), from z = 0 at
the entrance.

### What `build` returns

- `root` (THREE.Group): everything in the place. The engine adds it to its scene.
- `background`: optional THREE.Color or Texture. `fog`: optional THREE.Fog or FogExp2.
- `camera`: optional `{ near, far }` in metres (default 0.05 and 200). Set it only for a scene that sees far (a skyline).
  It may also carry `portrait: { vfov, eye, pitch }`, used only when the screen is taller than wide. `vfov` is the
  vertical fov in degrees: it replaces the default (at least 50° across, which is about 91° tall on a phone, a third of it
  floor). `eye` is the camera height in metres at every spot and on every walk. `pitch` is added to each spot's look in
  degrees (up is positive), and the spot's pitch limits still clamp it. Any spot may carry its own `portrait` to override
  the scene's, key by key. Landscape is unchanged. The contract test checks the engine's `framing()` at 390x844.
- `environment`: what metal and glass reflect, an equirect texture (`kit.envMap(ctx, {...})` paints one from the place's own light). Without one, gold and chrome render black.
- `grade`: optional `{ shadow: [r, g, b], high: [r, g, b] }`, the split tone's colours for this scene's darks and lights
  (0-255). The grade itself is the engine's, shared by every scene: `GRADE` in engine.js. Its target is the owner's
  reference picture's dot brightness (median .55), but matching is off (`match: 0`) until the lighting pass: the scene's
  own lights set its level, and `scripts/ww3d_gate.py` gate (b) measures it. Always on: the split tone (darks cooled,
  lights warmed) and a vignette (the corners and the bottom 30% darker). `?grade=0` and `?vignette=0` turn them off for
  a comparison.
- `inventory`: optional export, a list of object names (`obj.name`) the build must contain, attached and visible; the
  tests fail on a missing one. Name what a silent miss would hurt.
- The dot pitch is not a scene's to set: it is one engine setting, `PITCH` in engine.js (CSS px by device class: slow,
  phone, desktop), shared by every scene. A still (`still=1`) forces full detail but keeps the device's pitch. To try
  another pitch, add `?pitch=<px>` (1.5 to 8; phones run at 1.5 since 12-08; `?dots=` is the 2D portal's backend switch).
- `spots`: where you can stand. `{ [id]: { pos: [x, y, z], look: [x, y, z], yaw: [-40, 40], pitch: [-20, 15], fov: 60 } }`.
  - `look` is the centre of view. `yaw` and `pitch` are how far a drag may turn, in degrees from that centre (defaults ±35 and ±15).
  - The start spot's view is the place's first picture, so compose it well: it is also the still.
- `start`: the id of the spot you arrive at.
- `paths`: optional waypoints for a walk between two spots, `{ 'front>backroom': [[x, y, z], ...] }`. The engine walks them smoothly and uses the reverse on the way back. Without a path it walks straight.
- `things`: everything you can tap, as an array of
  `{ id, kind, mesh, go?, label?, at?, light?, flash? }`:
  - `id` and `kind` carry today's meanings (ww/portal/scenes/rooms.js and shop.js), so the page scripts keep working:
    - lessons are `l1`, `l2`, ... (kind `lesson`); deep guides are `g1`, ... (`files`); `list` (`list`); the terminal is `lock` (`buy`)
    - the ways on are `up` (`up`) and `down` (`down`); in the shop, guides are `<guide-id>` (`guide`) and the pass is `bundle`
  - `mesh` is the Object3D the tap ray must hit: usually a Group holding the prop **and** an invisible box a little larger (`visible = false`). Phone fingers need about 44 CSS px at the spot you tap from. A tap is blocked by any visible, solid mesh in front, so put the prop inside the thing's group or it blocks its own tap. Glass (opacity under 0.3), points and lines never block.
  - `spot`: optional. The spot to stand at for this thing. A tap (or a pick from the page's list) walks there first, then leans in and tells the page. Use it for things you walk up to: the DJ booth, the terminal, a case. `up` and `down` may have one too: you walk to the ladder, then the page moves on.
  - `go`: a spot id. A tap walks you there and opens no sheet. This is how doors, curtains and archways work. A thing with `go` has kind `way`.
  - `label`: a short chip. Only for ways (`go`, `up`, `down`) and the terminal's price; things have no chip.
  - `at`: where the chip sits, in world coordinates. Defaults to the top of the mesh's box.
  - `light`: the id in `lights` that shows this thing is lit, open or owned. `flash` is an [r, g, b] colour for the light carried to the next page.
- `lights`: switchable states, `{ [id]: { on: bool, set(on) } }`. The page calls `portal.setLight(id, on)`, and the engine calls your `set(on)`. Animate the change in `update` (ease over about 0.4 s). Ids the pages use today:
  - shop: `g-<guide>` (the guide glows), `b-<guide>` (owned), `chain` and `chain-down`
  - rooms: `lock`, `lock-pad`, `lock-key`, `l<n>`, `g<n>`, `list`
- `passages`: curtains and doors, `{ [id]: { open(t) } }`, where `t` runs from 0 (shut) to 1 (open). Name the passage on the walk with `paths: { 'a>b': { via: 'curtain-red', pts: [...] } }`. The engine opens it as you reach it and lets it fall shut behind you. With `stay: true`, it stays open while you stand at `b` (you look through it), and shuts as you walk back.
- A path value is either an array of points or `{ via, pts, stay }`. A walk from `b` to `a` uses `a>b` reversed.
- `spots` and a thing's `go` may change while the place runs (in a light's `set`). The engine reads them when a walk starts. For example, THE DEN's chain: up, `den` walks you to the threshold; down, it walks you in.
- `extraLights`: optional, at most 4, with a comment saying why. It raises the light budget for a place that is several rooms in one (the shop).
- `update(dt, t)`: called every frame (seconds). Flicker neon, sweep searchlights, drift dust. Under `reduced`, do nothing that moves.
- `status()`: a live detail for the status line, for example `dust 412` or `searchlights 5`. Keep it short and lowercase.
- `dispose()`: free geometry, materials and textures. The engine calls it when the page goes.

## Look rules (the quality bar)

- **Model real props**: boxes, lathes, extrusions, tubes, instanced books. No flat cards with a picture on them. Draw textures in code (`ctx.canvas`, kit helpers): wood grain, velvet, brushed gold, signs.
- **Real light**: at least one shadow-casting light per spot's view (a SpotLight or DirectionalLight with `castShadow`), and set `castShadow`/`receiveShadow` on the props. Use at most 2 shadow casters at `tier` 2, 1 at tier 1 and 0 at tier 0 (the kit has `kit.shadowCaster(ctx, light)`; test_3d counts casters).
- **Neon** is `MeshStandardMaterial` with an `emissive` colour and `emissiveIntensity` of 2 or more. The engine's bloom takes anything brighter than 1.0, so glow comes free. Add a dim PointLight in the same colour so it lights the walls.
- **Fine detail survives the dots**: a dot is about 4 CSS px. A sign letter needs about 6 dots of height from the spot it is read at, and a prop needs edges and contrast, not texture noise.
- **Budget per place**: about 150k triangles, at most 24 textures at 1024 px or less, at most 8 lights, and nothing fetched over the network. Use InstancedMesh for anything repeated more than 20 times.
- **Every thing is also a link**: the page's `#things` list holds one `<a data-thing="<id>">` per thing, or one per kind (`data-kind`), or the room's `data-rest` link (a locked room). That is the screen-reader and keyboard path. Some links are added by the page after the server answers (district.js), so the walks check this, not the engine at mount.
- Compare every spot's view side by side with the reference before you ask for review. The review includes a visual critique against it.

## The kit (ww/3d/kit.js)

Each helper takes `ctx` first:
- `mat(ctx, { color, rough, metal, emissive, power, map })`
- `velvet(ctx, color)`, `gold(ctx)`, `wood(ctx, tone)`, `glass(ctx)`, `chrome(ctx)`
- `neonText(ctx, text, { color, height, font })`: a sign as glowing letters (emissive tubes on a backing board). Returns `{ group, light }`.
- `curtain(ctx, { width, height, color, folds })`: two halves on a rod, with `open(t)`. Use it as a passage.
- `caseBox(ctx, { w, h, d })`: a glass display case with a lit base. Returns `{ group, inner, glow(on) }`.
- `plinth(ctx, { r, h })`, `dust(ctx, { count, box })`
- `shadowCaster(ctx, light)`: turns on shadows for a light while the tier allows (the count is kept on ctx). `ease(k, target, dt, speed)`
- `neonText`, `caseBox` and `dust` return an object with `update(dt, t)`: call it from your scene's `update`, or `set`/`glow` changes nothing on screen.
- `caseBox(ctx, { lamp: true })` adds a real point light; by default it has none (its lit base and glass carry the glow), so ten cases do not spend the light budget.
- Signs from `neonText` are flat panels, like a real neon sign. Everything else is modelled.

A scene may add a helper to the kit in its own PR; keep each one generic. A worker's own helpers can live beside it (for example `ww/3d/rooms-kit.js`), never inside `scenes/` (every file there is a scene).

## The page

- **Opt-in while it is built**: a page runs 3D with `?3d=1` on the address, or on a `*.pages.dev` preview. Otherwise today's 2D renderer runs. One PR flips the default once 3D is better on production. Nothing new is stored on the device.
- The page names its 3D scene on the section: `<section class="portal room" data-scene="shop" data-3d="shop">`.
- `section.portal` exposes the same API the page scripts use today, so free.js, room.js and district.js stay as they are:
  - `enter(id)`, `setLight(id, on)`, `setLock(id, text, label)` (the engine changes the thing's chip: label, then the price), `show(id)`, `room`
  - `_state()` returns `{ backend: '3d', room, spot, walking, idle, fps, cols, rows, tier, lit: [...], cam, hot: [{ id, kind, go, x, y, w, h }] }`, where `hot` is screen rects in CSS px for the walks
- Events: `portal:ready`, `portal:hit` `{ id, kind, flash }` (a thing without `go`), `portal:pan` `{ id, to }` (a walk began), `portal:arrive` `{ spot }`.
- Back: every walk pushes a history step (`#at=<spot>`), so the phone's back gesture walks back. The sheet's own steps still work on top.
- No WebGL2, or a phone too slow to hold 20 fps at the coarsest dots: the page keeps its still. While 3D is opt-in that is today's 2D still; when 3D becomes the default, each place gets one still of its start spot (`ww/3d/stills/<id>.jpg` and `.avif`), rendered by the engine in a headless browser by a script (like scripts/street_still.py), kept within the ww/ budget. The page's links still work.

## Tests a scene must pass (cloudflare/test_3d.mjs)

- It builds in node with a stub canvas, and `build` throws nothing.
- `start` and every `go` and path name a spot that exists. Every thing has an id, a known kind and a mesh inside `root`.
- Ids are unique, and the ids the page uses for the place are all present (the rooms: `lock`, `up`, `down`, `l1`, `g1`).
- Every spot's `pos` is inside the place's bounding box, at eye height 1.2 to 2.0 unless it is marked `fly: true`.
- The triangle, texture and light budgets above hold at `tier` 2.
- `update` runs 100 frames without throwing, and under `reduced` nothing changes after its first frame: no matrix, vertex, colour, opacity or light intensity.
- No more shadow-casting lights than the tier allows (2, 1, 0), and no texture wider or taller than 1024 px. Each path is an array of points or `{ via, pts, stay }`.

## Motion: the rooms alive (owner 12-07)

Every room has three layers of motion:
- ambient motion, always on: particles, flicker, sway;
- one hero motion that draws the eye;
- a reaction to the visitor (a tap or a walk-by).

The brief is `orchestration/briefs/2026-12-08-ww-3d-alive.md`. At ~260 dots across (pitch 1.5), a move under 2–3 dots or a light change under ~15% is invisible. Move light rather than geometry, so shadow patterns drift.

The helpers live in kit.js. They all run on the engine's motion clock, `kit.motion(ctx).time` (seconds). The engine freezes that clock on one frame under prefers-reduced-motion and in a still. A scene may choose that frame with `freezeAt` (seconds) on the object `build` returns. `?still=1&live=1` runs the clock for gate (f)'s capture.
- `kit.noise(seed)`: smooth noise, t → 0..1, never periodic in practice.
- `kit.flicker({ seed, rate, depth, drop, dropLen, floor })`: t → a light's multiplier (noise wobble plus now-and-then drop-outs).
- `kit.blink({ seed, on, off, jitter })`: t → 0/1 on an irregular schedule; different seeds drift apart.
- `kit.sway(ctx, material, { amp, speed, wave, hang, dir, across, seed })`: bends a hanging or standing thing in its vertex shader. Its normals tilt too, so its light moves.
- `kit.particles(ctx, { count, box, drift, wobble, size, color, power, twinkle, fade, seed, name })`: motes, bubbles, sparks, smoke or stars, moved entirely in the shader. It returns `{ points, count, live }`.
- `kit.glint(ctx, material, { dir, from, to, width, cross, every, color, power, seed })`: a band of light sweeping across a surface now and then.
- `kit.motion(ctx).ticks.push(t => ...)`: a per-frame function on the same clock (for anything else that is time-driven).

The governor thins particles first, halving them each time the frame rate stays under 24. Hero motion is never thinned: don't build it from `kit.particles`.

`status()` should show live numbers tied to the real motion, e.g. `motes 212 · wheel 0.05 rev/s`.

## Pages, rooms and the flip to 3D (12-08)

- **Which scenes a page can run:** `data-3d="shop den"` lists them. The first is where the page starts, and `?room=<id>` picks another.
- **Which run in 3D by default:** `data-3d-on="shop"` lists the rooms that do. Each room flips on its own once it passes the gates (`scripts/ww3d_gate.py`) and a judge round. Any other room is 3D only on a preview or with `?3d=1`; `?3d=0` always gives the 2D world.
- **Doors into other scenes:** a thing with `to: { scene, spot }` (kind `way`) is a door into another scene on the same page. The page reloads with `?room=<scene>#<spot>`, and a scene starts at the spot its URL hash names, if that spot exists. Whether the other room is 3D or 2D is up to its own flip.
