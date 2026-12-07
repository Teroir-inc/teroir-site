// studio.js: the studio in 3D (brief 2026-12-07-ww-3d, scene d): an art-deco cinema palace. Red velvet seats down a
// long hall, gold pilasters with fan-shaped uplights, a stepped gold proscenium under a sunburst, the great curtain drawn
// back from a screen where the film leader counts down, the projector's beam overhead full of dust, a tiered chandelier.
// The things you tap keep the 2D room's ids and kinds (ww/portal/scenes/rooms.js), so ww/district.js lights them:
//   l1          kind 'lesson'  the cine camera on its tripod below the stage (its tally light and lens light up with a pass)
//   g1, g2, g3  kind 'files'   three film reels on a gilded rack by the stage (each glows its colour with a pass)
//   lock        kind 'buy'     the ticket booth at the head of the aisle: lit, a padlock on its glass, while locked
//   up          kind 'up'      the lift on the right wall, its dial pointing up: up, to the rooftop
//   down        kind 'down'    the stairs down on the left, teal light rising: down, to the lab
// Units are metres. You come in at z = 0 (the back wall, under the balcony) and look down the hall along -z to the stage.
import { canvasTex, gradient, merge, put, beamMaterial, beamGeo, switchable, motes, boxM, hitBox, envGlow } from '../rooms-kit.js';

export const meta = { id: 'studio', name: 'the.studio' };

const W = 20, L = 32, H = 12;          // the hall: x -10..10, z 0..-32, ceiling 12 m up
const STAGE_Z = -25, STAGE_H = 1.1;   // the stage's front edge and its height
const PINK = [255, 79, 176], TEAL = [43, 232, 214], GOLDC = [255, 205, 96];

