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
export const inventory = ['way-out', 'den-vault', 'vault-wheel', 'den-fire', 'den-relief', 'den-laylight', 'shop-plinth', 'shop-chair', 'den-lamp', 'den-table', 'rug', 'pass', 'den-spot', 'key-light', 'window-light', 'city', 'den-glazing', 'den-chandelier', 'fire-light'];
export const models = ['den-glazing', 'den-chandelier', 'den-stanchion', 'den-vault', 'den-back', 'den-fire', 'den-relief', 'den-laylight', 'den-lamp', 'den-table', 'shop-chair', 'shop-plinth'];

export function build(ctx) {
  const { THREE, kit, reduced } = ctx, root = new THREE.Group(), lights = {}, things = [], MO = kit.motion(ctx);
  const col = c => new THREE.Color(kit.rgb(c));
  const add = (m, { cast = true, receive = true } = {}) => { m.castShadow = cast; m.receiveShadow = receive; root.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, o); };
  const light = (id, on, set) => { lights[id] = { on, set(v) { this.on = v; set(v); } }; set(on); return lights[id]; };
  const hitBox = (group, w, h, d, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); b.visible = false; b.position.set(x, y, z); group.add(b); return b; };
  const prop = (name, mats, x, y, z, ry = 0, o) => { const g = ctx.models[name].clone(); g.name = name; const r = kit.model(ctx, g, mats, o); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return r; };
  const spot = (name, c, power, angle, pen, from, to, decay = 0) => { const L = new THREE.SpotLight(col(c), power, 0, angle, pen, decay); L.position.set(...from); L.target.position.set(...to); L.name = name; root.add(L, L.target); return L; };

  // ---- textures, drawn for this one view (owner 12-08: at 260 dots flat colour reads as plastic). Each colour map is
  // also the surface's bump map, so the light rakes across grain, veins, weave and creases. The raea props carry no UVs:
  // boxUV gives them box-projected ones (metres x s), so a texture sits on them at a real-world scale.
  const boxUV = (geo, s = 1) => { if (!geo.attributes.normal) geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const [u, v] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv[i * 2] = u * s; uv[i * 2 + 1] = v * s; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; };
  const uvAll = (group, s) => group.traverse(o => { if (o.isMesh) boxUV(o.geometry, s); });
  const T = (w, h, draw, repeat = [1, 1]) => { const t = kit.tex(ctx, w, h, draw, { repeat }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const textured = (map, o = {}) => { const m = kit.mat(ctx, { color: 0xffffff, map, rough: o.rough ?? 0.6, metal: o.metal ?? 0 }); m.bumpMap = map; m.bumpScale = o.bump ?? 1.5; return m; };
  const rnd = ctx.rand(31);
  const ebony = T(512, 512, (c, W, H) => {   // macassar ebony: warm streaks running up the panel, a darker band at each panel joint
    c.fillStyle = '#6a4630'; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; ) { const w = 1 + rnd() * 4, l = rnd() * 0.8 + 0.1 * Math.sin(x * 0.03); c.fillStyle = l > 0.55 ? `rgb(${170 + l * 40 | 0},${112 + l * 30 | 0},${64 + l * 16 | 0})` : `rgb(${70 + l * 40 | 0},${44 + l * 24 | 0},${26 + l * 12 | 0})`; c.fillRect(x, 0, w, H); x += w; }
    for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(30,18,10,${0.15 + rnd() * 0.2})`; c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 6 + rnd() * 30); }   // pores and flecks
    c.fillStyle = 'rgba(20,12,6,0.7)'; c.fillRect(0, 0, 4, H); c.fillStyle = 'rgba(255,220,170,0.25)'; c.fillRect(4, 0, 2, H);   // the joint, and its worn lit edge
  });
  const marble = T(1024, 1024, (c, W, H) => {   // black and cream marble on the diagonal, veined, gold strips in the joints
    c.fillStyle = '#cbb898'; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4); const s = W / 4;
    for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) if ((i + j) & 1) { c.fillStyle = '#3a3430'; c.fillRect(i * s, j * s, s, s); }
    c.restore();
    for (let k = 0; k < 60; k++) { let x = rnd() * W, y = rnd() * H; const dark = rnd() < 0.5; c.strokeStyle = dark ? 'rgba(60,50,44,0.5)' : 'rgba(240,226,200,0.45)'; c.lineWidth = 0.6 + rnd() * 1.6; c.beginPath(); c.moveTo(x, y);
      for (let q = 0; q < 8; q++) { x += (rnd() - 0.3) * 60; y += (rnd() - 0.5) * 50; c.lineTo(x, y); } c.stroke(); }
    c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4); c.strokeStyle = 'rgba(214,170,90,0.9)'; c.lineWidth = 3; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(k * s, -W); c.lineTo(k * s, W); c.stroke(); c.beginPath(); c.moveTo(-W, k * s); c.lineTo(W, k * s); c.stroke(); } c.restore();
  }, [1.3, 2.25]);
  const travertine = T(512, 512, (c, W, H) => {   // banded cream stone with pits
    for (let y = 0; y < H; y++) { const v = 200 + 22 * Math.sin(y * 0.09 + Math.sin(y * 0.023) * 3) + (rnd() - 0.5) * 14; c.fillStyle = `rgb(${v | 0},${v * 0.86 | 0},${v * 0.66 | 0})`; c.fillRect(0, y, W, 1); }
    for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(110,84,56,${0.3 + rnd() * 0.4})`; c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 1 + rnd() * 2); }
  });
  const leatherT = T(256, 256, (c, W, H) => {   // oxblood leather: mottle and fine creases
    c.fillStyle = '#8c4428'; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 1400; k++) { const l = rnd(); c.fillStyle = `rgba(${l > 0.5 ? '190,110,70' : '60,24,14'},${0.12 + rnd() * 0.15})`; c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 4); }
    c.strokeStyle = 'rgba(40,16,8,0.45)'; c.lineWidth = 1; for (let k = 0; k < 70; k++) { const x = rnd() * W, y = rnd() * H, a = rnd() * 6.28, L = 6 + rnd() * 20; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); }
  });
  const brushed = T(512, 512, (c, W, H) => {   // the vault's steel: machined in rings round its centre
    c.fillStyle = '#8a847c'; c.fillRect(0, 0, W, H);
    for (let r = 2; r < W * 0.72; r += 1.5) { const v = 110 + (rnd() - 0.5) * 60; c.strokeStyle = `rgba(${v + 30 | 0},${v + 24 | 0},${v + 16 | 0},0.5)`; c.beginPath(); c.arc(W / 2, H / 2, r, 0, 6.29); c.stroke(); }
  });
  brushed.repeat.set(0.5, 0.5); brushed.offset.set(0.5, 0.5);
  const mottle = T(256, 256, (c, W, H) => { c.fillStyle = '#9a7656'; c.fillRect(0, 0, W, H); for (let k = 0; k < 700; k++) { const l = rnd(); c.fillStyle = `rgba(${l > 0.5 ? '190,160,120' : '80,58,40'},0.12)`; const r = 3 + rnd() * 14; c.beginPath(); c.arc(rnd() * W, rnd() * H, r, 0, 6.29); c.fill(); } });
  const M = {
    panel: textured(ebony, { rough: 0.35, bump: 1.2 }),
    gold: kit.gold(ctx), bright: kit.gold(ctx, 0.2),
    goldLine: kit.mat(ctx, { color: 0xc8a050, rough: 0.3, metal: 1, emissive: [255, 190, 96], power: 0.2 }),
    plaster: textured(mottle, { rough: 0.9, bump: 2 }),
    stone: textured(travertine, { rough: 0.45, bump: 2 }),   // the fireplace: travertine, so the firelight has something to warm
    steel: textured(brushed, { rough: 0.38, metal: 0.7, bump: 0.6 }),
    leather: textured(leatherT, { rough: 0.38, bump: 2.5 }),
    black: kit.velvet(ctx, 0x60507a),
    bronze: kit.mat(ctx, { color: 0x8a6a48, rough: 0.35, metal: 0.9 }),
    soot: kit.mat(ctx, { color: 0x403028, rough: 1 }),
    log: kit.mat(ctx, { color: 0x5a3a24, rough: 0.9, emissive: [255, 90, 20], power: 0.35 }),
    flame: new THREE.MeshBasicMaterial({ color: col([255, 150, 50]).multiplyScalar(3), toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
    top: kit.mat(ctx, { color: 0x3c3a40, rough: 0.12, metal: 0.2 }),
  };
  kit.sway(ctx, M.black, { amp: 0.05, speed: 0.47, wave: 2.1, seed: 7 });
  kit.glint(ctx, M.bright, { dir: [1, 0.25, 0], from: -3, to: 3, width: 0.35, cross: 1.2, every: 6, seed: 5 });

  // ---- the penthouse (owner 12-08): a double-height room, 5.4 m, the near wall cut away like a stage set, both side
  // walls floor-to-ceiling bronze glazing onto the city at dusk; the back wall panelled, the vault and the fire in it
  const H = 5.4;
  box(5.2, 0.1, 9, textured(marble, { rough: 0.45, bump: 0.8 }), 0, -0.05, -15, { cast: false });
  prop('den-back', { wall: M.panel, trim: M.goldLine }, 0, 0, -19.5, 0, { cast: false }); uvAll(root.getObjectByName('den-back'), 0.8);
  { const t = ebony.clone(); t.repeat.set(7, 2); t.needsUpdate = true; const m = textured(t, { rough: 0.35, bump: 1.2 }); box(5.2, H - 3.2, 0.34, m, 0, 3.2 + (H - 3.2) / 2, -19.67, { cast: false }); }   // finer grain up there: wide streaks read as towers   // the back wall carried up to the ceiling
  for (let k = 0; k <= 8; k++) box(0.03, H - 3.3, 0.03, M.goldLine, -2.6 + k * 0.65, 3.25 + (H - 3.3) / 2, -19.49, { cast: false });   // gold beads up the upper panelling
  box(5.2, 0.12, 0.08, M.goldLine, 0, H - 0.06, -19.46, { cast: false });
  const FX = 1.38;
  box(1.5, H - 1.24, 0.36, M.stone, FX, 1.24 + (H - 1.24) / 2, -19.32, { cast: false });   // the chimney breast rising from the mantel
  for (const y of [3.3, 4.6]) box(1.54, 0.05, 0.38, M.goldLine, FX, y, -19.32, { cast: false });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xbfd0ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  for (const sd of [-1, 1]) {
    const g = prop('den-glazing', { frame: M.bronze }, sd * 2.6, 0, -16.25, 0); if (sd > 0) g.group.scale.x = -1;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(6.5, H), glassM); pane.rotation.y = Math.PI / 2; pane.position.set(sd * 2.64, H / 2, -16.25); root.add(pane);
  }
  // the city beyond (a stand-in panorama until kit.city lands): blue hour, towers with lit windows, the sea of lights below
  const cityT = T(1024, 256, (c, W, H2) => {
    const g = c.createLinearGradient ? c.createLinearGradient(0, 0, 0, H2) : null;
    if (g) { g.addColorStop(0, '#1a1c48'); g.addColorStop(0.45, '#4a3a7a'); g.addColorStop(0.62, '#c86a6a'); g.addColorStop(0.7, '#f0a070'); g.addColorStop(0.72, '#2a2440'); g.addColorStop(1, '#141020'); c.fillStyle = g; } c.fillRect(0, 0, W, H2);
    const base = H2 * 0.72;
    for (let k = 0; k < 140; k++) { const w = 7 + rnd() * 25, h = 10 + Math.pow(rnd(), 2.2) * 115, x = rnd() * W, v = 30 + rnd() * 30; c.fillStyle = `rgb(${v | 0},${v * 0.9 | 0},${v * 1.4 | 0})`; c.fillRect(x, base - h, w, h + 4);
      for (let yy = base - h + 3; yy < base; yy += 4) for (let xx = x + 2; xx < x + w - 2; xx += 3.5) if (rnd() < 0.38) { c.fillStyle = rnd() < 0.85 ? 'rgba(255,214,150,0.9)' : 'rgba(170,210,255,0.9)'; c.fillRect(xx, yy, 1.5, 2); } }
    { const x = W * 0.3; c.fillStyle = '#2c2848'; c.fillRect(x, base - 165, 30, 167); c.fillRect(x + 9, base - 190, 12, 30); c.fillStyle = '#ff5a8a'; c.fillRect(x + 13, base - 200, 3, 11); }   // the landmark: the rooftop club's tower
    for (let k = 0; k < 1500; k++) { c.fillStyle = rnd() < 0.8 ? 'rgba(255,200,130,0.8)' : 'rgba(150,200,255,0.8)'; c.fillRect(rnd() * W, base + 2 + Math.pow(rnd(), 0.7) * (H2 - base), 1.5, 1.5); }   // the streets below
  }, [2, 1]);
  const city = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 40, 64, 1, true), new THREE.MeshBasicMaterial({ map: cityT, side: THREE.BackSide, color: col([255, 255, 255]).multiplyScalar(0.85) }));
  city.position.set(0, 2, -16); city.name = 'city'; root.add(city);

  // ---- the ceiling: coffered plaster with gold beams, open over the rug for the laylight; the chandelier hangs from it
  const LX = 0, LZ = -16.6, LW = 1.8, LD = 1.3, CY = H + 0.05;
  box(5.2, 0.1, -10.5 - (LZ + LD / 2), M.plaster, 0, CY, (-10.5 + LZ + LD / 2) / 2, { cast: true });
  box(5.2, 0.1, (LZ - LD / 2) + 19.5, M.plaster, 0, CY, (LZ - LD / 2 - 19.5) / 2, { cast: true });
  for (const s of [-1, 1]) box(2.6 - LW / 2, 0.1, LD, M.plaster, s * (LW / 2 + (2.6 - LW / 2) / 2), CY, LZ, { cast: true });
  for (const z of [-11.5, -13, -14.5, -18.4]) box(5.2, 0.14, 0.1, M.goldLine, 0, H - 0.07, z, { cast: false });
  for (const x of [-1.7, 1.7]) box(0.1, 0.14, 9, M.goldLine, x, H - 0.07, -15, { cast: false });
  const lay = prop('den-laylight', { frame: M.gold, lead: M.gold }, LX, H, LZ); lay.group.rotation.x = Math.PI; lay.group.position.y = H;   // turned over: its bars hang just below the ceiling's face
  const glassTex = kit.tex(ctx, 256, 192, (c, W, H2) => { const g = c.createRadialGradient ? c.createRadialGradient(W / 2, H2 / 2, 10, W / 2, H2 / 2, W * 0.6) : null; if (g) { g.addColorStop(0, '#fff4dc'); g.addColorStop(1, '#e0a860'); c.fillStyle = g; } c.fillRect(0, 0, W, H2); });
  const layGlass = new THREE.Mesh(new THREE.PlaneGeometry(LW, LD), new THREE.MeshBasicMaterial({ map: glassTex, color: col([255, 226, 180]).multiplyScalar(0.3), toneMapped: false }));
  layGlass.rotation.x = Math.PI / 2; layGlass.position.set(LX, H + 0.12, LZ); root.add(layGlass);
  const frostCh = kit.mat(ctx, { color: 0xf2e2c4, rough: 0.6, emissive: [255, 206, 150], power: 0.6 });
  prop('den-chandelier', { gold: M.gold, glass: frostCh }, LX, H, LZ);
  const key = new THREE.PointLight(col([255, 206, 150]), 3.2, 9, 1.4); key.position.set(LX, H - 1.75, LZ); key.name = 'key-light'; root.add(key);   // the warm practical: the chandelier
  // the window: blue hour through the left glazing, the cool fill and the pattern-maker (its mullions cross the rug)
  const win = spot('window-light', [150, 160, 255], 2.6, 0.32, 0.35, [-9, 6.2, -19.2], [0.4, 0, -16.2]); kit.shadowCaster(ctx, win);
  win.shadow.camera.near = 5; win.shadow.camera.far = 16;

  // the way out, in view: two brass stanchions and a velvet rope on the near left, where you came in through the curtain
  const blackBack = new THREE.Group(); blackBack.name = 'way-out'; root.add(blackBack);
  const S0 = [0.75, -14.5], S1 = [1.3, -14.85];
  for (const [x, z] of [S0, S1]) { const g = ctx.models['den-stanchion'].clone(); g.name = 'den-stanchion'; kit.model(ctx, g, { brass: M.bright }); g.position.set(x, 0, z); blackBack.add(g); }
  { const pts = []; for (let k = 0; k <= 16; k++) { const u = k / 16; pts.push(new THREE.Vector3(S0[0] + (S1[0] - S0[0]) * u, 0.92 - 0.22 * Math.sin(Math.PI * u), S0[1] + (S1[1] - S0[1]) * u)); }
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022, 8), M.black); rope.castShadow = true; blackBack.add(rope); }
  hitBox(blackBack, 0.95, 1.1, 0.5, (S0[0] + S1[0]) / 2, 0.55, (S0[1] + S1[1]) / 2);
  things.push({ id: 'back', kind: 'way', to: { scene: 'shop', spot: 'backroom' }, go: 'door', mesh: blackBack, label: '‹ backroom', at: [(S0[0] + S1[0]) / 2, 1.12, (S0[1] + S1[1]) / 2], flash: [255, 196, 140] });

  // ---- the vault: set into the recess in the back wall, its wheel turning, sixteen bolts round its rim
  const VX = -1.15, VY = 1.45, VZ = -19.76;
  const vault = prop('den-vault', { frame: M.gold, door: M.steel, bolt: M.gold, wheel: M.gold }, VX, VY, VZ); boxUV(vault.parts.door.geometry, 1);
  for (const n of ['bolt', 'wheel']) { const o = vault.parts[n]; o.parent.remove(o); delete vault.parts[n]; }   // placed one by one below
  const wheel = ctx.models['den-vault'].getObjectByName('wheel').clone(); wheel.geometry = kit.creased(ctx, wheel.geometry); wheel.material = M.bright; wheel.castShadow = true;
  const wheelG = new THREE.Group(); wheelG.name = 'vault-wheel'; wheelG.position.set(VX, VY, VZ + 0.32); wheelG.add(wheel); root.add(wheelG);
  const boltGeo = kit.creased(ctx, ctx.models['den-vault'].getObjectByName('bolt').geometry), bolts = [];
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, m = new THREE.Mesh(boltGeo, kit.mat(ctx, { color: 0xd4a640, rough: 0.25, metal: 1, emissive: [255, 214, 140], power: 0 }));
    m.position.set(VX + Math.cos(a) * 0.76, VY + Math.sin(a) * 0.76, VZ + 0.225); root.add(m); bolts.push(m); }
  const faceLight = spot('vault-light', [255, 214, 170], 3, 0.42, 0.9, [-0.6, 3.0, -16.6], [VX, VY - 0.2, VZ]);

  // ---- the fireplace on the right of the back wall, the sunburst relief over it, two uplights in cups on the mantel
  const fire = prop('den-fire', { stone: M.stone, back: M.soot, trim: M.gold, logs: M.log, flames: M.flame }, FX, 0, -19.5);
  const flames = fire.parts.flames; flames.castShadow = false; flames.receiveShadow = false;
  prop('den-relief', { rays: M.bright }, FX, 1.3, -19.14, 0, { cast: false });
  const ups = [-1, 1].map(s => spot('uplight', [255, 206, 140], 4, 0.55, 0.8, [FX + s * 0.75, 1.32, -19.0], [FX + s * 0.2, 2.4, -19.14]));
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
  const rug = box(3.8, 0.02, 4.6, kit.mat(ctx, { color: 0xffffff, map: rugTex, rough: 0.95 }), 0.1, 0.01, -16.0, { cast: false }); rug.name = 'rug';

  // ---- two club chairs facing each other across the table in front of the fire; the table; the floor lamp; sconces
  prop('shop-chair', { leather: M.leather, feet: M.gold }, 0.45, 0, -17.6, Math.PI / 2 + 0.45);
  prop('shop-chair', { leather: M.leather, feet: M.gold }, 1.75, 0, -16.35, Math.PI + 0.5);
  prop('den-table', { top: M.top, base: M.gold, ash: M.gold, cigar: kit.mat(ctx, { color: 0x6a4028, rough: 0.8 }) }, 1.1, 0, -16.95);
  const smoke = kit.particles(ctx, { count: 70, box: { x: [1.22, 1.36], y: [0.55, 1.6], z: [-16.97, -16.83] }, drift: [0.02, 0.16, 0], wobble: 0.06, size: 0.035, color: [200, 196, 210], power: 0.5, twinkle: 0.3, fade: 'top', seed: 13, name: 'smoke' });
  root.add(smoke.points);
  const shade = kit.mat(ctx, { color: 0xf0dcb4, rough: 0.8, emissive: [255, 200, 140], power: 0.5 });
  prop('den-lamp', { metal: M.gold, shade }, 0.25, 0, -19.05);
  const lampL = new THREE.PointLight(col([255, 196, 130]), 2.2, 4.5, 1.5); lampL.position.set(0.25, 1.5, -19.0); lampL.name = 'lamp-light'; root.add(lampL);

  // ---- the plinth near you, and on it the pass: a gold card edged in light, turning in its own spot, sparkles round it
  const PL = new THREE.Vector3(-0.5, 0, -14.6); prop('shop-plinth', { stone: kit.mat(ctx, { color: 0x9a7a66, rough: 0.3, metal: 0.1 }), gold: M.bright }, PL.x, 0, PL.z).group.scale.set(0.55, 0.82, 0.55);   // a short dark-marble drum, gold fillets catching the fire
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

  // every textured surface without UVs (the raea props) gets box-projected ones, at its material's scale
  { const scale = new Map([[M.leather, 3], [M.stone, 1], [M.panel, 0.8], [M.steel, 1]]); root.traverse(o => { if (o.isMesh && !o.geometry.attributes.uv && scale.has(o.material)) boxUV(o.geometry, scale.get(o.material)); }); }
  root.add(new THREE.HemisphereLight(0xb8b0d0, 0x3a2820, 0.5));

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
      den: { pos: [0, 1.5, -12.2], look: [0.0, 1.5, -19.5], yaw: [-3, 3], pitch: [-3, 3], portrait: { vfov: 97, eye: 1.5, pitch: -1 } },   // ~55 degrees across on a phone (owner: wider)   // one fixed view, square to the vault-and-fireplace wall (owner 12-08), from the doorway
      door: { pos: [0, 1.5, -11.0], look: [0, 1.5, -9], yaw: [-3, 3], pitch: [-3, 3] },   // the way back's fallback when the shop is not 3D here
    },
    paths: {},
    camera: { portrait: { vfov: 97, eye: 1.5, pitch: -1 } },
    background: new THREE.Color(0x05040a),
    grade: { exposure: 1.7 },
    environmentIntensity: 1.0,
    environment: kit.envMap(ctx, { sky: [200, 170, 130], horizon: [200, 140, 90], floor: [120, 80, 50], spots: [[0.25, 0.05, 0.12, [255, 236, 200]], [0.55, 0.55, 0.08, [255, 140, 60]], [0.8, 0.4, 0.05, [255, 214, 160]]] }),   // the laylight overhead, the fire, the lamp
    update(dt) {
      passK = kit.ease(passK, passOn, dt, 4); edge.material.color.copy(col([255, 214, 120])).multiplyScalar(0.9 + 1.2 * passK);
    },
    status: () => `wheel ${reduced ? 0 : WHEEL} rev/s · fire ${fireNow.toFixed(2)} · smoke ${smoke.live}`,
  };
}
