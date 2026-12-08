// den.js: THE DEN in real 3D, a private lounge behind the black curtain at the back of the shop's BACKROOM (the chain
// drops once the pass is bought on this device; the curtain behind you takes you back there). Rebuilt 12-08 as a ROOM
// (mentor-aa: "it is still a logo"): macassar-ebony panelling with gold beads, the vault door set INTO the back wall off
// centre left, an art-deco fireplace on the right with a sunburst relief lit by two uplights, two club chairs and a low
// table on a deco rug, a floor lamp, a stained-glass laylight overhead whose leading throws its pattern on the rug (the
// key light), and the all-access pass on its plinth near you under its own spot.
// Light: key = the laylight (shadow caster 1), the fire (caster 2: its flicker moves the chairs' shadows), fills = the
// pass spot, two uplights, the vault's face light, the lamp. Motion (owner 12-07): hero = the vault wheel turning with its
// bolts catching the light one after another; ambient = fire and flames, the curtain, dust in the laylight's shaft, smoke
// from the cigar, sparkles round the pass; reaction = lean in to the pass (a tap) and it spins up in a burst of sparkles.
// Same coordinates as when it was part of the shop (the room runs z -13 .. -19.5).
// Ids are the 2D shop's: bundle (kind guide, light g-bundle), back (the way out).
export const meta = { id: 'den', name: 'free.street: the den' };
export const inventory = ['way-out', 'den-vault', 'vault-wheel', 'den-fire', 'den-relief', 'den-laylight', 'shop-plinth', 'shop-chair', 'den-lamp', 'den-table', 'rug', 'pass', 'den-spot', 'key-light', 'fire-light'];
export const models = ['den-stanchion', 'den-vault', 'den-back', 'den-wall', 'den-fire', 'den-relief', 'den-laylight', 'den-lamp', 'den-table', 'shop-chair', 'shop-plinth', 'shop-sconce'];

