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

  // ---- materials
  const M = {
    plaster: kit.mat(ctx, { color: 0xe9dcc6, rough: 0.92 }),
    floor: kit.wood(ctx, [126, 74, 40], { rough: 0.5 }),
    oak: kit.wood(ctx, [92, 56, 32], { rough: 0.55 }),
    plum: kit.mat(ctx, { color: 0x2a1222, rough: 0.85 }),
    plumDark: kit.mat(ctx, { color: 0x170a13, rough: 0.6 }),
    marble: kit.mat(ctx, { color: 0x0c0b0e, rough: 0.18, metal: 0.1 }),
    lacquer: kit.mat(ctx, { color: 0x09080b, rough: 0.22, metal: 0.05 }),
    gold: kit.gold(ctx), goldSoft: kit.gold(ctx, 0.45), brass: kit.mat(ctx, { color: 0xb98a3a, rough: 0.35, metal: 1 }),
    red: kit.velvet(ctx, 0x7a0f1c), black: kit.velvet(ctx, 0x121014), rope: kit.velvet(ctx, 0x8a1020),
    trim: kit.mat(ctx, { color: 0x3a2618, rough: 0.6 }), paper: kit.mat(ctx, { color: 0xf3ead8, rough: 0.9 }),
  };
  M.floor.map.wrapS = M.floor.map.wrapT = THREE.RepeatWrapping; M.floor.map.repeat.set(2, 4);
  const rug = kit.tex(ctx, 512, 512, (c, W, H) => {   // a patterned rug like the reference's: cream field, blue border, a lattice
    c.fillStyle = '#efe3cb'; c.fillRect(0, 0, W, H); c.strokeStyle = '#2b4f8a'; c.lineWidth = 26; c.strokeRect(24, 24, W - 48, H - 48);
    c.fillStyle = '#efe3cb'; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(24 + i * (W - 48) / 13, 24, 7, 0, 7); c.fill(); c.beginPath(); c.arc(24 + i * (W - 48) / 13, H - 24, 7, 0, 7); c.fill(); }
    c.strokeStyle = '#8a6a4a'; c.lineWidth = 5; for (let i = -6; i < 12; i++) { c.beginPath(); for (let y = 60; y <= H - 60; y += 8) c.lineTo(60 + i * 60 + 30 * Math.sin(y / 40), y); c.stroke(); c.beginPath(); for (let y = 60; y <= H - 60; y += 8) c.lineTo(60 + i * 60 - 30 * Math.sin(y / 40), y); c.stroke(); }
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
  room({ z0: -5, z1: -13, w: 6, h: 3.4, floor: kit.mat(ctx, { color: 0x1c1016, rough: 0.35 }), wall: M.plum, ceil: M.plumDark });
  room({ z0: -13, z1: -19.5, w: 5.2, h: 3.2, floor: M.marble, wall: M.lacquer, ceil: M.lacquer });
  box(5, 3.2, 0.1, M.plaster, 0, 1.6, 1.55, { cast: false });       // behind you, the shop's front wall
  doorWall(-5, 6, 3.4, 1.7, 2.55, M.plaster, M.gold);
  doorWall(-13, 6, 3.4, 1.6, 2.5, M.plum, M.gold);
  box(5.2, 3.2, 0.1, M.lacquer, 0, 1.6, -19.55, { cast: false });    // the den's back wall
  const rugM = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), kit.mat(ctx, { map: rug, color: 0xffffff, rough: 0.95 })); rugM.rotation.x = -Math.PI / 2; rugM.position.set(0.1, 0.005, -1.6); add(rugM, { cast: false });
  // skirting and a picture rail in the free room
  for (const s of [-1, 1]) { box(0.04, 0.14, 6.5, M.trim, s * 2.48, 0.07, -1.75, { cast: false }); box(0.03, 0.04, 6.5, M.trim, s * 2.48, 2.45, -1.75, { cast: false }); }

  // ================= THE FREE ROOM =================
  // a bookcase against the back wall, left of the curtain: filler books, and the six free guides face-out on the middle shelf
  const BC = { x: -1.62, z: -4.72, w: 1.5, h: 2.3, d: 0.36 };
  box(BC.w, BC.h, 0.04, M.oak, BC.x, BC.h / 2, BC.z - BC.d / 2 + 0.02);
  for (const s of [-1, 1]) box(0.05, BC.h, BC.d, M.oak, BC.x + s * (BC.w / 2 - 0.025), BC.h / 2, BC.z);
  const SH = [0.08, 0.62, 1.16, 1.7, 2.24]; for (const y of SH) box(BC.w, 0.04, BC.d, M.oak, BC.x, y, BC.z);
  { // filler books on the top and bottom shelves (instanced)
    const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshStandardMaterial({ roughness: 0.7 }), n = 64, inst = new THREE.InstancedMesh(g, m, n), q = new THREE.Object3D();
    let k = 0;
    for (const sy of [SH[0], SH[3]]) { let x = BC.x - BC.w / 2 + 0.07; while (x < BC.x + BC.w / 2 - 0.08 && k < n) { const w = 0.03 + rand() * 0.035, h = 0.3 + rand() * 0.16; q.position.set(x + w / 2, sy + 0.02 + h / 2, BC.z + 0.02); q.rotation.z = rand() < 0.08 ? 0.18 : 0; q.scale.set(w, h, 0.22 + rand() * 0.06); q.updateMatrix(); inst.setMatrixAt(k, q.matrix); inst.setColorAt(k, col(COVERS[Math.floor(rand() * COVERS.length)]).multiplyScalar(0.55)); k++; x += w + 0.004; } }
    inst.count = k; inst.castShadow = inst.receiveShadow = true; root.add(inst);
  }
  // a guide: a book with a hard cover and pages, face-out, and its glow (a lit frame behind it) and its owned light
  const glowMat = c => new THREE.MeshBasicMaterial({ color: col(c), transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  function guideBook(id, c, w = 0.2, h = 0.27, { spine = false } = {}) {
    const g = new THREE.Group(), cover = kit.mat(ctx, { color: c, rough: 0.55 }), page = M.paper;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), [page, cover, page, page, cover, cover]); b.castShadow = b.receiveShadow = true; g.add(b);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, h * 0.12), kit.mat(ctx, { color: 0xf3ead8, rough: 0.8 })); band.position.set(0, h * 0.18, 0.0181); g.add(band);
    const mark = new THREE.Mesh(new THREE.CircleGeometry(w * 0.16, 24), kit.mat(ctx, { color: col(c).lerp(new THREE.Color(0xffffff), 0.5), rough: 0.5 })); mark.position.set(0, -h * 0.14, 0.0181); g.add(mark);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, h * 1.35), glowMat(c)); halo.position.z = -0.03; g.add(halo);
    let gk = 0, gOn = 0, bk = 0, bOn = 0;
    light(`g-${id}`, false, v => { gOn = v ? 1 : 0; });
    if (!spine) light(`b-${id}`, false, v => { bOn = v ? 1 : 0; });
    ups.push(dt => { gk = kit.ease(gk, gOn, dt, 4); bk = kit.ease(bk, bOn, dt, 4); halo.material.opacity = 0.75 * gk; cover.emissive = cover.emissive || new THREE.Color(); cover.emissive.copy(col(c)); cover.emissiveIntensity = 0.05 + 0.55 * gk + 0.25 * bk; });
    return g;
  }
  FREE.forEach((id, k) => {
    const c = COVERS[k], x = BC.x - BC.w / 2 + 0.16 + k * 0.236, g = guideBook(id, c);
    g.position.set(x, SH[1] + 0.02 + 0.135, BC.z + 0.06); g.rotation.x = -0.12; root.add(g);
    hitBox(g, 0.23, 0.42, 0.2);
    thing({ id, kind: 'guide', mesh: g, light: `g-${id}`, flash: c, spot: 'front' });
  });
  // the FREE sign over the bookcase
  const free = kit.neonText(ctx, 'FREE', { color: [255, 110, 150], height: 0.36 }); free.group.position.set(BC.x, 2.78, -4.86); root.add(free.group); ups.push((dt, t) => free.update(dt, t));
  // the counter right of the curtain: a bell (the newsletter) and a card on a little stand (start here)
  const CT = { x: 1.55, z: -3.9, w: 1.5, h: 1.0, d: 0.6 };
  box(CT.w, CT.h, CT.d, M.oak, CT.x, CT.h / 2, CT.z); box(CT.w + 0.08, 0.05, CT.d + 0.08, M.trim, CT.x, CT.h + 0.025, CT.z);
  { const g = new THREE.Group(), dome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.brass), base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.02, 24), M.trim), knob = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 8), M.brass);
    dome.position.y = 0.02; knob.position.y = 0.1; for (const m of [dome, base, knob]) { m.castShadow = true; g.add(m); }
    g.position.set(CT.x + 0.35, CT.h + 0.06, CT.z + 0.05); root.add(g); hitBox(g, 0.3, 0.3, 0.3, 0, 0.05, 0);
    thing({ id: 'news', kind: 'news', mesh: g, flash: [255, 230, 190], spot: 'front' }); }
  { const g = new THREE.Group(), card = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.006), M.paper), stand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.06), M.brass);
    card.position.y = 0.1; card.rotation.x = -0.25; stand.position.y = 0.04; card.castShadow = true; g.add(card, stand);
    for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(k === 1 ? 0.12 : 0.16, 0.012), kit.mat(ctx, { color: 0x6a5a4a })); l.position.set(0, 0.125 - k * 0.03, 0.0035); l.rotation.x = -0.25; g.add(l); }
    g.position.set(CT.x - 0.25, CT.h + 0.05, CT.z + 0.08); root.add(g); hitBox(g, 0.32, 0.3, 0.25, 0, 0.1, 0);
    thing({ id: 'note', kind: 'note', mesh: g, label: 'start here', at: [CT.x - 0.25, CT.h + 0.38, CT.z + 0.08], flash: [255, 230, 190], spot: 'front' }); }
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
    const teal = new THREE.SpotLight(col([120, 255, 214]), 9, 5, 0.6, 0.6, 2); teal.position.set(LX, H - 0.05, LZ); teal.target.position.set(LX, 0, LZ); root.add(teal, teal.target);
    thing({ id: 'up', kind: 'up', mesh: g, label: '↑ the lab', at: [LX, 2.7, LZ], flash: [120, 255, 214] }); }
  // the free room's light: two pendant lamps (warm), one casting shadows, and a cool night fill from the door
  for (const [x, z, cast] of [[-0.9, -2.8, true], [1.1, -1.2, false]]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.8, 6), M.trim); cord.position.set(x, 2.8, z); root.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 28, 1, true), kit.mat(ctx, { color: 0x2b4f8a, rough: 0.6, side: 'double' })); shade.position.set(x, 2.32, z); add(shade, { receive: false });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: col([255, 214, 160]).multiplyScalar(4), toneMapped: false })); bulb.position.set(x, 2.22, z); root.add(bulb);
    const sp = new THREE.SpotLight(col([255, 206, 150]), 11, 9, 1.15, 0.85, 2); sp.position.set(x, 2.2, z); sp.target.position.set(x, 0, z - 0.2); root.add(sp, sp.target);
    if (cast) kit.shadowCaster(ctx, sp);
  }
  root.add(new THREE.HemisphereLight(0xb8a090, 0x3a2418, 0.7));
  const dustFree = kit.dust(ctx, { count: 260, box: { x: [-1.8, 0.2], y: [0.2, 2.3], z: [-4.4, -1.4] } }); root.add(dustFree.points); ups.push(dt => dustFree.update(dt));

  // ---- the red curtain, under the buzzing BACKROOM neon
  const red = kit.curtain(ctx, { width: 1.7, height: 2.55, material: M.red, folds: 10 }); red.group.position.set(0, 1.275, -5.02); root.add(red.group);
  const back = kit.neonText(ctx, 'BACKROOM', { color: [255, 64, 112], height: 0.3, buzz: reduced ? 0 : 0.06 }); back.group.position.set(0, 2.95, -4.86); root.add(back.group); ups.push((dt, t) => back.update(dt, t));
  const redWay = new THREE.Group(); hitBox(redWay, 1.7, 2.5, 0.3, 0, 1.25, -5); root.add(redWay);
  thing({ id: 'backroom', kind: 'way', go: 'backroom', mesh: redWay, label: 'BACKROOM ›', at: [0, 2.62, -4.9], flash: [255, 64, 112] });
  const redBack = new THREE.Group(); hitBox(redBack, 1.7, 2.5, 0.3, 0, 1.25, -5.25); root.add(redBack);
  thing({ id: 'front', kind: 'way', go: 'front', mesh: redBack, label: '‹ free', at: [0, 2.62, -5.3], flash: [255, 220, 170] });

  // ================= THE BACKROOM =================
  // the ten upgrades in glass cases along both walls, each lit by a warm cone from above
  const CASES = PAID.map((id, k) => ({ id, side: k < 5 ? -1 : 1, z: -6.4 - (k % 5) * 1.35 }));
  const fade = kit.tex(ctx, 8, 128, (c, W, H) => { for (let y = 0; y < H; y++) { const a = Math.pow(1 - y / H, 2.2); c.fillStyle = `rgb(${a * 255},${a * 255},${a * 255})`; c.fillRect(0, y, W, 1); } }, { srgb: false });   // bright at the lamp, gone by the floor
  const coneMat = new THREE.MeshBasicMaterial({ color: col([255, 200, 140]).multiplyScalar(0.5), alphaMap: fade, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const poolTex = kit.tex(ctx, 128, 128, (c, W, H) => { const g = c.createRadialGradient ? c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2) : null; if (g) { g.addColorStop(0, 'rgba(255,220,170,1)'); g.addColorStop(1, 'rgba(255,220,170,0)'); c.fillStyle = g; } c.fillRect(0, 0, W, H); });
  CASES.forEach((cs, k) => {
    const c = COVERS[(k + 6) % COVERS.length], X = cs.side * 2.25, cb = kit.caseBox(ctx, { w: 0.48, h: 0.5, d: 0.42, base: 0.95, color: [255, 214, 150] });
    cb.group.position.set(X, 0, cs.z); cb.group.rotation.y = -cs.side * Math.PI / 2; root.add(cb.group);
    const book = guideBook(cs.id, c, 0.22, 0.3); book.position.set(0, 0.2, 0.02); book.rotation.x = -0.18; cb.inner.add(book);
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.12), M.brass); easel.position.set(0, 0.01, 0); cb.inner.add(easel);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.1, 24, 1, true), coneMat); cone.position.set(X, 2.4, cs.z); root.add(cone);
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
  // a velvet rope down the middle on brass posts
  const posts = [-6.6, -8.6, -10.6];
  for (const z of posts) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 12), M.brass); p.position.set(0, 0.475, z); add(p); const top = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), M.brass); top.position.set(0, 0.97, z); add(top); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 20), M.brass); foot.position.set(0, 0.015, z); add(foot); }
  for (let k = 0; k < posts.length - 1; k++) { const a = new THREE.Vector3(0, 0.93, posts[k]), b = new THREE.Vector3(0, 0.93, posts[k + 1]), m = a.clone().lerp(b, 0.5); m.y -= 0.22; const cv = new THREE.QuadraticBezierCurve3(a, m, b); add(new THREE.Mesh(new THREE.TubeGeometry(cv, 24, 0.022, 8), M.rope)); }
  // a damask band along the walls at dado height, gold
  for (const s of [-1, 1]) box(0.03, 0.05, 8, M.goldSoft, s * 2.97, 1.0, -9, { cast: false });

  // ---- the black curtain behind the heavy gold chain, under THE DEN
  const blk = kit.curtain(ctx, { width: 1.6, height: 2.5, material: M.black, folds: 11 }); blk.group.position.set(0, 1.25, -13.02); root.add(blk.group);
  const denSign = kit.neonText(ctx, 'THE DEN', { color: [255, 200, 90], height: 0.3, buzz: reduced ? 0 : 0.025 }); denSign.group.position.set(0, 2.85, -12.86); root.add(denSign.group); ups.push((dt, t) => denSign.update(dt, t));
  // two brass posts and the chain between them: heavy gold links on a sag; when the pass is held, it is unhooked and lies on the floor
  const PX = 0.95, PZ = -12.55, LINKS = 34;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.05, 14), M.gold); p.position.set(s * PX, 0.525, PZ); add(p); const top = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), M.gold); top.position.set(s * PX, 1.08, PZ); add(top); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 22), M.gold); foot.position.set(s * PX, 0.02, PZ); add(foot); }
  const linkG = new THREE.TorusGeometry(0.034, 0.011, 8, 16), links = new THREE.InstancedMesh(linkG, M.gold, LINKS); links.castShadow = true; root.add(links);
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
  const denWay = thing({ id: 'den', kind: 'way', go: 'den-door', mesh: blackWay, label: 'THE DEN ›', at: [0, 2.55, -12.8], flash: [255, 200, 90] });
  light('chain', true, v => { if (v) chainTo = 0; });
  light('chain-down', false, v => { chainTo = v ? 1 : 0; denWay.go = v ? 'den' : 'den-door'; });   // the chain unhooked: you walk right in
  const blackBack = new THREE.Group(); hitBox(blackBack, 1.7, 2.5, 0.3, 0, 1.25, -13.3); root.add(blackBack);
  thing({ id: 'back', kind: 'way', go: 'backroom', mesh: blackBack, label: '‹ backroom', at: [0, 2.55, -13.4], flash: [255, 196, 140] });

  // ================= THE DEN =================
  // black lacquer walls with gold inlay: thin vertical lines, an art-deco fan over the vault
  for (const s of [-1, 1]) for (let z = -13.6; z > -19.4; z -= 0.6) box(0.02, 2.9, 0.025, M.goldSoft, s * 2.585, 1.55, z, { cast: false });
  for (let k = 0; k < 13; k++) { const a = Math.PI * (0.08 + 0.84 * k / 12), l = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.9, 0.01), M.goldSoft); l.position.set(-Math.cos(a) * 0.45, 2.55 + Math.sin(a) * 0.45, -19.49); l.rotation.z = a - Math.PI / 2; root.add(l); }
  // the vault door on the back wall: a heavy round door in a gold ring, bolts, a wheel
  { const g = new THREE.Group(); g.position.set(0, 1.45, -19.45);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 20, 64), M.gold); g.add(ring);
    const door = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.16, 64), kit.mat(ctx, { color: 0x1a1816, rough: 0.3, metal: 0.8 })); door.rotation.x = Math.PI / 2; door.position.z = 0.06; g.add(door);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12), M.gold); b.rotation.x = Math.PI / 2; b.position.set(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.15); g.add(b); }
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 12, 40), M.gold); wheel.position.z = 0.2; g.add(wheel);
    for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.03, 0.03), M.gold); s.rotation.z = k * Math.PI / 3; s.position.z = 0.2; g.add(s); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 20), M.gold); hub.rotation.x = Math.PI / 2; hub.position.z = 0.22; g.add(hub);
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); root.add(g); }
  // two club chairs and a low table, in black leather with gold feet
  const leather = kit.mat(ctx, { color: 0x121012, rough: 0.42 });
  for (const s of [-1, 1]) { const g = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 0.8), leather); seat.position.y = 0.33; g.add(seat); const backr = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.18), leather); backr.position.set(0, 0.7, -0.33); g.add(backr); for (const a of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.8), leather); arm.position.set(a * 0.36, 0.6, 0); g.add(arm); } for (const [fx, fz] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.12, 8), M.gold); f.position.set(fx, 0.06, fz); g.add(f); }
    g.position.set(s * 1.75, 0, -15.6); g.rotation.y = -s * 0.7; g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); root.add(g); }
  // the plinth and on it the pass: a gold card, edged in light, turning slowly in the spotlight
  const PL = new THREE.Vector3(0, 0, -16.9), plinth = kit.plinth(ctx, { r: 0.32, h: 1.0, material: M.lacquer }); plinth.position.copy(PL); root.add(plinth);
  const rimP = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.012, 8, 48), M.gold); rimP.rotation.x = Math.PI / 2; rimP.position.set(0, 1.0, PL.z); root.add(rimP);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), kit.velvet(ctx, 0x4a0a14)); cushion.position.set(0, 1.03, PL.z); add(cushion);
  const pass = new THREE.Group(); pass.position.set(0, 1.25, PL.z); root.add(pass);
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.21, 0.012), kit.mat(ctx, { color: 0xd8b04a, rough: 0.22, metal: 1, emissive: [255, 196, 80], power: 0.25 })); card.castShadow = true; pass.add(card);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.352, 0.222, 0.006), new THREE.MeshBasicMaterial({ color: col([255, 214, 120]).multiplyScalar(2.2), toneMapped: false })); pass.add(edge); edge.position.z = -0.004;
  const emb = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.055, 32), kit.mat(ctx, { color: 0x111111, rough: 0.4 })); emb.position.z = 0.0065; pass.add(emb);
  const embB = emb.clone(); embB.position.z = -0.0065; embB.rotation.y = Math.PI; pass.add(embB);
  hitBox(pass, 0.6, 0.6, 0.5, 0, -0.05, 0);
  let passOn = 0, passK = 0; light('g-bundle', false, v => { passOn = v ? 1 : 0; });
  thing({ id: 'bundle', kind: 'guide', mesh: pass, light: 'g-bundle', flash: [255, 205, 96], spot: 'den-door' });
  const denSpot = new THREE.SpotLight(col([255, 222, 170]), 60, 7, 0.32, 0.5, 2); denSpot.position.set(0, 3.15, -16.4); denSpot.target.position.copy(PL); root.add(denSpot, denSpot.target); kit.shadowCaster(ctx, denSpot);
  const denCone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.1, 32, 1, true), coneMat); denCone.position.set(0, 2.15, -16.75); denCone.rotation.x = -0.12; root.add(denCone);
  const goldSpill = new THREE.PointLight(col([255, 190, 90]), 3, 6, 2); goldSpill.position.set(0, 1.6, -15); root.add(goldSpill);
  const dustDen = kit.dust(ctx, { count: 220, box: { x: [-0.6, 0.6], y: [0.9, 3.0], z: [-17.4, -16.3] }, color: 0xffe6b0 }); root.add(dustDen.points); ups.push(dt => dustDen.update(dt));

  // ---- where you stand, and the walks between
  const spots = {
    front: { pos: [0, 1.6, 0.9], look: [-0.15, 1.45, -5], yaw: [-62, 62], pitch: [-25, 20] },
    backroom: { pos: [0, 1.6, -6.0], look: [0, 1.3, -13], yaw: [-165, 165], pitch: [-25, 20] },   // you can turn round to the way back
    'den-door': { pos: [0, 1.6, -12.15], look: [0, 1.25, -17], yaw: [-30, 30], pitch: [-25, 15] },
    den: { pos: [0, 1.6, -14.2], look: [0, 1.2, -17.5], yaw: [-65, 65], pitch: [-25, 20] },
  };
  const paths = {
    'front>backroom': { via: 'red', pts: [[0, 1.6, -3.6], [0, 1.6, -5.0]] },
    'backroom>den-door': { via: 'black', stay: true, pts: [[0, 1.6, -9.5]] },
    'backroom>den': { via: 'black', pts: [[0, 1.6, -11.6], [0, 1.6, -13.0]] },
    'den-door>den': { via: 'black', pts: [[0, 1.6, -13.0]] },
  };
  const passages = { red: { open: red.open }, black: { open: blk.open } };

  let lit = 0;
  return {
    root, spots, start: 'front', paths, things, lights, passages, extraLights: 4,   // (three rooms in one place: each has its own lamps and neon)
    background: new THREE.Color(0x05040a),
    environmentIntensity: 1.4,
    environment: kit.envMap(ctx, { sky: [120, 96, 92], horizon: [220, 170, 120], floor: [90, 58, 36], spots: [[0.25, 0.3, 0.08, [255, 214, 160]], [0.6, 0.32, 0.07, [255, 214, 160]], [0.9, 0.45, 0.06, [255, 120, 170]], [0.45, 0.2, 0.05, [120, 255, 214]]] }),   // the lamps, the street door's neon, the hatch
    update(dt, t) {
      for (const u of ups) u(dt, t);
      chainK = kit.ease(chainK, chainTo, dt, reduced ? 1e3 : 2.2); placeChain(chainK);
      passK = kit.ease(passK, passOn, dt, 4); edge.material.color.copy(col([255, 214, 120])).multiplyScalar(1.6 + 1.6 * passK);
      if (!reduced) { pass.rotation.y = Math.sin(t * 0.6) * 0.5; pass.position.y = 1.25 + Math.sin(t * 1.3) * 0.015; }
      lit = Object.entries(lights).filter(([k, l]) => k.startsWith('g-') && l.on).length;
    },
    status: () => `lit ${lit}/${FREE.length + PAID.length} · dust ${dustFree.count + dustDen.count}`,
    dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } }); },
  };
}
