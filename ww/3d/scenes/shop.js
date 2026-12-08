// shop.js: the guide shop in real 3D (brief 2026-12-07-ww-3d, scene a). Three rooms in a line along -z:
//   the FREE room (z 1.5 .. -5)   six free guides face-out on a bookcase under a FREE neon, the counter (the bell = the
//                                  newsletter, the card = start here), the street door, the ladder up to the lab
//   the BACKROOM (z -5 .. -13)     through a deep red velvet curtain under a buzzing BACKROOM neon: the ten upgrades,
//                                  each in a glass case under its own warm spotlight, a velvet rope down the middle
//   at the BACKROOM's end           a black velvet curtain behind a heavy gold chain, under THE DEN. The chain drops once
//                                  the pass is bought on this device; then the curtain is a door into THE DEN, its own
//                                  scene since 12-08 (den.js); until then you look in from the threshold.
// Ids are the 2D shop's (ww/portal/scenes/shop.js): <guide> (kind guide), bundle, news, note, up, out; lights g-<guide>
// (glows: opened or owned), b-<guide> (owned), chain, chain-down.
export const meta = { id: 'shop', name: 'free.street' };
// the modelled props: raea Manifold solids (ww/3d/models/src/shop-*.ts), loaded by the engine before build()
// what a silent miss would hurt (test_3d checks each is built, attached and visible)
export const inventory = ['curtain-red', 'curtain-black', 'neon-free', 'neon-backroom', 'neon-den', 'shop-bookcase', 'shop-counter', 'lantern', 'counter-lamp', 'motes'];
export const models = ['shop-bookcase', 'shop-counter', 'shop-bell', 'shop-chair', 'shop-neon-free', 'shop-neon-backroom', 'shop-neon-den', 'shop-case'];
export const FREE = ['repeat-task', 'run-while-out', 'get-paid', 'ai-starter-kit', 'prompts-small-business', 'maintenance-intake'];
export const PAID = ['prompting-101', 'voice-and-brand', 'learning-materials', 'personal-newsline', 'claude-artifacts', 'content-pipeline', 'computer-use', 'harness-engineering', 'agent-engineering', 'remote-dev-setup'];
const COVERS = [[214, 84, 64], [64, 132, 214], [232, 182, 64], [120, 190, 120], [190, 96, 200], [90, 200, 200], [240, 140, 90], [160, 120, 220], [220, 90, 130], [110, 170, 240], [200, 200, 120], [130, 210, 170], [240, 110, 80], [150, 150, 230], [230, 160, 200], [100, 180, 140]];