export function build(ctx) {
  const { THREE, kit, reduced } = ctx, root = new THREE.Group(), lights = {}, things = [], MO = kit.motion(ctx);
  const col = c => new THREE.Color(kit.rgb(c));
  const add = (m, { cast = true, receive = true } = {}) => { m.castShadow = cast; m.receiveShadow = receive; root.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, o); };
  const light = (id, on, set) => { lights[id] = { on, set(v) { this.on = v; set(v); } }; set(on); return lights[id]; };
  const hitBox = (group, w, h, d, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); b.visible = false; b.position.set(x, y, z); group.add(b); return b; };
  const prop = (name, mats, x, y, z, ry = 0, o) => { const g = ctx.models[name].clone(); g.name = name; const r = kit.model(ctx, g, mats, o); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return r; };
  const spot = (name, c, power, angle, pen, from, to, decay = 0) => { const L = new THREE.SpotLight(col(c), power, 0, angle, pen, decay); L.position.set(...from); L.target.position.set(...to); L.name = name; root.add(L, L.target); return L; };

  // ---- materials (the albedo floor: lit non-metals 0x38 or more, big surfaces 0x60 or more; the textures carry the darks)
  const ebony = kit.tex(ctx, 512, 512, (c, W, H) => {   // macassar ebony: dark brown with warm streaks running up the panel
    c.fillStyle = '#6a4630'; c.fillRect(0, 0, W, H); const r = ctx.rand(31);
    for (let x = 0; x < W; ) { const w = 3 + r() * 22, l = r(); c.fillStyle = l > 0.55 ? `rgb(${170 + l * 40 | 0},${112 + l * 30 | 0},${64 + l * 16 | 0})` : `rgb(${70 + l * 40 | 0},${44 + l * 24 | 0},${26 + l * 12 | 0})`; c.fillRect(x, 0, w, H); x += w; }
  }, { repeat: [3, 1] });
  const M = {
    panel: kit.mat(ctx, { color: 0xffffff, map: ebony, rough: 0.32, metal: 0.05 }),
    gold: kit.gold(ctx), bright: kit.gold(ctx, 0.2),
    goldLine: kit.mat(ctx, { color: 0xc8a050, rough: 0.3, metal: 1, emissive: [255, 190, 96], power: 0.25 }),
    plaster: kit.mat(ctx, { color: 0x9a7656, rough: 0.9 }),
    stone: kit.mat(ctx, { color: 0xd2b48a, rough: 0.4 }),   // the fireplace: cream travertine, so the firelight has something to warm
    steel: kit.mat(ctx, { color: 0x8a847c, rough: 0.38, metal: 0.7 }),
    leather: kit.mat(ctx, { color: 0x8c4428, rough: 0.3, metal: 0.05 }),   // oxblood leather
    black: kit.velvet(ctx, 0x60507a),
    soot: kit.mat(ctx, { color: 0x403028, rough: 1 }),
    log: kit.mat(ctx, { color: 0x5a3a24, rough: 0.9, emissive: [255, 90, 20], power: 0.35 }),
    flame: new THREE.MeshBasicMaterial({ color: col([255, 150, 50]).multiplyScalar(3), toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
    top: kit.mat(ctx, { color: 0x3c3a40, rough: 0.12, metal: 0.2 }),
  };
  kit.sway(ctx, M.black, { amp: 0.05, speed: 0.47, wave: 2.1, seed: 7 });
  kit.glint(ctx, M.bright, { dir: [1, 0.25, 0], from: -3, to: 3, width: 0.35, cross: 1.2, every: 6, seed: 5 });

  // ---- the floor: black and cream marble set on the diagonal, the classic deco lobby floor
  const floorTex = kit.tex(ctx, 512, 512, (c, W, H) => {
    c.fillStyle = '#bca88a'; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4); const s = W / 4;
    for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) if ((i + j) & 1) { c.fillStyle = '#2a2624'; c.fillRect(i * s, j * s, s, s); }
    c.restore(); c.strokeStyle = 'rgba(200,160,80,0.7)'; c.lineWidth = 3; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * W / 4, 0); c.lineTo(k * W / 4, H); c.stroke(); }
  }, { repeat: [2.6, 3.25] });
  box(5.2, 0.1, 9, kit.mat(ctx, { color: 0xffffff, map: floorTex, rough: 0.5, metal: 0.05 }), 0, -0.05, -15, { cast: false });   // runs on toward you: the near wall is cut away, like a stage set

  // ---- the walls: the back wall with the vault recess (raea den-back), the panelled side walls (den-wall), the front
  prop('den-back', { wall: M.panel, trim: M.goldLine }, 0, 0, -19.5, 0, { cast: false });
  prop('den-wall', { wall: M.panel, trim: M.goldLine }, -2.6, 0, -16.25, 0, { cast: false });
  prop('den-wall', { wall: M.panel, trim: M.goldLine }, 2.6, 0, -16.25, Math.PI, { cast: false });
  // the way out, in view: two brass stanchions and a velvet rope on the near left, where you came in through the curtain
  const blackBack = new THREE.Group(); blackBack.name = 'way-out'; root.add(blackBack);
  const S0 = [0.3, -15.35], S1 = [0.9, -15.6];
  for (const [x, z] of [S0, S1]) { const g = ctx.models['den-stanchion'].clone(); g.name = 'den-stanchion'; kit.model(ctx, g, { brass: M.bright }); g.position.set(x, 0, z); blackBack.add(g); }
  { const pts = []; for (let k = 0; k <= 16; k++) { const u = k / 16; pts.push(new THREE.Vector3(S0[0] + (S1[0] - S0[0]) * u, 0.92 - 0.22 * Math.sin(Math.PI * u), S0[1] + (S1[1] - S0[1]) * u)); }
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022, 8), M.black); rope.castShadow = true; blackBack.add(rope); }
  hitBox(blackBack, 0.95, 1.1, 0.5, (S0[0] + S1[0]) / 2, 0.55, (S0[1] + S1[1]) / 2);
  things.push({ id: 'back', kind: 'way', to: { scene: 'shop', spot: 'backroom' }, go: 'door', mesh: blackBack, label: '‹ backroom', at: [(S0[0] + S1[0]) / 2, 1.12, (S0[1] + S1[1]) / 2], flash: [255, 196, 140] });

  // ---- the ceiling, open over the rug for the laylight; the laylight's glass glows, the key light sits above it
  const LX = 0, LZ = -16.4, LW = 1.8, LD = 1.3;
  box(5.2, 0.1, -10.5 - (LZ + LD / 2), M.plaster, 0, 3.25, (-10.5 + LZ + LD / 2) / 2, { cast: true });
  box(5.2, 0.1, (LZ - LD / 2) + 19.5, M.plaster, 0, 3.25, (LZ - LD / 2 - 19.5) / 2, { cast: true });
  for (const s of [-1, 1]) box(2.6 - LW / 2, 0.1, LD, M.plaster, s * (LW / 2 + (2.6 - LW / 2) / 2), 3.25, LZ, { cast: true });
  const lay = prop('den-laylight', { frame: M.gold, lead: M.gold }, LX, 3.2, LZ); lay.group.rotation.x = Math.PI; lay.group.position.y = 3.2;   // turned over: its bars hang just below the ceiling's face
  const glassTex = kit.tex(ctx, 256, 192, (c, W, H) => { const g = c.createRadialGradient ? c.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.6) : null; if (g) { g.addColorStop(0, '#fff4dc'); g.addColorStop(1, '#e0a860'); c.fillStyle = g; } c.fillRect(0, 0, W, H); });
  const layGlass = new THREE.Mesh(new THREE.PlaneGeometry(LW, LD), new THREE.MeshBasicMaterial({ map: glassTex, color: col([255, 226, 180]).multiplyScalar(0.35), toneMapped: false }));
  layGlass.rotation.x = Math.PI / 2; layGlass.position.set(LX, 3.32, LZ); root.add(layGlass);   // above the bars, facing down; casts nothing
  const key = spot('key-light', [255, 236, 204], 5, 0.3, 0.25, [0.9, 8.6, -14.9], [-0.2, 0, -16.9]); kit.shadowCaster(ctx, key);
  key.shadow.camera.near = 4.5; key.shadow.camera.far = 11;
  // the shaft: a soft additive column from the laylight down to the rug, along the key's line
  const shaftTex = kit.tex(ctx, 32, 128, (c, W, H) => { for (let y = 0; y < H; y++) { c.fillStyle = `rgba(255,255,255,${0.9 * Math.pow(1 - y / H, 1.4)})`; c.fillRect(0, y, W, 1); } });
  const shaftM = new THREE.MeshBasicMaterial({ map: shaftTex, color: col([255, 220, 170]).multiplyScalar(0.025), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 1.25, 3.2, 4, 1, true), shaftM); shaft.rotation.y = Math.PI / 4; shaft.scale.set(1.15, 1, 0.85);
  const sh = new THREE.Group(); sh.add(shaft); sh.position.set(-0.08, 1.6, -16.7); sh.rotation.set(-0.12, 0, 0.1); root.add(sh);

  // ---- the vault: set into the recess in the back wall, its wheel turning, sixteen bolts round its rim
  const VX = -1.15, VY = 1.45, VZ = -19.76;
  const vault = prop('den-vault', { frame: M.gold, door: M.steel, bolt: M.gold, wheel: M.gold }, VX, VY, VZ);
  for (const n of ['bolt', 'wheel']) { const o = vault.parts[n]; o.parent.remove(o); delete vault.parts[n]; }   // placed one by one below
  const wheel = ctx.models['den-vault'].getObjectByName('wheel').clone(); wheel.geometry = kit.creased(ctx, wheel.geometry); wheel.material = M.bright; wheel.castShadow = true;
  const wheelG = new THREE.Group(); wheelG.name = 'vault-wheel'; wheelG.position.set(VX, VY, VZ + 0.32); wheelG.add(wheel); root.add(wheelG);
  const boltGeo = kit.creased(ctx, ctx.models['den-vault'].getObjectByName('bolt').geometry), bolts = [];
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, m = new THREE.Mesh(boltGeo, kit.mat(ctx, { color: 0xd4a640, rough: 0.25, metal: 1, emissive: [255, 214, 140], power: 0 }));
    m.position.set(VX + Math.cos(a) * 0.76, VY + Math.sin(a) * 0.76, VZ + 0.225); root.add(m); bolts.push(m); }
  const faceLight = spot('vault-light', [255, 214, 170], 3, 0.42, 0.9, [-0.6, 3.0, -16.6], [VX, VY - 0.2, VZ]);

  // ---- the fireplace on the right of the back wall, the sunburst relief over it, two uplights in cups on the mantel
  const FX = 1.38;
  const fire = prop('den-fire', { stone: M.stone, back: M.soot, trim: M.gold, logs: M.log, flames: M.flame }, FX, 0, -19.5);
  const flames = fire.parts.flames; flames.castShadow = false; flames.receiveShadow = false;
  prop('den-relief', { rays: M.bright }, FX, 1.3, -19.5, 0, { cast: false });
  const ups = [-1, 1].map(s => spot('uplight', [255, 206, 140], 4, 0.55, 0.8, [FX + s * 0.75, 1.32, -19.3], [FX + s * 0.2, 2.4, -19.5]));
  const fireL = spot('fire-light', [255, 138, 52], 6, 1.05, 0.9, [FX, 0.42, -18.95], [FX - 0.9, 0, -14.6]); kit.shadowCaster(ctx, fireL);
  fireL.shadow.camera.near = 0.2; fireL.shadow.camera.far = 9;
  const embers = kit.particles(ctx, { count: 40, box: { x: [FX - 0.3, FX + 0.3], y: [0.3, 1.0], z: [-19.3, -19.1] }, drift: [0, 0.35, 0], wobble: 0.03, size: 0.018, color: [255, 150, 60], power: 2.4, twinkle: 0.8, fade: 'top', seed: 11, name: 'embers' });
  root.add(embers.points);

  // ---- the rug: oxblood with a gold deco border and fans, under the chairs and the table
  const rugTex = kit.tex(ctx, 512, 384, (c, W, H) => {
    c.fillStyle = '#7a1e22'; c.fillRect(0, 0, W, H); c.fillStyle = '#d8b062'; c.fillRect(14, 14, W - 28, H - 28); c.fillStyle = '#20302c'; c.fillRect(30, 30, W - 60, H - 60);
    c.fillStyle = '#7a1e22'; c.fillRect(44, 44, W - 88, H - 88);
    c.strokeStyle = '#e0bc70'; c.lineWidth = 6;
    for (const [cx, cy, a0] of [[44, 44, 0], [W - 44, 44, Math.PI / 2], [W - 44, H - 44, Math.PI], [44, H - 44, -Math.PI / 2]]) for (let r = 30; r <= 90; r += 30) { c.beginPath(); c.arc(cx, cy, r, a0, a0 + Math.PI / 2); c.stroke(); }
    c.lineWidth = 5; c.beginPath(); c.moveTo(W / 2, 70); c.lineTo(W - 110, H / 2); c.lineTo(W / 2, H - 70); c.lineTo(110, H / 2); c.closePath(); c.stroke();
    c.beginPath(); c.moveTo(W / 2, 110); c.lineTo(W - 170, H / 2); c.lineTo(W / 2, H - 110); c.lineTo(170, H / 2); c.closePath(); c.stroke();
    for (let x = 64; x < W - 50; x += 26) { c.fillStyle = '#e0bc70'; c.fillRect(x, 20, 10, 6); c.fillRect(x, H - 26, 10, 6); }
  });
  const rug = box(3.6, 0.02, 4.2, kit.mat(ctx, { color: 0xffffff, map: rugTex, rough: 0.95 }), 0.15, 0.01, -16.2, { cast: false }); rug.name = 'rug';

  // ---- two club chairs facing each other across the table in front of the fire; the table; the floor lamp; sconces
  prop('shop-chair', { leather: M.leather, feet: M.gold }, 0.45, 0, -17.6, Math.PI / 2 + 0.45);
  prop('shop-chair', { leather: M.leather, feet: M.gold }, 1.75, 0, -16.35, Math.PI + 0.5);
  prop('den-table', { top: M.top, base: M.gold, ash: M.gold, cigar: kit.mat(ctx, { color: 0x6a4028, rough: 0.8 }) }, 1.1, 0, -16.95);
  const smoke = kit.particles(ctx, { count: 70, box: { x: [1.22, 1.36], y: [0.55, 1.6], z: [-16.97, -16.83] }, drift: [0.02, 0.16, 0], wobble: 0.06, size: 0.035, color: [200, 196, 210], power: 0.5, twinkle: 0.3, fade: 'top', seed: 13, name: 'smoke' });
  root.add(smoke.points);
  const shade = kit.mat(ctx, { color: 0xf0dcb4, rough: 0.8, emissive: [255, 200, 140], power: 0.5 });
  prop('den-lamp', { metal: M.gold, shade }, 0.25, 0, -19.05);
  const lampL = new THREE.PointLight(col([255, 196, 130]), 2.2, 4.5, 1.5); lampL.position.set(0.25, 1.5, -19.0); lampL.name = 'lamp-light'; root.add(lampL);
  const frost = kit.mat(ctx, { color: 0xf2e2c4, rough: 0.8, emissive: [255, 204, 150], power: 0.3 });
  for (const sd of [-1, 1]) prop('shop-sconce', { gold: M.gold, shade: frost }, sd * 2.6, 1.95, -18.1, -sd * Math.PI / 2);

  // ---- the plinth near you, and on it the pass: a gold card edged in light, turning in its own spot, sparkles round it
  const PL = new THREE.Vector3(-0.55, 0, -16.3); prop('shop-plinth', { stone: kit.mat(ctx, { color: 0x9a7a66, rough: 0.3, metal: 0.1 }), gold: M.bright }, PL.x, 0, PL.z).group.scale.set(0.55, 0.82, 0.55);   // a short dark-marble drum, gold fillets catching the fire
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.28), kit.velvet(ctx, 0x6a3048)); cushion.position.set(PL.x, 0.85, PL.z); add(cushion);
  const pass = new THREE.Group(); pass.position.set(PL.x, 1.12, PL.z); pass.scale.setScalar(1.45); pass.rotation.x = -0.3; pass.name = 'pass'; root.add(pass);
  const face = kit.tex(ctx, 256, 160, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#141414';
    c.fillRect(10, 10, W - 20, 16); c.fillRect(10, H - 26, W - 20, 16); c.fillRect(10, 10, 16, H - 20); c.fillRect(W - 26, 10, 16, H - 20);
    c.font = 'bold 104px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('W', W / 2, H / 2 + 6); });
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.21, 0.02), kit.mat(ctx, { map: face, color: 0xd8b04a, rough: 0.22, metal: 1, emissive: [255, 196, 80], power: 0.15 })); card.castShadow = true; pass.add(card);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.352, 0.222, 0.006), new THREE.MeshBasicMaterial({ color: col([255, 214, 120]).multiplyScalar(2.2), toneMapped: false })); pass.add(edge); edge.position.z = -0.004;
  hitBox(pass, 0.6, 0.6, 0.5, 0, -0.05, 0);
  let passOn = 0, passK = 0, near = 0, spin = 0, ang = 0; const camAt = new THREE.Vector3();
  card.onBeforeRender = (r, s, cam) => { camAt.setFromMatrixPosition(cam.matrixWorld); };   // where the visitor stands: leaning in to the pass (a tap) spins it up
  light('g-bundle', false, v => { passOn = v ? 1 : 0; });
  things.push({ id: 'bundle', kind: 'guide', mesh: pass, light: 'g-bundle', flash: [255, 205, 96], spot: 'den', label: 'the pass ›', at: [PL.x + 0.05, 0.62, PL.z + 0.2] });
  const passSpot = spot('den-spot', [255, 226, 180], 40, 0.14, 0.5, [PL.x + 0.4, 3.15, PL.z + 0.5], [PL.x, 1.0, PL.z], 2)   // falls off with distance: the pass bright, the floor under it not;
  const sparkles = kit.particles(ctx, { count: 50, box: { x: [PL.x - 0.35, PL.x + 0.35], y: [0.88, 1.45], z: [PL.z - 0.3, PL.z + 0.3] }, drift: [0, 0.06, 0], wobble: 0.05, size: 0.016, color: [255, 226, 150], power: 3, twinkle: 1, seed: 17, name: 'sparkles' });
  root.add(sparkles.points);
  const motes = kit.particles(ctx, { count: 160, box: { x: [-1.0, 0.8], y: [0.2, 3.1], z: [-17.6, -15.6] }, drift: [0.01, -0.025, 0.008], wobble: 0.06, size: 0.012, color: [255, 236, 200], power: 0.9, twinkle: 0.6, seed: 19, name: 'motes' });
  root.add(motes.points);

  root.add(new THREE.HemisphereLight(0xd8c0a8, 0x3a2820, 0.9));

  // ---- motion, all on the engine's motion clock (frozen under reduced motion and in stills)
  const fl = kit.flicker({ seed: 3, rate: 7, depth: 0.45 }), fl2 = kit.flicker({ seed: 9, rate: 11, depth: 0.5 }), wob = kit.noise(21), wob2 = kit.noise(23);
  const fireP = fireL.position.clone(); let fireNow = 1, wheelA = 0, lastT = 0;
  const WHEEL = 0.08;   // rev/s: the rim moves ~4 dots a second at the start spot
  MO.ticks.push(t => {
    const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
    fireNow = 0.55 + 0.45 * fl(t) * (0.7 + 0.3 * fl2(t * 1.3));
    fireL.intensity = 6 * fireNow; fireL.position.set(fireP.x + (wob(t * 1.7) - 0.5) * 0.35, fireP.y + (wob2(t * 2.1) - 0.5) * 0.15, fireP.z);
    flames.scale.set(1, 0.75 + 0.5 * fl2(t), 1); M.flame.opacity = 0.6 + 0.4 * fireNow; M.log.emissiveIntensity = 0.25 + 0.3 * fireNow;
    wheelA = t * WHEEL * Math.PI * 2; wheelG.rotation.z = -wheelA;
    const sweep = (t * 0.25) % 1;   // a catch of light running round the bolts once every 4 s
    for (let k = 0; k < 16; k++) { let d = Math.abs(k / 16 - sweep); d = Math.min(d, 1 - d); bolts[k].material.emissiveIntensity = 2.6 * Math.max(0, 1 - d * 10); }
    near = kit.ease(near, camAt.distanceTo(pass.position) < 2.1 ? 1 : 0, dt, 3);   // leaning in brings the camera within ~1.6 m
    spin = kit.ease(spin, 0.12 + near * 1.2, dt, 2); ang += spin * Math.PI * 2 * dt;
    pass.rotation.y = ang; pass.position.y = 1.12 + Math.sin(t * 1.3) * 0.015;
    sparkles.points.material.uniforms.uCol.value.copy(col([255, 226, 150])).multiplyScalar(3 + 5 * near);
  });

  return {
    root, start: 'den', things, lights,
    spots: {
      den: { pos: [0, 1.6, -10.9], look: [0.0, 1.45, -19.5], yaw: [-3, 3], pitch: [-3, 3], portrait: { vfov: 97, eye: 1.6, pitch: -5 } },   // ~55 degrees across on a phone (owner: wider)   // one fixed view, square to the vault-and-fireplace wall (owner 12-08), from the doorway
      door: { pos: [0, 1.5, -11.0], look: [0, 1.5, -9], yaw: [-3, 3], pitch: [-3, 3] },   // the way back's fallback when the shop is not 3D here
    },
    paths: {},
    camera: { portrait: { vfov: 97, eye: 1.6, pitch: -5 } },
    background: new THREE.Color(0x05040a),
    grade: { exposure: 1.5 },
    environmentIntensity: 1.0,
    environment: kit.envMap(ctx, { sky: [200, 170, 130], horizon: [200, 140, 90], floor: [120, 80, 50], spots: [[0.25, 0.05, 0.12, [255, 236, 200]], [0.55, 0.55, 0.08, [255, 140, 60]], [0.8, 0.4, 0.05, [255, 214, 160]]] }),   // the laylight overhead, the fire, the lamp
    update(dt) {
      passK = kit.ease(passK, passOn, dt, 4); edge.material.color.copy(col([255, 214, 120])).multiplyScalar(0.9 + 1.2 * passK);
    },
    status: () => `wheel ${reduced ? 0 : WHEEL} rev/s · fire ${fireNow.toFixed(2)} · smoke ${smoke.live}`,
  };
}
