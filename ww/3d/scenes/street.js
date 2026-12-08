// street.js: free.street, the hub of wyattworldwide.com in real 3D (brief 2026-12-08-ww-3d-street). A short seaside lane
// at dusk that you stand IN and walk DOWN, toward a low sun on the sea. Laid out along -z from the entrance (z = 0):
//   near (z 3 .. -4)     you on the right pavement; the newsstand kiosk (the free newsletter = the lit magazine, the log =
//                        the papers on its counter), a lamp post, crates and a cat on a low wall
//   middle (z -8 .. -24) the guide shop on the left (striped awning, lit window, its door = the guides), the teroir.com
//                        exit sign over the road, the teal neon arch across the lane (the lab)
//   far (z -28 .. -52)   the cinema marquee on the right (the studio), the tower on the left with the rooftop club and its
//                        searchlights on top (rooftop; vip = its gold side door), the sea wall with the signal dish
//                        (socials), the sea, the sun
// Every door is a real place: a tap walks you to the spot in front of it (the engine's camera moves), then the page goes
// on through it (ww/world.js). Ids are the 2D hub's (ww/portal/scenes/world.js hotspots): guides, news, log, teroir,
// lab, studio, rooftop, vip, socials; the five channels are the bright stars over the sea (instagram, tiktok, youtube,
// x, video), as in the 2D sky.
export const meta = { id: 'street', name: 'free.street' };
export const inventory = ['sun', 'sky', 'sea', 'kiosk', 'magazine', 'papers', 'lamp-near', 'shop', 'awning', 'shop-window', 'exit-sign', 'arch', 'cinema', 'marquee', 'tower', 'searchlights', 'dish', 'palm', 'cat'];

// the lane: fronts at x = +-W2; pavements PW wide, raised KH; the road between. The sea wall at z = SEA.
const W2 = 5.2, PW = 3.0, KH = 0.14, SEA = -54, KX = W2 - PW;   // KX: the kerb's line
const DEG = Math.PI / 180;