export const models = ['studio-seat'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models

export function build(ctx) {
  const seatModel = ctx.models['studio-seat'];
  const { THREE, kit, tier = 1, reduced = false } = ctx, q = [0.45, 0.7, 1][tier] ?? 1, r = ctx.rand(41);
  const root = new THREE.Group(); root.name = 'studio';
  const lights = {}, things = [], spots = {}, tickers = [], states = [], disposables = [];
  const keep = x => (disposables.push(x), x);
  const std = o => keep(new THREE.MeshStandardMaterial(o));
  const basic = o => keep(new THREE.MeshBasicMaterial(o));
  const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };
  const gold = std({ color: 0xd4a640, roughness: 0.28, metalness: 1 }), goldDim = std({ color: 0x9a7430, roughness: 0.4, metalness: 0.9 });
  const black = std({ color: 0x0e0b10, roughness: 0.5, metalness: 0.3 });

  // ---------------------------------------------------------------- the hall: floor, carpet, walls, ceiling
  const fog = new THREE.Fog(0x12060e, 18, 70), background = new THREE.Color(0x070407);
  // what the gold reflects: a warm dark hall, the bright screen ahead, the chandelier above, the fan lights along the walls
  const environment = envGlow(ctx, [[0, '#3a2414'], [0.45, '#5a1a20'], [0.6, '#2a0c12'], [1, '#14080a']],
    [[0.75, 0.45, 0.09, '#fff8ec'], [0.5, 0.05, 0.12, '#ffd890'], [0.25, 0.42, 0.06, '#ffb060'], [0.0, 0.42, 0.06, '#ffb060'], [0.5, 0.42, 0.06, '#ffb060']]);
  root.add(new THREE.HemisphereLight(0xffc89a, 0x3a0c14, 0.75));   // the hall's own glow, so the seats read red, not black
  const carpetTex = canvasTex(ctx, 256, 256, (g, w, h) => {   // a deco carpet: dark red with gold fans in a lattice
    g.fillStyle = '#1c0408'; g.fillRect(0, 0, w, h);   // near black-red: the velvet rows must stand out from it through the dots
    g.strokeStyle = '#341a0c'; g.lineWidth = 3;   // faint: bright rings shimmered (moire) through the dots
    for (const [cx, cy] of [[0, 0], [w / 2, h / 2], [w, 0], [0, h], [w, h]]) for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(cx, cy, k * 22, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = '#2a0610'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }, { repeat: true });
  carpetTex.repeat.set(W / 2.5, L / 2.5);
  const floor = mesh(new THREE.PlaneGeometry(W, L), std({ map: carpetTex, roughness: 0.95 }), { cast: false });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2); root.add(floor);
  const wallTex = canvasTex(ctx, 256, 512, (g, w, h) => {   // the wall between pilasters: plum silk with a faint chevron
    g.fillStyle = gradient(g, 0, 0, 0, h, [[0, '#2a0e26'], [0.6, '#3e1430'], [1, '#2a0a1c']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(200,150,90,0.12)'; g.lineWidth = 2;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y + 16); g.lineTo(w / 2, y); g.lineTo(w, y + 16); g.stroke(); }
  }, { repeat: true });
  wallTex.repeat.set(L / 4, H / 8);
  const wallMat = std({ map: wallTex, roughness: 0.85 });
  for (const sx of [-1, 1]) { const wl = mesh(new THREE.PlaneGeometry(L, H), wallMat); wl.position.set(sx * W / 2, H / 2, -L / 2); wl.rotation.y = -sx * Math.PI / 2; root.add(wl); }
  const backWall = mesh(new THREE.PlaneGeometry(W, H), wallMat); backWall.position.set(0, H / 2, 0.5); backWall.rotation.y = Math.PI; root.add(backWall);
  const endWall = mesh(new THREE.PlaneGeometry(W, H), std({ color: 0x120810, roughness: 0.9 })); endWall.position.set(0, H / 2, -L); root.add(endWall);
  // the ceiling: coffers, and a great gold sunburst ring round the chandelier
  {
    const ceil = mesh(new THREE.PlaneGeometry(W, L), std({ color: 0x1a0c18, roughness: 0.9 }), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -L / 2); root.add(ceil);
    const beams = [];
    for (let z = -2; z > -L; z -= 4) beams.push(put(new THREE.BoxGeometry(W, 0.5, 0.35), 0, H - 0.25, z));
    for (const x of [-6, -2, 2, 6]) beams.push(put(new THREE.BoxGeometry(0.35, 0.5, L), x, H - 0.25, -L / 2));
    root.add(mesh(merge(ctx, beams), std({ color: 0x1e0e10, roughness: 0.8 }), { cast: false }));   // dark coffers: the ceiling stays quiet, only the sunburst ring reads
    const rays = [];
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, len = i % 2 ? 2.2 : 3.4; rays.push(put(new THREE.BoxGeometry(len, 0.05, 0.12), Math.cos(a) * (1.4 + len / 2), H - 0.55, -13 + Math.sin(a) * (1.4 + len / 2), { ry: -a })); }
    root.add(mesh(merge(ctx, rays), gold, { cast: false }));
    const ring = mesh(new THREE.TorusGeometry(5.2, 0.12, 8, 80), gold, { cast: false }); ring.rotation.x = Math.PI / 2; ring.position.set(0, H - 0.55, -13); root.add(ring);
  }
  // the chandelier: tiers of glowing glass rings on gold, hanging over the middle of the hall
  {
    const ch = new THREE.Group(); ch.position.set(0, H - 2.4, -13); root.add(ch);   // high, mostly above the projector's cone (its light turned the tiers white)
    const glowMat = std({ color: 0x5a4a38, emissive: 0xffd590, emissiveIntensity: 0.1, roughness: 0.2 });   // low: through the dots its tiers must hold, not bloom
    [[1.6, 0.0], [1.15, -0.55], [0.7, -1.05], [0.3, -1.45]].forEach(([rad, y]) => {
      const t = mesh(new THREE.TorusGeometry(rad, 0.06, 8, 48), gold, { cast: false }); t.rotation.x = Math.PI / 2; t.position.y = y; ch.add(t);
      const band = mesh(new THREE.CylinderGeometry(rad, rad * 0.92, 0.32, 40, 1, true), glowMat, { cast: false }); band.position.y = y - 0.18; ch.add(band);
    });
    const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), gold, { cast: false }); rod.position.y = 1.2; ch.add(rod);
    const drop = mesh(new THREE.ConeGeometry(0.22, 0.6, 16), glowMat, { cast: false }); drop.rotation.x = Math.PI; drop.position.y = -1.9; ch.add(drop);
    const lamp = new THREE.PointLight(0xffc880, 20, 26, 1.5); lamp.position.set(0, -3.4, 0); ch.add(lamp);   // below the tiers, so it lights the hall and not its own bands
  }

  // ---------------------------------------------------------------- the walls: fluted gold pilasters and fan uplights
  {
    const flutes = [], fans = [];
    for (const sx of [-1, 1]) for (let z = -3; z > -STAGE_Z * -1 - 1; z -= 4.4) {
      const x = sx * (W / 2 - 0.25);
      flutes.push(put(new THREE.BoxGeometry(0.5, H - 0.5, 0.9), x, (H - 0.5) / 2, z, { tint: [0.35, 0.18, 0.22] }));
      for (let k = -2; k <= 2; k++) flutes.push(put(new THREE.BoxGeometry(0.06, H - 1.2, 0.08), x - sx * 0.27, (H - 1.2) / 2 + 0.3, z + k * 0.17, { tint: [1, 0.8, 0.45] }));
      // a fan uplight on the wall between this pilaster and the next: a stepped half-disc
      for (let k = 0; k < 3; k++) fans.push(put(new THREE.CylinderGeometry(0.62 - k * 0.16, 0.62 - k * 0.16, 0.06, 24, 1, false, 0, Math.PI), sx * (W / 2 - 0.08 - k * 0.04), 3.4, z - 2.2, { rz: sx * Math.PI / 2, ry: 0, tint: [1, 1, 1] }));
    }
    root.add(mesh(merge(ctx, flutes), std({ vertexColors: true, roughness: 0.35, metalness: 0.85 })));
    const fanMat = std({ color: 0xffe2b0, emissive: 0xffb060, emissiveIntensity: 1.05, roughness: 0.3 });
    root.add(mesh(merge(ctx, fans), fanMat, { cast: false }));
    // the light each fan throws up the wall
    const shafts = [], sh = keep(beamGeo(ctx, 3.2, 0.35, 0.9, 12)), shMat = beamMaterial(ctx, 0xffb060, { strength: 0.09, fall: 1.8 }); disposables.push(shMat);
    for (const sx of [-1, 1]) for (let z = -3; z > -STAGE_Z * -1 - 1; z -= 4.4) { const m = new THREE.Mesh(sh, shMat); m.position.set(sx * (W / 2 - 0.5), 3.45, z - 2.2); m.rotation.z = sx * 0.12; root.add(m); shafts.push(m); }
  }

  // ---------------------------------------------------------------- the stage: proscenium, sunburst, curtain, screen
  {
    const st = mesh(boxM(ctx, W, STAGE_H, 7, 1), std({ color: 0x1a0e12, roughness: 0.5 })); st.position.set(0, STAGE_H / 2, STAGE_Z - 3.5); root.add(st);
    const lip = mesh(new THREE.BoxGeometry(W, 0.08, 0.1), basic({ color: 0xffc070, toneMapped: false }), { cast: false }); lip.position.set(0, STAGE_H - 0.05, STAGE_Z + 0.02); root.add(lip);   // footlights
    // the proscenium: nested gold frames stepping in, like a ziggurat
    const frames = [];
    const OW = 14, OH = 8.2;   // the opening
    for (let k = 0; k < 4; k++) {
      const w = OW + 2.4 - k * 0.6, h = OH + 1.2 - k * 0.3, z = STAGE_Z - 0.3 - k * 0.25, t = 0.32;
      frames.push(put(new THREE.BoxGeometry(w, t, 0.3), 0, STAGE_H + h, z), put(new THREE.BoxGeometry(t, h, 0.3), -w / 2, STAGE_H + h / 2, z), put(new THREE.BoxGeometry(t, h, 0.3), w / 2, STAGE_H + h / 2, z));
    }
    root.add(mesh(merge(ctx, frames), std({ color: 0x2a1a10, roughness: 0.5, metalness: 0.6 })));   // dark bronze: lit gold, the nested bars read as brown stripes
    // one lit gold edge round the opening: the arch's single bold line (judges s2)
    const edge = [put(new THREE.BoxGeometry(OW + 1.2, 0.14, 0.06), 0, STAGE_H + OH + 0.6, STAGE_Z - 0.1), put(new THREE.BoxGeometry(0.14, OH + 0.6, 0.06), -(OW / 2 + 0.6), STAGE_H + (OH + 0.6) / 2, STAGE_Z - 0.1), put(new THREE.BoxGeometry(0.14, OH + 0.6, 0.06), OW / 2 + 0.6, STAGE_H + (OH + 0.6) / 2, STAGE_Z - 0.1)];
    root.add(mesh(merge(ctx, edge), basic({ color: new THREE.Color(0xffc060).multiplyScalar(0.8), toneMapped: false }), { cast: false, receive: false }));
    // the wall around the opening, dark, and the sunburst above it: gold rays fanning from the top of the arch
    const surround = [put(new THREE.BoxGeometry(3, H, 0.5), -OW / 2 - 2.7, H / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(3, H, 0.5), OW / 2 + 2.7, H / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(W, H - STAGE_H - OH - 1.5, 0.5), 0, (H + STAGE_H + OH + 1.5) / 2, STAGE_Z - 0.2)];
    root.add(mesh(merge(ctx, surround), std({ color: 0x1c0a14, roughness: 0.8 })));
    // the sunburst: a wide fan of lit gold rays on the wall above the arch, short upward (the ceiling is close) and long to
    // the sides, the classic deco fan; lit, so through the dots it reads as rays, not a blob (judges s1)
    const rays = [], SY = STAGE_H + OH + 1.3, ROOM = H - SY - 0.25;
    for (let i = 0; i <= 8; i++) {   // nine rays with dark gaps between: seventeen read as a jagged crown (judges s2)
      const a = Math.PI * (0.06 + 0.88 * i / 8), len = Math.min(4.6, ROOM / Math.max(0.05, Math.sin(a))) - 0.8;
      rays.push(put(new THREE.BoxGeometry(0.4, len, 0.05), Math.cos(a) * (0.8 + len / 2), SY + Math.sin(a) * (0.8 + len / 2), STAGE_Z + 0.08, { rz: a - Math.PI / 2 }));
    }
    root.add(mesh(merge(ctx, rays), basic({ color: new THREE.Color(0xffc060).multiplyScalar(0.85), toneMapped: false }), { cast: false, receive: false }));
    const sun = mesh(new THREE.CircleGeometry(0.75, 32, 0, Math.PI), basic({ color: new THREE.Color(0xffd890), toneMapped: false }), { cast: false }); sun.position.set(0, SY, STAGE_Z + 0.1); root.add(sun);
    // the screen, with the film leader counting down on it
    const leader = ctx.canvas(256, 160), lg = leader.getContext('2d');
    const screenTex = new THREE.CanvasTexture(leader); screenTex.colorSpace = THREE.SRGBColorSpace; keep(screenTex);
    let shownN = -1, shownA = -1;
    const drawLeader = (n, a) => {
      if (n === shownN && Math.abs(a - shownA) < 0.05) return; shownN = n; shownA = a;
      const w = 256, h = 160;
      lg.fillStyle = '#e4d4b0'; lg.fillRect(0, 0, w, h);   // warm: the film leader in a gold room
      lg.fillStyle = '#c4b494'; if (lg.beginPath) { lg.beginPath(); lg.moveTo(w / 2, h / 2); lg.arc && lg.arc(w / 2, h / 2, 120, -Math.PI / 2, -Math.PI / 2 + a * Math.PI * 2); lg.closePath && lg.closePath(); lg.fill && lg.fill(); }
      lg.strokeStyle = '#2a2620'; lg.lineWidth = 9; for (const rr of [52, 66]) { lg.beginPath && lg.beginPath(); lg.arc && lg.arc(w / 2, h / 2, rr, 0, Math.PI * 2); lg.stroke && lg.stroke(); }
      lg.fillRect(w / 2 - 2, 0, 4, h); lg.fillRect(0, h / 2 - 2, w, 4);
      lg.fillStyle = '#1a1814'; lg.font = 'bold 84px Georgia, serif'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText(String(n), w / 2, h / 2 + 4);
      screenTex.needsUpdate = true;
    };
    drawLeader(3, 0);
    const screenMat = std({ color: 0x000000, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.72, roughness: 1 });
    const screen = mesh(new THREE.PlaneGeometry(10.4, 6.5), screenMat, { cast: false }); screen.position.set(0, STAGE_H + 4.4, STAGE_Z - 4.5); root.add(screen);
    const screenBorder = mesh(new THREE.PlaneGeometry(10.7, 6.8), black, { cast: false }); screenBorder.position.set(0, STAGE_H + 4.4, STAGE_Z - 4.52); root.add(screenBorder);
    tickers.push((dt, t) => { const s = t % 4.5; drawLeader(3 - Math.floor(s / 1.5) % 3, (s % 1.5) / 1.5); });
    // the great curtain, drawn back to both sides (a kit curtain, held open), and a pelmet swag across the top
    const cur = kit.curtain(ctx, { width: OW + 0.6, height: OH + 0.2, color: 0x4a0812, folds: 11 });
    cur.open(1);   // fully drawn: at 0.82 the hems masked the screen's lower corners and it read as a trapezoid cur.group.position.set(0, STAGE_H + (OH + 0.2) / 2, STAGE_Z - 1.2); root.add(cur.group);
    const swag = mesh(new THREE.CylinderGeometry(0.7, 0.7, OW + 0.6, 24, 1, false, Math.PI / 2, Math.PI), kit.velvet(ctx, 0x2a0408)); swag.rotation.z = Math.PI / 2; swag.scale.set(1, 1, 0.6); swag.position.set(0, STAGE_H + OH - 0.3, STAGE_Z - 1.0); root.add(swag);
    const tassels = []; for (let i = 0; i < 28; i++) tassels.push(put(new THREE.ConeGeometry(0.05, 0.22, 6), -OW / 2 + i * (OW / 27), STAGE_H + OH - 1.05, STAGE_Z - 0.62));
    root.add(mesh(merge(ctx, tassels), gold, { cast: false }));
    // a stage spot on the curtain and the screen: the second shadow-casting light
    const spot = new THREE.SpotLight(0xffd8b0, 220, 40, 0.42, 0.55, 1.4); spot.position.set(0, 9.5, STAGE_Z + 10); spot.target.position.set(0, STAGE_H + 2.5, STAGE_Z - 1.5);
    kit.shadowCaster(ctx, spot); root.add(spot, spot.target);
  }

  // ---------------------------------------------------------------- the projector's beam, from the booth over the balcony
  {
    const booth = new THREE.Vector3(0, 7.6, 0.2), aim = new THREE.Vector3(0, STAGE_H + 4.4, STAGE_Z - 4.5);
    const port = mesh(new THREE.CircleGeometry(0.22, 20), basic({ color: 0xfff6e0, toneMapped: false }), { cast: false }); port.position.set(booth.x, booth.y, 0.42); port.rotation.y = Math.PI; root.add(port);
    const len = booth.distanceTo(aim);
    const beam = new THREE.Mesh(keep(beamGeo(ctx, len, 0.15, 3.4, 28)), beamMaterial(ctx, 0xffe8c8, { strength: 0.015, fall: 0.8 })); disposables.push(beam.material);
    const piv = new THREE.Group(); piv.position.copy(booth); piv.lookAt(aim); piv.add(beam); beam.rotation.x = Math.PI / 2; root.add(piv);
    const proj = new THREE.SpotLight(0xdfe8ff, 70, 50, 0.12, 0.25, 1.2); proj.position.copy(booth).add(new THREE.Vector3(0, 0, -0.4)); proj.target.position.copy(aim);
    kit.shadowCaster(ctx, proj); root.add(proj, proj.target);
    const dust = motes(ctx, Math.round(220 * q), [-1.0, 5.0, -24, 1.0, 7.8, -1], { color: 0x8890a0, size: 0.016, drift: [0.03, -0.02, -0.05], seed: 14, twinkle: 2 });
    root.add(dust.points); tickers.push((dt, t) => dust.update(t));
    // flicker: a projector's light breathes a little with the film
    tickers.push((dt, t) => { const k = 1 + 0.06 * Math.sin(t * 47) * Math.sin(t * 13); proj.intensity = 260 * k; beam.material.uniforms.uStrength.value = 0.07 * k; });
  }

  // ---------------------------------------------------------------- the balcony over the entrance
  {
    const bz = -4.2, by = 4.6;
    const slab = mesh(boxM(ctx, W, 0.5, 4.8, 1), std({ color: 0x1e0c18, roughness: 0.8 })); slab.position.set(0, by, bz + 2.4); root.add(slab);
    const front = mesh(new THREE.BoxGeometry(W, 1.1, 0.25), std({ color: 0x2c1020, roughness: 0.6 })); front.position.set(0, by + 0.3, bz); root.add(front);
    const rails = [put(new THREE.BoxGeometry(W, 0.08, 0.3), 0, by + 0.9, bz), put(new THREE.BoxGeometry(W, 0.05, 0.05), 0, by - 0.2, bz + 0.14)];
    for (let x = -9.5; x <= 9.5; x += 1.0) rails.push(put(new THREE.BoxGeometry(0.06, 0.8, 0.04), x, by + 0.3, bz + 0.14));   // gold bars on the balcony front
    root.add(mesh(merge(ctx, rails), gold));
    // small lamps under it
    const downs = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12)), basic({ color: 0xffd8a0, toneMapped: false }), 10);
    for (let i = 0; i < 10; i++) downs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-9 + i * 2, by - 0.27, bz + 1.6));
    root.add(downs);
    // balcony seats, glimpsed
    const bseat = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 18; i++) bseat.push(put(new THREE.BoxGeometry(0.5, 0.7, 0.1), -8.5 + i * 1.0, by + 0.6 + row * 0.35, bz + 1.0 + row * 0.9, { tint: [0.55, 0.05, 0.1] }));
    root.add(mesh(merge(ctx, bseat), std({ vertexColors: true, roughness: 0.9 })));
  }

  // ---------------------------------------------------------------- the seats: two blocks of red velvet, either side of the aisle
  {
    // the seat is a raea model (ww/3d/models/src/studio-seat.ts): velvet, and its gold deco end standard (on its +x side)
    const sm = kit.model(ctx, seatModel, {}), velvetGeo = sm.parts.velvet.geometry, frameGeo = sm.parts.frame.geometry;
    disposables.push(...sm.geos);
    const rows = 11, per = 7, n = rows * per * 2;
    const im = new THREE.InstancedMesh(velvetGeo, kit.velvet(ctx, 0x9a1428), n); im.castShadow = true; im.receiveShadow = true;
    const fm = new THREE.InstancedMesh(frameGeo, std({ color: 0xc89a48, roughness: 0.35, metalness: 0.85 }), n + rows * 2); fm.castShadow = true; fm.receiveShadow = true;
    const m = new THREE.Matrix4(); let i = 0, j = 0;
    for (let row = 0; row < rows; row++) for (const sx of [-1, 1]) {
      const z = -7 - row * 1.4;
      for (let k = 0; k < per; k++) { m.makeTranslation(sx * (1.3 + 0.3 + k * 0.58), 0, z); im.setMatrixAt(i++, m); fm.setMatrixAt(j++, m); }
      m.makeTranslation(sx < 0 ? -(1.6 + per * 0.58) : 1.6 - 0.58, 0, z); fm.setMatrixAt(j++, m);   // each block's other end standard
    }
    root.add(im, fm);
    // a thin lit gold rail along the top of each row's backs: through the dots each row reads as its own stripe (judges r2-r4: the rows merged into one red slab)
    const rails = [];
    for (let row = 0; row < rows; row++) for (const sx of [-1, 1]) rails.push(put(new THREE.BoxGeometry(per * 0.58, 0.04, 0.05), sx * (1.6 + (per - 1) * 0.29), 1.04, -7 - row * 1.4 + 0.24));
    root.add(mesh(merge(ctx, rails), basic({ color: new THREE.Color(0xffc070).multiplyScalar(1.0), toneMapped: false }), { cast: false, receive: false }));
    // (row-end lights off: through the dots they were stray yellow dashes, judges s1)
    // the aisle runner: deep red with big gold chevrons pointing to the screen, so the first view's lower third is a
    // shape that leads the eye in, not plain carpet (judges r5-r7: the bottom read as dead brown)
    const runTex = canvasTex(ctx, 128, 256, (g, w, h) => {
      g.fillStyle = '#2c060c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#7a5626'; g.lineWidth = 10; g.beginPath && g.beginPath();
      for (const y0 of [40, 168]) { g.moveTo && g.moveTo(8, y0 + 56); g.lineTo && g.lineTo(w / 2, y0); g.lineTo && g.lineTo(w - 8, y0 + 56); }
      g.stroke && g.stroke();
    }, { repeat: true });
    keep(runTex); runTex.repeat.set(1, 20.5 / 3.2);
    const runGeo = new THREE.PlaneGeometry(2.4, 20.5); runGeo.rotateX(-Math.PI / 2);
    const runMesh = mesh(runGeo, std({ map: runTex, roughness: 0.9 }), { cast: false }); runMesh.position.set(0, 0.004, -12.25); root.add(runMesh); disposables.push(runGeo);
    // the aisle's floor lights: a low gold line along each edge of the carpet runner, to the stage
    const runner = [put(new THREE.BoxGeometry(0.03, 0.012, 20.5), -1.24, 0.006, -12.25), put(new THREE.BoxGeometry(0.03, 0.012, 20.5), 1.24, 0.006, -12.25)];   // to the back of the hall: the lines lead the eye from your feet
    root.add(mesh(merge(ctx, runner), basic({ color: new THREE.Color(0xffc070).multiplyScalar(0.4), toneMapped: false }), { cast: false, receive: false }));
  }

  // ---------------------------------------------------------------- the things you tap
  const thing = (tid, kind, m, o = {}) => { things.push({ id: tid, kind, mesh: m, light: tid, ...o }); };

  // lock: the ticket booth at the head of the aisle, a little to your right
  {
    const g = new THREE.Group(); g.position.set(1.9, 0, -2.6); g.rotation.y = -0.5; root.add(g);   // behind the first view: its lamp flared at the edge
    const base = mesh(new THREE.CylinderGeometry(0.7, 0.75, 1.1, 32, 1, false, -Math.PI / 2, Math.PI), std({ color: 0x5a0e1c, roughness: 0.5 })); base.position.y = 0.55; g.add(base);
    const back = mesh(new THREE.BoxGeometry(1.4, 2.5, 0.12), std({ color: 0x2a0a14, roughness: 0.6 })); back.position.set(0, 1.25, -0.02); g.add(back);
    const band = mesh(new THREE.TorusGeometry(0.72, 0.03, 6, 32, Math.PI), gold); band.rotation.x = Math.PI / 2; band.rotation.z = Math.PI; band.position.y = 1.1; g.add(band);
    const top = mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.12, 32, 1, false, -Math.PI / 2, Math.PI), gold); top.position.y = 2.5; g.add(top);
    for (let k = 0; k < 3; k++) { const step = mesh(new THREE.BoxGeometry(0.9 - k * 0.25, 0.14, 0.14), gold); step.position.set(0, 2.62 + k * 0.14, 0.02); g.add(step); }
    const glassMat = std({ color: 0x140c04, emissive: 0xffcd60, emissiveIntensity: 0.5, roughness: 0.1, transparent: true, opacity: 0.9 });
    const glass = mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.3, 32, 1, true, -Math.PI / 2, Math.PI), glassMat, { cast: false }); glass.position.y = 1.78; g.add(glass);
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { const bar = mesh(new THREE.BoxGeometry(0.025, 1.3, 0.025), gold); bar.position.set(Math.sin(a) * 0.68, 1.78, Math.cos(a) * 0.68); g.add(bar); }
    // the padlock on the glass, and its keyhole
    const padMat = std({ color: 0x050403, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, 1.62, 0.7); g.add(pad);
    pad.add(mesh(new THREE.BoxGeometry(0.2, 0.16, 0.02), padMat, { cast: false }));
    const shackle = mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.08; pad.add(shackle);
    const key = mesh(new THREE.CircleGeometry(0.022, 14), basic({ color: 0xffcd60 }), { cast: false }); key.position.set(0, 0, 0.012); pad.add(key);
    const lamp = new THREE.PointLight(0xffc060, 5, 4, 1.8); lamp.position.set(0, 1.9, 0.9); g.add(lamp);
    lights.lock = switchable(ctx, 'lock', { mats: [glassMat], lamps: [lamp], on: true, pulse: 0.1 });
    lights['lock-pad'] = switchable(ctx, 'lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable(ctx, 'lock-key', { objs: [key], on: true });
    const wp = g.localToWorld(new THREE.Vector3(0, 3.2, 0));
    thing('lock', 'buy', hitBox(ctx, g, 1.7, 3.0, 1.6, 0, 1.5, 0.2), { label: '', at: [wp.x, wp.y, wp.z], flash: GOLDC });
    spots.lock = { pos: [0.3, 1.65, -5.0], look: [1.9, 1.5, -2.6] };
  }
  // l1: the cine camera on its tripod below the stage, left of the aisle, facing the screen
  {
    const g = new THREE.Group(); g.position.set(-2.3, 0, -22.7); g.rotation.y = -0.15; root.add(g);   // below the stage, left of the aisle's end: the aisle stays clear
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5, leg = mesh(new THREE.CylinderGeometry(0.022, 0.03, 1.5, 6), std({ color: 0x5a3a22, roughness: 0.6 })); leg.position.set(Math.cos(a) * 0.3, 0.7, Math.sin(a) * 0.3); leg.lookAt(0, 1.5, 0); leg.rotateX(Math.PI / 2); g.add(leg); }
    const head = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12), black); head.position.y = 1.42; g.add(head);
    const body = mesh(boxM(ctx, 0.3, 0.32, 0.5, 1), std({ color: 0x1a1a20, roughness: 0.4, metalness: 0.6 })); body.position.set(0, 1.64, 0); g.add(body);
    for (const [y, z] of [[1.95, 0.1], [1.95, -0.22]]) { const mag = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 24), std({ color: 0x222228, metalness: 0.7, roughness: 0.3 })); mag.rotation.z = Math.PI / 2; mag.position.set(0, y, z); g.add(mag); }
    const lens = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 18), std({ color: 0x111, metalness: 0.9, roughness: 0.2 })); lens.rotation.x = Math.PI / 2; lens.position.set(0, 1.64, -0.36); g.add(lens);
    const glassMat = std({ color: 0x050510, emissive: 0xff4fb0, emissiveIntensity: 2.4, roughness: 0.05 });
    const lensGlass = mesh(new THREE.CircleGeometry(0.065, 18), glassMat, { cast: false }); lensGlass.position.set(0, 1.64, -0.495); lensGlass.rotation.y = Math.PI; g.add(lensGlass);
    const tallyMat = std({ color: 0x300, emissive: 0xff2040, emissiveIntensity: 3 });
    const tally = mesh(new THREE.SphereGeometry(0.03, 10, 8), tallyMat, { cast: false }); tally.position.set(0, 1.83, 0.2); g.add(tally);
    const lamp = new THREE.PointLight(0xff5fb8, 5, 4, 1.8); lamp.position.set(0, 2.2, 0.4); g.add(lamp);
    lights.l1 = switchable(ctx, 'l1', { mats: [glassMat, tallyMat], lamps: [lamp], pulse: 0.1 });
    thing('l1', 'lesson', hitBox(ctx, g, 1.2, 2.3, 1.3), { flash: PINK });
    spots.l1 = { pos: [-0.5, 1.65, -19.8], look: [-2.3, 1.4, -22.7] };
  }
  // g1..g3: three film reels upright in a gilded rack at the foot of the stage, left
  {
    const g = new THREE.Group(); g.position.set(-5.2, 0, -22.6); g.rotation.y = 0.5; root.add(g);
    const rack = [put(new THREE.BoxGeometry(2.1, 0.08, 0.5), 0, 0.5, 0), put(new THREE.BoxGeometry(2.1, 0.06, 0.06), 0, 0.12, 0.2), put(new THREE.BoxGeometry(2.1, 0.06, 0.06), 0, 0.12, -0.2)];
    for (const x of [-1.0, 1.0]) rack.push(put(new THREE.BoxGeometry(0.08, 0.6, 0.5), x, 0.3, 0));
    g.add(mesh(merge(ctx, rack), gold));
    const COLS = [PINK, TEAL, GOLDC], lamps = [];
    const reelLamp = new THREE.PointLight(0xffd0a0, 6, 5, 1.8); reelLamp.position.set(0, 1.6, 0.6); g.add(reelLamp);
    COLS.forEach((c, k) => {
      const reel = new THREE.Group(); reel.position.set(-0.65 + k * 0.65, 0.84, 0); g.add(reel);
      const metal = std({ color: 0xb8b8c4, metalness: 0.9, roughness: 0.3 });
      for (const dz of [-0.06, 0.06]) { const side = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.012, 36), metal); side.rotation.x = Math.PI / 2; side.position.z = dz; reel.add(side); }
      const film = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 36), std({ color: 0x1a140e, roughness: 0.4 })); film.rotation.x = Math.PI / 2; reel.add(film);
      const glowMat = std({ color: 0x000000, emissive: new THREE.Color(`rgb(${c})`), emissiveIntensity: 2.6 });
      const rim = mesh(new THREE.TorusGeometry(0.3, 0.014, 6, 36), glowMat, { cast: false }); rim.position.z = 0.07; reel.add(rim);
      for (let h = 0; h < 3; h++) { const hole = mesh(new THREE.CircleGeometry(0.06, 12), black, { cast: false }); const a = h / 3 * Math.PI * 2; hole.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.067); reel.add(hole); }
      const id = `g${k + 1}`;
      lights[id] = switchable(ctx, id, { mats: [glowMat], pulse: 0.08 });
      states.push(() => { reel.rotation.z = lights[id].k * 0.0; });
      thing(id, 'files', hitBox(ctx, reel, 0.62, 0.62, 0.5, 0, 0, 0), { flash: c });
      lamps.push(lights[id]);
    });
    // the rack's lamp glows as bright as its brightest reel
    states.push(() => { reelLamp.intensity = 6 * Math.max(...lamps.map(L => L.k)); });
    spots.g1 = { pos: [-3.6, 1.65, -19.6], look: [-5.2, 0.8, -22.6] };
  }
  // up: the lift on the right wall, gold doors and a dial whose hand points up
  {
    const g = new THREE.Group(); g.position.set(W / 2 - 0.05, 0, -3.0); g.rotation.y = -Math.PI / 2; root.add(g);
    const frame = mesh(new THREE.BoxGeometry(2.3, 3.2, 0.2), gold); frame.position.y = 1.6; g.add(frame);
    const doorTex = canvasTex(ctx, 128, 256, (c, w, h) => {
      c.fillStyle = '#c8963a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#6a4a18'; c.lineWidth = 3;
      for (let k = 0; k < 9; k++) { const a = Math.PI * (k / 8); c.beginPath(); c.moveTo(w, h * 0.38); c.lineTo(w - Math.sin(a) * w, h * 0.38 - Math.cos(a) * w); c.stroke(); }
      for (let y = h * 0.5; y < h; y += 18) { c.beginPath(); c.moveTo(6, y); c.lineTo(w - 6, y); c.stroke(); }
    });
    const doorMat = std({ map: doorTex, roughness: 0.3, metalness: 0.9, emissive: 0xffb060, emissiveIntensity: 0.0 });
    for (const sx of [-1, 1]) { const d = mesh(new THREE.PlaneGeometry(0.95, 2.7), doorMat); d.position.set(sx * 0.48, 1.38, 0.11); if (sx > 0) d.scale.x = -1; g.add(d); }
    const dial = mesh(new THREE.CircleGeometry(0.3, 32, 0, Math.PI), std({ color: 0x1a1008, emissive: 0xffc070, emissiveIntensity: 1.6 }), { cast: false }); dial.position.set(0, 3.25, 0.12); g.add(dial);
    const hand = mesh(new THREE.BoxGeometry(0.025, 0.26, 0.01), basic({ color: 0x1a0a04 }), { cast: false }); hand.position.set(0, 3.25 + 0.13, 0.13); g.add(hand);
    const lamp = new THREE.PointLight(0xffb070, 6, 5, 1.8); lamp.position.set(0, 2.6, 0.9); g.add(lamp);
    lights.up = switchable(ctx, 'up', { lamps: [lamp], on: true, pulse: 0.12 });
    const wp = g.localToWorld(new THREE.Vector3(0, 3.7, 0.3));
    thing('up', 'up', hitBox(ctx, g, 2.6, 3.8, 1.0, 0, 1.9, 0.3), { label: '↑ rooftop', at: [wp.x, wp.y, wp.z], flash: [255, 176, 96] });
    spots.up = { pos: [6.8, 1.65, -3.2], look: [W / 2, 1.8, -3.0] };
  }
  // down: the stairs down on the left, under a brass rail, the lab's teal light coming up them
  {
    const g = new THREE.Group(); g.position.set(-W / 2 + 1.4, 0, -3.0); root.add(g);
    const hole = mesh(new THREE.PlaneGeometry(1.8, 3.0), std({ color: 0x02080a, emissive: 0x2be8d6, emissiveIntensity: 0.9 }), { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.01; g.add(hole);
    const steps = []; for (let k = 0; k < 6; k++) steps.push(put(new THREE.BoxGeometry(1.7, 0.04, 0.4), 0, 0.012 + 0.002 * k, -1.3 + k * 0.45, { tint: [0.4 - k * 0.05, 0.42 - k * 0.05, 0.44 - k * 0.05] }));
    g.add(mesh(merge(ctx, steps), std({ vertexColors: true, roughness: 0.7 }), { cast: false }));
    const railBits = [put(new THREE.BoxGeometry(0.06, 0.06, 3.0), 0.95, 1.0, 0), put(new THREE.BoxGeometry(0.06, 0.06, 1.9), 0, 1.0, -1.5, { ry: Math.PI / 2 })];
    for (const z of [-1.4, -0.5, 0.4, 1.3]) railBits.push(put(new THREE.BoxGeometry(0.04, 1.0, 0.04), 0.95, 0.5, z));
    for (const x of [-0.8, 0.0, 0.8]) railBits.push(put(new THREE.BoxGeometry(0.04, 1.0, 0.04), x, 0.5, -1.5));
    g.add(mesh(merge(ctx, railBits), gold));
    const glow = new THREE.Mesh(keep(beamGeo(ctx, 2.4, 0.9, 1.3, 16)), beamMaterial(ctx, 0x2be8d6, { strength: 0.16, fall: 1.8 })); g.add(glow); disposables.push(glow.material);
    const lamp = new THREE.PointLight(0x2be8d6, 5, 5, 1.8); lamp.position.set(0, 0.5, 0); g.add(lamp);
    lights.down = switchable(ctx, 'down', { mats: [hole.material], lamps: [lamp], on: true, pulse: 0.1 });
    thing('down', 'down', hitBox(ctx, g, 2.2, 1.4, 3.2), { label: '↓ the lab', at: [g.position.x, 1.5, g.position.z], flash: TEAL });
    spots.down = { pos: [-6.4, 1.65, -3.4], look: [-W / 2 + 1.4, 0, -3.0] };
  }

  // where you stand: in from the doors, past the balcony's edge, the aisle running ahead to the stage
  // the first view is a designed still (orchestrator 12-07, after 7 judge rounds): you stand in a row, the seat backs ahead
  // big rounded silhouettes against the lit screen under the gold arch and its sunburst; from the aisle the rows were two
  // dot rows each. The chandelier, the walls and the booths stay out of it, for walking in to find
  spots.start = { pos: [-3.3, 1.65, -7.7], look: [-0.6, 3.4, -29.5], yaw: [-80, 80], pitch: [-30, 45], fov: 72 };
  spots.aisle = { pos: [0, 1.65, -17.5], look: [0, 4.2, -30], yaw: [-70, 70], pitch: [-25, 50] };
  spots.stage = { pos: [2.4, 1.65, -22.8], look: [-1, 3.4, -29], yaw: [-80, 80], pitch: [-25, 45] };
  for (const k of ['l1', 'g1', 'lock', 'up', 'down']) Object.assign(spots[k], { yaw: [-40, 40], pitch: [-30, 30], ...spots[k] });
  spots.g2 = { ...spots.g1 }; spots.g3 = { ...spots.g1 };
  const paths = {
    'start>g1': [[0, 1.65, -13], [-0.6, 1.65, -19.5]],
    'start>stage': [[0, 1.65, -18.5]],
    'aisle>g1': [[-0.6, 1.65, -19.5]],
  };

  // a tap walks you to the thing's own spot first (SCENE-API: `spot`), then leans in
  for (const t of things) if (!t.spot && spots[t.id]) t.spot = t.id;

  // ---------------------------------------------------------------- the frame
  let frames = 0;
  function update(dt, t) {
    if (!reduced) { for (const f of tickers) f(dt, t); frames++; }
    for (const f of states) f(dt, t);
    for (const k in lights) lights[k].step(dt, t);
  }
  for (const f of tickers) f(0, 0);
  update(0, 0);
  // portrait phones: a tighter vertical view, the eye a touch higher and tipped up, so the floor is about a fifth of the frame (SCENE-API camera.portrait)
  return {
    root, background, fog, environment, camera: { portrait: { vfov: 66, eye: 1.7, pitch: 0 } }, spots, start: 'start', paths, things, lights, passages: {},
    update,
    status: () => `projector 24 fps · seats ${11 * 7 * 2 + 54}`,
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