export function build(ctx) {
  const { THREE, kit, tier, reduced } = ctx, root = new THREE.Group(), rand = ctx.rand(5), lights = {}, things = [], ups = [];
  const col = c => new THREE.Color(kit.rgb(c));
  const add = (m, { cast = true, receive = true } = {}) => { m.castShadow = cast; m.receiveShadow = receive; root.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, o); };
  const light = (id, on, set) => { lights[id] = { on, set(v) { this.on = v; set(v); } }; set(on); return lights[id]; };
  const hitBox = (group, w, h, d, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); b.visible = false; b.position.set(x, y, z); group.add(b); return b; };
  const thing = (o) => { things.push(o); return o; };
  const prop = (name, mats, x, y, z, ry = 0) => { const g = ctx.models[name].clone(); g.name = name; kit.model(ctx, g, mats); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return g; };

  // ---- materials
  const M = {
    // texture at the 260-dot size (owner 12-08): plaster mottle, oak planks, oak grain, from kit.surface
    plaster: kit.surface(ctx, 'plaster', { tone: [70, 104, 84], repeat: [5, 3], seed: 2 }),   // deep green, so the red curtain, the spines and the wood stand out
    floor: kit.surface(ctx, 'wood', { tone: [158, 104, 64], plank: 0.16, repeat: [5, 6.5], rough: 0.6, seed: 3 }),
    oak: kit.surface(ctx, 'wood', { tone: [124, 80, 48], plank: 0.12, rough: 0.55, seed: 4 }),
    plum: kit.mat(ctx, { color: 0xffffff, rough: 0.8, map: kit.tex(ctx, 256, 256, (c, W, H) => {   // plum damask: a quiet lighter lozenge on deep plum
      c.fillStyle = '#6a2c50'; c.fillRect(0, 0, W, H); c.fillStyle = '#7e3a62';
      for (const [cx, cy] of [[W / 2, H / 2], [0, 0], [W, 0], [0, H], [W, H]]) { c.beginPath(); c.moveTo(cx, cy - 46); c.quadraticCurveTo(cx + 30, cy, cx, cy + 46); c.quadraticCurveTo(cx - 30, cy, cx, cy - 46); c.fill(); }
      c.fillStyle = '#8c4670'; for (const [cx, cy] of [[W / 2, 0], [0, H / 2], [W, H / 2], [W / 2, H]]) { c.beginPath(); c.arc(cx, cy, 6, 0, 7); c.fill(); }
    }, { repeat: [10, 4] }) }),
    plumDark: kit.mat(ctx, { color: 0x62284a, rough: 0.6 }),
    marble: kit.mat(ctx, { color: 0x6a6070, rough: 0.3, metal: 0.1 }),
    lacquer: kit.mat(ctx, { color: 0x604a3c, rough: 0.45, metal: 0.05 }),
    gold: kit.gold(ctx), goldSoft: kit.gold(ctx, 0.45), goldLine: kit.mat(ctx, { color: 0xc8a050, rough: 0.3, metal: 1, emissive: [255, 190, 96], power: 0.45 }), brass: kit.mat(ctx, { color: 0xb98a3a, rough: 0.35, metal: 1 }),
    red: kit.velvet(ctx, 0x9e1a2a), black: kit.velvet(ctx, 0x483c6c), rope: kit.velvet(ctx, 0x8a1020),
    trim: kit.mat(ctx, { color: 0x6a4630, rough: 0.6 }), paper: kit.mat(ctx, { color: 0xf3ead8, rough: 0.9 }),
  };
  const folds = kit.tex(ctx, 256, 4, (c, W, H) => { for (let x = 0; x < W; x++) { const v = 0.5 + 0.5 * Math.cos(x / W * Math.PI * 2); c.fillStyle = `rgb(${155 + 100 * v | 0},${155 + 100 * v | 0},${155 + 100 * v | 0})`; c.fillRect(x, 0, 1, H); } }, { repeat: [5, 1] });
  // the rooms alive: both curtains breathe (hung from the top), a glint now and then runs across the gold
  kit.sway(ctx, M.red, { amp: 0.09, speed: 0.7, wave: 2.4, seed: 3 }); kit.sway(ctx, M.black, { amp: 0.12, speed: 0.6, wave: 2.1, seed: 7 });
  kit.glint(ctx, M.gold, { dir: [1, 0.35, 0], from: -3, to: 3, width: 0.3, cross: 1.1, every: 7, seed: 5 });
  M.red.map = folds; M.black.map = folds;   // five folds a half, shaded light to dark
  const rug = kit.tex(ctx, 512, 512, (c, W, H) => {   // a patterned rug like the reference's: cream field, blue border, a lattice
    c.fillStyle = '#e2d4b8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#33528a'; c.lineWidth = 12;
    for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(k * 86, 0); c.lineTo(k * 86 + H, H); c.stroke(); c.beginPath(); c.moveTo(k * 86 + H, 0); c.lineTo(k * 86, H); c.stroke(); }
    c.lineWidth = 34; c.strokeStyle = '#2a3f6e'; c.strokeRect(17, 17, W - 34, H - 34); c.lineWidth = 6; c.strokeStyle = '#c8a050'; c.strokeRect(44, 44, W - 88, H - 88);
  });

  // ---- the shell: three rooms in a line, each a floor, a ceiling, walls; doorways in the walls between them
  function room({ z0, z1, w, h, floor, wall, ceil, right = true, ceil0 = z0 }) {   // (right: false leaves the right side open for glass; ceil0: where the ceiling starts)
    const d = z0 - z1, zc = (z0 + z1) / 2;
    box(w, 0.1, d, floor, 0, -0.05, zc, { cast: false });
    box(w, 0.1, ceil0 - z1, ceil, 0, h + 0.05, (ceil0 + z1) / 2, { cast: false });
    box(0.1, h, d, wall, -w / 2 - 0.05, h / 2, zc, { cast: false }); if (right) box(0.1, h, d, wall, w / 2 + 0.05, h / 2, zc, { cast: false });
  }
  // floor-to-ceiling glass (owner 12-08: "a penthouse suite with panoramic views of the city"): slim dark mullions and
  // rails, a faint cool pane (taps and labels see through it); `along` 'z' runs a side wall, 'x' a back wall
  const frameM = kit.surface(ctx, 'metal', { tone: [96, 92, 104], seed: 8 }), paneM = new THREE.MeshBasicMaterial({ color: col([150, 170, 220]), transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  function glaze(along, at, a0, a1, h, step = 1.15, y0 = 0) {
    const len = Math.abs(a1 - a0), mid = (a0 + a1) / 2, n = Math.max(1, Math.round(len / step));
    const put = (w, hh, d, y, a) => along === 'z' ? box(d, hh, w, frameM, at, y0 + y, a) : box(w, hh, d, frameM, a, y0 + y, at);
    for (let k = 0; k <= n; k++) put(0.07, h, 0.09, h / 2, a0 + (a1 - a0) * k / n);   // mullions
    put(len, 0.09, 0.1, 0.045, mid); put(len, 0.12, 0.1, h - 0.06, mid); put(len, 0.05, 0.08, 2.35, mid);   // sill, head, a transom
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, h), paneM); pane.name = 'window'; if (along === 'z') { pane.rotation.y = Math.PI / 2; pane.position.set(at, y0 + h / 2, mid); } else pane.position.set(mid, y0 + h / 2, at); root.add(pane);
  }
  function doorWall(z, w, h, dw, dh, mat, face, glassRight = false) {   // a wall across the line with a doorway in the middle (face: its own material on each side)
    const side = (w - dw) / 2;
    for (const s of [-1, 1]) if (s < 0 || !glassRight) box(side, h, 0.24, mat, s * (dw / 2 + side / 2), h / 2, z, { cast: false }); else glaze('x', z, dw / 2 + 0.08, w / 2, h);
    box(dw, h - dh, 0.24, mat, 0, dh + (h - dh) / 2, z, { cast: false });
    if (face) for (const s of [-1, 1]) { box(0.08, dh, 0.3, face, s * (dw / 2 + 0.04), dh / 2, z); } if (face) box(dw + 0.16, 0.1, 0.3, face, 0, dh + 0.05, z);   // the doorway's frame
  }
  // the free room runs 2 m further toward you than it did, so the camera stands back far enough for both sides (the wider
  // view); the near ceiling and the front wall are cut away like a stage set
  // a double-height penthouse room (6 m): the whole right wall glass, and a clerestory of glass above the curtain wall
  const FH = 7.5;
  room({ z0: 5.0, z1: -5, w: 5, h: FH, floor: M.floor, wall: M.plaster, ceil: M.oak, right: false, ceil0: -0.5 });
  glaze('z', 2.5, 5.0, -5, FH, 1.25);
  glaze('x', -5, -2.5, 2.5, FH - 3.5, 1.25, 3.5);
  // the backroom is a narrow gallery (3.6 m), so on a phone both rows of cases stay in view as they run to the den door
  // (12-08 penthouse gallery: 7.5 m high, so the back wall fills the phone's frame and the floor stays under 30%; aubergine
  // panelling, a dark parquet, the right wall glass above a panelled dado, the back wall glass either side of THE DEN door)
  const BW = 3.6, CX = 1.0, BH = 7.5;
  const brMark = n => { root.children.slice(n).forEach(o => { o.userData.br = true; }); };
  let brN = root.children.length;
  const BR = {
    wall: (() => {   // deep aubergine panelling, gold pinstriped: one drawing as colour and as relief (one texture: the budget), a panel 0.6 x 0.9 m
      const t = kit.tex(ctx, 256, 384, (c, W, H) => { const R = kit.seeded(21), f = (k, a = 1) => `rgba(${88 * k | 0},${40 * k | 0},${76 * k | 0},${a})`;
        c.fillStyle = f(1); c.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { c.fillStyle = f(0.86 + R() * 0.28, 0.3); c.fillRect(R() * W, R() * H, 6 + R() * 18, 6 + R() * 18); }
        c.fillStyle = f(0.62); c.fillRect(0, 0, W, 10); c.fillRect(0, 0, 10, H); c.fillStyle = f(1.3); c.fillRect(22, 22, W - 44, 7); c.fillRect(22, 22, 7, H - 44);
        c.fillStyle = f(0.66); c.fillRect(22, H - 29, W - 44, 7); c.fillRect(W - 29, 22, 7, H - 44); c.fillStyle = f(0.93); c.fillRect(32, 32, W - 64, H - 64);
        for (let i = 0; i < 40; i++) { c.fillStyle = f(R() < 0.5 ? 0.85 : 1.12, 0.35); c.fillRect(32 + R() * (W - 64), 32, 2, H - 64); }
        c.fillStyle = 'rgba(212,168,84,0.95)'; c.fillRect(40, 40, W - 80, 3); c.fillRect(40, H - 43, W - 80, 3); c.fillRect(40, 40, 3, H - 80); c.fillRect(W - 43, 40, 3, H - 80); }, { repeat: [8 / 0.6, BH / 0.9] });   // a gold pinstripe round each panel
      return new THREE.MeshStandardMaterial({ color: 0xffffff, map: t, bumpMap: t, bumpScale: 1.4, roughness: 0.8 }); })(),
    ceil: kit.mat(ctx, { color: 0x7a5276, rough: 0.9 }), floor: M.floor,   // (the texture budget: the free room's boards run on through)
  };
  room({ z0: -5, z1: -13, w: BW, h: BH, floor: BR.floor, wall: BR.wall, ceil: BR.ceil, right: false });
  glaze('z', BW / 2, -5, -13, BH - 1.0, 1.35, 1.0);   // the right wall: glass over a panelled dado, the right row of cases against it
  box(0.1, 1.0, 8, BR.wall, BW / 2 + 0.05, 0.5, -9, { cast: false });
  { const run = kit.tex(ctx, 128, 512, (c, W, H) => {   // an oxblood runner: a fine weave, a gold border, gold lozenges down the middle
      c.fillStyle = '#8e2a36'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 3) { c.fillStyle = (y / 3) % 2 ? 'rgba(60,8,16,0.22)' : 'rgba(190,80,90,0.14)'; c.fillRect(0, y, W, 1); }
      c.fillStyle = '#5e1420'; c.fillRect(0, 0, 16, H); c.fillRect(W - 16, 0, 16, H);
      c.fillStyle = '#c89a48'; c.fillRect(16, 0, 5, H); c.fillRect(W - 21, 0, 5, H); c.fillRect(27, 0, 2, H); c.fillRect(W - 29, 0, 2, H);
      for (let y = 4; y < H; y += 16) { c.fillRect(5, y, 6, 6); c.fillRect(W - 11, y, 6, 6); }
      for (let y = 32; y < H; y += 64) { c.fillStyle = '#c89a48'; c.beginPath(); c.moveTo(W / 2, y); c.lineTo(W / 2 + 22, y + 22); c.lineTo(W / 2, y + 44); c.lineTo(W / 2 - 22, y + 22); c.fill();
        c.fillStyle = '#6e1a28'; c.beginPath(); c.moveTo(W / 2, y + 9); c.lineTo(W / 2 + 13, y + 22); c.lineTo(W / 2, y + 35); c.lineTo(W / 2 - 13, y + 22); c.fill(); }
    }, { repeat: [1, 6] });
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 7.6), kit.mat(ctx, { map: run, color: 0xffffff, rough: 0.95 })); runner.rotation.x = -Math.PI / 2; runner.position.set(0, 0.006, -9); add(runner, { cast: false }); }   // the runner down the aisle
  brMark(brN);
  box(5, FH, 0.1, M.plaster, 0, FH / 2, 5.05, { cast: false }).userData.cutaway = true;       // behind you, the shop's front wall (cut away in the fixed view)
  doorWall(-5, 5, 3.5, 1.7, 2.55, M.plaster, M.gold);
  // the backroom's back wall: a panelled pier round THE DEN door, floor-to-ceiling glass either side, a clerestory above
  brN = root.children.length;
  { const DW = 1.6, PW = 0.28, E = DW / 2 + PW;
    for (const s of [-1, 1]) { box(PW, 3.6, 0.24, BR.wall, s * (DW / 2 + PW / 2), 1.8, -13, { cast: false }); box(0.08, 2.5, 0.3, M.gold, s * (DW / 2 + 0.04), 1.25, -13); glaze('x', -13, s * E, s * BW / 2, BH, 0.8); }
    box(DW, 1.1, 0.24, BR.wall, 0, 3.05, -13, { cast: false }); box(DW + 0.16, 0.1, 0.3, M.gold, 0, 2.55, -13);
    box(2 * E + 0.04, 0.06, 0.3, M.gold, 0, 3.63, -13, { cast: false });   // a gilt cornice on the pier
    glaze('x', -13, -E, E, BH - 3.66, 0.8, 3.66); }
  brMark(brN);
  // (restored 12-08: the den split had cut the rug and the panelling)
  const rugM = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.8), kit.mat(ctx, { map: rug, color: 0xd8ccb8, rough: 0.95 })); rugM.rotation.x = -Math.PI / 2; rugM.position.set(-0.85, 0.005, -2.0); add(rugM, { cast: false });
  // oak panelling to dado height on the side walls of the free room
  for (const s of [-1]) { box(0.03, 0.95, 6.4, M.oak, s * 2.485, 0.475, -1.75, { cast: false }); box(0.05, 0.04, 6.4, M.trim, s * 2.475, 0.97, -1.75, { cast: false }); for (let z = 1.0; z > -4.6; z -= 0.8) box(0.04, 0.7, 0.03, M.trim, s * 2.47, 0.48, z, { cast: false }); }
  // skirting and a picture rail in the free room
  for (const s of [-1]) { box(0.04, 0.14, 6.5, M.trim, s * 2.48, 0.07, -1.75, { cast: false }); box(0.03, 0.04, 6.5, M.trim, s * 2.48, 2.45, -1.75, { cast: false }); }

  // ================= THE FREE ROOM =================
  // a bookcase against the back wall, left of the curtain: filler books, and the six free guides face-out on the middle shelf
  // (in the shelf unit's own space; the unit stands against the left wall, facing into the room)
  const BC = { x: 0, z: 0, w: 1.5, h: 2.3, d: 0.36 };
  // (12-08 fixed view: the bookcase stands on the back wall, left of the curtain, square to the camera)
  const shelfA = new THREE.Group(); shelfA.position.set(-1.68, 0, -4.66); root.add(shelfA);
  shelfA.add(prop('shop-bookcase', { oak: M.oak, trim: M.oak }, BC.x, 0, BC.z));
  const SH = [0.108, 0.628, 1.168, 1.708, 2.228];   // the model's shelf tops, less the 2 cm the books are set down by
  { // filler books on the top and bottom shelves (instanced)
    const spine = kit.tex(ctx, 32, 256, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 14, W, 10); c.fillRect(0, H - 26, W, 10); c.fillStyle = 'rgba(255,236,190,0.95)'; c.fillRect(W / 2 - 3, 60, 6, 110); c.fillRect(4, 36, W - 8, 4); });   // bands and a gilt title line
    const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshStandardMaterial({ roughness: 0.7, map: spine }), n = 110, inst = new THREE.InstancedMesh(g, m, n), q = new THREE.Object3D();
    let k = 0;
    for (const sy of [SH[0], SH[2], SH[3]]) { let x = BC.x - BC.w / 2 + 0.07; while (x < BC.x + BC.w / 2 - 0.08 && k < n) { const w = 0.03 + rand() * 0.035, h = 0.3 + rand() * 0.16; q.position.set(x + w / 2, sy + 0.02 + h / 2, BC.z + 0.02); q.rotation.z = rand() < 0.08 ? 0.18 : 0; q.scale.set(w, h, 0.22 + rand() * 0.06); q.updateMatrix(); inst.setMatrixAt(k, q.matrix); inst.setColorAt(k, col(COVERS[Math.floor(rand() * COVERS.length)]).multiplyScalar(0.55)); k++; x += w + 0.004; } }
    inst.count = k; inst.castShadow = inst.receiveShadow = true; shelfA.add(inst);
  }
  // a guide: a book with a hard cover and pages, face-out, and its glow (a lit frame behind it) and its owned light
  const COVER = kit.tex(ctx, 1024, 512, (c, W, H) => {   // sixteen covers, 8 x 2 cells: each its own colour and design (no words: a title is two pale bars)
    for (let i = 0; i < 16; i++) { const x = (i % 8) * 128, y = Math.floor(i / 8) * 256, [r, g, b] = COVERS[i], d = k => `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`;
      c.fillStyle = d(1); c.fillRect(x, y, 128, 256); c.fillStyle = d(0.55); c.strokeStyle = 'rgba(255,248,232,0.9)'; c.lineWidth = 3;
      const k = i % 4;
      if (k === 0) { c.beginPath(); c.arc(x + 64, y + 150, 38, 0, 7); c.fill(); c.beginPath(); c.arc(x + 64, y + 150, 24, 0, 7); c.stroke(); }
      if (k === 1) { for (let j = -4; j < 8; j++) { c.beginPath(); c.moveTo(x + j * 22, y + 256); c.lineTo(x + j * 22 + 90, y + 110); c.lineWidth = 7; c.strokeStyle = d(0.7); c.stroke(); } }
      if (k === 2) { c.fillRect(x + 14, y + 100, 100, 100); c.fillStyle = 'rgba(255,248,232,0.85)'; c.fillRect(x + 40, y + 126, 48, 48); }
      if (k === 3) { c.strokeRect(x + 12, y + 12, 104, 232); c.beginPath(); c.moveTo(x + 64, y + 110); c.lineTo(x + 100, y + 190); c.lineTo(x + 28, y + 190); c.closePath(); c.fillStyle = d(0.6); c.fill(); }
      c.fillStyle = 'rgba(255,248,232,0.92)'; c.fillRect(x + 18, y + 28, 92, 12); c.fillRect(x + 18, y + 48, 60, 8); c.fillStyle = d(0.4); c.fillRect(x, y, 6, 256); }
  });
  const glowMat = c => new THREE.MeshBasicMaterial({ color: col(c), transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  function guideBook(id, c, w = 0.2, h = 0.27, { spine = false } = {}) {
    const g = new THREE.Group(), cover = kit.mat(ctx, { color: c, rough: 0.55 }), page = M.paper;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), [page, cover, page, page, cover, cover]); b.castShadow = b.receiveShadow = true; g.add(b);
    const cell = COVERS.indexOf(c), fg = new THREE.PlaneGeometry(w * 0.99, h * 0.99), uv = fg.attributes.uv, u0 = (cell % 8) / 8, v0 = Math.floor(cell / 8) === 0 ? 0.5 : 0;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / 8, v0 + uv.getY(i) / 2);   // this book's cell of the cover sheet
    const frontM = new THREE.MeshStandardMaterial({ map: COVER, roughness: 0.5, emissive: 0xffffff, emissiveMap: COVER, emissiveIntensity: 0 });
    const front = new THREE.Mesh(fg, frontM); front.position.z = 0.0181; g.add(front);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, h * 1.35), glowMat(c)); halo.position.z = -0.03; g.add(halo);
    let gk = 0, gOn = 0, bk = 0, bOn = 0;
    light(`g-${id}`, false, v => { gOn = v ? 1 : 0; });
    if (!spine) light(`b-${id}`, false, v => { bOn = v ? 1 : 0; });
    ups.push(dt => { gk = kit.ease(gk, gOn, dt, 4); bk = kit.ease(bk, bOn, dt, 4); halo.material.opacity = 0.75 * gk; cover.emissive = cover.emissive || new THREE.Color(); cover.emissive.copy(col(c)); cover.emissiveIntensity = 0.05 + 0.55 * gk + 0.25 * bk; frontM.emissiveIntensity = 0.04 + 0.5 * gk + 0.2 * bk; });
    return g;
  }
  FREE.forEach((id, k) => {
    const c = COVERS[k], x = BC.x - BC.w / 2 + 0.16 + k * 0.236, g = guideBook(id, c);
    g.position.set(x, SH[1] + 0.02 + 0.135, BC.z + 0.06); g.rotation.x = -0.12; shelfA.add(g);
    hitBox(g, 0.23, 0.42, 0.2);
    thing({ id, kind: 'guide', mesh: g, light: `g-${id}`, flash: c, spot: 'front' });
  });
  // the FREE sign over the bookcase
  const free = kit.neonModel(ctx, ctx.models['shop-neon-free'].clone(), { color: [255, 110, 150], word: 'FREE', power: 1.7 }); free.group.name = 'neon-free'; free.group.scale.setScalar(1.2); free.group.position.set(-1.68, 3.12, -4.82); root.add(free.group); ups.push((dt, t) => free.update(dt, t));
  // the counter right of the curtain: a bell (the newsletter) and a card on a little stand (start here)
  const CT = { x: 1.45, z: -2.9, w: 1.5, h: 1.0, d: 0.6 };   // right of the curtain, its front to you
  prop('shop-counter', { oak: M.oak, trim: M.trim }, CT.x, 0, CT.z, 0);
  { // a banker's lamp at the counter's near end: brass, a green glass shade lit from inside, a warm pool (the near object)
    const g = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 20), M.brass), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), M.brass);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f6a3a, roughness: 0.3, emissive: 0x3aa85c, emissiveIntensity: 0.7, side: THREE.DoubleSide }));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: col([255, 214, 160]).multiplyScalar(2), toneMapped: false }));
    base.position.y = 0.015; stem.position.y = 0.19; shade.position.y = 0.38; bulb.position.y = 0.33; g.add(base, stem, shade, bulb);
    const l = new THREE.PointLight(col([255, 206, 150]), 1.6, 3.2, 2); l.position.y = 0.3; g.add(l);
    g.position.set(CT.x + 0.55, CT.h, CT.z - 0.05); g.name = 'counter-lamp'; root.add(g);
  }
  { const g = prop('shop-bell', { base: M.trim, brass: M.brass }, CT.x + 0.05, CT.h, CT.z + 0.05); hitBox(g, 0.3, 0.3, 0.3, 0, 0.08, 0);
    thing({ id: 'news', kind: 'news', mesh: g, label: 'newsletter ›', at: [CT.x + 0.05, CT.h + 0.3, CT.z + 0.05], flash: [255, 230, 190], spot: 'front' }); }
  { const g = new THREE.Group(), card = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.006), M.paper), stand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.06), M.brass);
    card.position.y = 0.1; card.rotation.x = -0.25; stand.position.y = 0.04; card.castShadow = true; g.add(card, stand);
    for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(k === 1 ? 0.12 : 0.16, 0.012), kit.mat(ctx, { color: 0x6a5a4a })); l.position.set(0, 0.125 - k * 0.03, 0.0035); l.rotation.x = -0.25; g.add(l); }
    // a welcome stand on the floor in front of the counter: the card on a slanted oak board atop a brass post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), M.brass), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 16), M.brass), board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.03), M.oak);
    post.position.y = -0.55; foot.position.y = -1.0; board.position.set(0, 0.08, -0.02); board.rotation.x = -0.25; [post, foot, board].forEach(m => { m.castShadow = true; g.add(m); });
    g.scale.setScalar(1.5); g.children.filter(m => m === post || m === foot || m === board).forEach(m => { m.scale.set(1 / 1.5, 1 / 1.5, 1 / 1.5); m.position.multiplyScalar(1 / 1.5); });
    const SX = CT.x - 0.7, SZ = CT.z + 0.75; g.position.set(SX, 1.0, SZ); g.rotation.y = 0.2; root.add(g); hitBox(g, 0.5, 1.2, 0.4, 0, -0.45, 0);
    thing({ id: 'note', kind: 'note', mesh: g, label: 'start here ›', at: [SX + 0.35, 1.0, SZ], flash: [255, 230, 190], spot: 'front' }); }
  // the street door, left wall near the front: wood with a glass panel, the street's neon glowing through
  { const g = new THREE.Group(), DZ = -0.35;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 1.0), M.oak); door.position.y = 1.1; g.add(door);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshBasicMaterial({ color: col([255, 120, 170]).multiplyScalar(1.6), toneMapped: false })); pane.rotation.y = Math.PI / 2; pane.position.set(0.035, 1.45, 0); g.add(pane);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.brass); knob.position.set(0.07, 1.0, 0.38); g.add(knob);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.32, 1.14), M.trim); frame.position.set(-0.03, 1.16, 0); g.add(frame);
    g.position.set(-2.46, 0, DZ); root.add(g); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); hitBox(g, 0.4, 2.3, 1.2, 0.1, 1.15, 0);
    thing({ id: 'out', kind: 'out', mesh: g, label: '‹ street', at: [-0.62, 0.3, -0.75], flash: [255, 190, 120] }); }
  // the ladder up, in the right back corner, into a lit hatch: the lab's teal light comes down it
  { const g = new THREE.Group(), LX = -2.3, LZ = -4.0, H = FH;
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.045, H, 0.06), M.brass); r.position.set(0, H / 2, s * 0.22); g.add(r); }
    for (let k = 0; k < Math.floor((H - 0.3) / 0.3); k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8), M.brass); r.rotation.x = Math.PI / 2; r.position.set(0, 0.3 + k * 0.3, 0); g.add(r); }
    g.position.set(LX, 0, LZ); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(g); hitBox(g, 0.5, 3.0, 0.7, 0, 1.5, 0);   // on the left wall, up into a lit hatch
    const hatch = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: col([120, 255, 214]).multiplyScalar(2.2), toneMapped: false })); hatch.rotation.x = Math.PI / 2; hatch.position.set(LX, H - 0.001, LZ); root.add(hatch);
    const teal = new THREE.SpotLight(col([120, 255, 214]), 3, 5, 0.6, 0.6, 2); teal.position.set(LX, H - 0.05, LZ); teal.target.position.set(LX, 0, LZ); root.add(teal, teal.target);
    thing({ id: 'up', kind: 'up', mesh: g, label: '↑ the lab', at: [-1.95, 4.6, LZ], flash: [120, 255, 214] }); }
  // the free room's light: two pendant lamps (warm), one casting shadows, and a cool night fill from the door
  // the key light: a pierced brass lantern over the rug. Its light throws the piercing's lattice across the rug and the
  // boards, and it swings a little in the draught from the street door, so the pattern drifts (the room's hero motion)
  const cookie = kit.tex(ctx, 256, 256, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff';
    for (let j = 0; j < 11; j++) for (let i = -1; i < 11; i++) { const x = (i + 0.5 + (j % 2) * 0.5) * W / 11, y = (j + 0.5) * H / 11; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.closePath(); c.fill(); }
  }, { srgb: false });
  const pivot = new THREE.Group(); pivot.position.set(-1.2, 4.0, -1.9); pivot.name = 'lantern'; root.add(pivot);
  { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, FH - 4.0, 6), M.brass); rod.position.set(0, (FH - 4.0) / 2, 0); pivot.add(rod); }   // hung from the high ceiling
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.55, 6), M.trim); cord.position.y = -0.275; pivot.add(cord);
  const lanternM = new THREE.MeshStandardMaterial({ color: 0xb98a3a, metalness: 1, roughness: 0.4, emissive: 0xffc88a, emissiveMap: cookie, emissiveIntensity: 3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.32, 8), lanternM); body.position.y = -0.72; pivot.add(body);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 8), M.brass); cap.position.y = -0.5; pivot.add(cap);
  const key = new THREE.SpotLight(col([255, 210, 160]), 40, 9, 0.95, 0.55, 2); key.position.y = -0.74; key.map = cookie; pivot.add(key);
  key.target.position.set(0.15, -4.0, 0.3); pivot.add(key.target); kit.shadowCaster(ctx, key);
  { const a = kit.noise(17), b = kit.noise(23);   // a slow, uneven swing (never a pendulum's beat)
    kit.motion(ctx).ticks.push(t => { pivot.rotation.z = 0.32 * (a(t * 0.62) - 0.5); pivot.rotation.x = 0.24 * (b(t * 0.5) - 0.5); }); }
  root.add(new THREE.HemisphereLight(0xc8b0a0, 0x4a3020, 1.1));
  // ---- the city through the glass (kit.city, the shared one: dusk into blue hour, at penthouse height), and the
  // window's light: the cool fill and the pattern-maker, throwing the mullions across the floor (one caster a room)
  // (the landmark tower in the clerestory, its searchlights over the skyline)
  const city = kit.city(ctx, { facing: -Math.PI / 4, height: 15, time: 0.2, arc: 120, mid: { count: 26, near: 120, far: 300 }, club: { at: [-187, -293] } }); root.add(city.group);
  ups.push((dt, t) => city.update(dt, t));
  // the searchlight beams stay faint here (mentor 12-08: the brightest thing in the frame must be in the room, not the sky)
  { const mats = new Set(); city.group.getObjectByName('city-searchlights').traverse(o => { if (o.isMesh && o.material.blending === THREE.AdditiveBlending) mats.add(o.material); }); mats.forEach(m => m.color.multiplyScalar(0.12)); }
  for (const [z, tz, I] of [[-1.6, -1.8, 26], [-9.0, -9.2, 30]]) {
    const w = new THREE.SpotLight(col([150, 172, 255]), I, 16, 0.42, 0.35, 2); w.position.set(7, 3.9, z); w.target.position.set(-0.6, 0, tz);
    w.name = 'window-light'; root.add(w, w.target); kit.shadowCaster(ctx, w); }

  // ---- the red curtain, under the buzzing BACKROOM neon
  const red = kit.curtain(ctx, { width: 1.7, height: 2.55, material: M.red, folds: 10 }); red.group.position.set(0, 1.275, -5.02); red.group.name = 'curtain-red'; root.add(red.group);
  const back = kit.neonModel(ctx, ctx.models['shop-neon-backroom'].clone(), { color: [255, 64, 112], word: 'BACKROOM', buzz: reduced ? 0 : 0.06, power: 2.2, spill: 1.4 }); back.group.name = 'neon-backroom'; back.group.scale.setScalar(1.35); back.group.position.set(0, 2.92, -4.86); root.add(back.group); ups.push((dt, t) => back.update(dt, t));
  const redWay = new THREE.Group(); hitBox(redWay, 1.7, 2.5, 0.3, 0, 1.25, -5); root.add(redWay);
  thing({ id: 'backroom', kind: 'way', go: 'backroom', mesh: redWay, label: 'BACKROOM ›', at: [0.0, 1.25, -4.9], flash: [255, 64, 112], spot: 'front' });
  const redBack = new THREE.Group(); hitBox(redBack, 1.7, 2.5, 0.3, 0, 1.25, -5.25); root.add(redBack);
  thing({ id: 'front', kind: 'way', go: 'front', mesh: redBack, label: '‹ free', at: [-0.45, 0.6, -7.0], flash: [255, 220, 170], spot: 'backroom' });

  // ================= THE BACKROOM =================
  brN = root.children.length;
  // the ten upgrades in glass cases along both walls, each angled toward the door you came in by (so its cover faces you),
  // lit from inside and from a brass pendant overhead; a glint runs down each row of glass now and then (the hero)
  const CASES = PAID.map((id, k) => { const j = k % 5; return { id, j, side: k < 5 ? -1 : 1, z: j === 0 ? -8.1 : -9.3 - (j - 1) * 0.85, x: j === 0 ? 0.86 : 1.06, s: j === 0 ? 1.32 : 1.08, turn: j === 0 ? 0.9 : 0.62 }; });   // the nearest pair forward and big, the rest a row behind
  const caseGlass = new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0x0b0d12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });   // (the glass is a faint cool sheen and the glint, added: lit glass, diffuse or specular, times the exposure filled each case white)
  const caseBrass = kit.mat(ctx, { color: 0xc8a050, rough: 0.3, metal: 1, emissive: [255, 190, 110], power: 0.45 });   // the rails lit
  const caseWood = kit.mat(ctx, { color: 0x763c60, rough: 0.45 });
  for (const m of [caseGlass, caseBrass]) kit.glint(ctx, m, { dir: [0, 0.15, -1], from: 6.0, to: 12.6, width: 0.7, cross: 1.9, every: 3.1, power: m === caseGlass ? 0.5 : 2.2, seed: 31 });
  const shadeM = kit.mat(ctx, { color: 0x8a6430, rough: 0.45, metal: 1 });
  const edgeM = new THREE.LineBasicMaterial({ color: col([255, 226, 170]).multiplyScalar(0.55), toneMapped: false });
  const coneG = new THREE.ConeGeometry(0.4, 1.3, 24, 1, true);   // bright at the lamp, gone by the case: vertex colours (no texture)
  { const p = coneG.attributes.position, cc = []; for (let i = 0; i < p.count; i++) { const v = Math.pow((p.getY(i) + 0.65) / 1.3, 1.6); cc.push(v, v, v); } coneG.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); }
  const brFlick = [];
  CASES.forEach((cs, k) => {
    const c = COVERS[(k + 6) % COVERS.length], X = cs.side * cs.x, cb = kit.caseBox(ctx, { color: [255, 214, 150], model: ctx.models['shop-case'].clone(), wood: caseWood });   // the modelled vitrine (shop-case.ts)
    cb.group.traverse(o => { if (o.name === 'glass') o.material = caseGlass; if (o.name === 'frame') o.material = caseBrass; });
    cb.group.position.set(X, 0, cs.z); cb.group.rotation.y = -cs.side * (Math.PI / 2 - cs.turn); cb.group.scale.setScalar(cs.s); root.add(cb.group);
    { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.478, 0.497, 0.418)), edgeM); e.position.y = 0.95 + 0.2485; cb.group.add(e); }   // a bright edge line on the glass
    const book = guideBook(cs.id, c, 0.3, 0.4); book.position.set(0, 0.245, 0.02); book.rotation.x = -0.1; cb.inner.add(book);
    // its cover lit from inside the case: the cover sheet's cell, unlit, brighter once the guide is opened or owned
    const cell = COVERS.indexOf(c), fg = new THREE.PlaneGeometry(0.297, 0.396), uv = fg.attributes.uv, u0 = (cell % 8) / 8, v0 = Math.floor(cell / 8) === 0 ? 0.5 : 0;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / 8, v0 + uv.getY(i) / 2);
    const lit = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: COVER, color: 0xb0b0b0, toneMapped: false })); lit.position.z = 0.0185; book.add(lit);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.46), new THREE.MeshBasicMaterial({ color: col([255, 196, 130]).multiplyScalar(0.32), toneMapped: false })); back.position.set(0, 0.25, -0.17); back.name = 'case-glow'; cb.inner.add(back);
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.12), M.brass); easel.position.set(0, 0.01, 0); cb.inner.add(easel);
    // a brass pendant on a rod from the high ceiling, its glowing lens, a cone of warm light down to the case, 
    let lensM = null, coneM = null; if (cs.j >= 2) { const PY = 3.0, rod = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, BH - PY, 6), M.trim); rod.position.set(X, PY + (BH - PY) / 2, cs.z); root.add(rod);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.12, 20, 1, true), shadeM); shade.material.side = THREE.DoubleSide; shade.position.set(X, PY - 0.08, cs.z); root.add(shade);
    lensM = new THREE.MeshBasicMaterial({ color: col([255, 220, 170]).multiplyScalar(1.3), toneMapped: false }); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), lensM); lens.rotation.x = Math.PI / 2; lens.position.set(X, PY - 0.115, cs.z); root.add(lens);
    coneM = new THREE.MeshBasicMaterial({ color: col([255, 200, 140]).multiplyScalar(0.5), vertexColors: true, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const cone = new THREE.Mesh(coneG, coneM); cone.position.set(X, PY - 0.12 - 0.65, cs.z); root.add(cone); }
    hitBox(cb.group, 0.6, 1.6, 0.6, 0, 0.8, 0);
    const prev = lights[`g-${cs.id}`].set.bind(lights[`g-${cs.id}`]); let on = 0, gk = 0, tap = 0; lights[`g-${cs.id}`].set = function (v) { prev(v); cb.glow(v); on = v ? 1 : 0; tap = 1; };
    // the case's own lamp breathes (a filament, not a fluorescent: slow, shallow), each on its own seed; tapped, it flares
    const fl = kit.flicker({ seed: 40 + k, rate: 1.3, depth: 0.55, drop: 0.05, dropLen: 0.25, floor: 0.45 });
    brFlick.push(t => { const f = fl(t); if (lensM) { lensM.color.copy(col([255, 220, 170])).multiplyScalar(1.3 * f); coneM.opacity = 0.07 * f; } back.material.color.copy(col([255, 196, 130])).multiplyScalar((0.1 + 0.07 * f) * (1 + 0.8 * gk + 0.6 * tap)); });
    ups.push(dt => { cb.update(dt); gk = kit.ease(gk, on, dt, 4); tap = Math.max(0, tap - dt * 0.8); lit.material.color.setScalar(0.36 + 0.12 * gk + 0.1 * tap); });
    thing({ id: cs.id, kind: 'guide', mesh: cb.group, light: `g-${cs.id}`, flash: c, spot: 'backroom' });
  });
  if (!reduced) ups.push((dt, t) => { for (const f of brFlick) f(t); }); else for (const f of brFlick) f(3.0);
  // the lights that carry the room: warm spots down each row, the aubergine walls washed warm, and the cool city light
  // through the back glass (it throws the mullions down the runner toward you). The shop's two shadow slots are FREE's
  // while you stand there and the backroom's while you stand here (swapped as the camera crosses the red curtain)
  const brCast = [];
  for (const s of [-1, 1]) { const sp = new THREE.SpotLight(col([255, 196, 140]), 34, 13, 0.7, 0.6, 2); sp.position.set(s * 0.5, 3.6, -6.0); sp.target.position.set(s * CX, 0.9, -9.8); root.add(sp, sp.target); }
  for (const sd of [-1]) { const w = new THREE.SpotLight(col([255, 200, 150]), 60, 9, 1.1, 0.9, 2); w.position.set(sd * 0.4, 3.6, -9); w.target.position.set(sd * BW / 2, 1.8, -9); w.intensity = 16; root.add(w, w.target); }   // the panelled walls, washed warm
  { const k2 = new THREE.SpotLight(col([255, 214, 160]), 95, 12, 0.62, 0.4, 2); k2.position.set(0, 3.45, -12.7); k2.target.position.set(0, 0, -8.2); k2.name = 'chain-light'; root.add(k2, k2.target); brCast.push(k2); }   // above and just behind the chain: the posts, ropes and chain throw long shadows down the runner toward you
  root.traverse(o => { if (o.isLight && o.name === 'window-light' && o.position.z < -5) brCast.push(o); });   // and the right glass's: its mullions across the aisle (shared loop above)
  { // the shared city is thin dead ahead, so the backroom's back glass gets its own towers (the city's tower material: lit and
    // dark windows), hidden from the free room's clerestory with the rest of the backroom's tall shell
    const mid = city.group.getObjectByName('city-mid'), R = kit.seeded(77), n = 11, tb = new THREE.BoxGeometry(1, 1, 1); tb.translate(0, 0.5, 0);
    if (mid) { const ti = new THREE.InstancedMesh(tb, mid.material, n), q2 = new THREE.Object3D();
      for (let i = 0; i < n; i++) { const a = (-26 + 52 * (i + R() * 0.6) / n) * Math.PI / 180, D = 120 + R() * 150, h = 38 + 80 * Math.pow(R(), 1.2), w = 12 + R() * 16;
        q2.position.set(Math.sin(a) * D, -45, -5.3 - Math.cos(a) * D); q2.rotation.set(0, (R() - 0.5) * 0.6, 0); q2.scale.set(w, h, w); q2.updateMatrix(); ti.setMatrixAt(i, q2.matrix); }
      ti.name = 'backroom-towers'; ti.frustumCulled = false; root.add(ti); } }
  { // the backroom's own searchlights: three long beams from behind its towers, sweeping across the tall back glass (the
    // big mover in this view; the shared city's beams stand off to the side, out of this window)
    const bt = kit.tex(ctx, 32, 256, (c, W, H) => { for (let y = 0; y < H; y++) { const a = 0.15 + 0.85 * Math.pow(1 - y / H, 1.3); for (let x = 0; x < W; x++) { const e = 1 - Math.pow(Math.abs(x / (W - 1) - 0.5) * 2, 2); c.fillStyle = `rgba(255,255,255,${(a * e).toFixed(3)})`; c.fillRect(x, y, 1, 1); } } });
    const bm = new THREE.MeshBasicMaterial({ map: bt, color: col([200, 212, 255]).multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    const g = new THREE.ConeGeometry(16, 420, 18, 1, true); g.translate(0, -210, 0); g.rotateX(Math.PI);
    const sweeps = [[-130, 0.0, 0.83], [10, 2.2, 0.67], [140, 4.1, 0.95]].map(([x, ph, sp]) => {
      const pv = new THREE.Group(); pv.position.set(x, -40, -5.3 - 330); pv.add(new THREE.Mesh(g, bm)); pv.name = 'backroom-searchlight'; root.add(pv); return { pv, ph, sp }; });
    const sw = t => { for (const b of sweeps) b.pv.rotation.set(-0.12 + 0.08 * Math.sin(t * b.sp * 0.6 + b.ph), 0, 0.5 * Math.sin(t * b.sp + b.ph)); };
    sw(7.3); if (!reduced) ups.push((dt, t) => sw(t)); }
  brMark(brN);
  { // the probe: as the camera crosses the red curtain, the shop's two shadow slots move to the room you stand in, and the
    // backroom's tall shell (over the free room's clerestory sill) is hidden from the free room, which looks over it
    const tall = [], bb = new THREE.Box3(); root.updateMatrixWorld(true); root.children.forEach(o => { if (o.userData.br && bb.setFromObject(o).max.y > 3.5) tall.push(o); });
    const frCast = []; if (tier >= 1) root.traverse(o => { if (o.isLight && o.castShadow) frCast.push(o); });
    const n = Math.min(frCast.length, brCast.length); for (const l of brCast.slice(0, n)) { l.shadow.mapSize.set(tier >= 2 ? 2048 : 1024, tier >= 2 ? 2048 : 1024); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; }
    const beams = new Set(); city.group.getObjectByName('city-searchlights')?.traverse(o => { if (o.isMesh && o.material.blending === THREE.AdditiveBlending) beams.add(o.material); }); let lit = false;   // FREE keeps them faint (mentor 12-08); here they sweep the back glass
    let here = null; const swap = cam => { const b = cam.position.z < -5.1; if (b === here) return; here = b; for (const o of tall) o.visible = b; if (b !== lit) { lit = b; beams.forEach(m => m.color.multiplyScalar(b ? 5 : 0.2)); } frCast.slice(0, n).forEach(l => { l.castShadow = !b; }); brCast.slice(0, n).forEach(l => { l.castShadow = b; }); };
    const probe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); probe.frustumCulled = false; probe.name = 'shadow-swap';
    probe.onBeforeRender = (r, s, cam) => swap(cam); root.add(probe);
  }
  brN = root.children.length;
  // a velvet rope down each side of the runner on brass posts; each swag swings a little in the draught, on its own
  const posts = [-6.2, -8.1, -10.0, -11.9], RX = 0.56;
  for (const rx of [-RX, RX]) for (const z of posts) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 12), M.brass); p.position.set(rx, 0.475, z); add(p); const top = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), M.brass); top.position.set(rx, 0.97, z); add(top); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 20), M.brass); foot.position.set(rx, 0.015, z); add(foot); }
  for (const rx of [-RX, RX]) for (let k = 0; k < posts.length - 1; k++) {
    const zc = (posts[k] + posts[k + 1]) / 2, h = (posts[k] - posts[k + 1]) / 2, a = new THREE.Vector3(0, 0, h), b = new THREE.Vector3(0, 0, -h), m = new THREE.Vector3(0, -0.24, 0);
    const piv = new THREE.Group(); piv.position.set(rx, 0.93, zc); root.add(piv);
    const r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 24, 0.024, 8), M.rope); r.castShadow = true; piv.add(r);
    const nz = kit.noise(60 + k + (rx > 0 ? 10 : 0)); if (!reduced) ups.push((dt, t) => { piv.rotation.z = 0.5 * (nz(t * 0.45) - 0.5); });
  }
  // a gilt dado band and a picture rail along both walls; dust turning in the pendants' cones
  for (const s of [-1, 1]) { box(0.03, 0.05, 8, M.goldSoft, s * (BW / 2 - 0.03), 1.0, -9, { cast: false }); box(0.03, 0.04, 8, M.goldSoft, s * (BW / 2 - 0.03), 3.66, -9, { cast: false }); }
  const brDust = kit.particles(ctx, { count: 170, box: { x: [-1.6, 1.6], y: [0.4, 3.0], z: [-6.4, -12.2] }, drift: [0.02, 0.05, -0.02], wobble: 0.07, size: 0.022, color: [255, 214, 160], power: 0.55, seed: 13, name: 'backroom-dust' });
  root.add(brDust.points);
  brMark(brN);

  // ---- the black curtain behind the heavy gold chain, under THE DEN
  const blk = kit.curtain(ctx, { width: 1.6, height: 2.5, material: M.black, folds: 11 }); blk.group.position.set(0, 1.25, -13.02); blk.group.name = 'curtain-black'; root.add(blk.group);
  box(1.84, 0.16, 0.08, M.gold, 0, 2.5, -12.93, { cast: false });   // a gold valance over it
  const denSign = kit.neonModel(ctx, ctx.models['shop-neon-den'].clone(), { color: [255, 200, 90], word: 'THE DEN', buzz: reduced ? 0 : 0.2, power: 1.0, spill: 1.0 }); denSign.group.name = 'neon-den'; denSign.group.scale.setScalar(1.5); denSign.group.position.set(0, 2.88, -12.86); root.add(denSign.group);
  denSign.group.traverse(o => { if (o.isMesh && o.name === 'tube') kit.glint(ctx, o.material, { dir: [1, 0, 0], from: -1.3, to: 1.3, width: 0.3, cross: 1.2, every: 3.2, power: 2.5, seed: 12 }); });   // the letters light in sequence, left to right, every few seconds ups.push((dt, t) => denSign.update(dt, t));
  // two brass posts and the chain between them: heavy gold links on a sag; when the pass is held, it is unhooked and lies on the floor
  const PX = 0.95, PZ = -12.55, LINKS = 26;
  const chainGold = kit.gold(ctx, 0.2); kit.glint(ctx, chainGold, { dir: [1, 0.2, 0], from: -1.2, to: 1.2, width: 0.25, cross: 0.8, every: 2.7, power: 2.2, seed: 9 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 1.01, 14), chainGold); p.position.set(s * PX, 0.545, PZ); add(p); const top = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), chainGold); top.position.set(s * PX, 1.08, PZ); add(top); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 22), M.gold); foot.position.set(s * PX, 0.02, PZ); add(foot); }
  const linkG = new THREE.TorusGeometry(0.082, 0.032, 10, 18), links = new THREE.InstancedMesh(linkG, chainGold, LINKS); links.castShadow = true;
  const CY = 1.02, chainPiv = new THREE.Group(); chainPiv.position.set(0, CY, PZ); chainPiv.add(links); root.add(chainPiv);   // the chain hangs from the posts' tops and swings about that line (the hero's partner)
  const hung = [], lying = [], q = new THREE.Object3D();
  for (let k = 0; k < LINKS; k++) {
    const u = k / (LINKS - 1), x = -PX + 2 * PX * u, y = 1.02 - 0.34 * 4 * u * (1 - u);
    hung.push([x, y - CY, 0, k % 2 ? Math.PI / 2 : 0]);
    const a = u * 5.5, r = 0.12 + 0.18 * u; lying.push([PX + Math.cos(a) * r * 0.9 - 0.1, 0.012 + (k % 3) * 0.006 - CY, 0.25 + Math.sin(a) * r * 0.6, k % 2 ? Math.PI / 2 : 0]);   // a coil on the floor by the right post
  }
  let chainK = 0, chainTo = 0, chainSag = 1;
  const placeChain = k => {
    for (let i = 0; i < LINKS; i++) {
      const a = hung[i], b = lying[i], e = Math.min(1, Math.max(0, k * 1.4 - (1 - i / LINKS) * 0.4));
      q.position.set(a[0] + (b[0] - a[0]) * e, a[1] * chainSag + (b[1] - a[1] * chainSag) * e, a[2] + (b[2] - a[2]) * e);
      q.rotation.set(e * Math.PI / 2, a[3] + 0.4 * e, 0); q.updateMatrix(); links.setMatrixAt(i, q.matrix);
    }
    links.instanceMatrix.needsUpdate = true;
  };
  placeChain(0);
  { const nz = kit.noise(71); if (!reduced) ups.push((dt, t) => { const sw = nz(t * 0.55) - 0.5; chainPiv.rotation.x = (1 - chainK) * 1.0 * sw; chainSag = 1 + 0.55 * sw; }); }   // it swings and its sag lifts and drops (5-8 cm: 4-5 dots)
  const blackWay = new THREE.Group(); hitBox(blackWay, 1.7, 2.5, 0.6, 0, 1.25, -12.9); root.add(blackWay);
  const denWay = thing({ id: 'den', kind: 'way', go: 'den-door', mesh: blackWay, label: 'THE DEN ›', at: [0.7, 1.2, -12.85], flash: [255, 200, 90], spot: 'backroom' });
  light('chain', true, v => { if (v) chainTo = 0; });
  light('chain-down', false, v => { chainTo = v ? 1 : 0; if (v) denWay.to = { scene: 'den', spot: 'den' }; else delete denWay.to; });   // the chain unhooked: through the curtain into THE DEN (den.js), when it runs in 3D; else you still look in from the threshold
  box(1.8, 2.6, 0.05, M.lacquer, 0, 1.3, -13.35, { cast: false });   // behind the curtain: dark lacquer (THE DEN itself is its own scene, den.js)

  { const t = new THREE.Group(), wood = M.oak, paper = M.paper;   // the reading table, near you (owner 12-08 via mentor: one thing close)
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 28), wood), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.56, 10), wood), feet = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.03, 20), wood);
    top.position.y = 0.6; leg.position.y = 0.3; feet.position.y = 0.015; t.add(top, leg, feet);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.24), kit.mat(ctx, { color: 0x7a1e2a, rough: 0.6 })); cover.position.y = 0.626; t.add(cover);
    for (const sd of [-1, 1]) { const pg = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.012, 0.22), paper); pg.position.set(sd * 0.08, 0.637, 0); pg.rotation.z = sd * 0.06; t.add(pg); }
    const leaf = new THREE.Group(), lp = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.21), new THREE.MeshStandardMaterial({ color: 0xf2e6cc, roughness: 0.8, side: THREE.DoubleSide }));
    lp.rotation.x = -Math.PI / 2; lp.position.x = 0.075; leaf.add(lp); leaf.position.y = 0.645; t.add(leaf);
    const ln = kit.noise(41); kit.motion(ctx).ticks.push(tt => { leaf.rotation.z = 0.05 + 0.5 * Math.max(0, ln(tt * 0.6) - 0.45); });   // a page lifting in the draught
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 12), M.brass), ls = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), M.brass), lh = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.1, 16, 1, true), kit.mat(ctx, { color: 0x1f5a3a, rough: 0.4 }));
    const lg = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: col([255, 214, 160]).multiplyScalar(2.4), toneMapped: false }));
    lb.position.set(-0.2, 0.63, -0.1); ls.position.set(-0.2, 0.76, -0.1); lh.position.set(-0.2, 0.9, -0.1); lg.position.set(-0.2, 0.86, -0.1); t.add(lb, ls, lh, lg);
    const tl = new THREE.PointLight(col([255, 200, 140]), 1.6, 4.5, 2); tl.position.set(0.2, 2.2, 0.8); t.add(tl);   // the near floor's one warm fill
    t.traverse(o => { if (o.isMesh) o.castShadow = true; }); t.position.set(0.1, 0, 0.9); t.name = 'reading-table'; root.add(t); }
  { const c = new THREE.Group(), fur = kit.mat(ctx, { color: 0xd6803f, rough: 0.9 }), dark = kit.mat(ctx, { color: 0x5a2e16, rough: 0.9 });   // a ginger cat asleep in the lantern's pool
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), fur); body.scale.set(0.23, 0.1, 0.17); body.position.y = 0.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), fur); head.position.set(0.17, 0.09, 0.1); head.scale.set(1, 0.85, 1);
    for (const sd of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.05, 6), dark); ear.position.set(0.18 + sd * 0.025, 0.16, 0.1 + sd * 0.03); ear.rotation.z = -sd * 0.3; c.add(ear); }
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 20, Math.PI * 1.1), fur); tail.rotation.x = -Math.PI / 2; tail.rotation.z = 0.4; tail.position.y = 0.03;
    for (const x of [-0.12, -0.04, 0.04]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.26), dark); st.position.set(x, 0.195, 0); st.rotation.x = 0; c.add(st); }   // tabby stripes, so it never reads as a cushion
    c.add(body, head, tail); c.traverse(o => { if (o.isMesh) o.castShadow = true; });
    kit.motion(ctx).ticks.push(tt => { body.scale.y = 0.1 * (1 + 0.05 * Math.sin(tt * 1.7)); });   // breathing
    c.position.set(0.55, 0.006, -0.9); c.rotation.y = 0.6; c.name = 'cat'; root.add(c); }
  prop('shop-chair', { leather: kit.mat(ctx, { color: 0x6a3a22, rough: 0.5 }), feet: M.brass }, -1.05, 0, -2.0, 0.7);
  // dust motes turning in the warm light in front of the curtain (shed first when the phone is slow)
  const motes = kit.particles(ctx, { count: 200, box: { x: [-1.9, -0.4], y: [0.3, 2.7], z: [-2.7, -1.1] }, drift: [0.05, 0.09, -0.02], wobble: 0.12, size: 0.026, color: [255, 214, 160], power: 0.55, seed: 11, name: 'motes' });
  root.add(motes.points);

  // ---- where you stand, and the walks between
  const spots = {
    // 12-08 fixed views: square to one wall, as in the owner's reference (brief ww-3d-fixed-view)
    front: { pos: [0.3, 1.7, 3.3], look: [0.2, 2.35, -5], portrait: { vfov: 72, pitch: 0 }, landscape: { vfov: 52 } },   // the curtain wall: shelves left, counter right
    backroom: { pos: [0, 1.6, -5.3], look: [0, 1.6, -13], portrait: { vfov: 80, eye: 1.6, pitch: 6 }, landscape: { vfov: 52, pitch: 2 } },   // the DEN door, the cases in two rows   // you can turn round to the way back
    'den-door': { pos: [0, 1.6, -12.15], look: [-0.25, 1.3, -17], yaw: [-30, 30], pitch: [-25, 15] },
  };
  const paths = {
    'front>backroom': { via: 'red', pts: [[0, 1.6, -3.6], [0, 1.6, -5.0]] },
    'backroom>den-door': { via: 'black', stay: true, pts: [[0, 1.6, -9.5]] },
  };
  // each curtain stands a little parted: light in the gap (a lit panel just behind it, gone once it opens to walk
  // through) and a warm streak on the floor in front, the first thing the eye follows
  const streakTex = kit.tex(ctx, 64, 256, (c, W, H) => {   // bright at the gap (the top), fading toward you; brightest down the middle
    for (let y = 0; y < H; y += 2) { const a = Math.pow(1 - y / H, 1.5) * 0.11; c.fillStyle = `rgba(255,255,255,${a})`; for (let b = 1; b <= 9; b++) c.fillRect(W / 2 - b * W / 18, y, 2 * b * W / 18, 2); }
  });
  const wedgeTex = kit.tex(ctx, 64, 256, (c, W, H) => {   // a soft wedge: a few px wide at the top, a third of the width at the hem, a bright core
    for (let y = 0; y < H; y += 2) { const half = 3 + 18 * y / H; for (let b = 1; b <= 8; b++) { c.fillStyle = `rgba(255,255,255,${0.13 * (0.5 + 0.5 * y / H)})`; const w = half * b / 8; c.fillRect(W / 2 - w, y, 2 * w, 2); } }
  });
  const gap = (curtain, z, depth, len, color, min) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.4), new THREE.MeshBasicMaterial({ map: wedgeTex, color: col(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); panel.material.color.multiplyScalar(0.6); panel.position.set(0, 1.2, z - depth); root.add(panel);
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.7, len), new THREE.MeshBasicMaterial({ map: streakTex, color: col(color).multiplyScalar(0.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); streak.rotation.x = -Math.PI / 2; streak.position.set(0, 0.01, z + len / 2); root.add(streak);
    const open = t => { t = Math.max(min, t); curtain.open(t); panel.visible = streak.visible = t < 0.15; };
    open(0); return { open };
  };
  const passages = { red: gap(red, -5.02, 0.3, 3.0, [255, 196, 120], 0.16), black: gap(blk, -13.02, 0.3, 2.2, [255, 206, 130], 0.08) };
  let lit = 0;
  return {
    root, spots, start: 'front', paths, things, lights, passages, extraLights: 4,
    // one chip for a cluster (each guide stays tappable): the free guides on the shelf, the upgrades in their cases
    labels: [
      { id: 'free-guides', text: 'free guides ›', at: [-1.68, 1.45, -4.4], covers: FREE, enter: FREE[0] },
      { id: 'upgrades', text: 'upgrades ›', at: [0.7, 1.0, -7.6], covers: PAID, enter: PAID[0] },
    ],   // (three rooms in one place: each has its own lamps and neon)
    camera: { portrait: { vfov: 58, eye: 1.65, pitch: 0 }, far: 900 },   // a tall phone: the subject large; far enough for the city's sky (700 m)
    // one fixed exposure for the scene, set so gate (b) lands at 130-148 a dot (mentor-aa 12-08)
    grade: { exposure: 2.8 },
    // places still in 2D (12-08: BACKROOM's 3D is in review): the way in, or a door arriving there, opens the page's 2D world at it
    flat: ['backroom'],
    background: new THREE.Color(0x05040a),
    environmentIntensity: 1.2,
    environment: kit.envMap(ctx, { sky: [120, 96, 92], horizon: [220, 170, 120], floor: [90, 58, 36], spots: [[0.25, 0.3, 0.08, [255, 214, 160]], [0.6, 0.32, 0.07, [255, 214, 160]], [0.9, 0.45, 0.06, [255, 120, 170]], [0.45, 0.2, 0.05, [120, 255, 214]]] }),   // the lamps, the street door's neon, the hatch
    update(dt, t) {
      for (const u of ups) u(dt, t);
      chainK = kit.ease(chainK, chainTo, dt, reduced ? 1e3 : 2.2); placeChain(chainK);
      lit = Object.entries(lights).filter(([k, l]) => k.startsWith('g-') && l.on).length;
    },
    status: () => `lit ${lit}/${FREE.length + PAID.length} · motes ${motes.live}`,
    dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } }); },
  };
}