export function build(ctx) {
  const { THREE, kit, tier, reduced } = ctx, root = new THREE.Group(), lights = {}, things = [], ups = [];
  const rand = ctx.rand(1208), col = c => new THREE.Color(kit.rgb(c)), lin = c => new THREE.Color().setRGB(...c.map(v => v / 255), THREE.SRGBColorSpace);
  const add = (m, { cast = true, receive = true, to = root } = {}) => { m.castShadow = cast; m.receiveShadow = receive; to.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, o); };
  const cyl = (r0, r1, h, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, o.seg || 16), mat); m.position.set(x, y, z); return add(m, o); };
  const light = (id, on, set) => { lights[id] = { on, set(v) { this.on = v; set(v); } }; set(on); return lights[id]; };
  const hitBox = (group, w, h, d, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); b.visible = false; b.position.set(x, y, z); group.add(b); return b; };
  const thing = o => { things.push(o); return o; };
  const named = (o, n) => { o.name = n; return o; };
  const M = kit.motion(ctx);

  // ---- materials (the albedo floor: nothing lit under sRGB 0x38, walls 0x60-0x88 with hue, the pavement paler than the walls)
  const W = {
    pave: kit.mat(ctx, { color: 0xffffff, rough: 0.85, map: kit.tex(ctx, 256, 256, (c, w, h) => {   // pale flags, 60 cm, with dark joints
      c.fillStyle = '#cbbcae'; c.fillRect(0, 0, w, h); const r = ctx.rand(3);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const t = 0.92 + r() * 0.12; c.fillStyle = `rgb(${203 * t | 0},${188 * t | 0},${174 * t | 0})`; c.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    }, { repeat: [1, 26] }) }),
    road: kit.mat(ctx, { color: 0x6c6474, rough: 0.88 }),
    kerb: kit.mat(ctx, { color: 0xb8aca4, rough: 0.7 }),
    line: kit.mat(ctx, { color: 0xe8dcc8, rough: 0.6 }),
    iron: kit.mat(ctx, { color: 0x48505c, rough: 0.45, metal: 0.6 }),
    trim: kit.mat(ctx, { color: 0xd8c8b8, rough: 0.7 }),
    glassDark: kit.mat(ctx, { color: 0x3c4868, rough: 0.2, metal: 0.2 }),
    wood: kit.mat(ctx, { color: 0x8a6444, rough: 0.7 }),
    stone: kit.mat(ctx, { color: 0xa89888, rough: 0.8 }),
  };
  const WALLS = [0x8a6878, 0x7a6c8c, 0x887060, 0x6c7c80, 0x8c7488, 0x7c6a70, 0x847a64, 0x706890];
  const wallMat = WALLS.map(c => kit.mat(ctx, { color: c, rough: 0.9 }));

  // ---- the ground: the road down the middle, a pavement each side (raised, with a kerb), to the sea wall
  const L0 = 8, L = L0 - SEA;   // the lane runs from z = 8 (behind you) to the sea wall
  box(2 * W2 - 2 * PW, 0.1, L, W.road, 0, -0.05, (L0 + SEA) / 2, { cast: false });
  for (const s of [-1, 1]) {
    const p = box(PW, KH, L, W.pave, s * (W2 - PW / 2), KH / 2, (L0 + SEA) / 2, { cast: false });
    box(0.16, KH + 0.01, L, W.kerb, s * (W2 - PW), KH / 2, (L0 + SEA) / 2, { cast: false });
  }
  for (let z = 4; z > SEA + 2; z -= 4) box(0.12, 0.012, 2, W.line, 0, 0.006, z, { cast: false });   // the centre line, dashed
  // the promenade at the end, the sea wall and its railing
  box(40, KH, 6, W.pave, 0, KH / 2, SEA - 1, { cast: false });
  box(40, 0.6, 0.4, W.stone, 0, 0.3, SEA - 4.2, { cast: false });
  const rail = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), W.iron, 80); { const q = new THREE.Object3D(); for (let i = 0; i < 80; i++) { q.position.set(-20 + i * 0.5, 1.05, SEA - 4.2); q.updateMatrix(); rail.setMatrixAt(i, q.matrix); } } add(rail);
  box(40, 0.05, 0.06, W.iron, 0, 1.5, SEA - 4.2);

  // ---- the buildings: blocks down each side, fronts at x = +-W2, each its own height and colour, a cornice, windows
  const winM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), winG = new THREE.PlaneGeometry(0.9, 1.3), wins = [];
  function block(side, z0, z1, h, k, { ground = true } = {}) {
    const d = 8, x = side * (W2 + d / 2), zc = (z0 + z1) / 2, len = z0 - z1;
    const b = box(d, h, len, wallMat[k % wallMat.length], x, h / 2, zc); b.name = 'block';
    box(0.35, 0.25, len + 0.1, W.trim, side * (W2 + 0.1), h - 0.15, zc, { cast: false });   // the cornice
    if (ground) box(0.12, 0.18, len, W.trim, side * (W2 + 0.04), 3.3, zc, { cast: false }); // a string course over the shops
    for (let y = 4.6; y < h - 1; y += 2.8) for (let z = z0 - 1.2; z > z1 + 0.8; z -= 2.2) wins.push({ x: side * (W2 - 0.01), y, z, ry: -side * Math.PI / 2, on: rand() < 0.45, warm: rand() < 0.75, seed: wins.length });
    return b;
  }
  // left side (you look across at it): near blocks, the shop, a gap, the tower
  block(-1, 9, 1, 9.5, 0); block(-1, 1, -8.6, 12, 1); block(-1, -8.6, -15.6, 10.5, 2); block(-1, -15.6, -24, 13, 3); block(-1, -24, -34, 9, 4);
  // right side (you stand on its pavement): the kiosk's side, the arch's anchor, the cinema
  block(1, 9, -2, 11, 5); block(1, -2, -12, 8.5, 6); block(1, -12, -21, 12.5, 7); block(1, -21, -28.5, 9.5, 1); block(1, -40, -50, 7.5, 2);

  // ---- the guide shop (left, z -8.6 .. -15.6): a lit window full of books, a door, a striped awning, FREE in pink neon
  const shop = named(new THREE.Group(), 'shop'); root.add(shop);
  const SX = -W2 + 0.02, SZ = -12.1;
  const shopWin = named(box(0.08, 2.0, 3.6, new THREE.MeshBasicMaterial({ color: lin([255, 196, 130]).multiplyScalar(1.6), toneMapped: false }), SX, 1.45, SZ + 1.2, { cast: false, to: shop }), 'shop-window');
  box(0.25, 0.22, 4.0, W.trim, SX + 0.1, 0.33, SZ + 1.2, { to: shop });                // the stall riser under the window
  const shopDoorM = new THREE.MeshBasicMaterial({ color: lin([255, 170, 110]).multiplyScalar(1.2), toneMapped: false });
  box(0.06, 2.3, 1.1, shopDoorM, SX - 0.15, 1.15 + KH, SZ - 1.5, { cast: false, to: shop });   // the open door, lit inside
  for (const dz of [-0.6, 0.6]) box(0.2, 2.5, 0.12, W.wood, SX + 0.05, 1.25 + KH, SZ - 1.5 + dz, { to: shop });
  box(0.2, 0.14, 1.4, W.wood, SX + 0.05, 2.5 + KH, SZ - 1.5, { to: shop });
  // the awning: a sloped sheet in red and cream stripes, out over the pavement, with a scalloped edge
  const stripes = kit.tex(ctx, 256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#efe2cc' : '#c8463c'; c.fillRect(i * 32, 0, 32, h); } }, { repeat: [3, 1] });
  const awnM = kit.mat(ctx, { color: 0xffffff, map: stripes, rough: 0.8, side: 'double' });
  const awn = named(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.9, 24, 4), awnM), 'awning');
  awn.position.set(SX + 0.9, 2.75 + KH, SZ); awn.rotation.set(0, Math.PI / 2, 0); awn.rotateX(-62 * DEG); add(awn, { to: shop });
  { const sc = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.22), awnM); sc.position.set(SX + 1.72, 2.2 + KH, SZ); sc.rotation.y = Math.PI / 2; add(sc, { to: shop }); }
  const free = kit.neonText(ctx, 'FREE', { color: [255, 90, 170], height: 0.55 }); free.group.position.set(SX + 0.06, 3.75, SZ); free.group.rotation.y = Math.PI / 2; free.group.name = 'neon-free'; shop.add(free.group); ups.push((dt, t) => free.update(dt, t));
  free.group.remove(free.light);   // (its spill is the shop's window light below)
  const shopLight = new THREE.PointLight(col([255, 180, 120]), 9, 9, 2); shopLight.position.set(SX + 1.2, 1.6, SZ + 0.6); root.add(shopLight);
  const guides = new THREE.Group(); hitBox(guides, 0.8, 2.6, 1.6, SX + 0.2, 1.3, SZ - 1.5); shop.add(guides);
  thing({ id: 'guides', kind: 'door', mesh: guides, spot: 'shop', flash: [255, 190, 120], light: 'shop' });
  light('shop', true, () => {});

  // ---- the kiosk (right pavement, 3 m ahead): a green box with a striped roof board, NEWS on top, a rack of magazines facing
  // you, the free newsletter the big lit one; the bundle of papers on its counter is the log
  const kiosk = named(new THREE.Group(), 'kiosk'); kiosk.position.set(4.0, KH, -1.6); root.add(kiosk);
  const green = kit.mat(ctx, { color: 0x2e8a6c, rough: 0.55 });
  box(1.5, 2.0, 1.1, green, 0, 1.0, 0, { to: kiosk });
  box(1.8, 0.16, 1.4, kit.mat(ctx, { color: 0x3a4a48, rough: 0.6 }), 0, 2.36, 0, { to: kiosk });
  box(1.8, 0.2, 0.04, kit.mat(ctx, { color: 0xffffff, map: stripes, rough: 0.7 }), 0, 2.18, 0.7, { to: kiosk });
  const newsSign = kit.neonText(ctx, 'NEWS', { color: [140, 255, 200], height: 0.26 }); newsSign.group.position.set(0, 2.62, 0.12); kiosk.add(newsSign.group); ups.push((dt, t) => newsSign.update(dt, t)); newsSign.group.remove(newsSign.light);
  box(1.5, 0.06, 0.3, W.wood, 0, 1.0, 0.68, { to: kiosk });                    // the counter
  const rackBack = box(1.36, 1.0, 0.04, kit.mat(ctx, { color: 0x3c5a56, rough: 0.8 }), 0, 1.55, 0.56, { to: kiosk });
  const COV = [[255, 120, 90], [120, 200, 255], [255, 210, 110], [190, 140, 255], [120, 230, 170], [255, 160, 120]];
  for (let row = 0; row < 2; row++) for (let k = 0; k < 5; k++) { if (row === 1 && k < 2) continue; const c = COV[(k + row * 3) % 6]; box(0.2, 0.28, 0.02, kit.mat(ctx, { color: c, rough: 0.5 }), -0.5 + k * 0.25, 1.28 + row * 0.38, 0.6, { to: kiosk }); }
  const magM = new THREE.MeshStandardMaterial({ color: col([255, 140, 190]), emissive: col([255, 120, 180]), emissiveIntensity: 1.2, roughness: 0.3 });
  const magazine = named(box(0.42, 0.56, 0.03, magM, -0.42, 1.5, 0.62, { to: kiosk }), 'magazine');
  box(0.32, 0.07, 0.005, new THREE.MeshBasicMaterial({ color: lin([255, 245, 235]).multiplyScalar(1.5), toneMapped: false }), -0.42, 1.7, 0.64, { cast: false, to: kiosk });   // its masthead
  const papers = named(box(0.4, 0.14, 0.26, kit.mat(ctx, { color: 0xe4e0d6, rough: 0.9 }), 0.42, 1.1, 0.68, { to: kiosk }), 'papers');
  const kioskLight = new THREE.PointLight(col([255, 150, 200]), 3, 4, 2); kioskLight.position.set(-0.2, 1.6, 1.3); kiosk.add(kioskLight);
  const newsHit = new THREE.Group(); hitBox(newsHit, 0.6, 0.75, 0.3, -0.42, 1.5, 0.62); kiosk.add(newsHit);
  const logHit = new THREE.Group(); hitBox(logHit, 0.55, 0.4, 0.45, 0.42, 1.12, 0.68); kiosk.add(logHit);
  thing({ id: 'news', kind: 'news', mesh: newsHit, spot: 'kiosk', flash: [255, 150, 200], light: 'magazine' });
  thing({ id: 'log', kind: 'link', mesh: logHit, spot: 'kiosk', flash: [255, 240, 220], light: 'news' });
  let magOn = 1; light('magazine', true, v => { magOn = v ? 1 : 0; }); light('news', true, () => {});

  // ---- crates and a cat on the low wall beside the kiosk
  box(0.5, 0.4, 0.4, W.wood, 4.75, KH + 0.2, -0.1); box(0.45, 0.35, 0.4, W.wood, 4.7, KH + 0.58, -0.15);
  box(0.4, 0.55, 2.6, W.stone, 4.95, KH + 0.27, 2.0);
  const cat = named(new THREE.Group(), 'cat'); cat.position.set(4.9, KH + 0.55, 1.4); root.add(cat);
  const fur = kit.mat(ctx, { color: 0xd08a4a, rough: 0.9 });
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), fur); b.scale.set(1, 0.75, 1.5); b.position.y = 0.12; add(b, { to: cat }); }
  const catHead = new THREE.Group(); catHead.position.set(0, 0.26, -0.2); cat.add(catHead);
  { const h = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), fur); add(h, { to: catHead }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), fur); e.position.set(s * 0.05, 0.08, 0); add(e, { to: catHead }); } }

  // ---- lamp posts: iron, a lantern head. The near one is a real spot (its pool and its shadow); the far ones glow
  const lampHeadM = new THREE.MeshBasicMaterial({ color: lin([255, 214, 150]).multiplyScalar(2.2), toneMapped: false });
  function lampPost(x, z, name) {
    const g = named(new THREE.Group(), name); g.position.set(x, KH, z); root.add(g);
    cyl(0.12, 0.16, 0.6, W.iron, 0, 0.3, 0, { to: g }); cyl(0.08, 0.1, 4.2, W.iron, 0, 2.3, 0, { to: g });
    box(0.5, 0.05, 0.05, W.iron, -Math.sign(x) * 0.22, 4.3, 0, { to: g });
    const head = cyl(0.16, 0.1, 0.34, lampHeadM, -Math.sign(x) * 0.42, 4.12, 0, { to: g, cast: false, seg: 6 }); cyl(0.2, 0.02, 0.12, W.iron, -Math.sign(x) * 0.42, 4.34, 0, { to: g, seg: 6 });
    return { g, head };
  }
  const lampNear = lampPost(KX + 0.3, -3.6, 'lamp-near');
  for (const [x, z, k] of [[-1, -7, 1], [1, -14, 2], [-1, -27, 3], [1, -38, 4], [-1, -47, 5]]) lampPost(x * (KX + 0.3), z, `lamp-${k}`);
  const lampSpot = new THREE.SpotLight(col([255, 196, 130]), 26, 10, 0.75, 0.6, 2); lampSpot.position.set(KX - 0.12, 4.0 + KH, -3.6); lampSpot.target.position.set(KX - 0.6, 0, -3.2); root.add(lampSpot, lampSpot.target);
  const lampFar = new THREE.PointLight(col([255, 190, 120]), 7, 8, 2); lampFar.position.set(KX - 0.1, 4.0, -14); root.add(lampFar);


  // ---- street furniture that throws the long shadows toward you: bollards along the right kerb, a cafe outside the shop
  // (tables under parasols), a bench
  for (let z = -1.0; z > -30; z -= 2.4) cyl(0.1, 0.12, 0.85, W.iron, KX + 0.2, KH + 0.42, z, { seg: 10 });
  const parasolM = [kit.mat(ctx, { color: 0xe8dcc4, rough: 0.8, side: 'double' }), kit.mat(ctx, { color: 0xc84a42, rough: 0.8, side: 'double' })];
  for (const [z, k] of [[-5.6, 0], [-8.0, 1], [-16.6, 0], [-19.0, 1]]) {
    const x = -KX - 1.1, top = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.45, 8, 1, true), parasolM[k]); top.position.set(x, KH + 2.35, z); add(top);
    cyl(0.025, 0.025, 2.3, W.iron, x, KH + 1.15, z, { seg: 6 }); cyl(0.4, 0.4, 0.04, W.trim, x, KH + 0.74, z, { seg: 18 }); cyl(0.04, 0.05, 0.72, W.iron, x, KH + 0.37, z, { seg: 6 });
    for (const dz of [-0.6, 0.6]) { box(0.38, 0.04, 0.38, W.wood, x + 0.1, KH + 0.45, z + dz); box(0.38, 0.4, 0.04, W.wood, x + 0.1, KH + 0.67, z + dz + Math.sign(dz) * 0.18); for (const [a, b] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) box(0.03, 0.45, 0.03, W.iron, x + 0.1 + a, KH + 0.22, z + dz + b); }
  }
  { const bench = named(new THREE.Group(), 'bench'); bench.position.set(-KX - 0.5, KH, -22); root.add(bench); for (let k = 0; k < 4; k++) box(0.5, 0.05, 1.8, W.wood, 0.1 * k - 0.15, 0.45 + (k > 2 ? 0.3 : 0), 0, { to: bench }); for (const dz of [-0.75, 0.75]) box(0.5, 0.45, 0.06, W.iron, 0, 0.22, dz, { to: bench }); }

  // ---- the palm: a trunk leaning out over the pavement, a crown of fronds (left, near the shop)
  const palm = named(new THREE.Group(), 'palm'); palm.position.set(-KX - 0.6, KH, -3.4); root.add(palm);
  const bark = kit.mat(ctx, { color: 0x8a7060, rough: 0.9 }), frondM = kit.mat(ctx, { color: 0x4c8a54, rough: 0.8, side: 'double' });
  { const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 3, 0), new THREE.Vector3(0.9, 6.2, 0.3)); add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.16, 8), bark), { to: palm });
    const crown = new THREE.Group(); crown.position.set(0.9, 6.2, 0.3); palm.add(crown);
    for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5, 8, 1), frondM); f.geometry.translate(1.3, 0, 0); const a = i / 9 * Math.PI * 2; f.rotation.set(Math.PI / 2 + 0.1, 0, a); f.rotateY(0.5 + 0.2 * rand()); add(f, { to: crown }); } }
  kit.sway(ctx, frondM, { amp: 0.12, speed: 1.1, wave: 1.4, hang: 'none', dir: [0, 1, 0], across: 0, seed: 21 });

  // ---- the exit sign over the left side of the road: TEROIR, an arrow up and to the left (the way to teroir.com)
  const signTex = kit.tex(ctx, 512, 256, (c, w, h) => { c.fillStyle = '#16704c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e6f2e8'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#eef6ee'; c.font = 'bold 110px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TEROIR', w / 2 + 40, h / 2 + 6);
    c.lineWidth = 16; c.strokeStyle = '#eef6ee'; c.beginPath(); c.moveTo(110, 170); c.lineTo(50, 90); c.stroke(); c.beginPath(); c.moveTo(42, 140); c.lineTo(48, 86); c.lineTo(100, 88); c.stroke(); });
  const exit = named(new THREE.Group(), 'exit-sign'); exit.position.set(-1.2, 0, -8); root.add(exit);
  box(2.4, 1.2, 0.08, kit.mat(ctx, { color: 0xffffff, map: signTex, rough: 0.5, emissive: 0xffffff, power: 0.25 }), 0, 4.6, 0, { to: exit });
  exit.children[0].material.emissiveMap = signTex;
  cyl(0.09, 0.09, 5.2, W.iron, -KX + 0.9, 2.6, 0.06, { to: exit }); box(KX + 0.6, 0.08, 0.08, W.iron, (-KX + 0.9) / 2, 5.1, 0.06, { to: exit });
  const teroirHit = new THREE.Group(); hitBox(teroirHit, 2.6, 1.4, 0.4, 0, 4.6, 0); exit.add(teroirHit);
  thing({ id: 'teroir', kind: 'link', mesh: teroirHit, flash: [150, 255, 190], light: 'teroir' });
  light('teroir', true, () => {});

  // ---- the teal neon arch across the lane: the way to the lab
  const ARZ = -24;
  const archM = new THREE.MeshStandardMaterial({ color: col([60, 200, 190]), emissive: col([80, 255, 230]), emissiveIntensity: 2.6, roughness: 0.4 });
  const arch = named(new THREE.Group(), 'arch'); arch.position.set(0, 0, ARZ); root.add(arch);
  { const curve = new THREE.CatmullRomCurve3([[-W2 + 0.4, KH], [-W2 + 0.3, 4.2], [-2.6, 6.2], [0, 6.9], [2.6, 6.2], [W2 - 0.3, 4.2], [W2 - 0.4, KH]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.07, 8), archM), { to: arch, cast: false });
    const inner = new THREE.CatmullRomCurve3([[-W2 + 0.75, KH], [-W2 + 0.65, 4.0], [-2.4, 5.8], [0, 6.45], [2.4, 5.8], [W2 - 0.65, 4.0], [W2 - 0.75, KH]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    add(new THREE.Mesh(new THREE.TubeGeometry(inner, 64, 0.045, 8), archM), { to: arch, cast: false }); }
  const labSign = kit.neonText(ctx, 'THE LAB', { color: [90, 255, 230], height: 0.6 }); labSign.group.position.set(0, 5.4, 0); arch.add(labSign.group); ups.push((dt, t) => labSign.update(dt, t)); labSign.group.remove(labSign.light);
  const archLight = new THREE.PointLight(col([80, 255, 220]), 6, 10, 2); archLight.position.set(0, 4.5, ARZ + 0.8); root.add(archLight);
  const labHit = new THREE.Group(); hitBox(labHit, 2 * W2 - 0.6, 6.6, 0.8, 0, 3.4, 0); arch.add(labHit);
  thing({ id: 'lab', kind: 'door', mesh: labHit, spot: 'arch', flash: [120, 255, 214], light: 'lab' });
  let chase = 0; light('lab', true, () => {});

  // ---- the cinema on the right (z -28.5 .. -40): a tall front, the marquee out over the pavement, STUDIO on it in bulbs
  const cinema = named(new THREE.Group(), 'cinema'); root.add(cinema);
  const deco = kit.mat(ctx, { color: 0x9c7088, rough: 0.8 });
  box(8, 14, 11.5, deco, W2 + 4, 7, -34.25, { to: cinema });
  for (let k = 0; k < 5; k++) box(0.3, 9, 0.5, W.trim, W2 + 0.1, 9.5, -29.6 - k * 2.3, { to: cinema });   // deco fins
  const marquee = named(new THREE.Group(), 'marquee'); marquee.position.set(W2 - 1.4, 4.0, -34); cinema.add(marquee);
  box(2.8, 1.2, 6, kit.mat(ctx, { color: 0xc8a8b8, rough: 0.6 }), 0, 0, 0, { to: marquee });
  const bulbM = new THREE.MeshBasicMaterial({ color: lin([255, 220, 150]).multiplyScalar(2.4), toneMapped: false });
  const BULBS = 44, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), bulbM, BULBS); { const q = new THREE.Object3D(); for (let i = 0; i < BULBS; i++) { const u = i / BULBS, onFront = u < 0.5; q.position.set(onFront ? -1.42 : -1.4 + (u - 0.5) * 2 * 2.8, onFront ? 0.55 - (i % 2) * 1.1 : 0.62, onFront ? -2.9 + u * 2 * 5.8 : 3.02); q.updateMatrix(); bulbs.setMatrixAt(i, q.matrix); bulbs.setColorAt(i, new THREE.Color(1, 1, 1)); } } bulbs.castShadow = false; marquee.add(bulbs);
  const studioSign = kit.neonText(ctx, 'STUDIO', { color: [255, 200, 120], height: 0.62 }); studioSign.group.position.set(0, 0, 3.03); marquee.add(studioSign.group); ups.push((dt, t) => studioSign.update(dt, t)); studioSign.group.remove(studioSign.light);
  const studioSide = kit.neonText(ctx, 'STUDIO', { color: [255, 120, 180], height: 0.8 }); studioSide.group.position.set(-1.43, 0, 0); studioSide.group.rotation.y = -Math.PI / 2; marquee.add(studioSide.group); ups.push((dt, t) => studioSide.update(dt, t)); studioSide.group.remove(studioSide.light);
  const cinemaDoorM = new THREE.MeshBasicMaterial({ color: lin([255, 120, 170]).multiplyScalar(1.1), toneMapped: false });
  box(0.06, 2.6, 3.2, cinemaDoorM, W2 - 0.02, 1.3 + KH, -34, { cast: false, to: cinema });
  const marqueeLight = new THREE.PointLight(col([255, 190, 140]), 8, 9, 2); marqueeLight.position.set(W2 - 2.2, 2.6, -32); root.add(marqueeLight);
  const studioHit = new THREE.Group(); hitBox(studioHit, 1.0, 3.0, 3.6, W2 - 0.3, 1.5, -34); cinema.add(studioHit);
  thing({ id: 'studio', kind: 'door', mesh: studioHit, spot: 'cinema', flash: [255, 120, 190], light: 'studio' });
  light('studio', true, () => {});

  // ---- the tower on the left (z -36 .. -48): forty metres, lit floors, the rooftop club on top with searchlights
  const tower = named(new THREE.Group(), 'tower'); root.add(tower);
  const TX = -W2 - 5, TZ = -42, TH = 38;
  box(10, TH, 12, kit.mat(ctx, { color: 0x6c6890, rough: 0.7 }), TX, TH / 2, TZ, { to: tower });
  for (let y = 4.5; y < TH - 2; y += 3.2) for (let z = TZ + 5; z > TZ - 5.5; z -= 1.9) wins.push({ x: -W2 - 0.01, y, z, ry: Math.PI / 2, on: rand() < 0.4, warm: rand() < 0.6, seed: wins.length });
  for (let y = 4.5; y < TH - 2; y += 3.2) for (let x = TX + 4; x > TX - 4.5; x -= 1.9) wins.push({ x, y, z: TZ + 6.01, ry: 0, on: rand() < 0.4, warm: rand() < 0.6, seed: wins.length });
  box(10.6, 0.5, 12.6, W.trim, TX, TH + 0.25, TZ, { to: tower });
  const club = new THREE.Group(); club.position.set(TX, TH + 0.5, TZ); tower.add(club);
  box(6, 2.8, 6, new THREE.MeshBasicMaterial({ color: lin([200, 80, 255]).multiplyScalar(1.3), toneMapped: false }), 0, 1.4, 0, { to: club, cast: false });   // the club's glass box, lit magenta
  box(6.6, 0.2, 6.6, W.trim, 0, 2.9, 0, { to: club });
  const roofSign = kit.neonText(ctx, 'ROOFTOP', { color: [255, 120, 220], height: 1.1 }); roofSign.group.position.set(TX + 2, TH + 4.2, TZ + 3.1); root.add(roofSign.group); ups.push((dt, t) => roofSign.update(dt, t)); roofSign.group.remove(roofSign.light);
  // searchlights: three long beams from the roof's corners, sweeping the sky (the hero motion, with the sun on the water)
  const beamTex = kit.tex(ctx, 32, 256, (c, w, h) => { for (let y = 0; y < h; y++) { const a = Math.pow(1 - y / h, 1.6); for (let x = 0; x < w; x++) { const e = 1 - Math.pow(Math.abs(x / (w - 1) - 0.5) * 2, 2); c.fillStyle = `rgba(255,255,255,${(a * e).toFixed(3)})`; c.fillRect(x, y, 1, 1); } } });
  const beamM = new THREE.MeshBasicMaterial({ map: beamTex, color: lin([210, 220, 255]).multiplyScalar(0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const searchlights = named(new THREE.Group(), 'searchlights'); root.add(searchlights);
  const beams = [[-3, -3, 0.0, 0.31], [3, -3, 2.1, 0.23], [0, 3, 4.0, 0.27]].map(([dx, dz, ph, sp], i) => {
    const pivot = new THREE.Group(); pivot.position.set(TX + dx, TH + 3.2, TZ + dz); searchlights.add(pivot);
    const geo = new THREE.ConeGeometry(4, 90, 18, 1, true); geo.translate(0, -45, 0); geo.rotateX(Math.PI);   // apex at the lamp, opening upward
    const cone = new THREE.Mesh(geo, beamM); cone.castShadow = false; pivot.add(cone);
    // the cone's texture runs bright at the lamp: v of ConeGeometry is 0 at the base, 1 at the apex; flip it so the apex is bright
    return { pivot, ph, sp, seed: 31 + i };
  });

  // ---- the vip door at the tower's foot: gold canopy, a lit door, a velvet rope (teroir.com, coaching)
  const vip = named(new THREE.Group(), 'vip'); vip.position.set(-W2, 0, -38.2); root.add(vip);
  const goldM = kit.gold(ctx);
  box(1.4, 0.12, 2.2, goldM, 0.7, 3.0, 0, { to: vip });
  box(0.06, 2.4, 1.3, new THREE.MeshBasicMaterial({ color: lin([255, 200, 110]).multiplyScalar(1.4), toneMapped: false }), 0.02, 1.2 + KH, 0, { cast: false, to: vip });
  for (const dz of [-0.9, 0.9]) cyl(0.04, 0.05, 1.0, goldM, 1.2, 0.5 + KH, dz, { to: vip });
  { const rope = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.2, 0.95 + KH, -0.9), new THREE.Vector3(1.3, 0.7 + KH, 0), new THREE.Vector3(1.2, 0.95 + KH, 0.9)), 12, 0.03, 6); add(new THREE.Mesh(rope, kit.velvet(ctx, 0xa01828)), { to: vip }); }
  const vipHit = new THREE.Group(); hitBox(vipHit, 1.6, 3.0, 2.4, 0.7, 1.5, 0); vip.add(vipHit);
  thing({ id: 'vip', kind: 'door', mesh: vipHit, spot: 'tower', flash: [255, 200, 90], light: 'vip' });
  light('vip', true, () => {});
  // the tower's own door (the lift to the rooftop), lit
  const roofDoor = new THREE.Group(); root.add(roofDoor);
  box(0.06, 2.6, 2.0, new THREE.MeshBasicMaterial({ color: lin([255, 150, 220]).multiplyScalar(1.2), toneMapped: false }), -W2 + 0.02, 1.3 + KH, -42.5, { cast: false, to: roofDoor });
  const roofHit = new THREE.Group(); hitBox(roofHit, 1.0, 3.0, 2.4, -W2 + 0.3, 1.5, -42.5); roofDoor.add(roofHit);
  thing({ id: 'rooftop', kind: 'door', mesh: roofHit, spot: 'tower', flash: [255, 130, 220], light: 'roofdoor' });
  light('roofdoor', true, () => {});

  // ---- the signal dish on the sea wall (socials): a way to the end of the lane, where the channels are the bright stars
  const dish = named(new THREE.Group(), 'dish'); dish.position.set(3.2, 0.6, SEA - 4.0); root.add(dish);
  cyl(0.06, 0.08, 2.4, W.iron, 0, 1.2, 0, { to: dish });
  { const d = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 8, 0, Math.PI * 2, 0, 0.9), kit.mat(ctx, { color: 0xd8dce4, rough: 0.4, side: 'double' })); d.position.y = 2.6; d.rotation.set(-0.9, 0, 0.3); add(d, { to: dish }); }
  const dishLampM = new THREE.MeshBasicMaterial({ color: lin([120, 255, 255]).multiplyScalar(2.5), toneMapped: false });
  const dishLamp = cyl(0.08, 0.08, 0.12, dishLampM, 0, 3.4, 0, { to: dish, cast: false });
  const dishHit = new THREE.Group(); hitBox(dishHit, 2.4, 4, 2.4, 0, 2, 0); dish.add(dishHit);
  thing({ id: 'socials', kind: 'way', go: 'sea', mesh: dishHit, label: 'socials ›', at: [3.2, 4.4, SEA - 4], flash: [120, 255, 255] });
  // the channels: five bright stars low over the sea (as the 2D sky has them), each its own colour, each a link
  const CH = [['instagram', 'instagram', -9, 16, [255, 110, 190]], ['tiktok', 'tiktok', -3, 22, [110, 240, 255]], ['youtube', 'youtube', 3, 18, [255, 96, 84]], ['x', 'x', 8, 24, [255, 240, 220]], ['video', 'latest video', 13, 15, [255, 200, 110]]];
  const chStars = CH.map(([id, label, x, y, c]) => {
    const g = new THREE.Group(); g.position.set(x, y, SEA - 60); root.add(g);
    const m = new THREE.MeshBasicMaterial({ color: lin(c).multiplyScalar(3), toneMapped: false, fog: false });
    add(new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), m), { to: g, cast: false, receive: false });
    for (const r of [0, Math.PI / 2]) { const ray = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.18), m); ray.rotation.z = r; add(ray, { to: g, cast: false, receive: false }); }
    hitBox(g, 5, 5, 2);
    thing({ id, kind: 'link', mesh: g, flash: c, light: id });
    light(id, true, () => {});
    return { g, m, c };
  });

  // ---- the windows: every pane in one instanced mesh; some lit, some dark, a few switch on and off as the dusk deepens
  const winI = new THREE.InstancedMesh(winG, winM, wins.length); { const q = new THREE.Object3D(); wins.forEach((w, i) => { q.position.set(w.x, w.y, w.z); q.rotation.set(0, w.ry, 0); q.updateMatrix(); winI.setMatrixAt(i, q.matrix); }); }
  const WARM = lin([255, 190, 120]).multiplyScalar(1.1), COOL = lin([150, 200, 255]).multiplyScalar(0.9), DARK = lin([70, 64, 110]);
  const paintWin = (i, on) => winI.setColorAt(i, on ? (wins[i].warm ? WARM : COOL) : DARK);
  wins.forEach((w, i) => paintWin(i, w.on)); winI.castShadow = false; winI.name = 'windows'; root.add(winI);
  const switchers = wins.map((w, i) => i).filter(() => rand() < 0.12).map(i => ({ i, b: kit.blink({ seed: 100 + i, on: 14, off: 9, jitter: 0.8 }) }));

  // ---- the sky: a luminous dome, orange at the sun's horizon through rose to violet and a deep blue (never black)
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: new THREE.Vector3(-0.015, 0.05, -1).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
      void main(){ float h = clamp(vD.y, -0.2, 1.0), s = max(dot(vD, uSun), 0.0);
        vec3 hor = vec3(1.0, 0.42, 0.16), rose = vec3(0.62, 0.22, 0.36), vio = vec3(0.22, 0.12, 0.42), top = vec3(0.06, 0.07, 0.22);
        vec3 c = mix(hor, rose, smoothstep(0.0, 0.08, h)); c = mix(c, vio, smoothstep(0.06, 0.3, h)); c = mix(c, top, smoothstep(0.28, 0.9, h));
        c += vec3(1.0, 0.55, 0.22) * (pow(s, 8.0) * 0.9 + pow(s, 64.0) * 2.0) * (1.0 - smoothstep(0.0, 0.35, h));
        if (vD.y < 0.0) c = mix(c, vec3(0.16, 0.12, 0.26), smoothstep(0.0, 0.06, -vD.y));
        gl_FragColor = vec4(c * 1.15, 1.0); }` });
  const sky = named(new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), skyM), 'sky'); sky.renderOrder = -10; add(sky, { cast: false, receive: false });
  // the sun: a disc on the horizon at the end of the lane, and the light it throws back up the street
  const sunDir = new THREE.Vector3(-0.015, 0.05, -1).normalize();
  const sunDisc = named(new THREE.Mesh(new THREE.CircleGeometry(16, 32), new THREE.MeshBasicMaterial({ color: lin([255, 236, 190]).multiplyScalar(4), toneMapped: false, fog: false })), 'sun');
  sunDisc.position.copy(sunDir).multiplyScalar(650); sunDisc.position.y = 10; sunDisc.lookAt(0, 0, 0); add(sunDisc, { cast: false, receive: false });
  const sun = new THREE.DirectionalLight(col([255, 176, 104]), 14); sun.position.set(-0.8, 9.5, -60); sun.target.position.set(0, 0, -6); root.add(sun, sun.target);
  if (kit.shadowCaster(ctx, sun)) { const c = sun.shadow.camera; c.left = -9; c.right = 9; c.top = 16; c.bottom = -8; c.near = 0.5; c.far = 140; c.updateProjectionMatrix(); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; }
  if (tier >= 2) kit.shadowCaster(ctx, lampSpot);
  const hemi = new THREE.HemisphereLight(col([150, 130, 230]), col([150, 110, 100]), 0.9); root.add(hemi);
  // the sea: from the wall to the horizon, a dark blue that takes the sky, and the sun's road on it
  const seaM = kit.mat(ctx, { color: 0x4a5a8c, rough: 0.25, metal: 0.1 });
  const sea = named(new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), seaM), 'sea'); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.4, SEA - 4 - 350); add(sea, { cast: false });
  const roadTex = kit.tex(ctx, 64, 256, (c, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.exp(-Math.pow((x / (w - 1) - 0.5) * 4, 2)), a = e * Math.pow(y / h, 0.6); c.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; c.fillRect(x, y, 1, 1); } });
  const sunRoadM = new THREE.MeshBasicMaterial({ map: roadTex, color: lin([255, 190, 110]).multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const sunRoad = new THREE.Mesh(new THREE.PlaneGeometry(60, 640), sunRoadM); sunRoad.rotation.x = -Math.PI / 2; sunRoad.position.set(sunDir.x * 330, -0.38, SEA - 4 - 320); add(sunRoad, { cast: false, receive: false });

  // ---- alive: stars, moths round the near lamp, steam from a grate
  const stars = kit.particles(ctx, { count: 260, box: { x: [-500, 500], y: [120, 520], z: [-650, 100] }, drift: [0, 0, 0], wobble: 0, size: 2.4, color: [235, 230, 255], power: 1.4, twinkle: 0.85, seed: 41, name: 'stars' });
  root.add(stars.points);
  const moths = kit.particles(ctx, { count: 24, box: { x: [KX - 0.7, KX + 0.4], y: [3.6, 4.6], z: [-4.1, -3.1] }, drift: [0.15, 0.1, -0.12], wobble: 0.25, size: 0.04, color: [255, 236, 200], power: 1.6, twinkle: 0.3, seed: 42, name: 'moths' });
  root.add(moths.points);
  const steam = kit.particles(ctx, { count: 60, box: { x: [-1.4, -0.4], y: [0.05, 2.6], z: [-11.6, -10.6] }, drift: [0.03, 0.45, 0], wobble: 0.15, size: 0.22, color: [200, 190, 220], power: 0.25, twinkle: 0.2, fade: 'top', seed: 43, name: 'steam' });
  root.add(steam.points);
  box(1.0, 0.02, 1.0, W.iron, -0.9, 0.005, -11.1, { cast: false });   // the grate the steam comes from

  // ---- where you stand, and the walks between (eye at 1.6 on the pavement; the doors are places you walk to)
  const E = 1.6 + KH;
  const spots = {
    street: { pos: [2.9, E, 3.4], look: [-0.6, 2.6, -40], yaw: [-60, 60], pitch: [-25, 30], fov: 58, portrait: { vfov: 96, pitch: 4 } },
    kiosk: { pos: [3.3, E, 1.2], look: [3.7, 1.4, -1.6], yaw: [-50, 50], pitch: [-30, 20] },
    shop: { pos: [-1.0, E, -10.2], look: [-W2, 1.6, -12.8], yaw: [-60, 60], pitch: [-20, 25] },
    arch: { pos: [0.6, E, -18.5], look: [0, 3.6, ARZ], yaw: [-60, 60], pitch: [-15, 35] },
    cinema: { pos: [0.6, E, -30.2], look: [W2, 2.6, -34], yaw: [-60, 60], pitch: [-15, 35] },
    tower: { pos: [-0.6, E, -36.2], look: [-W2, 2.4, -40.5], yaw: [-60, 60], pitch: [-15, 50] },
    sea: { pos: [0.5, E, SEA + 0.5], look: [2, 14, SEA - 60], yaw: [-60, 60], pitch: [-25, 30], portrait: { vfov: 90, pitch: 0 } },
  };
  const paths = {
    'street>shop': [[0.8, E, -6]],
    'street>arch': [[1.2, E, -10]],
    'street>cinema': [[1.0, E, -14], [0.8, E, -24]],
    'street>tower': [[0.5, E, -14], [0, E, -26]],
    'street>sea': [[0.5, E, -16], [0.3, E, -34]],
  };

  // ---- the environment (what metal and the sea reflect): the dusk sky, the sun, the lamps
  const environment = kit.envMap(ctx, { sky: [60, 50, 120], horizon: [255, 140, 90], floor: [70, 60, 80], spots: [[0.5, 0.48, 0.06, [255, 220, 160]], [0.25, 0.4, 0.03, [255, 120, 200]], [0.75, 0.42, 0.03, [80, 255, 230]]] });

  let breeze = 0.4, magK = 1;
  const dishBlink = kit.blink({ seed: 5, on: 0.4, off: 1.4 }), lampFlick = kit.flicker({ seed: 3, rate: 3, depth: 0.12 });
  const nBreeze = kit.noise(7), nSun = kit.noise(9);
  return {
    root, spots, start: 'street', paths, things, lights,
    camera: { near: 0.1, far: 1500, portrait: { vfov: 96, pitch: 4 } },   // the street sees to the horizon; a tall phone gets the tower and the sky
    background: col([40, 30, 70]),
    fog: new THREE.Fog(col([150, 100, 130]), 30, 260),
    environment, environmentIntensity: 0.8,
    grade: { exposure: 1.0 },
    freezeAt: 7.3,
    update(dt, t) {
      for (const u of ups) u(dt, t);
      if (reduced) return;
      breeze = 0.25 + 0.5 * nBreeze(t * 0.1);
      // the searchlights sweep: each its own speed and phase, a slow nod as well
      for (const b of beams) { b.pivot.rotation.set(-0.35 + 0.22 * Math.sin(t * b.sp * 0.7 + b.ph), t * b.sp + b.ph, 0, 'YXZ'); b.pivot.rotation.z = 0.32 * Math.sin(t * b.sp + b.ph); }
      // the magazine pulses; the dish's lamp blinks; the windows switch
      magK = kit.ease(magK, magOn, dt, 4); magM.emissiveIntensity = (0.9 + 0.5 * nSun(t * 0.8)) * (0.3 + 0.7 * magK);
      dishLampM.color.copy(lin([120, 255, 255])).multiplyScalar(0.3 + 2.5 * dishBlink(t));
      for (const s of switchers) paintWin(s.i, s.b(t) ? !wins[s.i].on : wins[s.i].on);
      if (switchers.length) winI.instanceColor.needsUpdate = true;
      lampSpot.intensity = 26 * lampFlick(t);
      catHead.rotation.y = 0.5 * Math.sin(t * 0.13) * nBreeze(t * 0.2);
    },
    status: () => `stars ${stars.live} · breeze ${breeze.toFixed(1)}`,
    dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } }); environment.dispose(); },
  };
}
