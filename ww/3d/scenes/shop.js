// shop.js: the guide shop in real 3D (brief 2026-12-07-ww-3d, scene a). Three rooms in a line along -z:
//   the FREE room (z 1.5 .. -5)   six free guides face-out on a bookcase under a FREE neon, the counter (the bell = the
//                                  newsletter, the card = start here), the street door, the ladder up to the lab
//   the BACKROOM (z -5 .. -13)     through a deep red velvet curtain under a buzzing BACKROOM neon: the ten upgrades,
//                                  each in a glass case under its own warm spotlight, a velvet rope down the middle
//   THE DEN (z -13 .. -19.5)       through a black velvet curtain behind a heavy gold chain, under THE DEN: black and
//                                  gold, a vault door, the all-access pass on a plinth in a spotlight. The chain drops
//                                  once the pass is bought on this device; until then you look in from the threshold.
// Ids are the 2D shop's (ww/portal/scenes/shop.js): <guide> (kind guide), bundle, news, note, up, out; lights g-<guide>
// (glows: opened or owned), b-<guide> (owned), chain, chain-down.
export const meta = { id: 'shop', name: 'free.street' };
// the modelled props: raea Manifold solids (ww/3d/models/src/shop-*.ts), loaded by the engine before build()
// what a silent miss would hurt (test_3d checks each is built, attached and visible)
export const inventory = ['curtain-red', 'curtain-black', 'neon-free', 'neon-backroom', 'neon-den', 'shop-vault', 'shop-plinth', 'shop-sconce', 'shop-bookcase', 'shop-counter', 'lantern', 'counter-lamp', 'pass', 'den-spot', 'vault-light', 'sunburst'];
export const models = ['shop-bookcase', 'shop-counter', 'shop-bell', 'shop-vault', 'shop-chair', 'shop-plinth', 'shop-neon-free', 'shop-neon-backroom', 'shop-neon-den', 'shop-case', 'shop-sconce'];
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
    plaster: kit.mat(ctx, { color: 0xa47c64, rough: 0.92 }),
    floor: kit.mat(ctx, { color: 0xb4b4b4, rough: 0.55, map: kit.tex(ctx, 512, 512, (c, W, H) => {   // oak boards: six to a tile, each its own tone, seams and grain
      const r = ctx.rand(21);
      for (let i = 0; i < 6; i++) { const x = i * W / 6, t = 0.8 + r() * 0.35; c.fillStyle = `rgb(${126 * t | 0},${74 * t | 0},${40 * t | 0})`; c.fillRect(x, 0, W / 6, H);
        c.strokeStyle = 'rgba(40,20,8,0.25)'; c.lineWidth = 1; for (let k = 0; k < 9; k++) { const gx = x + 6 + r() * (W / 6 - 12); c.beginPath(); for (let y = 0; y <= H; y += 16) c.lineTo(gx + Math.sin(y / 37 + k) * 3, y); c.stroke(); }
        c.fillStyle = 'rgba(20,10,4,0.85)'; c.fillRect(x, 0, 2, H); const cut = r() * H; c.fillRect(x, cut, W / 6, 2); }
    }, { repeat: [3, 5] }) }),
    oak: kit.wood(ctx, [92, 56, 32], { rough: 0.55 }),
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
    trim: kit.mat(ctx, { color: 0x3a2618, rough: 0.6 }), paper: kit.mat(ctx, { color: 0xf3ead8, rough: 0.9 }),
  };
  M.floor.map.wrapS = M.floor.map.wrapT = THREE.RepeatWrapping; M.floor.map.repeat.set(2, 4);
  const folds = kit.tex(ctx, 256, 4, (c, W, H) => { for (let x = 0; x < W; x++) { const v = 0.5 + 0.5 * Math.cos(x / W * Math.PI * 2); c.fillStyle = `rgb(${155 + 100 * v | 0},${155 + 100 * v | 0},${155 + 100 * v | 0})`; c.fillRect(x, 0, 1, H); } }, { repeat: [5, 1] });
  // the rooms alive: both curtains breathe (hung from the top), a glint now and then runs across the gold
  kit.sway(ctx, M.red, { amp: 0.06, speed: 0.55, wave: 2.4, seed: 3 }); kit.sway(ctx, M.black, { amp: 0.05, speed: 0.47, wave: 2.1, seed: 7 });
  kit.glint(ctx, M.gold, { dir: [1, 0.35, 0], from: -3, to: 3, width: 0.3, cross: 1.1, every: 7, seed: 5 });
  M.red.map = folds; M.black.map = folds;   // five folds a half, shaded light to dark
  const rug = kit.tex(ctx, 512, 512, (c, W, H) => {   // a patterned rug like the reference's: cream field, blue border, a lattice
    c.fillStyle = '#e2d4b8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#33528a'; c.lineWidth = 12;
    for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(k * 86, 0); c.lineTo(k * 86 + H, H); c.stroke(); c.beginPath(); c.moveTo(k * 86 + H, 0); c.lineTo(k * 86, H); c.stroke(); }
    c.lineWidth = 34; c.strokeStyle = '#2a3f6e'; c.strokeRect(17, 17, W - 34, H - 34); c.lineWidth = 6; c.strokeStyle = '#c8a050'; c.strokeRect(44, 44, W - 88, H - 88);
  });

  // ---- the shell: three rooms in a line, each a floor, a ceiling, walls; doorways in the walls between them
  function room({ z0, z1, w, h, floor, wall, ceil }) {
    const d = z0 - z1, zc = (z0 + z1) / 2;
    box(w, 0.1, d, floor, 0, -0.05, zc, { cast: false });
    box(w, 0.1, d, ceil, 0, h + 0.05, zc, { cast: false });
    box(0.1, h, d, wall, -w / 2 - 0.05, h / 2, zc, { cast: false }); box(0.1, h, d, wall, w / 2 + 0.05, h / 2, zc, { cast: false });
  }
  function doorWall(z, w, h, dw, dh, mat, face) {   // a wall across the line with a doorway in the middle (face: its own material on each side)
    const side = (w - dw) / 2;
    for (const s of [-1, 1]) box(side, h, 0.24, mat, s * (dw / 2 + side / 2), h / 2, z, { cast: false });
    box(dw, h - dh, 0.24, mat, 0, dh + (h - dh) / 2, z, { cast: false });
    if (face) for (const s of [-1, 1]) { box(0.08, dh, 0.3, face, s * (dw / 2 + 0.04), dh / 2, z); } if (face) box(dw + 0.16, 0.1, 0.3, face, 0, dh + 0.05, z);   // the doorway's frame
  }
  room({ z0: 1.5, z1: -5, w: 5, h: 3.2, floor: M.floor, wall: M.plaster, ceil: M.plaster });
  room({ z0: -5, z1: -13, w: 6, h: 3.4, floor: kit.mat(ctx, { color: 0x7e4a56, rough: 0.3 }), wall: M.plum, ceil: M.plumDark });
  { const run = kit.tex(ctx, 128, 512, (c, W, H) => { c.fillStyle = '#6e1424'; c.fillRect(0, 0, W, H); c.fillStyle = '#7a5a30'; c.fillRect(8, 0, 6, H); c.fillRect(W - 14, 0, 6, H); c.fillStyle = '#5a0f1c'; for (let y = 20; y < H; y += 40) { c.beginPath(); c.moveTo(W / 2, y); c.lineTo(W / 2 + 18, y + 18); c.lineTo(W / 2, y + 36); c.lineTo(W / 2 - 18, y + 18); c.fill(); } }, { repeat: [1, 4] });
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 7.6), kit.mat(ctx, { map: run, color: 0xa8a8a8, rough: 0.95 })); runner.rotation.x = -Math.PI / 2; runner.position.set(0, 0.006, -9); add(runner, { cast: false }); }   // a red runner down the aisle
  room({ z0: -13, z1: -19.5, w: 5.2, h: 3.2, floor: M.marble, wall: M.lacquer, ceil: M.lacquer });
  box(5, 3.2, 0.1, M.plaster, 0, 1.6, 1.55, { cast: false });       // behind you, the shop's front wall
  doorWall(-5, 6, 3.4, 1.7, 2.55, M.plaster, M.gold);
  doorWall(-13, 6, 3.4, 1.6, 2.5, M.plum, M.gold);
  box(5.2, 3.2, 0.1, M.lacquer, 0, 1.6, -19.55, { cast: false });    // the den's back wall
  box(5.2, 0.035, 0.012, M.goldLine, 0, 0.2, -19.495, { cast: false });   // a gold line at the skirting
  const beam = kit.tex(ctx, 128, 32, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); for (let x = 0; x < W; x++) { const u = x / (W - 1), v = Math.pow(1 - u, 1.3), h = H / 2 * (1 - 0.75 * u); c.fillStyle = `rgb(${255 * v | 0},${255 * v | 0},${255 * v | 0})`; c.fillRect(x, H / 2 - h, 1, 2 * h); } });
  const beamM = new THREE.MeshBasicMaterial({ map: beam, color: col([255, 200, 110]).multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let k = 0; k < 7; k++) { const a = (54 + k * 12) * Math.PI / 180, r = 1.38; const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.13), beamM);   // an art-deco sunburst over the vault
    ray.position.set(Math.cos(a) * r, 1.55 + Math.sin(a) * r, -19.492); ray.rotation.z = a; ray.name = 'sunburst'; add(ray, { cast: false }); }
  const rugM = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.8), kit.mat(ctx, { map: rug, color: 0xd8ccb8, rough: 0.95 })); rugM.rotation.x = -Math.PI / 2; rugM.position.set(-0.4, 0.005, -2.6); add(rugM, { cast: false });
  // oak panelling to dado height on the side walls of the free room
  for (const s of [-1, 1]) { box(0.03, 0.95, 6.4, M.oak, s * 2.485, 0.475, -1.75, { cast: false }); box(0.05, 0.04, 6.4, M.trim, s * 2.475, 0.97, -1.75, { cast: false }); for (let z = 1.0; z > -4.6; z -= 0.8) box(0.04, 0.7, 0.03, M.trim, s * 2.47, 0.48, z, { cast: false }); }
  // skirting and a picture rail in the free room
  for (const s of [-1, 1]) { box(0.04, 0.14, 6.5, M.trim, s * 2.48, 0.07, -1.75, { cast: false }); box(0.03, 0.04, 6.5, M.trim, s * 2.48, 2.45, -1.75, { cast: false }); }

  // ================= THE FREE ROOM =================
  // a bookcase against the back wall, left of the curtain: filler books, and the six free guides face-out on the middle shelf
  // (in the shelf unit's own space; the unit stands against the left wall, facing into the room)
  const BC = { x: 0, z: 0, w: 1.5, h: 2.3, d: 0.36 };
  const shelfA = new THREE.Group(); shelfA.position.set(-2.3, 0, -2.4); shelfA.rotation.y = Math.PI / 2; root.add(shelfA);
  shelfA.add(prop('shop-bookcase', { oak: M.oak, trim: M.oak }, BC.x, 0, BC.z));
  const SH = [0.108, 0.628, 1.168, 1.708, 2.228];   // the model's shelf tops, less the 2 cm the books are set down by
  { // filler books on the top and bottom shelves (instanced)
    const spine = kit.tex(ctx, 32, 256, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 14, W, 10); c.fillRect(0, H - 26, W, 10); c.fillStyle = 'rgba(255,236,190,0.95)'; c.fillRect(W / 2 - 3, 60, 6, 110); c.fillRect(4, 36, W - 8, 4); });   // bands and a gilt title line
    const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshStandardMaterial({ roughness: 0.7, map: spine }), n = 110, inst = new THREE.InstancedMesh(g, m, n), q = new THREE.Object3D();
    let k = 0;
    for (const sy of [SH[0], SH[2], SH[3]]) { let x = BC.x - BC.w / 2 + 0.07; while (x < BC.x + BC.w / 2 - 0.08 && k < n) { const w = 0.03 + rand() * 0.035, h = 0.3 + rand() * 0.16; q.position.set(x + w / 2, sy + 0.02 + h / 2, BC.z + 0.02); q.rotation.z = rand() < 0.08 ? 0.18 : 0; q.scale.set(w, h, 0.22 + rand() * 0.06); q.updateMatrix(); inst.setMatrixAt(k, q.matrix); inst.setColorAt(k, col(COVERS[Math.floor(rand() * COVERS.length)]).multiplyScalar(0.55)); k++; x += w + 0.004; } }
    inst.count = k; inst.castShadow = inst.receiveShadow = true; shelfA.add(inst);
    const shelfB = new THREE.Group(); shelfB.add(prop('shop-bookcase', { oak: M.oak, trim: M.oak }, 0, 0, 0), inst.clone());   // its twin further down the wall
    shelfB.position.set(-2.3, 0, -3.95); shelfB.rotation.y = Math.PI / 2; root.add(shelfB);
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
  const free = kit.neonModel(ctx, ctx.models['shop-neon-free'].clone(), { color: [255, 110, 150], word: 'FREE', power: 1.2 }); free.group.name = 'neon-free'; free.group.scale.setScalar(1.2); free.group.position.set(-2.47, 2.74, -2.4); free.group.rotation.y = Math.PI / 2; root.add(free.group); ups.push((dt, t) => free.update(dt, t));
  // the counter right of the curtain: a bell (the newsletter) and a card on a little stand (start here)
  const CT = { x: 2.05, z: -0.95, w: 1.5, h: 1.0, d: 0.6 };   // along the right wall, its front to the room
  prop('shop-counter', { oak: M.oak, trim: M.trim }, CT.x, 0, CT.z, -Math.PI / 2);
  { // a banker's lamp at the counter's near end: brass, a green glass shade lit from inside, a warm pool (the near object)
    const g = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 20), M.brass), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), M.brass);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f6a3a, roughness: 0.3, emissive: 0x3aa85c, emissiveIntensity: 0.7, side: THREE.DoubleSide }));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: col([255, 214, 160]).multiplyScalar(2), toneMapped: false }));
    base.position.y = 0.015; stem.position.y = 0.19; shade.position.y = 0.38; bulb.position.y = 0.33; g.add(base, stem, shade, bulb);
    const l = new THREE.PointLight(col([255, 206, 150]), 1.6, 3.2, 2); l.position.y = 0.3; g.add(l);
    g.position.set(CT.x - 0.05, CT.h, CT.z + 0.55); g.name = 'counter-lamp'; root.add(g);
  }
  { const g = prop('shop-bell', { base: M.trim, brass: M.brass }, CT.x - 0.05, CT.h, CT.z - 0.35); hitBox(g, 0.3, 0.3, 0.3, 0, 0.08, 0);
    thing({ id: 'news', kind: 'news', mesh: g, flash: [255, 230, 190], spot: 'front' }); }
  { const g = new THREE.Group(), card = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.006), M.paper), stand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.06), M.brass);
    card.position.y = 0.1; card.rotation.x = -0.25; stand.position.y = 0.04; card.castShadow = true; g.add(card, stand);
    for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(k === 1 ? 0.12 : 0.16, 0.012), kit.mat(ctx, { color: 0x6a5a4a })); l.position.set(0, 0.125 - k * 0.03, 0.0035); l.rotation.x = -0.25; g.add(l); }
    g.position.set(CT.x - 0.1, CT.h + 0.05, CT.z + 0.2); g.rotation.y = 0.5; root.add(g); hitBox(g, 0.32, 0.3, 0.25, 0, 0.1, 0);
    thing({ id: 'note', kind: 'note', mesh: g, label: 'start here', at: [CT.x - 0.1, CT.h + 0.38, CT.z + 0.2], flash: [255, 230, 190], spot: 'front' }); }
  // the street door, left wall near the front: wood with a glass panel, the street's neon glowing through
  { const g = new THREE.Group(), DZ = -0.35;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 1.0), M.oak); door.position.y = 1.1; g.add(door);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshBasicMaterial({ color: col([255, 120, 170]).multiplyScalar(1.6), toneMapped: false })); pane.rotation.y = Math.PI / 2; pane.position.set(0.035, 1.45, 0); g.add(pane);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.brass); knob.position.set(0.07, 1.0, 0.38); g.add(knob);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.32, 1.14), M.trim); frame.position.set(-0.03, 1.16, 0); g.add(frame);
    g.position.set(-2.46, 0, DZ); root.add(g); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); hitBox(g, 0.4, 2.3, 1.2, 0.1, 1.15, 0);
    const spill = new THREE.PointLight(col([255, 120, 170]), 0.7, 3.2, 2); spill.position.set(-2.1, 1.5, DZ); root.add(spill);
    thing({ id: 'out', kind: 'out', mesh: g, label: 'street', at: [-2.3, 2.45, DZ], flash: [255, 190, 120] }); }
  // the ladder up, in the right back corner, into a lit hatch: the lab's teal light comes down it
  { const g = new THREE.Group(), LX = 2.25, LZ = -2.2, H = 3.2;
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.045, H, 0.06), M.brass); r.position.set(0, H / 2, s * 0.22); g.add(r); }
    for (let k = 0; k < 10; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8), M.brass); r.rotation.x = Math.PI / 2; r.position.set(0, 0.3 + k * 0.3, 0); g.add(r); }
    g.position.set(LX, 0, LZ); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(g); hitBox(g, 0.5, 3.0, 0.7, 0, 1.5, 0);
    const hatch = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: col([120, 255, 214]).multiplyScalar(2.2), toneMapped: false })); hatch.rotation.x = Math.PI / 2; hatch.position.set(LX, H - 0.001, LZ); root.add(hatch);
    const teal = new THREE.SpotLight(col([120, 255, 214]), 3, 5, 0.6, 0.6, 2); teal.position.set(LX, H - 0.05, LZ); teal.target.position.set(LX, 0, LZ); root.add(teal, teal.target);
    thing({ id: 'up', kind: 'up', mesh: g, label: '↑ the lab', at: [LX, 2.7, LZ], flash: [120, 255, 214] }); }
  // the free room's light: two pendant lamps (warm), one casting shadows, and a cool night fill from the door
  // the key light: a pierced brass lantern over the rug. Its light throws the piercing's lattice across the rug and the
  // boards, and it swings a little in the draught from the street door, so the pattern drifts (the room's hero motion)
  const cookie = kit.tex(ctx, 256, 256, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff';
    for (let j = 0; j < 11; j++) for (let i = -1; i < 11; i++) { const x = (i + 0.5 + (j % 2) * 0.5) * W / 11, y = (j + 0.5) * H / 11; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.closePath(); c.fill(); }
  }, { srgb: false });
  const pivot = new THREE.Group(); pivot.position.set(-0.45, 3.2, -2.5); pivot.name = 'lantern'; root.add(pivot);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.55, 6), M.trim); cord.position.y = -0.275; pivot.add(cord);
  const lanternM = new THREE.MeshStandardMaterial({ color: 0xb98a3a, metalness: 1, roughness: 0.4, emissive: 0xffc88a, emissiveMap: cookie, emissiveIntensity: 3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.32, 8), lanternM); body.position.y = -0.72; pivot.add(body);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 8), M.brass); cap.position.y = -0.5; pivot.add(cap);
  const key = new THREE.SpotLight(col([255, 210, 160]), 46, 9, 0.95, 0.3, 2); key.position.y = -0.74; key.map = cookie; pivot.add(key);
  key.target.position.set(0.15, -3.2, 0.3); pivot.add(key.target); kit.shadowCaster(ctx, key);
  { const a = kit.noise(17), b = kit.noise(23);   // a slow, uneven swing (never a pendulum's beat)
    kit.motion(ctx).ticks.push(t => { pivot.rotation.z = 0.16 * (a(t * 0.33) - 0.5); pivot.rotation.x = 0.12 * (b(t * 0.27) - 0.5); }); }
  root.add(new THREE.HemisphereLight(0xc8b0a0, 0x4a3020, 0.8));

  // ---- the red curtain, under the buzzing BACKROOM neon
  const red = kit.curtain(ctx, { width: 1.7, height: 2.55, material: M.red, folds: 10 }); red.group.position.set(0, 1.275, -5.02); red.group.name = 'curtain-red'; root.add(red.group);
  const back = kit.neonModel(ctx, ctx.models['shop-neon-backroom'].clone(), { color: [255, 64, 112], word: 'BACKROOM', buzz: reduced ? 0 : 0.06, power: 1.2, spill: 1.4 }); back.group.name = 'neon-backroom'; back.group.scale.setScalar(1.35); back.group.position.set(0, 2.92, -4.86); root.add(back.group); ups.push((dt, t) => back.update(dt, t));
  const redWay = new THREE.Group(); hitBox(redWay, 1.7, 2.5, 0.3, 0, 1.25, -5); root.add(redWay);
  thing({ id: 'backroom', kind: 'way', go: 'backroom', mesh: redWay, label: 'BACKROOM ›', at: [0.45, 1.0, -4.9], flash: [255, 64, 112] });
  const redBack = new THREE.Group(); hitBox(redBack, 1.7, 2.5, 0.3, 0, 1.25, -5.25); root.add(redBack);
  thing({ id: 'front', kind: 'way', go: 'front', mesh: redBack, label: '‹ free', at: [0, 2.62, -5.3], flash: [255, 220, 170] });

  // ================= THE BACKROOM =================
  // the ten upgrades in glass cases along both walls, each lit by a warm cone from above
  const CASES = PAID.map((id, k) => ({ id, side: k < 5 ? -1 : 1, z: -6.4 - (k % 5) * 1.35 }));
  const fade = kit.tex(ctx, 8, 128, (c, W, H) => { for (let y = 0; y < H; y++) { const a = Math.pow(1 - y / H, 2.2); c.fillStyle = `rgb(${a * 255},${a * 255},${a * 255})`; c.fillRect(0, y, W, 1); } }, { srgb: false });   // bright at the lamp, gone by the floor
  const coneMat = new THREE.MeshBasicMaterial({ color: col([255, 200, 140]).multiplyScalar(0.5), alphaMap: fade, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const poolTex = kit.tex(ctx, 128, 128, (c, W, H) => { const g = c.createRadialGradient ? c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2) : null; if (g) { g.addColorStop(0, 'rgba(255,220,170,1)'); g.addColorStop(1, 'rgba(255,220,170,0)'); c.fillStyle = g; } c.fillRect(0, 0, W, H); });
  CASES.forEach((cs, k) => {
    const c = COVERS[(k + 6) % COVERS.length], X = cs.side * 2.25, cb = kit.caseBox(ctx, { color: [255, 214, 150], model: ctx.models['shop-case'].clone(), wood: M.plumDark });   // the modelled vitrine (shop-case.ts)
    cb.group.position.set(X, 0, cs.z); cb.group.rotation.y = -cs.side * Math.PI / 2; root.add(cb.group);
    const book = guideBook(cs.id, c, 0.26, 0.36); book.position.set(0, 0.22, 0.02); book.rotation.x = -0.18; cb.inner.add(book);
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.12), M.brass); easel.position.set(0, 0.01, 0); cb.inner.add(easel);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.12, 16), M.gold); lamp.position.set(X, 3.32, cs.z); root.add(lamp);
    const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: col([255, 220, 170]).multiplyScalar(3), toneMapped: false })); glowDisc.rotation.x = Math.PI / 2; glowDisc.position.set(X, 3.255, cs.z); root.add(glowDisc);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: poolTex, color: col([255, 190, 120]).multiplyScalar(0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.set(X - cs.side * 0.2, 0.006, cs.z); root.add(pool);
    hitBox(cb.group, 0.6, 1.6, 0.6, 0, 0.8, 0);
    const prev = lights[`g-${cs.id}`].set.bind(lights[`g-${cs.id}`]); lights[`g-${cs.id}`].set = function (v) { prev(v); cb.glow(v); };
    ups.push(dt => cb.update(dt));
    thing({ id: cs.id, kind: 'guide', mesh: cb.group, light: `g-${cs.id}`, flash: c, spot: 'backroom' });
  });
  // the two lights that carry the room: warm spots down each row (one casts shadows), and the curtain's red spill
  for (const s of [-1, 1]) { const sp = new THREE.SpotLight(col([255, 196, 140]), 40, 12, 0.75, 0.6, 2); sp.position.set(s * 0.6, 3.3, -6.2); sp.target.position.set(s * 2.2, 0.9, -9.6); root.add(sp, sp.target); if (s > 0) kit.shadowCaster(ctx, sp); }
  for (const sd of [-1, 1]) { const w = new THREE.SpotLight(col([255, 200, 150]), 45, 9, 1.1, 0.9, 2); w.position.set(sd * 0.4, 3.3, -9); w.target.position.set(sd * 3, 1.4, -9); root.add(w, w.target); }   // the damask walls, washed warm
  // a velvet rope down the middle on brass posts
  const posts = [-6.0, -7.9, -9.8, -11.7];
  for (const rx of [-1.6, 1.6]) for (const z of posts) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 12), M.brass); p.position.set(rx, 0.475, z); add(p); const top = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), M.brass); top.position.set(rx, 0.97, z); add(top); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 20), M.brass); foot.position.set(rx, 0.015, z); add(foot); }
  for (const rx of [-1.6, 1.6]) for (let k = 0; k < posts.length - 1; k++) { const a = new THREE.Vector3(rx, 0.93, posts[k]), b = new THREE.Vector3(rx, 0.93, posts[k + 1]), m = a.clone().lerp(b, 0.5); m.y -= 0.22; const cv = new THREE.QuadraticBezierCurve3(a, m, b); add(new THREE.Mesh(new THREE.TubeGeometry(cv, 24, 0.022, 8), M.rope)); }
  // a damask band along the walls at dado height, gold
  for (const s of [-1, 1]) box(0.03, 0.05, 8, M.goldSoft, s * 2.97, 1.0, -9, { cast: false });

  // ---- the black curtain behind the heavy gold chain, under THE DEN
  const blk = kit.curtain(ctx, { width: 1.6, height: 2.5, material: M.black, folds: 11 }); blk.group.position.set(0, 1.25, -13.02); blk.group.name = 'curtain-black'; root.add(blk.group);
  box(1.84, 0.16, 0.08, M.gold, 0, 2.5, -12.93, { cast: false });   // a gold valance over it
  const denSign = kit.neonModel(ctx, ctx.models['shop-neon-den'].clone(), { color: [255, 200, 90], word: 'THE DEN', buzz: reduced ? 0 : 0.025, power: 1.0, spill: 1.0 }); denSign.group.name = 'neon-den'; denSign.group.scale.setScalar(1.5); denSign.group.position.set(0, 2.88, -12.86); root.add(denSign.group); ups.push((dt, t) => denSign.update(dt, t));
  // two brass posts and the chain between them: heavy gold links on a sag; when the pass is held, it is unhooked and lies on the floor
  const PX = 0.95, PZ = -12.55, LINKS = 34;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 1.01, 14), M.gold); p.position.set(s * PX, 0.545, PZ); add(p); const top = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), M.gold); top.position.set(s * PX, 1.08, PZ); add(top); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 22), M.gold); foot.position.set(s * PX, 0.02, PZ); add(foot); }
  const linkG = new THREE.TorusGeometry(0.052, 0.021, 10, 18), links = new THREE.InstancedMesh(linkG, M.gold, LINKS); links.castShadow = true; root.add(links);
  const hung = [], lying = [], q = new THREE.Object3D();
  for (let k = 0; k < LINKS; k++) {
    const u = k / (LINKS - 1), x = -PX + 2 * PX * u, y = 1.02 - 0.38 * 4 * u * (1 - u);
    hung.push([x, y, PZ, k % 2 ? Math.PI / 2 : 0]);
    const a = u * 5.5, r = 0.12 + 0.18 * u; lying.push([PX + Math.cos(a) * r * 0.9 - 0.1, 0.012 + (k % 3) * 0.006, PZ + 0.25 + Math.sin(a) * r * 0.6, k % 2 ? Math.PI / 2 : 0]);   // a coil on the floor by the right post
  }
  let chainK = 0, chainTo = 0;
  const placeChain = k => {
    for (let i = 0; i < LINKS; i++) {
      const a = hung[i], b = lying[i], e = Math.min(1, Math.max(0, k * 1.4 - (1 - i / LINKS) * 0.4));
      q.position.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
      q.rotation.set(e * Math.PI / 2, a[3] + 0.4 * e, 0); q.updateMatrix(); links.setMatrixAt(i, q.matrix);
    }
    links.instanceMatrix.needsUpdate = true;
  };
  placeChain(0);
  const blackWay = new THREE.Group(); hitBox(blackWay, 1.7, 2.5, 0.6, 0, 1.25, -12.9); root.add(blackWay);
  const denWay = thing({ id: 'den', kind: 'way', go: 'den-door', mesh: blackWay, label: 'THE DEN ›', at: [0.45, 1.0, -12.8], flash: [255, 200, 90] });
  light('chain', true, v => { if (v) chainTo = 0; });
  light('chain-down', false, v => { chainTo = v ? 1 : 0; denWay.go = v ? 'den' : 'den-door'; });   // the chain unhooked: you walk right in
  const blackBack = new THREE.Group(); hitBox(blackBack, 1.7, 2.5, 0.3, 0, 1.25, -13.3); root.add(blackBack);
  thing({ id: 'back', kind: 'way', go: 'backroom', mesh: blackBack, label: '‹ backroom', at: [0, 2.55, -13.4], flash: [255, 196, 140] });

  // ================= THE DEN =================
  // black lacquer walls with gold inlay: thin vertical lines, an art-deco fan over the vault
  for (const sd of [-1, 1]) {   // each side wall: four tall panels outlined in gold, a gold band above them
    for (let k = 0; k < 4; k++) { const z = -14.05 - k * 1.4, X = sd * 2.593;   // on the wall's face (2.6)
      for (const [w, h, dy, dz] of [[0.02, 2.0, 0, -0.55], [0.02, 2.0, 0, 0.55], [0.02, 0.02, 1.0, 0], [0.02, 0.02, -1.0, 0]]) box(0.015, h, dz ? 0.02 : 1.12, M.goldLine, X, 1.4 + dy, z + dz, { cast: false }); }
    box(0.015, 0.04, 6.3, M.goldLine, sd * 2.593, 2.62, -16.3, { cast: false }); box(0.015, 0.03, 6.3, M.goldLine, sd * 2.593, 0.2, -16.3, { cast: false });
  }
  // the vault door on the back wall: a heavy round door in a gold ring, bolts, a wheel
  prop('shop-vault', { frame: M.gold, door: kit.mat(ctx, { color: 0x645c54, rough: 0.45, metal: 0.5 }), trim: M.gold }, 0, 1.55, -19.49);   // 1 cm proud of the wall (flush, the collar's back fights the wall's face)
  // two club chairs and a low table, in black leather with gold feet
  const leather = kit.mat(ctx, { color: 0x4a2c1e, rough: 0.45 });
  prop('shop-chair', { leather, feet: M.gold }, -1.5, 0, -17.7, 0.6); prop('shop-chair', { leather, feet: M.gold }, 1.9, 0, -15.6, -0.7);
  // the plinth and on it the pass: a gold card, edged in light, turning slowly in the spotlight
  const PL = new THREE.Vector3(0, 0, -16.9); prop('shop-plinth', { stone: M.lacquer, gold: M.gold }, PL.x, 0, PL.z);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), kit.velvet(ctx, 0x3a2c48)); cushion.position.set(PL.x, 1.03, PL.z); add(cushion);
  const pass = new THREE.Group(); pass.position.set(PL.x, 1.27, PL.z); pass.scale.setScalar(1.3); pass.rotation.x = -0.38; pass.name = 'pass'; root.add(pass);   // a third bigger than life, tilted up to a viewer above it
  const face = kit.tex(ctx, 256, 160, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#141414';
    c.fillRect(10, 10, W - 20, 16); c.fillRect(10, H - 26, W - 20, 16); c.fillRect(10, 10, 16, H - 20); c.fillRect(W - 26, 10, 16, H - 20);   // an engraved border
    c.font = 'bold 104px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('W', W / 2, H / 2 + 6);   // one bold mark
  });
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.21, 0.02), kit.mat(ctx, { map: face, color: 0xd8b04a, rough: 0.22, metal: 1, emissive: [255, 196, 80], power: 0.15 })); card.castShadow = true; pass.add(card);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.352, 0.222, 0.006), new THREE.MeshBasicMaterial({ color: col([255, 214, 120]).multiplyScalar(2.2), toneMapped: false })); pass.add(edge); edge.position.z = -0.004;
  hitBox(pass, 0.6, 0.6, 0.5, 0, -0.05, 0);
  let passOn = 0, passK = 0; light('g-bundle', false, v => { passOn = v ? 1 : 0; });
  thing({ id: 'bundle', kind: 'guide', mesh: pass, light: 'g-bundle', flash: [255, 205, 96], spot: 'den-door' });
  const denSpot = new THREE.SpotLight(col([255, 222, 170]), 32, 7, 0.22, 0.5, 2); denSpot.position.set(PL.x, 3.1, -16.0); denSpot.target.position.set(PL.x, 1.27, PL.z);
  denSpot.name = 'den-spot'; root.add(denSpot, denSpot.target); kit.shadowCaster(ctx, denSpot);   // on the pass, not the plinth's cap
  const faceLight = new THREE.SpotLight(col([255, 214, 160]), 6, 6, 0.4, 1, 2); faceLight.position.set(0, 2.9, -16.4); faceLight.target.position.set(0, 1.15, -19.49);
  faceLight.name = 'vault-light'; root.add(faceLight, faceLight.target);   // a soft fall of light down the vault's face, so the steel reads as steel
  const frost = kit.mat(ctx, { color: 0xf2e2c4, rough: 0.8, emissive: [255, 204, 150], power: 0.5 });
  for (const sd of [-1, 1]) {   // a sconce on each side wall by the chairs (a raea model: plate, arm, gallery, tulip shade); its shade glows, no lamp of its own (the light budget)
    prop('shop-sconce', { gold: M.gold, shade: frost }, sd * 2.6, 1.95, -17.3, -sd * Math.PI / 2);
  }


  prop('shop-chair', { leather: kit.mat(ctx, { color: 0x6a3a22, rough: 0.5 }), feet: M.brass }, -1.45, 0, -1.55, 1.9);
  // dust motes turning in the warm light in front of the curtain (shed first when the phone is slow)
  const motes = kit.particles(ctx, { count: 90, box: { x: [-1.5, 0.6], y: [0.5, 2.3], z: [-3.6, -1.4] }, drift: [0.02, 0.04, -0.01], wobble: 0.05, size: 0.018, color: [255, 214, 160], power: 0.4, seed: 11, name: 'motes' });
  root.add(motes.points);

  // ---- where you stand, and the walks between
  const spots = {
    front: { pos: [1.95, 1.6, 1.15], look: [-0.8, 1.25, -5], yaw: [-62, 62], pitch: [-25, 20], portrait: { vfov: 72, pitch: -5 } },   // a wide lens
    backroom: { pos: [0, 1.6, -6.0], look: [0, 1.3, -13], yaw: [-165, 165], pitch: [-25, 20], portrait: { pitch: -4 } },   // you can turn round to the way back
    'den-door': { pos: [0, 1.6, -12.15], look: [-0.25, 1.3, -17], yaw: [-30, 30], pitch: [-25, 15] },
    den: { pos: [0, 1.6, -14.5], look: [0, 1.75, -17.5], yaw: [-65, 65], pitch: [-25, 20], portrait: { vfov: 50, eye: 2.2, pitch: -9 } },   // from above: the pass on its plinth sits clear below the vault's ring
  };
  const paths = {
    'front>backroom': { via: 'red', pts: [[0, 1.6, -3.6], [0, 1.6, -5.0]] },
    'backroom>den-door': { via: 'black', stay: true, pts: [[0, 1.6, -9.5]] },
    'backroom>den': { via: 'black', pts: [[0, 1.6, -11.6], [0, 1.6, -13.0]] },
    'den-door>den': { via: 'black', pts: [[0, 1.6, -13.0]] },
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
  { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2), new THREE.MeshBasicMaterial({ map: streakTex, color: col([255, 200, 110]).multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    st.rotation.x = -Math.PI / 2; st.position.set(PL.x, 0.01, PL.z + 0.35 + 1.1); root.add(st); }   // the pass's light runs along the floor toward you

  let lit = 0;
  return {
    root, spots, start: 'front', paths, things, lights, passages, extraLights: 4,   // (three rooms in one place: each has its own lamps and neon)
    camera: { portrait: { vfov: 58, eye: 1.65, pitch: 0 } },   // a tall phone: the subject large, no dead floor third
    background: new THREE.Color(0x05040a),
    environmentIntensity: 1.2,
    environment: kit.envMap(ctx, { sky: [120, 96, 92], horizon: [220, 170, 120], floor: [90, 58, 36], spots: [[0.25, 0.3, 0.08, [255, 214, 160]], [0.6, 0.32, 0.07, [255, 214, 160]], [0.9, 0.45, 0.06, [255, 120, 170]], [0.45, 0.2, 0.05, [120, 255, 214]]] }),   // the lamps, the street door's neon, the hatch
    update(dt, t) {
      for (const u of ups) u(dt, t);
      chainK = kit.ease(chainK, chainTo, dt, reduced ? 1e3 : 2.2); placeChain(chainK);
      passK = kit.ease(passK, passOn, dt, 4); edge.material.color.copy(col([255, 214, 120])).multiplyScalar(0.9 + 1.2 * passK);
      if (!reduced) { pass.rotation.y = Math.sin(t * 0.6) * 0.5; pass.position.y = 1.27 + Math.sin(t * 1.3) * 0.015; }
      lit = Object.entries(lights).filter(([k, l]) => k.startsWith('g-') && l.on).length;
    },
    status: () => `lit ${lit}/${FREE.length + PAID.length} · motes ${motes.live}`,
    dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } }); },
  };
}
