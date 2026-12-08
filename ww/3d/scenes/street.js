import { TOWER } from '../world-data.js';
// street.js: free.street, the hub of wyattworldwide.com in real 3D (brief 2026-12-08-ww-3d-street). A short seaside lane
// at dusk that you stand IN and walk DOWN to the sea. Laid out along -z from the entrance (z = 0); the doors are landmarks
// staggered left and right going away, each its own colour and shape (mentor-aa 12-08):
//   near     you on the right pavement; the newsstand kiosk 3 m ahead, lit inside (the free newsletter = the glowing
//            magazine, the log = the papers on its counter); the guide shop on the left (striped awning, warm window, its
//            door = the guides); a lamp post; crates and a cat on a low wall
//   middle   the teal neon arch over the right pavement (the lab, down its passage); the palm; the TEROIR exit sign
//   far      the cinema on the left (marquee, STUDIO in bulbs: the studio); the tower on the right with the rooftop club
//            and its searchlights (rooftop; vip = its gold side door); the lane dips down to the beach, the signal dish
//            (socials), the sea and the low sun, a little to the left, half behind the left roofs
// Every door is a real place: a tap walks you to the spot in front of it (the engine's camera moves), then the page goes
// on through it (ww/world.js). Ids are the 2D hub's (ww/portal/scenes/world.js hotspots): guides, news, log, teroir,
// lab, studio, rooftop, vip, socials; the five channels are the bright stars over the sea (instagram, tiktok, youtube,
// x, video), as the 2D sky has them.
export const meta = { id: 'street', name: 'free.street' };
export const inventory = ['city-sun', 'city-sky', 'city-sea', 'city-club', 'city-searchlights', 'city-far', 'kiosk', 'magazine', 'papers', 'lamp-near', 'shop', 'awning', 'shop-window', 'exit-sign', 'building', 'helix', 'hoop', 'vault-ring', 'screen', 'curtain', 'books', 'studio-blade', 'cinema', 'marquee', 'dish', 'palm', 'cat', 'poster', 'cafe', 'festoon', 'postbox', 'bicycle', 'manhole', 'city-sun-road'];

// the lane: fronts at x = +-W2; pavements PW wide, raised KH; the road between (kerb at x = +-KX). Flat to z = RZ, then it
// dips DROP metres to the beach at z = BZ (so the sea shows as a band over the lane's end); the water's edge at z = SEA.
const W2 = 5.2, PW = 3.0, KH = 0.14, KX = W2 - PW, RZ = -38, BZ = -50, SEA = -57, DROP = 3.2;
const DEG = Math.PI / 180;
const groundY = z => z >= RZ ? 0 : z <= BZ ? -DROP : -DROP * (RZ - z) / (RZ - BZ);
// the sun: lights the lane from 8 degrees left of its axis, 19 up (shadows rake across the pavement toward you); its
// disc sits lower, on the horizon, at the same bearing
const SUN_AZ = -102 * DEG, SUN_EL = 11 * DEG, DISC_AZ = -2.5 * DEG, DISC_EL = 2.0 * DEG;   // (the disc sits in the lane's gap over the sea; the light rakes in from the left, so the right fronts glow and the left ones stand in cool shade)   // (the disc on the cinema's corner)

