// den.js: THE DEN in real 3D, split out of shop.js (12-08) so a den builder can work on it alone. You arrive in it through
// the black curtain at the back of the shop's BACKROOM (shop.js: the chain drops once the pass is bought on this device);
// the curtain behind you takes you back there. Black lacquer and gold, a vault door in the back wall, two club chairs,
// sconces, and the all-access pass on its plinth under its own spot. Same coordinates as when it was part of the shop
// (the room runs z -13 .. -19.5), so its numbers still match the shop's history.
// Ids are the 2D shop's: bundle (kind guide, light g-bundle), back (the way out).
export const meta = { id: 'den', name: 'free.street: the den' };
export const inventory = ['curtain-black', 'shop-vault', 'shop-plinth', 'shop-sconce', 'shop-chair', 'pass', 'den-spot', 'vault-light', 'sunburst'];
export const models = ['shop-vault', 'shop-chair', 'shop-plinth', 'shop-sconce'];

export function build(ctx) {
  const { THREE, kit, tier, reduced } = ctx, root = new THREE.Group(), rand = ctx.rand(7), lights = {}, things = [], ups = [];
  const col = c => new THREE.Color(kit.rgb(c));
  const add = (m, { cast = true, receive = true } = {}) => { m.castShadow = cast; m.receiveShadow = receive; root.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, o); };
  const light = (id, on, set) => { lights[id] = { on, set(v) { this.on = v; set(v); } }; set(on); return lights[id]; };
  const hitBox = (group, w, h, d, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); b.visible = false; b.position.set(x, y, z); group.add(b); return b; };
  const thing = (o) => { things.push(o); return o; };
  const prop = (name, mats, x, y, z, ry = 0) => { const g = ctx.models[name].clone(); g.name = name; kit.model(ctx, g, mats); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return g; };

  // ---- materials
  const M = {
    marble: kit.mat(ctx, { color: 0x6a6070, rough: 0.3, metal: 0.1 }),
    lacquer: kit.mat(ctx, { color: 0x604a3c, rough: 0.45, metal: 0.05 }),
    gold: kit.gold(ctx), goldLine: kit.mat(ctx, { color: 0xc8a050, rough: 0.3, metal: 1, emissive: [255, 190, 96], power: 0.45 }),
    black: kit.velvet(ctx, 0x483c6c),
  };
  kit.sway(ctx, M.black, { amp: 0.05, speed: 0.47, wave: 2.1, seed: 7 });
  kit.glint(ctx, M.gold, { dir: [1, 0.35, 0], from: -3, to: 3, width: 0.3, cross: 1.1, every: 7, seed: 5 });

  // ---- the shell: floor, ceiling, side walls, the back wall with a gold skirting line, the curtained way back
  const room = (z0, z1, w, h) => { const d = z0 - z1, zc = (z0 + z1) / 2;
    box(w, 0.1, d, M.marble, 0, -0.05, zc, { cast: false }); box(w, 0.1, d, M.lacquer, 0, h + 0.05, zc, { cast: false });
    box(0.1, h, d, M.lacquer, -w / 2 - 0.05, h / 2, zc, { cast: false }); box(0.1, h, d, M.lacquer, w / 2 + 0.05, h / 2, zc, { cast: false }); };
  room(-13, -19.5, 5.2, 3.2);
  box(5.2, 3.2, 0.1, M.lacquer, 0, 1.6, -19.55, { cast: false });    // the back wall
  box(5.2, 0.035, 0.012, M.goldLine, 0, 0.2, -19.495, { cast: false });   // a gold line at the skirting
  for (const s of [-1, 1]) box(1.8, 3.2, 0.1, M.lacquer, s * 1.7, 1.6, -12.95, { cast: false });   // the wall behind you, either side of the curtain
  box(1.6, 0.7, 0.1, M.lacquer, 0, 2.85, -12.95, { cast: false });
  const blk = kit.curtain(ctx, { width: 1.6, height: 2.5, material: M.black, folds: 11 }); blk.group.position.set(0, 1.25, -13.02); blk.group.rotation.y = Math.PI; blk.group.name = 'curtain-black'; root.add(blk.group);
  const blackBack = new THREE.Group(); hitBox(blackBack, 1.7, 2.5, 0.3, 0, 1.25, -13.1); root.add(blackBack);
  thing({ id: 'back', kind: 'way', to: { scene: 'shop', spot: 'backroom' }, mesh: blackBack, label: '‹ backroom', at: [0, 2.55, -13.2], flash: [255, 196, 140] });
  const beam = kit.tex(ctx, 128, 32, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); for (let x = 0; x < W; x++) { const u = x / (W - 1), v = Math.pow(1 - u, 1.3), h = H / 2 * (1 - 0.75 * u); c.fillStyle = `rgb(${255 * v | 0},${255 * v | 0},${255 * v | 0})`; c.fillRect(x, H / 2 - h, 1, 2 * h); } });
  const beamM = new THREE.MeshBasicMaterial({ map: beam, color: col([255, 200, 110]).multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let k = 0; k < 7; k++) { const a = (54 + k * 12) * Math.PI / 180, r = 1.38; const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.13), beamM);   // an art-deco sunburst over the vault
    ray.position.set(Math.cos(a) * r, 1.55 + Math.sin(a) * r, -19.492); ray.rotation.z = a; ray.name = 'sunburst'; add(ray, { cast: false }); }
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
  thing({ id: 'bundle', kind: 'guide', mesh: pass, light: 'g-bundle', flash: [255, 205, 96], spot: 'den' });
  const denSpot = new THREE.SpotLight(col([255, 222, 170]), 32, 7, 0.22, 0.5, 2); denSpot.position.set(PL.x, 3.1, -16.0); denSpot.target.position.set(PL.x, 1.27, PL.z);
  denSpot.name = 'den-spot'; root.add(denSpot, denSpot.target); kit.shadowCaster(ctx, denSpot);   // on the pass, not the plinth's cap
  const faceLight = new THREE.SpotLight(col([255, 214, 160]), 6, 6, 0.4, 1, 2); faceLight.position.set(0, 2.9, -16.4); faceLight.target.position.set(0, 1.15, -19.49);
  faceLight.name = 'vault-light'; root.add(faceLight, faceLight.target);   // a soft fall of light down the vault's face, so the steel reads as steel
  const frost = kit.mat(ctx, { color: 0xf2e2c4, rough: 0.8, emissive: [255, 204, 150], power: 0.5 });
  for (const sd of [-1, 1]) {   // a sconce on each side wall by the chairs (a raea model: plate, arm, gallery, tulip shade); its shade glows, no lamp of its own (the light budget)
    prop('shop-sconce', { gold: M.gold, shade: frost }, sd * 2.6, 1.95, -17.3, -sd * Math.PI / 2);
  }


  const streakTex = kit.tex(ctx, 64, 256, (c, W, H) => {   // bright at the gap (the top), fading toward you; brightest down the middle
    for (let y = 0; y < H; y += 2) { const a = Math.pow(1 - y / H, 1.5) * 0.11; c.fillStyle = `rgba(255,255,255,${a})`; for (let b = 1; b <= 9; b++) c.fillRect(W / 2 - b * W / 18, y, 2 * b * W / 18, 2); }
  });
  { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2), new THREE.MeshBasicMaterial({ map: streakTex, color: col([255, 200, 110]).multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    st.rotation.x = -Math.PI / 2; st.position.set(PL.x, 0.01, PL.z + 0.35 + 1.1); root.add(st); }   // the pass's light runs along the floor toward you

  root.add(new THREE.HemisphereLight(0xc8b0a0, 0x3a2820, 0.45));

  return {
    root, start: 'den', things, lights,
    spots: { den: { pos: [0, 1.6, -14.5], look: [0, 1.75, -17.5], yaw: [-65, 65], pitch: [-25, 20], portrait: { vfov: 50, eye: 2.2, pitch: -9 } } },   // from above: the pass on its plinth sits clear below the vault's ring
    paths: {},
    camera: { portrait: { vfov: 58, eye: 1.65, pitch: 0 } },
    background: new THREE.Color(0x05040a),
    environmentIntensity: 1.2,
    environment: kit.envMap(ctx, { sky: [120, 96, 92], horizon: [220, 170, 120], floor: [90, 58, 36], spots: [[0.25, 0.3, 0.08, [255, 214, 160]], [0.6, 0.32, 0.07, [255, 214, 160]], [0.9, 0.45, 0.06, [255, 120, 170]], [0.45, 0.2, 0.05, [120, 255, 214]]] }),   // the lamps, the street door's neon, the hatch
    update(dt, t) {
      for (const u of ups) u(dt, t);
      passK = kit.ease(passK, passOn, dt, 4); edge.material.color.copy(col([255, 214, 120])).multiplyScalar(0.9 + 1.2 * passK);
      if (!reduced) { pass.rotation.y = Math.sin(t * 0.6) * 0.5; pass.position.y = 1.27 + Math.sin(t * 1.3) * 0.015; }
    },
    status: () => `pass ${passOn ? 'lit' : 'waiting'} · turning ${reduced ? 0 : 0.1} rev/s`,
  };
}