export function build(ctx) {
  const { THREE, kit, tier, reduced } = ctx, root = new THREE.Group(), lights = {}, things = [], ups = [], liveUps = [];
  const rand = ctx.rand(1208), col = c => new THREE.Color(kit.rgb(c)), lin = c => new THREE.Color().setRGB(...c.map(v => v / 255), THREE.SRGBColorSpace);
  const add = (m, { cast = true, receive = true, to = root } = {}) => { m.castShadow = cast; m.receiveShadow = receive; to.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, o); };
  const cyl = (r0, r1, h, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, o.seg || 16), mat); m.position.set(x, y, z); return add(m, o); };
  const light = (id, on, set) => { lights[id] = { on, set(v) { this.on = v; set(v); } }; set(on); return lights[id]; };
  const hitBox = (group, w, h, d, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); b.visible = false; b.position.set(x, y, z); group.add(b); return b; };
  const thing = o => { things.push(o); return o; };
  const named = (o, n) => { o.name = n; return o; };
  const glow = (c, k) => new THREE.MeshBasicMaterial({ color: lin(c).multiplyScalar(k), toneMapped: false });

  // ---- materials (the albedo floor: nothing lit under sRGB 0x38, walls 0x60-0x88 with hue, the pavement paler than the walls)
  // ---- surfaces with texture (owner 12-08: "give everything more texture at that finer size"): each big surface gets a
  // colour map and a bump map drawn from the same pattern (the low sun rakes across it), sized in metres: uvm() scales a
  // box's UVs by its faces' sizes, so one tile is `unit` metres wherever it is used
  const surf = (W_, H_, draw, rough = 0.85, color = 0xffffff, bumpScale = 1.2, ownBump = true) => {
    const map = kit.tex(ctx, W_, H_, (c, w, h) => draw(c, w, h, false)), bump = ownBump ? kit.tex(ctx, W_, H_, (c, w, h) => draw(c, w, h, true), { srgb: false }) : map;
    for (const t of [map, bump]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const m = kit.mat(ctx, { color, rough, map }); m.bumpMap = bump; m.bumpScale = bumpScale; return m;
  };
  const uvm = (mesh, unit) => { const g = mesh.geometry, uv = g.attributes.uv, P = g.parameters, S = [[P.depth, P.height], [P.depth, P.height], [P.width, P.depth], [P.width, P.depth], [P.width, P.height], [P.width, P.height]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * S[f][0] / unit, uv.getY(i) * S[f][1] / unit); } return mesh; };
  const R_ = (r, a, b) => a + (b - a) * r();
  const blot = (c, r, w, h, n, smin, smax, dark, light, bump) => { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s_ = R_(r, smin, smax), d = r() < 0.5; const g = c.createRadialGradient ? c.createRadialGradient(x, y, 0, x, y, s_) : null; const k = R_(r, 0.03, 0.09);
    if (g) { g.addColorStop(0, d ? `rgba(${dark},${k})` : `rgba(${light},${k})`); g.addColorStop(1, d ? `rgba(${dark},0)` : `rgba(${light},0)`); c.fillStyle = g; c.fillRect(x - s_, y - s_, 2 * s_, 2 * s_); } } };
  const speck = (c, r, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; c.fillStyle = `rgba(${v},${v},${v},${(a * r()).toFixed(3)})`; c.fillRect(r() * w | 0, r() * h | 0, 1 + (r() * 2 | 0), 1 + (r() * 2 | 0)); } };
  // the pavement: 60 cm flags, each its own tone, mottled and speckled, chipped at the corners, dark joints (a 1.2 m tile)
  const paveM = surf(256, 256, (c, w, h, B) => { const r = ctx.rand(3), q = w / 2;
    c.fillStyle = B ? '#202020' : '#6e6460'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const t = 0.88 + r() * 0.16, x = i * q + 3, y = j * q + 3, s_ = q - 6;
      c.fillStyle = B ? '#c8c8c8' : `rgb(${214 * t | 0},${198 * t | 0},${182 * t | 0})`; c.fillRect(x, y, s_, s_);
      c.fillStyle = B ? '#e4e4e4' : `rgba(255,248,236,0.18)`; c.fillRect(x + 2, y + 2, s_ - 4, 3); c.fillStyle = B ? '#9a9a9a' : 'rgba(60,40,30,0.16)'; c.fillRect(x, y + s_ - 4, s_, 4);   // worn top edge, a darker foot
      if (r() < 0.5) { c.fillStyle = B ? '#303030' : '#6e6460'; c.beginPath(); c.moveTo(x + s_, y); c.lineTo(x + s_ - 10, y); c.lineTo(x + s_, y + 9); c.fill(); } }
    blot(c, r, w, h, 70, 6, 26, B ? '0,0,0' : '70,50,40', B ? '255,255,255' : '255,240,220'); speck(c, r, w, h, 1400, B ? 0.5 : 0.35); }, 0.82);
  // the road: setts, small rounded stones in staggered rows (a 1 m tile)
  const roadM = surf(256, 256, (c, w, h, B) => { const r = ctx.rand(4), rows = 7, cols = 5, rh = h / rows, cw = w / cols;
    c.fillStyle = B ? '#404040' : '#6a6274'; c.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) { const x = i * cw + (j % 2 ? cw / 2 : 0) + 2, y = j * rh + 2, t = 0.8 + r() * 0.35;
      if (B) { const g = c.createRadialGradient ? c.createRadialGradient(x + cw / 2, y + rh / 2, 2, x + cw / 2, y + rh / 2, cw * 0.6) : null; if (g) { g.addColorStop(0, '#f0f0f0'); g.addColorStop(1, '#505050'); c.fillStyle = g; } }
      else c.fillStyle = `rgb(${200 * t | 0},${188 * t | 0},${206 * t | 0})`;
      c.fillRect(x, y, cw - 4, rh - 4); }
    blot(c, r, w, h, 40, 10, 40, B ? '0,0,0' : '40,30,50', B ? '255,255,255' : '230,210,230'); speck(c, r, w, h, 900, 0.4); }, 0.9, 0xd4ccd6, 1.0, false);   // (the setts' colour serves as their bump: the texture budget)
  // building fronts: lime plaster, mottled and speckled, faint hairline cracks and a weathered streak or two (a 3 m tile,
  // tinted by each wall's colour)
  const plasterParts = (c, w, h, B) => { const r = ctx.rand(5);
    c.fillStyle = B ? '#808080' : '#ece4dc'; c.fillRect(0, 0, w, h);
    blot(c, r, w, h, 160, 10, 60, B ? '0,0,0' : '90,70,60', B ? '255,255,255' : '255,250,240'); speck(c, r, w, h, 3000, B ? 0.6 : 0.25);
    c.strokeStyle = B ? 'rgba(0,0,0,0.6)' : 'rgba(60,40,30,0.25)'; c.lineWidth = 1; for (let i = 0; i < 6; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) { x += R_(r, -8, 8); y += R_(r, 4, 14); c.lineTo(x, y); } c.stroke(); }
    if (!B) for (let i = 0; i < 4; i++) { const x = r() * w, g = c.createLinearGradient ? c.createLinearGradient(0, 0, 0, h) : null; if (g) { g.addColorStop(0, 'rgba(70,50,40,0.10)'); g.addColorStop(1, 'rgba(70,50,40,0)'); c.fillStyle = g; c.fillRect(x, 0, R_(r, 8, 24), h); } }
    c.fillStyle = B ? 'rgba(0,0,0,0.5)' : 'rgba(60,44,36,0.18)'; for (let y = 0; y < h; y += h / 6) c.fillRect(0, y, w, 2);   // the courses of the render, 50 cm
  };
  const plaster = { map: kit.tex(ctx, 512, 512, (c, w, h) => plasterParts(c, w, h, false)), bump: kit.tex(ctx, 512, 512, (c, w, h) => plasterParts(c, w, h, true), { srgb: false }) };
  for (const t of Object.values(plaster)) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const W = {
    pave: paveM,
    road: roadM,
    kerb: kit.mat(ctx, { color: 0xc4b8ac, rough: 0.7 }),
    iron: kit.mat(ctx, { color: 0x4c5462, rough: 0.45, metal: 0.6 }),
    trim: kit.mat(ctx, { color: 0xdccab6, rough: 0.7 }),
    wood: kit.mat(ctx, { color: 0x8e6646, rough: 0.7 }),
    stone: kit.mat(ctx, { color: 0xb0a090, rough: 0.8 }),
    sand: kit.mat(ctx, { color: 0xc8a888, rough: 0.95 }),
    shutter: kit.mat(ctx, { color: 0x3c8a84, rough: 0.7 }),
  };
  const WALLS = [0x6c5c8c, 0x7c5c84, 0x6a6a96, 0x5c7088, 0xc08a62, 0xb87c56, 0xc49a70, 0x6a6a8c];   // left: violet, plum, slate, blue grey (in shade); right: peach, ochre, sand (in the sun)   // terracotta, plum, ochre, teal grey, rose, violet, sand, slate
  const wallMat = WALLS.map(c => { const m = kit.mat(ctx, { color: c, rough: 0.92, map: plaster.map }); m.bumpMap = plaster.bump; m.bumpScale = 1.5; return m; });
  const plinthM = kit.mat(ctx, { color: 0x7a6c64, rough: 0.9, map: plaster.map }); plinthM.bumpMap = plaster.bump; plinthM.bumpScale = 2.5;

  // ---- the ground: the road and a raised pavement each side, flat to RZ, then dipping to the beach
  const flatLen = 9 - RZ, flatZ = (9 + RZ) / 2, rampLen = Math.hypot(RZ - BZ, DROP), tilt = Math.atan2(DROP, RZ - BZ), rampZ = (RZ + BZ) / 2;
  const strip = (w, x, y, mat) => {   // one strip of ground: flat, then the ramp
    const u = mat === W.pave ? 1.2 : 1.0;
    uvm(box(w, 0.1 + y, flatLen, mat, x, (y - 0.1) / 2, flatZ, { cast: false }), u);
    const r = uvm(box(w, 0.1 + y, rampLen + 0.1, mat, x, (y - 0.1) / 2 - DROP / 2, rampZ, { cast: false }), u); r.rotation.x = -tilt;
  };
  strip(2 * KX, 0, 0, W.road);
  for (const s of [-1, 1]) { strip(PW, s * (W2 - PW / 2), KH, W.pave); strip(0.16, s * KX, KH + 0.01, W.kerb); }
  for (let z = 4; z > RZ; z -= 4) box(0.12, 0.012, 2, W.kerb, 0, 0.006, z, { cast: false });   // the centre line, dashed
  // the beach: sand from the ramp's foot to the water, a low wall each side, a few bollards
  box(60, 0.2, BZ - SEA + 2, W.sand, 0, -DROP - 0.1, (BZ + SEA) / 2 - 0.5, { cast: false });
  for (const s of [-1, 1]) box(0.5, 1.0, 14, W.stone, s * (W2 + 0.25), -DROP + 0.5, (RZ + BZ) / 2 - 1, { cast: false });

  // ---- the buildings: blocks down each side, fronts at x = +-W2, each its own height and colour, a cornice, windows,
  // teal shutters, here and there a balcony
  const winM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), wins = [];
  function block(side, z0, z1, h, k, { from = 0, balcony = false, base = 0 } = {}) {
    const d = 8, x = side * (W2 + d / 2), zc = (z0 + z1) / 2, len = z0 - z1, y0 = base;
    uvm(box(d, h - y0, len, wallMat[k % wallMat.length], x, (h + y0) / 2, zc), 3).name = 'block';
    uvm(box(0.12, 0.7, len, plinthM, side * (W2 + 0.04), 0.35, zc, { cast: false }), 1.5);   // a darker stone plinth: where the street's dirt meets the wall
    box(0.4, 0.28, len + 0.1, W.trim, side * (W2 + 0.12), h - 0.15, zc, { cast: false });   // the cornice
    box(0.14, 0.18, len, W.trim, side * (W2 + 0.05), 3.4, zc, { cast: false });              // a string course over the shops
    for (let y = Math.max(4.4, from); y < h - 1.2; y += 2.8) for (let z = z0 - 1.3; z > z1 + 0.9; z -= 2.3) {
      wins.push({ x: side * (W2 - 0.01), y, z, ry: -side * Math.PI / 2, on: rand() < 0.45, warm: rand() < 0.75 });
      for (const dz of [-0.62, 0.62]) box(0.06, 1.3, 0.34, W.shutter, side * (W2 + 0.03), y, z + dz, { cast: false });   // shutters, open
      box(0.12, 0.07, 1.1, W.trim, side * (W2 + 0.06), y - 0.72, z, { cast: false });                                    // the sill
    }
    if (balcony) for (let z = z0 - 1.3; z > z1 + 0.9; z -= 4.6) {   // a little iron balcony on the first floor
      box(0.7, 0.08, 1.4, W.stone, side * (W2 + 0.35), 3.85, z); box(0.03, 0.7, 1.4, W.iron, side * (W2 + 0.69), 4.2, z, { cast: false }); box(0.7, 0.03, 0.03, W.iron, side * (W2 + 0.35), 4.55, z - 0.7, { cast: false }); box(0.7, 0.03, 0.03, W.iron, side * (W2 + 0.35), 4.55, z + 0.7, { cast: false });
    }
  }
  // left (the sun's side: kept low so the light reaches across the lane)
  block(-1, 9, 0, 19.0, 0); block(-1, 0, -11, 15.0, 1); block(-1, -23, -33, 8.4, 3);
  // right (lit by the low sun)
  block(1, -26, -38.5, 8.2, 6);   // (the near right is the building, below)

  // ---- the guide shop (left, z -1.5 .. -10): a lit window full of books, a door, a striped awning, FREE in pink neon
  const shop = named(new THREE.Group(), 'shop'); root.add(shop);
  const SX = -W2 + 0.02, SZ = -7;
  named(box(0.08, 2.1, 4.2, glow([255, 196, 130], 1.4), SX, 1.5, SZ + 1.6, { cast: false, to: shop }), 'shop-window');
  { const spines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1, 0.05), kit.mat(ctx, { color: 0xffffff, rough: 0.7 }), 60), q = new THREE.Object3D(), r = ctx.rand(9);   // book covers in the window, face out
    for (let i = 0; i < 60; i++) { const row = Math.floor(i / 20), h = 0.24 + r() * 0.1; q.position.set(SX + 0.12, 0.75 + row * 0.6 + h / 2, SZ + 1.6 - 1.95 + (i % 20) * 0.205); q.scale.set(1, h, 3.4); q.rotation.set(0, 0, 0); q.updateMatrix(); spines.setMatrixAt(i, q.matrix); spines.setColorAt(i, col([[214, 84, 64], [64, 132, 214], [232, 182, 64], [120, 190, 120], [190, 96, 200], [240, 140, 90]][Math.floor(r() * 6)])); }
    spines.castShadow = false; shop.add(spines);
    for (let row = 0; row < 3; row++) box(0.3, 0.03, 4.2, W.wood, SX + 0.15, 0.73 + row * 0.6, SZ + 1.6, { to: shop, cast: false }); }
  box(0.3, 0.6, 4.4, W.trim, SX + 0.12, 0.3, SZ + 1.6, { to: shop });                // the stall riser under the window
  box(0.06, 2.3, 1.1, glow([255, 170, 110], 1.1), SX - 0.15, 1.15 + KH, SZ - 2.0, { cast: false, to: shop });   // the open door, lit inside
  for (const dz of [-0.6, 0.6]) box(0.22, 2.6, 0.14, W.wood, SX + 0.06, 1.3 + KH, SZ - 2.0 + dz, { to: shop });
  box(0.22, 0.16, 1.4, W.wood, SX + 0.06, 2.6 + KH, SZ - 2.0, { to: shop });
  box(0.24, 0.5, 6.4, kit.mat(ctx, { color: 0x3c6a5c, rough: 0.6 }), SX + 0.1, 3.05, SZ, { to: shop });   // the fascia
  // the awning: a sloped sheet in red and cream stripes out over the pavement, with a scalloped edge (its scallops shadow the pavement)
  const canvasParts = (c, w, h, B) => { const r = ctx.rand(6);   // awning canvas: stripes, a weave, a soft sag between the ribs, weathering
    for (let i = 0; i < 8; i++) { c.fillStyle = B ? '#909090' : (i % 2 ? '#f0e4ce' : '#c8463c'); c.fillRect(i * w / 8, 0, w / 8, h); }
    for (let x = 0; x < w; x += 2) { c.fillStyle = B ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.06)'; c.fillRect(x, 0, 1, h); }
    for (let y = 0; y < h; y += 2) { c.fillStyle = B ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.05)'; c.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x++) { const v = 0.5 - 0.5 * Math.cos(x / w * Math.PI * 4); c.fillStyle = B ? `rgba(0,0,0,${(0.5 * v).toFixed(2)})` : `rgba(40,10,10,${(0.12 * v).toFixed(2)})`; c.fillRect(x, 0, 1, h); }
    blot(c, r, w, h, 30, 6, 24, B ? '0,0,0' : '60,30,20', B ? '255,255,255' : '255,240,220'); };
  const stripes = kit.tex(ctx, 256, 64, (c, w, h) => canvasParts(c, w, h, false), { repeat: [4, 1] }), stripesB = stripes;   // (its own colour serves as its bump)
  const awnM = kit.mat(ctx, { color: 0xffffff, map: stripes, rough: 0.8, side: 'double' }); awnM.bumpMap = stripesB; awnM.bumpScale = 1.4;
  const awn = named(new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.0, 24, 4), awnM), 'awning');
  awn.position.set(SX + 0.88, 2.42 + KH, SZ); awn.rotation.set(0, Math.PI / 2, 0); awn.rotateX(-62 * DEG); add(awn, { to: shop });
  { const sc = kit.tex(ctx, 256, 64, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f0e4ce' : '#c8463c'; c.fillRect(i * 32, 0, 32, 30); c.beginPath(); c.arc(i * 32 + 16, 30, 16, 0, Math.PI); c.fill(); } }, { repeat: [4, 1] });
    const val = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.42), new THREE.MeshStandardMaterial({ map: sc, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide }));
    val.position.set(SX + 1.77, 1.75 + KH, SZ); val.rotation.y = Math.PI / 2; add(val, { to: shop }); }
  kit.sway(ctx, awnM, { amp: 0.035, speed: 1.3, wave: 2.0, hang: 'none', dir: [0, 0, 1], across: 0, seed: 12 });
  // (the left shop's FREE sign moved to the building's window)
  const guides = new THREE.Group(); hitBox(guides, 0.9, 2.7, 1.6, SX + 0.25, 1.35, SZ - 2.0); shop.add(guides);
  light('shop', true, () => {});

  // ---- the kiosk (right pavement, 3 m ahead, turned to you): green, a striped board, NEWS on top, its rack lit inside,
  // the free newsletter the big glowing magazine; the bundle of papers on its counter is the log
  const kiosk = named(new THREE.Group(), 'kiosk'); kiosk.position.set(3.4, KH, -6.6); kiosk.rotation.y = -18 * DEG; root.add(kiosk);
  const boardsParts = (c, w, h, B) => { const r = ctx.rand(7), n = 10;   // painted boards, 10 cm, grooves between, paint worn pale at the edges
    c.fillStyle = B ? '#b0b0b0' : '#f2f2ee'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const x = i * w / n; c.fillStyle = B ? '#202020' : 'rgba(10,30,24,0.55)'; c.fillRect(x, 0, 2, h); c.fillStyle = B ? '#e8e8e8' : 'rgba(255,255,255,0.25)'; c.fillRect(x + 2, 0, 2, h); }
    blot(c, r, w, h, 50, 4, 18, B ? '0,0,0' : '20,40,30', B ? '255,255,255' : '255,255,240'); speck(c, r, w, h, 1500, 0.35);
    if (!B) { c.fillStyle = 'rgba(255,250,230,0.5)'; for (let i = 0; i < 14; i++) c.fillRect(r() * w, r() < 0.5 ? 0 : h - 4, R_(r, 6, 30), 4); } };
  const boards = { map: kit.tex(ctx, 256, 256, (c, w, h) => boardsParts(c, w, h, false)) }; boards.bump = boards.map;   // (its own colour serves as its bump: the texture budget)
  for (const t of Object.values(boards)) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const green = kit.mat(ctx, { color: 0x2e8a6c, rough: 0.55, map: boards.map }); green.bumpMap = boards.bump; green.bumpScale = 1.5;
  uvm(box(1.5, 0.98, 1.1, green, 0, 0.49, 0, { to: kiosk }), 1.0);                                   // below the counter
  for (const s of [-1, 1]) uvm(box(0.09, 1.1, 1.1, green, s * 0.705, 1.53, 0, { to: kiosk }), 1.0);     // the posts each side of the open front
  uvm(box(1.5, 1.1, 0.06, green, 0, 1.53, -0.52, { to: kiosk }), 1.0);                               // the back
  uvm(box(1.5, 0.14, 1.1, green, 0, 2.15, 0, { to: kiosk }), 1.0);
  box(1.82, 0.14, 1.44, kit.mat(ctx, { color: 0x5c6c6a, rough: 0.6 }), 0, 2.32, 0.02, { to: kiosk });   // the roof, overhanging
  box(1.82, 0.2, 0.04, kit.mat(ctx, { color: 0xffffff, map: stripes, rough: 0.7 }), 0, 2.15, 0.74, { to: kiosk });
  for (const k of [-0.48, 0, 0.48]) box(0.4, 0.6, 0.02, kit.mat(ctx, { color: 0x3a9a7a, rough: 0.5 }), k, 0.5, 0.56, { to: kiosk });   // raised panels
  const newsSign = kit.neonText(ctx, 'NEWS', { color: [70, 150, 110], height: 0.3, board: false }); newsSign.group.position.set(0, 2.58, 0.3); kiosk.add(newsSign.group); newsSign.group.remove(newsSign.light); ups.push((dt, t) => newsSign.update(dt, t));
  box(1.6, 0.06, 0.34, W.wood, 0, 1.0, 0.64, { to: kiosk });                                // the counter
  box(1.32, 0.04, 1.0, glow([255, 226, 180], 0.7), 0, 2.07, 0, { to: kiosk, cast: false });   // its light, under the roof
  const COV = [[255, 120, 90], [120, 200, 255], [255, 210, 110], [190, 140, 255], [120, 230, 170], [255, 160, 120]];
  for (let row = 0; row < 2; row++) for (let k = 0; k < 5; k++) { if (k < 2) continue; const c = COV[(k + row * 3) % 6], m = box(0.22, 0.3, 0.02, kit.mat(ctx, { color: c, rough: 0.5, emissive: c, power: 0.15 }), -0.52 + k * 0.27, 1.32 + row * 0.4, -0.4 + row * 0.08, { to: kiosk }); m.rotation.x = -0.25; }
  const cover = kit.tex(ctx, 128, 160, (c, w, h) => { c.fillStyle = '#ff8cc0'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff6ee'; c.fillRect(8, 8, w - 16, 26); c.font = 'bold 96px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#7a1848'; c.fillText('W', w / 2, 100); c.fillStyle = '#fff6ee'; c.fillRect(8, h - 22, 70, 10); });
  const magM = new THREE.MeshStandardMaterial({ map: cover, emissiveMap: cover, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.3 });
  const magazine = named(box(0.46, 0.6, 0.02, magM, -0.36, 1.56, -0.34, { to: kiosk, cast: false }), 'magazine'); magazine.rotation.x = -0.2;
  const papers = named(box(0.42, 0.16, 0.28, kit.mat(ctx, { color: 0xe6e2d8, rough: 0.9 }), 0.44, 1.11, 0.64, { to: kiosk }), 'papers');
  box(0.44, 0.02, 0.05, kit.mat(ctx, { color: 0x9a4c4c, rough: 0.8 }), 0.44, 1.2, 0.64, { to: kiosk, cast: false });   // the string round the bundle
  const kioskLight = new THREE.PointLight(col([255, 200, 190]), 1.0, 3, 2); kioskLight.position.set(-0.1, 1.9, 0.3); kiosk.add(kioskLight);
  const newsHit = new THREE.Group(); hitBox(newsHit, 0.65, 0.8, 0.4, -0.36, 1.56, -0.3); kiosk.add(newsHit);
    thing({ id: 'news', kind: 'news', mesh: newsHit, label: 'newsletter', at: [3.4, 6.2, -6.6], flash: [255, 150, 200], light: 'magazine' });
  let magOn = 1; light('magazine', true, v => { magOn = v ? 1 : 0; }); light('news', true, () => {});

  // ---- crates and a cat on the low wall beside the kiosk
  box(0.5, 0.4, 0.4, W.wood, 4.85, KH + 0.2, -1.4); box(0.45, 0.35, 0.4, W.wood, 4.8, KH + 0.58, -1.45);
  box(0.4, 0.55, 2.6, W.stone, 4.95, KH + 0.27, -6.2);
  const cat = named(new THREE.Group(), 'cat'); cat.position.set(4.9, KH + 0.55, -5.6); cat.rotation.y = -1.1; root.add(cat);
  const fur = kit.mat(ctx, { color: 0xd08a4a, rough: 0.9 });
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), fur); b.scale.set(1, 0.75, 1.5); b.position.y = 0.12; add(b, { to: cat }); const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.4, 6), fur); tl.position.set(0.05, 0.05, 0.3); tl.rotation.x = 1.3; add(tl, { to: cat }); }
  const catHead = new THREE.Group(); catHead.position.set(0, 0.26, -0.2); cat.add(catHead);
  { const h = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), fur); add(h, { to: catHead }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), fur); e.position.set(s * 0.05, 0.08, 0); add(e, { to: catHead }); } }

  // ---- lamp posts: iron, a lantern head. The near one is a real spot (its pool, its shadow); the far ones glow
  const lampHeadM = glow([255, 214, 150], 2.2);
  function lampPost(x, z, name) {
    const g = named(new THREE.Group(), name); g.position.set(x, KH + groundY(z), z); root.add(g); const out = -Math.sign(x);
    cyl(0.12, 0.16, 0.6, W.iron, 0, 0.3, 0, { to: g }); cyl(0.07, 0.09, 4.2, W.iron, 0, 2.3, 0, { to: g });
    box(0.5, 0.05, 0.05, W.iron, out * 0.22, 4.3, 0, { to: g });
    cyl(0.16, 0.11, 0.36, lampHeadM, out * 0.44, 4.1, 0, { to: g, cast: false, seg: 6 }); cyl(0.21, 0.02, 0.13, W.iron, out * 0.44, 4.34, 0, { to: g, seg: 6 });
    return g;
  }
  lampPost(KX + 0.3, -6.2, 'lamp-near');
  for (const [s, z, k] of [[-1, -12, 1], [1, -17, 2], [-1, -27, 3], [1, -34, 4], [-1, -44, 5]]) lampPost(s * (KX + 0.3), z, `lamp-${k}`);
  const lampSpot = new THREE.SpotLight(col([255, 196, 130]), 22, 10, 0.75, 0.6, 2); lampSpot.position.set(KX - 0.14, 4.0 + KH, -6.2); lampSpot.target.position.set(KX - 0.6, 0, -5.4); root.add(lampSpot, lampSpot.target);

  // ---- street furniture that throws shadows across the pavement: bollards along the right kerb, a cafe outside the
  // shop (tables under parasols), a bench
  for (let z = -8.0; z > RZ + 1; z -= 2.4) if (z > -7.5 || z < -12.5) cyl(0.1, 0.12, 0.85, W.iron, KX + 0.2, KH + 0.42, z, { seg: 10 });
  const parasolM = [kit.mat(ctx, { color: 0xeadcc4, rough: 0.8, side: 'double' }), kit.mat(ctx, { color: 0xc84a42, rough: 0.8, side: 'double' })];
  for (const [z, k] of [[-25.0, 0], [-27.5, 1]]) {
    const x = -KX - 1.0, top = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.45, 8, 1, true), parasolM[k]); top.position.set(x, KH + 2.35, z); add(top);
    cyl(0.025, 0.025, 2.3, W.iron, x, KH + 1.15, z, { seg: 6 }); cyl(0.4, 0.4, 0.04, W.trim, x, KH + 0.74, z, { seg: 18 }); cyl(0.04, 0.05, 0.72, W.iron, x, KH + 0.37, z, { seg: 6 });
    for (const dz of [-0.6, 0.6]) { box(0.38, 0.04, 0.38, W.wood, x + 0.1, KH + 0.45, z + dz); box(0.38, 0.4, 0.04, W.wood, x + 0.1, KH + 0.67, z + dz + Math.sign(dz) * 0.18); }
  }
  { const bench = named(new THREE.Group(), 'bench'); bench.position.set(-KX - 0.5, KH, -22.5); root.add(bench); for (let k = 0; k < 4; k++) box(0.5, 0.05, 1.8, W.wood, 0.1 * k - 0.15, 0.45 + (k > 2 ? 0.3 : 0), 0, { to: bench }); for (const dz of [-0.75, 0.75]) box(0.5, 0.45, 0.06, W.iron, 0, 0.22, dz, { to: bench }); }

  // ---- the palm (left pavement, mid-street): backlit by the sun behind it, a warm rim on its fronds; its crown's shadow
  // falls across the near pavement in front of you
  const palm = named(new THREE.Group(), 'palm'); palm.position.set(-KX - 0.9, KH, -29.5); palm.rotation.y = 0.4; root.add(palm);
  const bark = kit.mat(ctx, { color: 0x9a7e66, rough: 0.9 }), frondM = kit.mat(ctx, { color: 0x6aa25a, rough: 0.7, side: 'double', emissive: [255, 170, 80], power: 0.18 });
  { const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 3.5, 0), new THREE.Vector3(1.1, 7.2, 0.3)); add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.17, 8), bark), { to: palm });
    const crown = new THREE.Group(); crown.position.set(1.1, 7.2, 0.3); palm.add(crown);
    for (let i = 0; i < 13; i++) {   // a frond: a feather of leaflets drooping from the crown (a strip bent down along its length)
      const g = new THREE.PlaneGeometry(3.0, 0.7, 10, 1), p = g.attributes.position;
      for (let v = 0; v < p.count; v++) { const x = p.getX(v) + 1.5, y = p.getY(v); p.setXYZ(v, x, -0.16 * x * x, y * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, x / 3)))); }
      g.computeVertexNormals();
      const f = new THREE.Mesh(g, frondM); f.rotation.set(0, i / 13 * Math.PI * 2 + rand() * 0.3, 0.25 - 0.3 * rand()); add(f, { to: crown });
    } }
  kit.sway(ctx, frondM, { amp: 0.14, speed: 1.1, wave: 1.2, hang: 'none', dir: [0, 1, 0], across: 0, seed: 21 });

  // ---- the exit sign over the left lane: TEROIR, an arrow up and to the left (the way to teroir.com)
  const signTex = kit.tex(ctx, 512, 256, (c, w, h) => { c.fillStyle = '#16704c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e6f2e8'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#eef6ee'; c.font = 'bold 110px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TEROIR', w / 2 + 40, h / 2 + 6);
    c.lineWidth = 16; c.strokeStyle = '#eef6ee'; c.beginPath(); c.moveTo(110, 170); c.lineTo(50, 90); c.stroke(); c.beginPath(); c.moveTo(42, 140); c.lineTo(48, 86); c.lineTo(100, 88); c.stroke(); });
  const exit = named(new THREE.Group(), 'exit-sign'); exit.position.set(-1.0, 0, -25); root.add(exit);
  const signM = kit.mat(ctx, { color: 0xffffff, map: signTex, rough: 0.5, emissive: 0xffffff, power: 0.3 }); signM.emissiveMap = signTex;
  box(2.6, 1.3, 0.08, signM, 0, 5.0, 0, { to: exit });
  cyl(0.1, 0.1, 5.6, W.iron, -KX + 0.6, 2.8, 0.06, { to: exit }); box(KX + 0.4, 0.09, 0.09, W.iron, (-KX + 0.6) / 2 + 0.4, 5.55, 0.06, { to: exit });

  // ---- the teal neon arch over the right pavement: the gate to the lab's passage (a side lane, z -11.2 .. -14.8, its
  // lit door at the far end)
  const ARZ = -10;
  const archM = new THREE.MeshStandardMaterial({ color: col([60, 200, 190]), emissive: col([80, 255, 230]), emissiveIntensity: 1.3, roughness: 0.4 });
  const arch = named(new THREE.Group(), 'arch'); arch.position.set(W2 - 0.08, KH, ARZ); arch.rotation.y = -Math.PI / 2; root.add(arch);
  const AW = 1.62, archPts = (w, h, k) => new THREE.CatmullRomCurve3([[-w, 0], [-w, h * 0.62], [-w * 0.72, h * 0.9], [0, h], [w * 0.72, h * 0.9], [w, h * 0.62], [w, 0]].map(([x, y]) => new THREE.Vector3(x, y, k)));
  const archTubes = [archPts(AW, 6.6, 0), archPts(AW - 0.3, 6.15, 0)].map(c => add(new THREE.Mesh(new THREE.TubeGeometry(c, 96, 0.11, 8), archM), { to: arch, cast: false }));
  for (const s of [-1, 1]) box(0.5, 0.7, 0.5, W.stone, s * (AW - 0.2), 0.35, 0, { to: arch });   // its feet
  const labSign = kit.neonText(ctx, 'THE LAB', { color: [40, 150, 135], height: 0.9, board: false }); labSign.group.position.set(-AW - 0.1, 7.2, 1.3); labSign.group.rotation.y = Math.PI / 2; arch.add(labSign.group);   // a blade sign out over the pavement, facing down the lane labSign.group.remove(labSign.light); ups.push((dt, t) => labSign.update(dt, t));
  // the passage behind it: walls, and the lab's door lit teal at its end
  box(6, 0.1, 3.6, W.pave, W2 + 3, KH - 0.05, ARZ, { cast: false });
  box(0.1, 3.0, 1.6, glow([90, 255, 220], 1.0), W2 + 5.9, 1.5 + KH, ARZ, { cast: false });   // the lab's door, at the end of the passage beside the arch
  arch.visible = false;   // (the lab lives in the building now)
  const labHit = new THREE.Group(); hitBox(labHit, 2 * AW + 0.4, 6.8, 1.0, 0, 3.4, 0); arch.add(labHit);
  light('lab', true, () => {});

  // ---- the cinema on the left (z -25.5 .. -37.5): a tall deco front, the marquee out over the pavement, STUDIO in bulbs
  const cinema = named(new THREE.Group(), 'cinema'); root.add(cinema);
  const CZ = -17;
  box(8, 12, 12, kit.mat(ctx, { color: 0x9c6c88, rough: 0.8 }), -W2 - 4, 6, CZ, { to: cinema });
  box(0.4, 0.4, 12.1, W.trim, -W2 - 0.1, 11.8, CZ, { to: cinema, cast: false });
  for (let k = 0; k < 5; k++) box(0.3, 7, 0.5, W.trim, -W2 - 0.1, 8.0, CZ + 4.6 - k * 2.3, { to: cinema });   // deco fins
  const marquee = named(new THREE.Group(), 'marquee'); marquee.position.set(-W2 + 1.5, 4.1, CZ); cinema.add(marquee);
  box(3.0, 1.3, 6.4, kit.mat(ctx, { color: 0xd8b8c4, rough: 0.6 }), 0, 0, 0, { to: marquee });
  box(3.0, 0.12, 6.4, glow([255, 214, 160], 1.4), 0, -0.71, 0, { to: marquee, cast: false });   // its soffit, all lights
  const bulbM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const bulbPos = []; for (let i = 0; i < 16; i++) bulbPos.push([1.52, 0.55, -3 + i * 0.4], [1.52, -0.55, -3 + i * 0.4]); for (let i = 0; i < 8; i++) bulbPos.push([-1.4 + i * 0.4, 0.55, 3.22], [-1.4 + i * 0.4, -0.55, 3.22]);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), bulbM, bulbPos.length); { const q = new THREE.Object3D(); bulbPos.forEach((p, i) => { q.position.set(...p); q.updateMatrix(); bulbs.setMatrixAt(i, q.matrix); bulbs.setColorAt(i, lin([255, 220, 150]).multiplyScalar(2.4)); }); } bulbs.castShadow = false; marquee.add(bulbs);
  const studioSign = kit.neonText(ctx, 'STUDIO', { color: [255, 120, 180], height: 0.72, board: false }); studioSign.group.position.set(0, 0, 3.23); marquee.add(studioSign.group); studioSign.group.remove(studioSign.light); ups.push((dt, t) => studioSign.update(dt, t));
  const studioSide = kit.neonText(ctx, 'STUDIO', { color: [255, 200, 120], height: 0.8, board: false }); studioSide.group.position.set(1.53, 0, 0); studioSide.group.rotation.y = Math.PI / 2; marquee.add(studioSide.group); studioSide.group.remove(studioSide.light); ups.push((dt, t) => studioSide.update(dt, t));
  box(0.06, 2.7, 3.4, glow([255, 120, 170], 1.0), -W2 + 0.02, 1.35 + KH, CZ, { cast: false, to: cinema });
  const marqueeLight = new THREE.PointLight(col([255, 190, 140]), 8, 9, 2); marqueeLight.position.set(-W2 + 2.4, 2.6, CZ + 2); root.add(marqueeLight);
  { const blade = named(new THREE.Group(), 'blade-sign'); blade.position.set(-W2 + 0.75, 7.6, CZ + 3.6); cinema.add(blade);
    box(0.22, 4.2, 1.1, glow([200, 40, 120], 0.8), 0, 0, 0, { to: blade, cast: false }); box(0.26, 4.4, 0.08, W.trim, 0, 0, 0.58, { to: blade }); box(0.26, 4.4, 0.08, W.trim, 0, 0, -0.58, { to: blade });
    const bp = []; for (let i = 0; i < 14; i++) for (const zz of [-0.5, 0.5]) bp.push([0.14, -2.0 + i * 0.31, zz]);
    const bb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bp.length); { const q = new THREE.Object3D(); bp.forEach((p, i) => { q.position.set(...p); q.updateMatrix(); bb.setMatrixAt(i, q.matrix); bb.setColorAt(i, lin([255, 214, 150]).multiplyScalar(2.2)); }); }
    blade.add(bb);
    /* (its STUDIO letters moved to the building's blade) */ }
  const studioHit = new THREE.Group(); hitBox(studioHit, 1.0, 3.0, 3.8, -W2 + 0.3, 1.5, CZ); cinema.add(studioHit);
  light('studio', true, () => {});

  // ---- the city (kit.city, shared with every room's window): the sky, the sun on the bay, the sea and its sun road, the
  // far shore's skyline, and the tower at the lane's end with the rooftop club and its sweeping searchlights
  // the tower's floors come from the world's data (ww/3d/world-data.js): anchors are tall glazed bays, betweens ordinary
  const FH = f => f.kind === 'between' ? 3.4 : f.id === 'shop' ? 7.5 : f.kind === 'suite' ? 5.5 : f.window.hero === 'vault' ? 5.0 : 6.5;
  const FLOORS = TOWER.floors.filter(f => f.window.hero !== 'hoop'), CROWN = TOWER.floors.find(f => f.window.hero === 'hoop');
  { let y = 0; for (const f of FLOORS) { f._y0 = y; y += FH(f); f._y1 = y; } }
  const HX0 = W2, HX1 = W2 + 24, HZ = -10, HD = 16, HXc = (HX0 + HX1) / 2, HH = FLOORS[FLOORS.length - 1]._y1, SETBACK = 12, SB = 3.2;
  const TX = HXc, TZ = HZ - 7.2, TH = HH;   // (the club's box stands behind the rooms, rising through the roof)
  const city = kit.city(ctx, { facing: 0, height: DROP, sea: true, shore: -SEA, arc: 70, mid: { count: 22, near: 300, far: 430 }, far: [480, 640], club: { at: [TX, TZ], h: HH + DROP + 3.5, w: 7, d: 7 }, sunAz: DISC_AZ, seed: 12 });
  root.add(city.group);
  // the sun's streak down the middle of the lane toward the camera (a warm wash on the setts, brightest far, fading near)
  { const g = new THREE.PlaneGeometry(2.6, 46, 1, 8), cl = []; const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = (P.getY(i) + 23) / 46, e = Math.abs(P.getX(i)) > 1 ? 0 : 1; const v = (0.15 + 0.85 * k) * e; cl.push(v, v * 0.55, v * 0.25); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    const st = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    st.rotation.x = -Math.PI / 2; st.position.set(0.1, 0.014, -16); st.name = 'sun-streak'; add(st, { cast: false, receive: false }); }
  // the far skyline cards stand low here (a street-level eye): at full height they hide the low sun in the lane's gap
  { const mid = city.group.getObjectByName('city-mid'), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);   // and no mid tower stands in front of the sun
    for (let i = 0; i < mid.count; i++) { mid.getMatrixAt(i, m4); v.setFromMatrixPosition(m4); if (Math.abs(Math.atan2(v.x, -v.z) - DISC_AZ) < 7 * DEG) mid.setMatrixAt(i, zero); } mid.instanceMatrix.needsUpdate = true; }
  city.sky.material.fragmentShader = city.sky.material.fragmentShader.replace('smoothstep(0.0, 0.09, h)', 'smoothstep(0.0, 0.22, h)').replace('smoothstep(0.07, 0.32, h)', 'smoothstep(0.16, 0.5, h)').replace('gl_FragColor = vec4(c * 0.95, 1.0);', 'gl_FragColor = vec4(c * mix(1.9, 1.05, smoothstep(0.0, 0.3, h)) + vec3(0.05, 0.028, 0.11), 1.0);');   // (the street's exposure is high: the sky keeps its colour)
  { const d = city.group.getObjectByName('city-sun'); d.material.color.copy(lin([255, 120, 50]).multiplyScalar(1.4)); d.scale.setScalar(2.6); d.position.y -= 8; }   // a big low orange sun, half into the far shore
  for (const p of city.group.getObjectByName('city-far').children) { const h = p.geometry.parameters.height; p.scale.y = 0.12; p.position.y = -DROP + h * 0.06 - 1; }
  city.searchlights && city.searchlights.traverse(o => { if (o.isMesh && o.material.blending === THREE.AdditiveBlending) o.material.color.multiplyScalar(0.9); });
  { // two searchlights of the tower's own, behind it, sweeping the dusk on both sides (the big mover in this view); they
    // share the city beams' texture (the street is at its 24)
    let src = null; city.searchlights && city.searchlights.traverse(o => { if (!src && o.isMesh && o.material.blending === THREE.AdditiveBlending) src = o.material; });
    if (src) { const bm = src.clone(); bm.color = lin([210, 220, 255]).multiplyScalar(0.7);
      const g = new THREE.ConeGeometry(9, 260, 18, 1, true); g.translate(0, -130, 0); g.rotateX(Math.PI);
      const beams = [[-26, 0.0, 0.9], [26, 2.6, 0.75]].map(([dx, ph, sp]) => { const pv = new THREE.Group(); pv.position.set(HXc + dx, 30, HZ - 40); pv.add(new THREE.Mesh(g, bm)); pv.name = 'tower-searchlight'; root.add(pv); return { pv, ph, sp, side: Math.sign(dx) }; });
      const sw = t => { for (const b of beams) b.pv.rotation.set(-0.15, 0, b.side * 0.35 + 0.5 * Math.sin(t * b.sp + b.ph)); };
      sw(7.3); liveUps.push((dt, t) => sw(t)); } }
  const roofSign = kit.neonText(ctx, 'ROOFTOP', { color: [255, 120, 220], height: 1.3, board: false }); roofSign.group.position.set(HXc + 1.6, 14.3, HZ + 0.32); roofSign.group.scale.setScalar(0.75); root.add(roofSign.group); roofSign.group.remove(roofSign.light); ups.push((dt, t) => roofSign.update(dt, t));


  // ---- the tower's doors, at the top of the dip: the lift to the rooftop (lit pink), the vip door (gold canopy, a rope)
  const roofDoor = new THREE.Group(); root.add(roofDoor);
  
  const roofHit = new THREE.Group(); hitBox(roofHit, 7, 6, 7, TX, TH + 2.5, TZ); roofDoor.add(roofHit);
  light('roofdoor', true, () => {});
  const vip = named(new THREE.Group(), 'vip'); vip.position.set(W2, groundY(-43), -43); root.add(vip);
  const goldM = kit.gold(ctx);
  box(1.4, 0.12, 2.2, goldM, -0.7, 3.0, 0, { to: vip });
  box(0.06, 2.4, 1.3, glow([255, 200, 110], 1.3), -0.02, 1.2 + KH, 0, { cast: false, to: vip });
  for (const dz of [-0.9, 0.9]) cyl(0.04, 0.05, 1.0, goldM, -1.2, 0.5 + KH, dz, { to: vip });
  add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1.2, 0.95 + KH, -0.9), new THREE.Vector3(-1.3, 0.7 + KH, 0), new THREE.Vector3(-1.2, 0.95 + KH, 0.9)), 12, 0.03, 6), kit.velvet(ctx, 0xa01828)), { to: vip });

  // ---- the beach: the signal dish (socials) on the sand, a way to the water's edge, where the channels are bright stars
  const dish = named(new THREE.Group(), 'dish'); dish.position.set(-W2 - 2.5, 11.2, -5); dish.scale.setScalar(1.2); root.add(dish);
  cyl(0.06, 0.08, 2.4, W.iron, 0, 1.2, 0, { to: dish });
  { const d = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 8, 0, Math.PI * 2, 0, 0.9), kit.mat(ctx, { color: 0xd8dce4, rough: 0.4, side: 'double' })); d.position.y = 2.6; d.rotation.set(-0.9, 0, 0.3); add(d, { to: dish }); }
  const dishLampM = glow([120, 255, 255], 2.5);
  cyl(0.08, 0.08, 0.12, dishLampM, 0, 3.4, 0, { to: dish, cast: false });
  const dishHit = new THREE.Group(); hitBox(dishHit, 2.4, 4, 2.4, 0, 2, 0); dish.add(dishHit);
  const poster = named(new THREE.Group(), 'poster'); poster.position.set(HX0 - 1.2, 27.5, HZ + 1.2); poster.rotation.y = 0.35; poster.scale.setScalar(1.8); root.add(poster);
  for (const dx of [-0.6, 0.6]) box(0.08, 2.6, 0.08, W.iron, dx, 2.6 + 1.3 - 0.05, -0.06, { to: poster });
  const postTex = kit.tex(ctx, 128, 160, (c, w, h) => { c.fillStyle = '#1c1a2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#62e6ff'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5);
    c.fillStyle = '#f4f0ff'; c.font = 'bold 22px monospace'; c.fillText('@wyatt', 18, 34); c.font = 'bold 13px monospace'; c.fillStyle = '#9ad8ff'; c.fillText('follow along', 16, 54);
    [['#e9508c', 'IG'], ['#f2f2f2', 'TT'], ['#ff3030', 'YT'], ['#c8c8d8', 'X'], ['#ffb040', 'VID']].forEach(([col_, t], i) => { const x = 10 + (i % 3) * 38, y = 70 + Math.floor(i / 3) * 42; c.fillStyle = col_; c.fillRect(x, y, 32, 32); c.fillStyle = '#1c1a2c'; c.font = 'bold 12px monospace'; c.fillText(t, x + 4, y + 21); }); });
  const postM = kit.mat(ctx, { color: 0xffffff, map: postTex, rough: 0.5, emissive: 0xffffff, power: 0.55 }); postM.emissiveMap = postTex;
  box(1.6, 2.0, 0.08, postM, 0, 4.4, 0, { to: poster }); box(1.2, 0.08, 0.08, W.iron, 0.6, 5.45, 0, { to: poster }); box(1.2, 0.08, 0.08, W.iron, 0.6, 3.35, 0, { to: poster });
  const posterHit = new THREE.Group(); hitBox(posterHit, 1.8, 2.2, 0.4, 0, 4.4, 0); poster.add(posterHit);
  { const down = new THREE.Group(); hitBox(down, 8, 4, 2, HXc - 6, 8, HZ + 6); root.add(down);   // back down into the lane (alley.js), the hub's first view
    thing({ id: 'lane', kind: 'way', go: 'street', place: 'street', to: { scene: 'alley', spot: 'street' }, mesh: down, label: '‹ the street', at: [HXc - 6, 8, HZ + 6], flash: [255, 210, 160] }); }
  thing({ id: 'socials', kind: 'way', go: 'sea', mesh: posterHit, label: 'socials', at: [HX0 - 1.2, 27.5 + 5.6 * 1.8, HZ + 1.2], flash: [120, 255, 255] });
  const CH = [['instagram', 'instagram', -62, 9, -96, [255, 110, 190]], ['tiktok', 'tiktok', -52, 15, -104, [110, 240, 255]], ['youtube', 'youtube', -40, 10, -110, [255, 96, 84]], ['x', 'x', -28, 16, -116, [255, 240, 220]], ['video', 'latest video', -16, 9, -120, [255, 200, 110]]];
  CH.forEach(([id, label, x, y, z, c]) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.lookAt(0.5, -1.6, BZ - 3); g.name = `star-${id}`; root.add(g);
    const m = new THREE.MeshBasicMaterial({ color: lin(c).multiplyScalar(3), toneMapped: false, fog: false });
    add(new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), m), { to: g, cast: false, receive: false });
    for (const r of [0, Math.PI / 2]) { const ray = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.18), m); ray.rotation.z = r; add(ray, { to: g, cast: false, receive: false }); }
    hitBox(g, 5, 5, 2);
    thing({ id, kind: 'link', spot: 'sea', place: 'sea', mesh: g, label, at: [x, y + 3.2, z], flash: c, light: id }); light(id, true, () => {});
  });

  // ---- the windows: every pane in one instanced mesh; some lit, some dark, a few switch on and off as the dusk deepens
  // ---- THE TOWER (owner 12-08: "the building itself needs to be more grand - assume we add more rooms on in-between
  // floors later"; brief ww-world-tower): generated from TOWER.floors. A stone base (the guide shop's window and the lit
  // entrance under a canopy), a shaft of floors (anchors: tall glazed bays with their room inside, one bright thing a
  // window; betweens: a row of windows that switch), deco ribs up the shaft, a setback with plant on it, and the crown
  // (the club: the neon hoop, its lights; the club's box and searchlights are the city's)
  const hub = named(new THREE.Group(), 'building'); root.add(hub);
  const facadeM = kit.mat(ctx, { color: 0x625a6a, rough: 0.9, map: plaster.map }); facadeM.bumpMap = plaster.bump; facadeM.bumpScale = 1.6;
  const stoneM = kit.mat(ctx, { color: 0x5e5662, rough: 0.85, map: plaster.map }); stoneM.bumpMap = plaster.bump; stoneM.bumpScale = 2.2;
  const bronze = kit.mat(ctx, { color: 0xa07c48, rough: 0.35, metal: 0.75 }), roomM = kit.mat(ctx, { color: 0x605468, rough: 0.9 });
  // the chips read as a lift directory: one column down the tower's right side, each level with its floor, a lit tick to its bay
  const DIRX = HX1 + 2.8, tickM = glow([255, 214, 160], 1.4);
  const dir = (y0, y1) => { const y = (y0 + y1) / 2; box(2.2, 0.08, 0.08, tickM, HX1 + 1.0, y, HZ + 1.0, { cast: false }); return [DIRX, y - 0.7, HZ + 1.0]; };
  const AMBERS = [[255, 140, 40], [255, 112, 30], [240, 150, 60], [255, 170, 80]].map(c => lin(c).multiplyScalar(0.95)), TV = lin([60, 110, 255]).multiplyScalar(0.85), PINK = lin([255, 80, 120]).multiplyScalar(0.9), REFL = [[46, 36, 80], [66, 42, 88], [84, 50, 84], [40, 34, 70]].map(c => lin(c));
  const RD = 3.0, xs = f => f.level >= SETBACK ? [HX0 + SB, HX1 - SB] : [HX0, HX1];
  // what reads through each anchor's glass (TOWER.floors[].window.hero); each builds into its bay
  const HERO = {
    shelves(f, x0, x1, y0, y1) {   // the guide shop: dark wood, shelves of books under its own lamp, the red curtain, FREE, the entrance
      const bx1 = x1 - 4.2;
      box(bx1 - x0, y1 - y0, 0.05, glow([150, 84, 40], 0.75), (x0 + bx1) / 2, (y0 + y1) / 2, HZ - RD + 0.12, { to: hub, cast: false });   // (warm light behind the shelves: the books in silhouette and colour)
      const ROWS = 7, per = Math.floor((bx1 - x0 - 2.2) / 0.17), n = per * ROWS, books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), kit.mat(ctx, { color: 0xffffff, rough: 0.7 }), n), q = new THREE.Object3D(), r = ctx.rand(21), C = [[200, 60, 60], [60, 120, 190], [230, 180, 70], [90, 160, 100], [210, 120, 170], [240, 230, 210]];
      for (let i = 0; i < n; i++) { const row = Math.floor(i / per), hh = 0.28 + r() * 0.14; if (row >= ROWS || r() < 0.08) { q.scale.set(0, 0, 0); } else { q.position.set(x0 + 0.7 + (i % per) * 0.17, y0 + 1.0 + row * 0.85 + hh / 2, HZ - RD + 0.32); q.scale.set(0.13, hh, 0.22); } q.updateMatrix(); books.setMatrixAt(i, q.matrix); books.setColorAt(i, lin(C[Math.floor(r() * C.length)])); }
      books.castShadow = false; books.name = 'books'; hub.add(books);
      for (let row = 0; row < 7; row++) box(bx1 - x0 - 2.0, 0.05, 0.4, W.wood, (x0 + bx1) / 2 - 0.5, y0 + 0.97 + row * 0.85, HZ - RD + 0.3, { to: hub, cast: false });
      named(box(1.2, y1 - y0 - 1.2, 0.12, glow([210, 30, 56], 1.0), bx1 - 0.8, (y0 + y1) / 2 - 0.4, HZ - RD + 0.5, { to: hub }), 'curtain');
      box(2.0, 1.0, 0.6, W.wood, x0 + 3.2, y0 + 0.75, HZ - 1.2, { to: hub });
      const fr = kit.neonText(ctx, 'FREE', { color: [255, 90, 170], height: 1.1, board: false }); fr.group.position.set((x0 + bx1) / 2, y1 - 0.9, HZ + 0.25); fr.group.scale.setScalar(1.4); fr.group.name = 'neon-free-hub'; hub.add(fr.group); fr.group.remove(fr.light); ups.push((dt, t) => fr.update(dt, t));
      const lamp = new THREE.PointLight(col([255, 190, 130]), 16, 9, 2); lamp.position.set((x0 + bx1) / 2, y1 - 1.2, HZ - 0.9); root.add(lamp);
      // the entrance: a lit doorway under a bronze canopy, the stone piers either side
      box(2.0, 3.2, 0.05, glow([255, 176, 110], 2.2), x1 - 2.1, y0 + 1.6, HZ - 0.5, { to: hub, cast: false }); box(4.2, 0.18, 2.2, bronze, x1 - 2.1, y0 + 3.6, HZ + 1.1, { to: hub }); box(4.0, 0.04, 2.0, glow([255, 200, 140], 3.0), x1 - 2.1, y0 + 3.5, HZ + 1.1, { to: hub, cast: false });   // the canopy, lit underneath
      for (let i = 0; i < 3; i++) box(3.2 - i * 0.3, 0.16, 0.5, stoneM, x1 - 2.1, y0 + 0.08 + i * 0.16, HZ + 1.5 - i * 0.4, { to: hub });   // steps
      for (const sx of [-1, 1]) { cyl(0.45, 0.38, 0.7, stoneM, x1 - 2.1 + sx * 2.3, y0 + 0.35, HZ + 1.4, { to: hub }); add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), kit.mat(ctx, { color: 0x4a7a48, rough: 0.8 })), { to: hub }).position.set(x1 - 2.1 + sx * 2.3, y0 + 1.1, HZ + 1.4); }   // planters
      { const sp = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 5), new THREE.MeshBasicMaterial({ color: lin([255, 170, 100]).multiplyScalar(0.7), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sp.rotation.x = -Math.PI / 2; sp.position.set((x0 + x1) / 2, KH + 0.03, HZ + 2.8); sp.name = 'window-spill'; hub.add(sp); }   // the shop's light on the pavement
      for (const x of [bx1 + 0.2, x1 - 0.3]) uvm(box(0.5, y1 - y0, 0.6, stoneM, x, (y0 + y1) / 2, HZ + 0.1, { to: hub }), 1.5);
      const g = new THREE.Group(); hitBox(g, x1 - x0, y1 - y0, 1.2, (x0 + x1) / 2, (y0 + y1) / 2, HZ + 0.2); hub.add(g);
      if (f.chip) thing({ id: f.spot, kind: 'door', mesh: g, label: f.chip, at: dir(y0, y1), flash: f.window.glow, light: 'shop' });
    },
    vault(f, x0, x1, y0, y1) {   // the den: dark, gold light low, the vault's ring and a chandelier
      const xc = (x0 + x1) / 2, yc = (y0 + y1) / 2;
      box(x1 - x0 - 0.8, y1 - y0 - 0.4, 0.05, glow([60, 34, 14], 0.7), xc, yc, HZ - RD + 0.12, { to: hub, cast: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.16, 10, 40), glow([255, 200, 100], 1.5)); ring.position.set(xc + 2.5, yc - 0.2, HZ - RD + 0.6); ring.name = 'vault-ring'; add(ring, { to: hub, cast: false });
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), glow([255, 220, 150], 2.2)), { to: hub, cast: false }).position.set(xc - 2.5 + Math.cos(a) * 0.5, y1 - 0.8, HZ - 1.4 + Math.sin(a) * 0.5); }
      for (let i = 0; i < 4; i++) box(1.0, 1.4, 0.5, kit.mat(ctx, { color: 0x8a6a3a, rough: 0.5, metal: 0.5 }), x0 + 1.6 + i * 1.3, y0 + 0.95, HZ - RD + 0.5, { to: hub });   // the cases
    },
    helix(f, x0, x1, y0, y1) {   // the lab: dark teal, a magenta cove, the helix turning in its glass tube, a bench of screens
      const xc = (x0 + x1) / 2, h = y1 - y0, hx = x0 + (x1 - x0) * 0.36;
      box(x1 - x0 - 0.8, h - 0.4, 0.05, glow([14, 40, 52], 0.6), xc, (y0 + y1) / 2, HZ - RD + 0.12, { to: hub, cast: false });
      box(x1 - x0 - 0.8, 0.14, 0.2, glow([230, 70, 210], 1.6), xc, y1 - 0.5, HZ - RD + 0.3, { to: hub, cast: false });
      const helix = named(new THREE.Group(), 'helix'); helix.position.set(hx, y0 + 0.35, HZ - 1.4); hub.add(helix);
      const n = 64, sp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n), q = new THREE.Object3D(), step = (h - 1.0) / (n / 2);
      for (let i = 0; i < n; i++) { const k = Math.floor(i / 2), a = k * 0.55 + (i % 2) * Math.PI; q.position.set(Math.cos(a) * 0.95, 0.25 + k * step, Math.sin(a) * 0.95); q.updateMatrix(); sp.setMatrixAt(i, q.matrix); sp.setColorAt(i, lin(i % 2 ? [255, 30, 190] : [20, 255, 200]).multiplyScalar(1.0)); }
      helix.add(sp); box(x1 - x0 - 1.0, 0.06, RD - 0.4, glow([20, 120, 110], 0.9), xc, y0 + 0.27, HZ - RD / 2, { to: hub, cast: false });
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, h - 0.5, 24, 1, true), new THREE.MeshBasicMaterial({ color: lin([120, 255, 230]).multiplyScalar(0.035), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })), { to: hub, cast: false }).position.set(hx, (y0 + y1) / 2, HZ - 1.4);
      for (const y of [y0 + 0.3, y1 - 0.3]) cyl(1.45, 1.45, 0.3, bronze, hx, y, HZ - 1.4, { to: hub });
      box(4.4, 0.9, 0.8, roomM, x1 - 3.2, y0 + 0.7, HZ - 2.3, { to: hub }); for (let i = 0; i < 4; i++) box(0.8, 0.5, 0.05, glow([120, 255, 200], 0.7), x1 - 4.8 + i * 1.05, y0 + 1.45, HZ - 2.5, { to: hub, cast: false });
      const ll = new THREE.PointLight(col([90, 255, 220]), 7, 8, 2); ll.position.set(hx, y1 - 1.6, HZ - 0.6); root.add(ll);
      live.push((dt, t) => { helix.rotation.y = t * 0.9; });
      const g = new THREE.Group(); hitBox(g, x1 - x0, h, 1.2, xc, (y0 + y1) / 2, HZ + 0.2); hub.add(g);
      if (f.chip) thing({ id: f.spot, kind: 'door', mesh: g, label: f.chip, at: dir(y0, y1), flash: f.window.glow, light: 'lab' });
    },
    screen(f, x0, x1, y0, y1) {   // the studio: the screen's picture (orange over teal) between red curtains, seats, a marquee of bulbs, the blade sign
      const xc = (x0 + x1) / 2, h = y1 - y0;
      const top = new THREE.MeshBasicMaterial({ color: lin([255, 150, 60]), toneMapped: false }), bot = new THREE.MeshBasicMaterial({ color: lin([40, 180, 190]).multiplyScalar(0.9), toneMapped: false });
      named(box(8.0, 1.5, 0.05, top, xc, y0 + 3.3, HZ - RD + 0.15, { to: hub, cast: false }), 'screen'); box(8.0, 1.4, 0.05, bot, xc, y0 + 1.85, HZ - RD + 0.15, { to: hub, cast: false });
      box(x1 - x0 - 0.8, h - 0.4, 0.05, glow([30, 12, 26], 1), xc, (y0 + y1) / 2, HZ - RD + 0.1, { to: hub, cast: false });
      for (const sx of [-1, 1]) box(1.6, h - 0.6, 0.2, kit.mat(ctx, { color: 0xa02438, rough: 0.85 }), xc + sx * 4.9, (y0 + y1) / 2, HZ - RD + 0.4, { to: hub });
      for (let r_ = 0; r_ < 2; r_++) for (let i = 0; i < 10; i++) box(0.95, 0.55, 0.15, kit.mat(ctx, { color: 0x6a2440, rough: 0.8 }), x0 + 1.5 + i * 1.4, y0 + 0.6 + r_ * 0.25, HZ - 0.9 - r_ * 0.8, { to: hub });
      const bp = []; for (let i = 0; i < 44; i++) bp.push([x0 + 0.5 + i * (x1 - x0 - 1) / 43, y0 - 0.05, HZ + 0.45]);
      const mb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bp.length), q = new THREE.Object3D();
      bp.forEach((p, i) => { q.position.set(...p); q.updateMatrix(); mb.setMatrixAt(i, q.matrix); mb.setColorAt(i, lin([255, 214, 150]).multiplyScalar(2.0)); }); mb.name = 'marquee-bulbs'; hub.add(mb);
      const blade = named(new THREE.Group(), 'studio-blade'); blade.position.set(x0 + 0.3, (y0 + y1) / 2, HZ + 1.0); hub.add(blade);
      box(0.24, h + 0.6, 1.3, glow([200, 40, 120], 0.8), 0, 0, 0, { to: blade, cast: false });
      const bt = kit.neonText(ctx, 'STUDIO', { color: [255, 236, 246], height: 0.7, board: false }); bt.group.rotation.set(0, -Math.PI / 2, Math.PI / 2); bt.group.position.set(-0.14, 0, 0); blade.add(bt.group); bt.group.remove(bt.light); ups.push((dt, t) => bt.update(dt, t));
      const sl = new THREE.PointLight(col([200, 170, 255]), 6, 8, 2); sl.position.set(xc, y0 + 2.4, HZ - 0.8); root.add(sl);
      // the film cuts from shot to shot (about every 1.3 s: dusk orange over teal, a blue night over pink, a gold day over green)
      // and flickers within a shot, so the screen reads as a picture playing from across the street
      const SHOTS = [[[1.0, 0.3, 0.05], [0.02, 0.45, 0.5]], [[0.1, 0.2, 0.9], [0.9, 0.2, 0.5]], [[1.0, 0.8, 0.2], [0.1, 0.6, 0.15]]];
      live.push((dt, t) => { const k = 0.7 + 0.3 * Math.sin(t * 9.1) * Math.sin(t * 3.7 + 1), [a, b] = SHOTS[((Math.floor(t / 1.3) % SHOTS.length) + SHOTS.length) % SHOTS.length];   // (t can be negative early on) top.color.setRGB(a[0] * k, a[1] * k, a[2] * k); bot.color.setRGB(b[0] * k, b[1] * k, b[2] * k); });
      const g = new THREE.Group(); hitBox(g, x1 - x0, h, 1.2, xc, (y0 + y1) / 2, HZ + 0.2); hub.add(g);
      if (f.chip) thing({ id: f.spot, kind: 'door', mesh: g, label: f.chip, at: dir(y0, y1), flash: [255, 120, 190], light: 'studio' });
    },
    suite(f, x0, x1, y0, y1) {   // a tenant's suite: rented, not yet moved in (12-08, orchestrator for Wyatt): an empty floor, a few
      // sealed boxes and a work lamp, and the tenant's sign in the glass. No chip, no link, no door (world-data: chip null, no spot)
      const xc = (x0 + x1) / 2, h = y1 - y0, card = kit.mat(ctx, { color: 0xa07c56, rough: 0.9 });
      box(x1 - x0 - 0.8, h - 0.4, 0.05, glow([40, 30, 26], 0.8), xc, (y0 + y1) / 2, HZ - RD + 0.12, { to: hub, cast: false });   // the bare back wall
      [[-6.5, 0, 1.0], [-5.6, 0, 0.8], [-6.1, 0.62, 0.7], [5.2, 0, 0.9], [6.3, 0, 1.1]].forEach(([dx, dy, k]) => box(0.9 * k, 0.6 * k, 0.7 * k, card, xc + dx, y0 + 0.25 + dy + 0.3 * k, HZ - 2.4, { to: hub }));
      cyl(0.03, 0.03, 1.6, kit.mat(ctx, { color: 0x4a4a48, rough: 0.5, metal: 0.6 }), xc + 7.6, y0 + 1.05, HZ - 2.8, { to: hub });   // the work lamp on its stand
      cyl(0.18, 0.28, 0.3, glow([255, 226, 180], 1.6), xc + 7.6, y0 + 1.9, HZ - 2.8, { to: hub, cast: false });
      // the sign in dot letters (5x7, the site's lettering), small lit blocks in the glass: no texture (street is at its 24)
      const FONT = { 'a': '.....|.....|.###.|....#|.####|#...#|.####', 'c': '.....|.....|.###.|#....|#....|#...#|.###.', 'e': '.....|.....|.###.|#...#|#####|#....|.###.', 'g': '.....|.....|.####|#...#|.####|....#|.###.', 'i': '..#..|.....|.##..|..#..|..#..|..#..|.###.', 'l': '.##..|..#..|..#..|..#..|..#..|..#..|.###.', 'm': '.....|.....|##.#.|#.#.#|#.#.#|#...#|#...#', 'n': '.....|.....|#.##.|##..#|#...#|#...#|#...#', 'o': '.....|.....|.###.|#...#|#...#|#...#|.###.', 'r': '.....|.....|#.##.|##..#|#....|#....|#....', 's': '.....|.....|.####|#....|.###.|....#|####.', 't': '.#...|.#...|###..|.#...|.#...|.#..#|..##.', 'v': '.....|.....|#...#|#...#|#...#|.#.#.|..#..', 'w': '.....|.....|#...#|#...#|#.#.#|#.#.#|.#.#.', 'x': '.....|.....|#...#|.#.#.|..#..|.#.#.|#...#', 'y': '.....|.....|#...#|.#.#.|..#..|..#..|.#...', '0': '.###.|#...#|#...#|#...#|#...#|#...#|.###.', '2': '.###.|#...#|....#|...#.|..#..|.#...|#####', '7': '#####|....#|...#.|..#..|.#...|.#...|.#...', ' ': '.....|.....|.....|.....|.....|.....|.....' };
      (f.sign || []).forEach((line, n) => { const P = n ? 0.15 : 0.17, cols = line.length * 6 - 1, pts = [];
        [...line].forEach((ch, k) => (FONT[ch] || FONT[' ']).split('|').forEach((row, ry) => [...row].forEach((v, rx) => { if (v === '#') pts.push([k * 6 + rx, ry]); })));
        const im = new THREE.InstancedMesh(new THREE.BoxGeometry(P * 0.96, P * 0.96, 0.06), glow(n ? [255, 220, 196] : [255, 96, 56], n ? 1.3 : 3.2), pts.length), q = new THREE.Object3D();
        pts.forEach(([cx, cy], k) => { q.position.set(xc + (cx - cols / 2) * P, y0 + h * (n ? 0.42 : 0.74) - cy * P, HZ - 0.2); q.updateMatrix(); im.setMatrixAt(k, q.matrix); });
        im.castShadow = false; im.name = 'suite-sign-' + n; hub.add(im); });
    },
  };
  uvm(box(HX1 - HX0, FLOORS.find(f => f.level === SETBACK)._y0, HD - RD, facadeM, HXc, FLOORS.find(f => f.level === SETBACK)._y0 / 2, HZ - RD - (HD - RD) / 2, { to: hub }), 3);   // the body, to the setback
  { const y0 = FLOORS.find(f => f.level === SETBACK)._y0; uvm(box(HX1 - HX0 - 2 * SB, HH - y0, HD - RD, facadeM, HXc, (y0 + HH) / 2, HZ - RD - (HD - RD) / 2, { to: hub }), 3); }
  const live = [];
  for (const f of FLOORS) {
    const [x0, x1] = xs(f), w = x1 - x0, xc = (x0 + x1) / 2, y0 = f._y0, y1 = f._y1, h = y1 - y0;
    for (const x of [x0 + 0.2, x1 - 0.2]) box(0.4, h, RD + 0.4, facadeM, x, (y0 + y1) / 2, HZ - RD / 2 + 0.2, { to: hub });   // the end walls
    box(w + 0.3, 0.3, 0.7, stoneM, xc, y1, HZ + 0.1, { to: hub });   // the floor's band
    if (f.kind === 'between') {   // an ordinary floor: the wall and a row of windows (they switch; a tap lights them)
      uvm(box(w, h, 0.4, facadeM, xc, (y0 + y1) / 2, HZ, { to: hub }), 3);
      // windows with wall round them: groups of two or three under one sill, a pier between groups, about a third lit
      // (saturated, not bright, so the tone map leaves them coloured); unlit glass holds the dusk
      for (let x = x0 + 0.8; x < x1 - 1.6; ) { const g = 2 + (rand() < 0.5 ? 1 : 0), gw = g * 0.72 + (g - 1) * 0.3; if (x + gw > x1 - 0.6) break;
        box(gw + 0.3, 0.12, 0.3, stoneM, x + gw / 2, y0 + h * 0.5 - 0.62, HZ + 0.3, { to: hub, cast: false });   // the sill
        for (let j = 0; j < g; j++) { const lit = rand() < (f.level <= 4 ? 0.5 : 0.34), k = rand(), c = k < 0.55 ? AMBERS[Math.floor(rand() * AMBERS.length)] : k < 0.85 ? TV : PINK, blind = lit && rand() < 0.3;
          wins.push({ x: x + 0.36 + j * 1.02, y: y0 + h * 0.5 + (blind ? 0.18 : 0), z: HZ + 0.21, ry: 0, sx: 0.8, sy: blind ? 0.5 : 0.86, on: lit, c, d: REFL[Math.floor(rand() * REFL.length)] }); }
        x += gw + 1.0 + (rand() < 0.2 ? 0.6 : 0); }
      continue;
    }
    // an anchor (or a tenant's suite): an open glazed bay, the room behind it
    box(w - 0.4, 0.25, RD, roomM, xc, y0 + 0.12, HZ - RD / 2, { to: hub }); box(w - 0.4, 0.25, RD, roomM, xc, y1 - 0.12, HZ - RD / 2, { to: hub });
    box(w - 0.6, h, 0.1, glow([22, 16, 34], 1), xc, (y0 + y1) / 2, HZ - RD + 0.05, { to: hub, cast: false });   // (dark inside: the one bright thing reads)
    for (let i = 0; i <= 6; i++) if (f.kind !== 'suite' || i === 0 || i === 6) box(0.09, h - 0.5, 0.12, bronze, x0 + 0.5 + (w - 1) * i / 6, (y0 + y1) / 2, HZ + 0.12, { to: hub });   // mullions (a suite's sign gets clear glass)
    box(w - 1, 0.09, 0.12, bronze, xc, y1 - 1.0, HZ + 0.12, { to: hub }); box(w - 1, 0.16, 0.35, bronze, xc, y0 + 0.3, HZ + 0.2, { to: hub });   // transom, sill
    const build = HERO[f.window.hero || f.kind]; if (build) build(f, x0, x1, y0, y1);
  }
  // deco ribs up the shaft, from the base to the setback (they read the tower's height and cast the low sun's stripes)
  { const yb = FLOORS[0]._y1, ys = FLOORS.find(f => f.level === SETBACK)._y0; const su = FLOORS.find(f => f.kind === 'suite' && f.sign);   // the inner ribs stop round a tenant's sign (clear glass)
    for (const x of [HX0 + 0.25, HX0 + 4.2, HXc, HX1 - 4.2, HX1 - 0.25]) { const inner = su && x > HX0 + 1 && x < HX1 - 1;
      for (const [a, b] of inner ? [[yb, su._y0], [su._y1, ys]] : [[yb, ys]]) uvm(box(0.35, b - a, 0.6, stoneM, x, (a + b) / 2, HZ + 0.35, { to: hub }), 1.5); }
    // the setback's ledge, and plant on it: cooling towers, ducts, a water tank
    for (const sx of [-1, 1]) { const x = sx < 0 ? HX0 + SB / 2 : HX1 - SB / 2; box(SB + 0.2, 0.4, RD + 1, stoneM, x, ys + 0.2, HZ - RD / 2 + 0.3, { to: hub });
      cyl(0.7, 0.8, 1.6, kit.mat(ctx, { color: 0x8a8e96, rough: 0.6, metal: 0.4 }), x, ys + 1.2, HZ - 1.2, { to: hub }); box(1.2, 0.8, 1.0, kit.mat(ctx, { color: 0x9a9aa2, rough: 0.7 }), x, ys + 0.8, HZ + 0.1, { to: hub });
      box(0.3, 0.3, RD, kit.mat(ctx, { color: 0x7a7e86, rough: 0.6 }), x + sx * 0.6, ys + 1.9, HZ - 1.4, { to: hub }); } }
  // the base: stone, the plinth, the entrance's canopy and a blade sign up the corner
  uvm(box(HX1 - HX0 + 0.4, 0.6, 0.7, stoneM, HXc, 0.3, HZ + 0.15, { to: hub }), 1.5);
  // the crown: cornice, parapet, the club's neon hoop and its lights, ROOFTOP
  { const [x0, x1] = [HX0 + SB, HX1 - SB], w = x1 - x0, xc = (x0 + x1) / 2;
    box(w + 1.0, 0.45, 1.2, stoneM, xc, HH + 0.2, HZ - 0.05, { to: hub }); box(w + 0.4, 1.0, 0.3, facadeM, xc, HH + 0.9, HZ + 0.1, { to: hub });
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.22, 10, 56), glow([255, 80, 220], 2.4)); hoop.position.set(x0 + 3.4, HH + 6.6, HZ + 1.2); hoop.name = 'hoop'; add(hoop, { to: hub, cast: false });
    const n = 26, cl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n), q = new THREE.Object3D();
    for (let i = 0; i < n; i++) { q.position.set(x0 + 0.4 + i * (w - 0.8) / (n - 1), HH + 1.5 + 0.12 * Math.sin(i), HZ + 0.12); q.updateMatrix(); cl.setMatrixAt(i, q.matrix); cl.setColorAt(i, lin(i % 3 ? [255, 200, 120] : [255, 100, 220]).multiplyScalar(2)); } cl.name = 'club-lights'; hub.add(cl);
    // a stepped deco crown: two set-back tiers with fins, then the mast and its red beacon
    for (const [k, tw, th] of [[0, w - 3, 2.2], [1, w - 8, 1.8]]) { const yb = HH + 1.4 + k * 2.2; box(tw, th, RD + 1, facadeM, xc + 2, yb + th / 2, HZ - 1.4 - k * 0.6, { to: hub }); box(tw + 0.3, 0.25, RD + 1.3, stoneM, xc + 2, yb + th, HZ - 1.4 - k * 0.6, { to: hub });
      for (let i = 0; i < 6; i++) box(0.22, th + 0.8, 0.4, bronze, xc + 2 - tw / 2 + 0.4 + i * (tw - 0.8) / 5, yb + th / 2 + 0.4, HZ - 1.4 - k * 0.6 + (RD + 1) / 2, { to: hub }); }
    const my = HH + 5.4; cyl(0.12, 0.22, 7, bronze, xc + 2, my + 3.5, HZ - 2.4, { to: hub });
    const bm = glow([255, 40, 30], 3); add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), bm), { to: hub, cast: false }).position.set(xc + 2, my + 7.1, HZ - 2.4);
    live.push((dt, t) => { const on = (t % 1.6) < 0.5; bm.color.copy(lin([255, 40, 30])).multiplyScalar(on ? 3 : 0.25); });
    const g = new THREE.Group(); hitBox(g, w, 6, 4, xc, HH + 3, HZ - 1.5); hub.add(g);
    if (CROWN && CROWN.chip) thing({ id: CROWN.spot, kind: 'door', mesh: g, label: CROWN.chip, at: dir(HH, HH + 3.2), flash: CROWN.window.glow, light: 'roofdoor' }); }
  // the square in front, paved; the neighbour to the right (its windows switch too)
  uvm(box(26, 0.1 + KH, 24, W.pave, HX0 + 13, (KH - 0.1) / 2, 0, { cast: false }), 1.2);
  const nbM = kit.mat(ctx, { color: 0x605a6c, rough: 0.9, map: plaster.map });
  for (const [x, w, h, z] of [[HX1 + 0.4, 6, 24, HZ - 2], [HX1 + 6.6, 8, 14, HZ + 1]]) { uvm(box(w, h, 14, nbM, x + w / 2, h / 2, z - 7, {}), 3); box(w + 0.4, 0.4, 14.4, stoneM, x + w / 2, h + 0.2, z - 7, {});
    for (let y = 1.6; y < h - 1; y += 2.6) for (let xx = x + 1.0; xx < x + w - 0.6; xx += 1.6) wins.push({ x: xx, y, z: z + 0.01, ry: 0, on: rand() < 0.22, warm: rand() < 0.7 }); }
  cyl(1.3, 1.3, 2.2, kit.mat(ctx, { color: 0x6a5a50, rough: 0.8 }), HX1 + 3.4, 24 + 1.5, HZ - 6, {});   // a water tank on the tall one
  liveUps.push((dt, t) => { for (const u of live) u(dt, t); });

  const winI = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 1.3), winM, wins.length); { const q = new THREE.Object3D(); wins.forEach((w, i) => { q.position.set(w.x, w.y, w.z); q.rotation.set(0, w.ry, 0); q.scale.set(w.sx || 1, w.sy || 1, 1); q.updateMatrix(); winI.setMatrixAt(i, q.matrix); }); }
  const WARM = lin([255, 190, 120]).multiplyScalar(1.25), COOL = lin([150, 200, 255]).multiplyScalar(1.0), DARK = lin([34, 30, 54]);
  const paintWin = (i, on) => winI.setColorAt(i, on ? (wins[i].c || (wins[i].warm ? WARM : COOL)) : (wins[i].d || DARK));
  wins.forEach((w, i) => paintWin(i, w.on)); winI.castShadow = false; winI.name = 'windows'; root.add(winI);
  const switchers = wins.map((w, i) => i).filter(() => rand() < 0.45).map(i => ({ i, b: kit.blink({ seed: 100 + i, on: 2.6, off: 1.7, jitter: 0.8 }) }))   // (people coming and going: a window every few seconds);

  const SD = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL));
  const sun = new THREE.DirectionalLight(col([255, 156, 80]), 11); sun.target.position.set(0, 0, -14); sun.position.copy(SD).multiplyScalar(70).add(sun.target.position); root.add(sun, sun.target);
  if (kit.shadowCaster(ctx, sun)) { const c = sun.shadow.camera; c.left = -17; c.right = 17; c.top = 22; c.bottom = -14; c.near = 1; c.far = 160; c.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; }
  if (tier >= 2) kit.shadowCaster(ctx, lampSpot);
  const hemi = new THREE.HemisphereLight(col([120, 126, 236]), col([96, 84, 150]), 0.6); root.add(hemi);
  // ---- alive: stars, moths round the near lamp, steam from a grate, sparkles on the water
  const moths = kit.particles(ctx, { count: 24, box: { x: [KX - 0.8, KX + 0.3], y: [3.5, 4.6], z: [-6.7, -5.7] }, drift: [0.15, 0.1, -0.12], wobble: 0.25, size: 0.04, color: [255, 236, 200], power: 1.6, twinkle: 0.3, seed: 42, name: 'moths' });
  root.add(moths.points);
  const steam = kit.particles(ctx, { count: 60, box: { x: [-1.2, -0.2], y: [0.05, 2.6], z: [-9.6, -8.6] }, drift: [0.03, 0.45, 0], wobble: 0.15, size: 0.22, color: [210, 196, 226], power: 0.22, twinkle: 0.2, fade: 'top', seed: 43, name: 'steam' });
  root.add(steam.points);
  box(1.0, 0.02, 1.0, W.iron, -0.7, 0.005, -9.1, { cast: false });   // the grate the steam comes from
  // the zebra crossing just ahead, and a puddle by the kerb that mirrors the arch's neon (it shimmers)
  for (let k = 0; k < 7; k++) box(0.5, 0.012, 2.6, W.trim, -KX + 0.35 + k * (2 * KX - 0.7) / 6, 0.006, 2.2, { cast: false });
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 28), kit.mat(ctx, { color: 0x404a6a, rough: 0.06, metal: 0.6 })); puddle.scale.set(0.9, 1.8, 1); puddle.rotation.x = -Math.PI / 2; puddle.position.set(-0.7, 0.008, 4.4); add(puddle, { cast: false });
  const smearTex = kit.tex(ctx, 64, 128, (c, w, h) => { c.clearRect(0, 0, w, h); for (let x = 0; x < w; x++) { const tl = Math.exp(-Math.pow((x - 22) / 6, 2)), pk = Math.exp(-Math.pow((x - 44) / 5, 2)); for (let y = 0; y < h; y++) { const f = Math.sin(y * 0.7 + x * 0.3) * 0.25 + 0.75, e = Math.sin(Math.PI * y / h); c.fillStyle = `rgba(${(90 * tl + 255 * pk) | 0},${(255 * tl + 110 * pk) | 0},${(230 * tl + 190 * pk) | 0},${(Math.max(tl, pk) * f * e).toFixed(3)})`; c.fillRect(x, y, 1, 1); } } });
  const smearM = new THREE.MeshBasicMaterial({ map: smearTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.8 });
  const smear = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 3.2), smearM); smear.rotation.x = -Math.PI / 2; smear.position.set(-0.7, 0.012, 4.4); add(smear, { cast: false, receive: false }); smear.name = 'puddle';

  // ---- where you stand, and the walks between (eye 1.6 on the pavement; the doors are places you walk to)
  const E = 1.6 + KH;
  const spots = {
    street: { pos: [HXc - 2.5, 35, HZ + 32], look: [HXc, 35, HZ], yaw: [-2, 2], pitch: [-2, 2], fov: 52, fly: true, portrait: { vfov: 98, look: [HXc, 35, HZ] } },   // (from a balcony across the square: the front square-ish, the lane and the sun down the left)   // (owner 12-08: the hub is the building, seen from across the square)   // (owner 12-08: back 3 m, ~60 degrees across on a phone)
    sea: { pos: [0.5, -DROP + 1.6, BZ - 3.2], look: [-40, 13, -108], yaw: [-2, 2], pitch: [-2, 2], fly: true, fov: 58, portrait: { vfov: 90, pitch: 0 } },
  };
  const paths = { 'street>sea': [[0.6, E, -16], [0.4, E, RZ + 1], [0.4, -DROP + 1.75, BZ + 0.5]] };
  { const back = new THREE.Group(); hitBox(back, 6, 3, 1, -18, -DROP + 1.5, SEA - 14); root.add(back);   // the way back up the lane, a label low on the beach view
    thing({ id: 'street', kind: 'way', spot: 'sea', place: 'sea', go: 'street', mesh: back, label: '‹ street', at: [-14, -DROP + 1.2, SEA - 16], flash: [255, 210, 160] }); }

  // ---- the environment (what metal and the sea reflect): the dusk sky, the sun, the lamps
  const environment = kit.envMap(ctx, { sky: [70, 56, 130], horizon: [255, 150, 96], floor: [80, 68, 90], spots: [[0.46, 0.48, 0.05, [255, 220, 160]], [0.25, 0.4, 0.03, [255, 120, 200]], [0.75, 0.42, 0.03, [80, 255, 230]]] });

  let breeze = 0.4, magK = 1, faced = 0;
  const nBreeze = kit.noise(7), nMag = kit.noise(9), dishBlink = kit.blink({ seed: 5, on: 0.4, off: 1.4 }), lampFlick = kit.flicker({ seed: 3, rate: 3, depth: 0.12 });
  // ---- the near pavement and road (owner 12-08 wider view: "2-3 more nameable things on each side"): a cafe table with
  // two chairs and a chalk board on the left, a planter of flowers; a bicycle against a postbox on the right; a manhole
  const near = named(new THREE.Group(), 'cafe'); root.add(near);
  const cafeM = kit.mat(ctx, { color: 0xd8d0c4, rough: 0.5, metal: 0.3 }), seatM = kit.mat(ctx, { color: 0x3a8a8c, rough: 0.6 });
  const TXc = 13.0, TZc = -5.2;
  cyl(0.38, 0.38, 0.04, cafeM, TXc, KH + 0.74, TZc, { to: near }); cyl(0.03, 0.03, 0.72, W.iron, TXc, KH + 0.37, TZc, { to: near, seg: 8 }); cyl(0.2, 0.22, 0.03, W.iron, TXc, KH + 0.015, TZc, { to: near });
  for (const [dx, dz, ry] of [[0.62, 0.15, -1.3], [-0.2, 0.62, 0.3]]) { const ch = new THREE.Group(); ch.position.set(TXc + dx, KH, TZc + dz); ch.rotation.y = ry; near.add(ch);
    box(0.42, 0.04, 0.42, seatM, 0, 0.46, 0, { to: ch }); box(0.42, 0.42, 0.04, seatM, 0, 0.7, -0.2, { to: ch });
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(0.03, 0.46, 0.03, W.iron, lx, 0.23, lz, { to: ch }); }
  const cup = cyl(0.04, 0.035, 0.08, kit.mat(ctx, { color: 0xf0ece4, rough: 0.4 }), TXc + 0.1, KH + 0.8, TZc - 0.05, { to: near });
  const board = new THREE.Group(); board.position.set(-2.6, KH, -1.6); board.rotation.y = 0.6; near.add(board);   // a chalk board: OPEN
  const chalk = null;
  for (const s_ of [1, -1]) { const b = box(0.5, 0.8, 0.03, kit.mat(ctx, { color: 0x6a706c, rough: 0.9 }), 0, 0.42, s_ * 0.12, { to: board }); b.rotation.x = s_ * 0.17; if (s_ < 0) b.rotation.y = Math.PI; }
  const planter = box(1.4, 0.5, 0.5, kit.mat(ctx, { color: 0x9a6a4c, rough: 0.9, map: plaster.map }), -W2 + 0.4, KH + 0.25, 4.6, { to: near });
  const blooms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), kit.mat(ctx, { color: 0xffffff, rough: 0.7 }), 22); { const q = new THREE.Object3D(), C = [[230, 90, 120], [250, 200, 90], [240, 150, 200], [120, 190, 110]];
    for (let i = 0; i < 22; i++) { q.position.set(-W2 + 0.4 + (rand() - 0.5) * 1.3, KH + 0.55 + rand() * 0.2, 4.6 + (rand() - 0.5) * 0.4); q.scale.setScalar(0.7 + rand() * 0.8); q.updateMatrix(); blooms.setMatrixAt(i, q.matrix); blooms.setColorAt(i, lin(C[i % 4])); } }
  add(blooms, { to: near });
  const post = named(new THREE.Group(), 'postbox'); post.position.set(4.7, KH, -5.2); root.add(post);
  const red = kit.mat(ctx, { color: 0xc03a34, rough: 0.5 });
  cyl(0.24, 0.26, 1.2, red, 0, 0.6, 0, { to: post }); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), red); cap.position.y = 1.2; add(cap, { to: post });
  box(0.24, 0.035, 0.05, W.iron, 0, 1.0, 0.24, { to: post });
  const bike = named(new THREE.Group(), 'bicycle'); bike.position.set(14.2, KH, -8.6); bike.rotation.set(0, 0.1, 0.14); root.add(bike);
  const frameM = kit.mat(ctx, { color: 0xe0a83c, rough: 0.45, metal: 0.4 }), tyre = new THREE.TorusGeometry(0.33, 0.025, 6, 28);
  for (const x of [-0.52, 0.52]) { const w = new THREE.Mesh(tyre, W.iron); w.position.set(x, 0.34, 0); add(w, { to: bike }); }
  const tube = (a, b) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, A.distanceTo(B), 6), frameM); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); add(m, { to: bike }); };
  tube([-0.52, 0.34, 0], [-0.05, 0.34, 0]); tube([-0.05, 0.34, 0], [-0.16, 0.8, 0]); tube([-0.52, 0.34, 0], [-0.16, 0.8, 0]); tube([-0.05, 0.34, 0], [0.4, 0.82, 0]); tube([-0.16, 0.8, 0], [0.4, 0.82, 0]); tube([0.52, 0.34, 0], [0.4, 0.95, 0]);
  box(0.2, 0.04, 0.08, W.iron, -0.18, 0.84, 0, { to: bike }); box(0.04, 0.04, 0.46, W.iron, 0.4, 0.96, 0, { to: bike });
  const basket = box(0.3, 0.2, 0.3, kit.mat(ctx, { color: 0xb08a5a, rough: 0.9 }), 0.62, 0.86, 0, { to: bike });
  const manhole = cyl(0.36, 0.36, 0.02, kit.mat(ctx, { color: 0x5a5462, rough: 0.85 }), 0.9, 0.01, -1.4, { cast: false });
  manhole.name = 'manhole';

  // festoon lights strung across the lane between the fronts: warm fBulbs on a sagging wire (a tight halo each)
  const fest = named(new THREE.Group(), 'festoon'); root.add(fest);
  const fBulbs = [], wireM = kit.mat(ctx, { color: 0x6a6470, rough: 0.8 });
  for (const [z, y, sag] of [[-4.5, 6.6, 0.9], [-10, 6.2, 0.8], [-16, 6.0, 0.8]]) {
    const pts = []; for (let i = 0; i <= 16; i++) { const k = i / 16, x = -W2 + 2 * W2 * k; pts.push(new THREE.Vector3(x, y - sag * 4 * k * (1 - k) + 0.25 * k, z + 0.6 * Math.sin(k * Math.PI))); }
    const curve = new THREE.CatmullRomCurve3(pts); add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.015, 4), wireM), { to: fest, cast: false });
    for (let i = 1; i < 14; i++) fBulbs.push(curve.getPoint(i / 14).add(new THREE.Vector3(0, -0.09, 0)));
  }
  const fBulbI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), fBulbs.length);
  { const q = new THREE.Object3D(); fBulbs.forEach((p, i) => { q.position.copy(p); q.updateMatrix(); fBulbI.setMatrixAt(i, q.matrix); fBulbI.setColorAt(i, lin(i % 5 === 2 ? [255, 150, 190] : [255, 200, 130]).multiplyScalar(2.2)); }); }
  add(fBulbI, { to: fest, cast: false });
  return {
    root, spots, start: 'street', paths, things, lights,
    camera: { near: 0.1, far: 1500, portrait: { vfov: 98 } },   // the street sees to the horizon; a tall phone gets the tower and the sky
    background: col([40, 30, 70]),
    fog: new THREE.Fog(col([190, 104, 84]), 160, 1400),
    environment, environmentIntensity: 0.8,
    grade: { exposure: 2.9 },
    freezeAt: 7.3,
    update(dt, t) {
      for (const u of ups) u(dt, t);
      city.update(dt, t);
      if (reduced) return;
      for (const u of liveUps) u(dt, t);
      breeze = 0.25 + 0.5 * nBreeze(t * 0.1);
      magK = kit.ease(magK, magOn, dt, 4); magM.emissiveIntensity = (0.45 + 0.35 * nMag(t * 0.8)) * (0.3 + 0.7 * magK);
      dishLampM.color.copy(lin([120, 255, 255])).multiplyScalar(0.3 + 2.5 * dishBlink(t));
      for (const s of switchers) paintWin(s.i, s.b(t) ? !wins[s.i].on : wins[s.i].on);
      if (switchers.length) winI.instanceColor.needsUpdate = true;
      lampSpot.intensity = 22 * lampFlick(t);
      smearM.opacity = 0.45 + 0.5 * nMag(t * 2.3 + 40); smearTex.offset.y = 0.04 * Math.sin(t * 1.7) * nBreeze(t * 0.6);
      catHead.rotation.y = 0.5 * Math.sin(t * 0.13) * nBreeze(t * 0.2);
    },
    status: () => `stars ${city.stars.live} · breeze ${breeze.toFixed(1)}`,
    dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } }); environment.dispose(); city.dispose(); },
  };
}
