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
// v2 (12-08, the new bar): you first stand in the grand foyer in front of the hall (z 0.5..12.5): gold and mirrored deco, a
// terrazzo floor, late sun through a sunburst-grille window laying its fan of shadows on the floor, the ticket booth and
// the concession counter, a velvet rope, and the hall's doors held open on the glowing screen.
import { canvasTex, gradient, merge, put, beamMaterial, beamGeo, switchable, motes, boxM, hitBox, envGlow, glitterPath } from '../rooms-kit.js';

export const meta = { id: 'studio', name: 'the.studio' };

const W = 20, L = 32, H = 12;          // the hall: x -10..10, z 0..-32, ceiling 12 m up
const STAGE_Z = -25, STAGE_H = 1.1;   // the stage's front edge and its height
const PINK = [255, 79, 176], TEAL = [43, 232, 214], GOLDC = [255, 205, 96];

export const models = ['studio-seat'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models
// inventory: the named objects the build must contain (cloudflare/test_3d.mjs fails if one is missing: a line of
// code hidden behind a trailing comment once dropped the studio's curtains without a sound)
export const inventory = ['screen', 'curtains', 'ticket-booth', 'foyer-window', 'foyer-doors', 'marquee', 'velvet-rope', 'concession'];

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
  const black = std({ color: 0x3a3238, roughness: 0.5, metalness: 0.3 });   // (v2 albedos: no paint under ~0x38, mentor 12-08)

  // ---------------------------------------------------------------- the hall: floor, carpet, walls, ceiling
  const fog = new THREE.Fog(0x12060e, 18, 70), background = new THREE.Color(0x070407);
  // what the gold reflects: a warm dark hall, the bright screen ahead, the chandelier above, the fan lights along the walls
  const environment = envGlow(ctx, [[0, '#7a6a58'], [0.2, '#5e4c3c'], [0.5, '#42302a'], [0.55, '#32221e'], [1, '#201612']],
    [[0.75, 0.45, 0.09, '#fff8ec'], [0.5, 0.05, 0.12, '#ffd890'], [0.25, 0.42, 0.06, '#ffb060'], [0.0, 0.42, 0.06, '#ffb060'], [0.5, 0.42, 0.06, '#ffb060']]);
  root.add(new THREE.HemisphereLight(0xa8c0e8, 0x7a4a40, 2.9));   // v9: a cool sky fill against the gold (mentor: everything was yellow-brown)
  const carpetTex = canvasTex(ctx, 256, 256, (g, w, h) => {   // a deco carpet: dark red with gold fans in a lattice
    g.fillStyle = '#6a1c26'; g.fillRect(0, 0, w, h);   // v2: a red carpet at 0x6a (no black paint; night is falloff, not paint)
    g.strokeStyle = '#7a4a24'; g.lineWidth = 3;   // faint: bright rings shimmered (moire) through the dots
    for (const [cx, cy] of [[0, 0], [w / 2, h / 2], [w, 0], [0, h], [w, h]]) for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(cx, cy, k * 22, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = '#4a1420'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }, { repeat: true });
  carpetTex.repeat.set(W / 2.5, L / 2.5);
  const floor = mesh(new THREE.PlaneGeometry(W, L), std({ map: carpetTex, roughness: 0.95 }), { cast: false });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2); root.add(floor);
  const wallTex = canvasTex(ctx, 256, 512, (g, w, h) => {   // the wall between pilasters: plum silk with a faint chevron
    g.fillStyle = gradient(g, 0, 0, 0, h, [[0, '#5e2a52'], [0.6, '#6e3258'], [1, '#5a2646']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(200,150,90,0.12)'; g.lineWidth = 2;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y + 16); g.lineTo(w / 2, y); g.lineTo(w, y + 16); g.stroke(); }
  }, { repeat: true });
  wallTex.repeat.set(L / 4, H / 8);
  const wallMat = std({ map: wallTex, roughness: 0.85 });
  for (const sx of [-1, 1]) { const wl = mesh(new THREE.PlaneGeometry(L, H), wallMat); wl.position.set(sx * W / 2, H / 2, -L / 2); wl.rotation.y = -sx * Math.PI / 2; root.add(wl); }
  const endWall = mesh(new THREE.PlaneGeometry(W, H), std({ color: 0x6a4a5c, roughness: 0.9 })); endWall.position.set(0, H / 2, -L); root.add(endWall);

  // ---------------------------------------------------------------- v2: the grand foyer (z 0.5..12.5), the first view
  const M = kit.motion(ctx);
  const FX = 3.2, FZ0 = 0.5, FZ1 = 12.5, FH = 5.6, DW = 1.5, DH = 3.4;   // half its width, its ends, its ceiling; the doors' half-width and height
  const WZ0 = 4.2, WZ1 = 8.6, WY0 = 1.0, WY1 = 5.0, WHZ = (WZ0 + WZ1) / 2;   // the window in its left wall
  const foyer = { sun: null };
  {
    const cream = std({ color: 0x887a60, roughness: 0.55 });
    // the wall between foyer and hall: the hall's plum on its inside, the foyer's cream on its outside, the doors through it
    const hallSide = [put(new THREE.BoxGeometry(W / 2 - DW, H, 0.16), -(W / 2 + DW) / 2, H / 2, 0.5), put(new THREE.BoxGeometry(W / 2 - DW, H, 0.16), (W / 2 + DW) / 2, H / 2, 0.5), put(new THREE.BoxGeometry(2 * DW, H - DH, 0.16), 0, (H + DH) / 2, 0.5)];
    root.add(mesh(merge(ctx, hallSide), wallMat));
    const fs = [put(new THREE.BoxGeometry(FX - DW, FH, 0.1), -(FX + DW) / 2, FH / 2, 0.63), put(new THREE.BoxGeometry(FX - DW, FH, 0.1), (FX + DW) / 2, FH / 2, 0.63), put(new THREE.BoxGeometry(2 * DW, FH - DH, 0.1), 0, (FH + DH) / 2, 0.63)];
    // the side walls (the left one round its window), the end wall behind you, the ceiling
    fs.push(put(new THREE.BoxGeometry(0.3, FH, WZ0 - FZ0), -FX - 0.15, FH / 2, (FZ0 + WZ0) / 2), put(new THREE.BoxGeometry(0.3, FH, FZ1 - WZ1), -FX - 0.15, FH / 2, (WZ1 + FZ1) / 2),
      put(new THREE.BoxGeometry(0.3, WY0, WZ1 - WZ0), -FX - 0.15, WY0 / 2, WHZ), put(new THREE.BoxGeometry(0.3, FH - WY1, WZ1 - WZ0), -FX - 0.15, (FH + WY1) / 2, WHZ));
    fs.push(put(new THREE.BoxGeometry(0.3, FH, FZ1 - FZ0), FX + 0.15, FH / 2, (FZ0 + FZ1) / 2), put(new THREE.BoxGeometry(2 * FX + 0.6, FH, 0.3), 0, FH / 2, FZ1 + 0.15));
    const walls = mesh(merge(ctx, fs), (() => { const silk = canvasTex(ctx, 256, 512, (g, w, h) => {
      g.fillStyle = gradient(g, 0, 0, 0, h, [[0, '#b89a62'], [1, '#a08250']]); g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(60,30,10,0.35)'; g.lineWidth = 3;
      for (let y = 0; y < h; y += 40) { g.beginPath(); g.moveTo(0, y + 20); g.lineTo(w / 2, y); g.lineTo(w, y + 20); g.stroke(); } }, { repeat: true });
      silk.repeat.set(3, 1.5); return std({ map: silk, roughness: 0.6 }); })());
    root.add(walls);
    const ceilM = std({ color: 0x6a2026, roughness: 0.6 });   // oxblood coffers between gold ribs: the ceiling stays under the floor's sun (mentor 12-08)   // gold leaf (mostly matte: metal took the env's dark and went brown)
    const ceil = mesh(new THREE.BoxGeometry(2 * FX + 0.6, 0.2, FZ1 - FZ0 + 0.3), ceilM); ceil.position.set(0, FH + 0.1, (FZ0 + FZ1) / 2); root.add(ceil);
    const coff = []; for (let z = FZ0 + 1.5; z < FZ1; z += 2) coff.push(put(new THREE.BoxGeometry(2 * FX, 0.3, 0.22), 0, FH - 0.15, z));
    for (const x of [-FX + 1.07, FX - 1.07]) coff.push(put(new THREE.BoxGeometry(0.22, 0.3, FZ1 - FZ0), x, FH - 0.15, (FZ0 + FZ1) / 2));
    root.add(mesh(merge(ctx, coff), gold, { cast: false }));
    // the terrazzo floor: cream chips, a black-green border, a brass fan spreading from the doors and a medallion
    // v9 (mentor 12-08): a deco terrazzo in oxblood and gold, big diamonds a dot pass can hold, a gold fan from the doors
    const terr = canvasTex(ctx, 512, 1024, (g, w, h) => {
      g.fillStyle = '#6e1a26'; g.fillRect(0, 0, w, h);
      const rr = ctx.rand(9); for (let i = 0; i < 1800; i++) { g.fillStyle = ['#5a1420', '#86283a', '#4a1018', '#7a2232'][i % 4]; g.fillRect(rr() * w, rr() * h, 3, 3); }
      const D = 128;   // a diamond 1.6 m across: alternate dark oxblood and gold-ringed red
      if (g.beginPath) for (let y = -D; y < h + D; y += D) for (let x = -D; x < w + D; x += D) {
        const odd = ((x + y) / D) % 2 !== 0, cx = x + D / 2, cy = y + D / 2;
        g.beginPath(); g.moveTo(cx, cy - D / 2); g.lineTo(cx + D / 2, cy); g.lineTo(cx, cy + D / 2); g.lineTo(cx - D / 2, cy); g.closePath && g.closePath();
        g.fillStyle = odd ? '#4c1018' : '#7e2230'; g.fill && g.fill();
        g.strokeStyle = '#c8962e'; g.lineWidth = 9; g.stroke && g.stroke();
        g.beginPath(); g.moveTo(cx, cy - D / 5); g.lineTo(cx + D / 5, cy); g.lineTo(cx, cy + D / 5); g.lineTo(cx - D / 5, cy); g.closePath && g.closePath();
        g.fillStyle = odd ? '#b8862a' : '#3e0c14'; g.fill && g.fill();
      }
      g.fillStyle = '#c8962e'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22); g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h);
      g.fillStyle = '#3e0c14'; g.fillRect(22, 22, w - 44, 14); g.fillRect(22, h - 36, w - 44, 14); g.fillRect(22, 22, 14, h - 44); g.fillRect(w - 36, 22, 14, h - 44);
    });
    const ff = mesh(new THREE.PlaneGeometry(2 * FX, FZ1 - FZ0), std({ map: terr, roughness: 0.6, metalness: 0.05 }), { cast: false });
    ff.rotation.x = -Math.PI / 2; ff.position.set(0, 0.002, (FZ0 + FZ1) / 2); ff.name = 'terrazzo'; root.add(ff);
    // fluted gold pilasters along both walls, and a gold skirting
    const pil = [];
    for (const sx of [-1, 1]) for (const z of sx < 0 ? [FZ0 + 0.35, WZ0 - 0.2, WZ1 + 0.2, FZ1 - 0.4] : [FZ0 + 0.35, 4.9, 7.4, 9.9, FZ1 - 0.4]) {
      pil.push(put(new THREE.BoxGeometry(0.16, FH - 0.3, 0.46), sx * (FX - 0.08), (FH - 0.3) / 2, z));
      for (let k = -1; k <= 1; k++) pil.push(put(new THREE.BoxGeometry(0.05, FH - 0.7, 0.06), sx * (FX - 0.17), (FH - 0.3) / 2, z + k * 0.13));
    }
    pil.push(put(new THREE.BoxGeometry(0.06, 0.22, FZ1 - FZ0), -FX + 0.03, 0.11, (FZ0 + FZ1) / 2), put(new THREE.BoxGeometry(0.06, 0.22, FZ1 - FZ0), FX - 0.03, 0.11, (FZ0 + FZ1) / 2));
    root.add(mesh(merge(ctx, pil), gold));
    // the right wall's mirrors in gold sunburst frames, the glints that cross them now and then
    const mirM = std({ color: 0xe8e0d0, roughness: 0.08, metalness: 1 });
    kit.glint(ctx, mirM, { dir: [0, 0.3, -1], from: -12, to: -4, width: 0.5, cross: 1.4, every: 5, power: 0.6, seed: 31 });
    const mf = [], mm = [];
    for (const z of [6.15, 8.65]) {
      mm.push(put(new THREE.PlaneGeometry(1.7, 3.3), FX - 0.02, 2.35, z, { ry: -Math.PI / 2 }));
      mf.push(put(new THREE.BoxGeometry(0.06, 3.45, 0.08), FX - 0.04, 2.35, z - 0.89), put(new THREE.BoxGeometry(0.06, 3.45, 0.08), FX - 0.04, 2.35, z + 0.89), put(new THREE.BoxGeometry(0.06, 0.08, 1.86), FX - 0.04, 0.66, z));
      for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8, len = i % 2 ? 0.55 : 0.85; mf.push(put(new THREE.BoxGeometry(0.05, len, 0.06), FX - 0.04, 4.0 + Math.sin(a) * (0.15 + len / 2), z + Math.cos(a) * (0.15 + len / 2), { rx: a - Math.PI / 2 })); }
    }
    const mirrors = mesh(merge(ctx, mm), mirM, { cast: false }); mirrors.name = 'mirrors'; root.add(mirrors);
    root.add(mesh(merge(ctx, mf), gold, { cast: false }));
    // the concession counter on the right, by the doors: red lacquer, gold bands, a glass top, the popcorn machine
    {
      const g = new THREE.Group(); g.position.set(FX - 0.55, 0, 2.6); root.add(g); g.name = 'concession';
      const body = mesh(boxM(ctx, 0.9, 1.0, 3.2, 1), std({ color: 0x8a1020, roughness: 0.3, metalness: 0.2 })); body.position.y = 0.5; g.add(body);
      const bands = [put(new THREE.BoxGeometry(0.92, 0.05, 3.22), 0, 0.98, 0), put(new THREE.BoxGeometry(0.92, 0.05, 3.22), 0, 0.12, 0)];
      for (let k = -3; k <= 3; k++) bands.push(put(new THREE.BoxGeometry(0.02, 0.76, 0.05), -0.46, 0.55, k * 0.45));
      g.add(mesh(merge(ctx, bands), gold));
      const caseM = std({ color: 0x504030, emissive: 0xffd8a0, emissiveIntensity: 0.55, roughness: 0.1, transparent: true, opacity: 0.85 });
      const cs = mesh(new THREE.BoxGeometry(0.7, 0.3, 2.0), caseM, { cast: false }); cs.position.set(0, 1.16, -0.4); g.add(cs);
      const pop = new THREE.Group(); pop.position.set(0.05, 1.0, 1.0); g.add(pop);
      const pf = [put(new THREE.BoxGeometry(0.5, 0.06, 0.5), 0, 0.03, 0), put(new THREE.BoxGeometry(0.52, 0.14, 0.52), 0, 0.85, 0)];
      for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) pf.push(put(new THREE.BoxGeometry(0.03, 0.8, 0.03), x, 0.44, z));
      pop.add(mesh(merge(ctx, pf), std({ color: 0xc01828, roughness: 0.35, metalness: 0.3 })));
      const popM = std({ color: 0x4a3008, emissive: 0xffd070, emissiveIntensity: 0.7, roughness: 0.6 });
      const corn = mesh(new THREE.BoxGeometry(0.46, 0.4, 0.46), popM, { cast: false }); corn.position.y = 0.3; pop.add(corn);
      foyer.popM = popM;
      // the menu board over it
      const menu = canvasTex(ctx, 256, 128, (c, w, h) => { c.fillStyle = '#1a0c06'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8a848'; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#f0dca8'; for (let k = 0; k < 4; k++) c.fillRect(24, 26 + k * 22, k % 2 ? 120 : 160, 8); c.fillStyle = '#e8b048'; for (let k = 0; k < 4; k++) c.fillRect(w - 64, 26 + k * 22, 36, 8); });
      const board = mesh(new THREE.PlaneGeometry(2.4, 1.1), std({ color: 0x383a3c, emissive: 0xffffff, emissiveMap: menu, emissiveIntensity: 0.75 }), { cast: false });
      board.position.set(FX - 0.03, 3.1, 2.6); board.rotation.y = -Math.PI / 2; root.add(board);
    }
    // the doors to the hall, held open: a stepped gold frame, a sunburst transom, the marquee of bulbs round them
    {
      const df = [];
      for (let k = 0; k < 3; k++) { const w = 2 * DW + 0.3 + k * 0.3, h = DH + 0.15 + k * 0.15, z = 0.72 + k * 0.03;
        df.push(put(new THREE.BoxGeometry(w, 0.14, 0.1), 0, h, z), put(new THREE.BoxGeometry(0.14, h, 0.1), -w / 2, h / 2, z), put(new THREE.BoxGeometry(0.14, h, 0.1), w / 2, h / 2, z)); }
      const frame = mesh(merge(ctx, df), gold); frame.name = 'foyer-doors'; root.add(frame);
      const leafTex = canvasTex(ctx, 128, 256, (c, w, h) => { c.fillStyle = '#b88a3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a1c10'; c.fillRect(14, 14, w - 28, h * 0.55); c.strokeStyle = '#f0cc70'; c.lineWidth = 4;
        for (let k = 0; k <= 6; k++) { const a = Math.PI * k / 6; c.beginPath(); c.moveTo(w / 2, h * 0.6); c.lineTo(w / 2 + Math.cos(a) * w * 0.4, h * 0.6 - Math.sin(a) * w * 0.4); c.stroke(); } });
      const leafM = std({ map: leafTex, roughness: 0.3, metalness: 0.8 });
      for (const sx of [-1, 1]) { const hinge = new THREE.Group(); hinge.position.set(sx * DW, 0, 0.75); hinge.rotation.y = sx * -1.95; root.add(hinge);
        const leaf = mesh(new THREE.BoxGeometry(DW - 0.05, DH - 0.05, 0.06), leafM); leaf.position.set(-sx * (DW - 0.05) / 2, (DH - 0.05) / 2, 0); hinge.add(leaf); }
      const tr = [];
      for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14, len = i % 2 ? 0.7 : 1.15; tr.push(put(new THREE.BoxGeometry(0.06, len, 0.05), Math.cos(a) * (0.25 + len / 2), DH + 0.5 + Math.sin(a) * (0.25 + len / 2), 0.74, { rz: a - Math.PI / 2 })); }
      root.add(mesh(merge(ctx, tr), gold, { cast: false }));
      const fan = mesh(new THREE.CircleGeometry(0.25, 24, 0, Math.PI), basic({ color: new THREE.Color(0xffd890).multiplyScalar(0.85), toneMapped: false }), { cast: false }); fan.position.set(0, DH + 0.5, 0.75); root.add(fan);
      // the marquee: bulbs up both sides and over the top, a chase running round them (the room's hero motion)
      const pts = [];
      const MW = DW + 0.75, MH = DH + 1.95;
      for (let y = 0.4; y <= MH; y += 0.28) pts.push([-MW, y], [MW, y]);
      for (let x = -MW + 0.28; x < MW - 0.1; x += 0.28) pts.push([x, MH]);
      pts.sort((a, b) => Math.atan2(a[1] - 1.5, a[0]) - Math.atan2(b[1] - 1.5, b[0]));
      const bulbs = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.075, 10, 8)), basic({ color: 0xffffff, toneMapped: false }), pts.length);
      bulbs.name = 'marquee';
      pts.forEach(([x, y], i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, 0.82)));
      const lit = new THREE.Color(0xffd890).multiplyScalar(0.9), dim = new THREE.Color(0xffb060).multiplyScalar(0.35), c = new THREE.Color();
      const chase = t => { const head = t * 7; for (let i = 0; i < pts.length; i++) { const d = ((head - i) % 5 + 5) % 5; c.copy(dim).lerp(lit, Math.max(0, 1 - d / 1.6)); bulbs.setColorAt(i, c); } bulbs.instanceColor.needsUpdate = true; };
      chase(0); M.ticks.push(chase); root.add(bulbs);
      foyer.bulbs = pts.length;
    }
    // the window: a sunburst grille in the left wall, the late sun's sky behind it
    {
      const gr = [], hubY = WY0, rim = (a) => { const cx = Math.cos(a), cy = Math.sin(a); let t = 1e9;
        if (cx > 1e-3) t = Math.min(t, (WZ1 - WHZ) / cx); if (cx < -1e-3) t = Math.min(t, (WZ0 - WHZ) / cx); if (cy > 1e-3) t = Math.min(t, (WY1 - hubY) / cy); return t; };
      for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12, len = rim(a); gr.push(put(new THREE.BoxGeometry(0.12, len, 0.07), -FX - 0.15, hubY + Math.sin(a) * len / 2, WHZ + Math.cos(a) * len / 2, { rx: -(a - Math.PI / 2) })); }
      for (const rad of [0.9, 1.9, 2.9]) { const n = 18; for (let i = 0; i < n; i++) { const a0 = Math.PI * i / n, a1 = Math.PI * (i + 1) / n, am = (a0 + a1) / 2, seg = 2 * rad * Math.sin((a1 - a0) / 2);
        const y = hubY + Math.sin(am) * rad, z = WHZ + Math.cos(am) * rad; if (y > WY1 - 0.05 || z < WZ0 + 0.05 || z > WZ1 - 0.05) continue;
        gr.push(put(new THREE.BoxGeometry(0.12, seg + 0.02, 0.07), -FX - 0.15, y, z, { rx: -am })); } }
      gr.push(put(new THREE.BoxGeometry(0.34, 0.16, WZ1 - WZ0), -FX - 0.15, WY0, WHZ), put(new THREE.BoxGeometry(0.34, 0.16, WZ1 - WZ0), -FX - 0.15, WY1, WHZ), put(new THREE.BoxGeometry(0.34, WY1 - WY0, 0.16), -FX - 0.15, (WY0 + WY1) / 2, WZ0), put(new THREE.BoxGeometry(0.34, WY1 - WY0, 0.16), -FX - 0.15, (WY0 + WY1) / 2, WZ1));
      const grille = mesh(merge(ctx, gr), gold); grille.name = 'foyer-window'; root.add(grille);
      const sky = mesh(new THREE.PlaneGeometry(14, 9), basic({ color: new THREE.Color(0xffd6a0).multiplyScalar(0.85), toneMapped: false }), { cast: false, receive: false });
      sky.position.set(-FX - 3, 3, WHZ); sky.rotation.y = Math.PI / 2; root.add(sky);
      // the sun: low, warm, from the left, through the grille: its fan of shadow bars lies across the terrazzo (the one shadow caster)
      const sun = new THREE.DirectionalLight(0xffcf94, 6.5); sun.target.position.set(0.2, 0, WHZ - 1.2); sun.position.set(0.2 - 13, 11, WHZ - 1.2 + 4.0);   // v9: angled toward the doors, so its fan lies mid-floor and the near floor is in shade
      if (kit.shadowCaster(ctx, sun)) { const c = sun.shadow.camera; c.left = -5.5; c.right = 5.5; c.top = 5.5; c.bottom = -5.5; c.near = 2; c.far = 40; sun.shadow.normalBias = 0.03; }
      root.add(sun, sun.target); foyer.sun = sun;
      // dust turning in the sunbeam
      const motes = kit.particles(ctx, { count: 240, box: { x: [-FX + 0.2, 1.5], y: [0.3, 4.6], z: [WZ0, WZ1 + 0.6] }, drift: [0.06, 0.04, -0.03], wobble: 0.08, size: 0.02, color: [255, 226, 170], power: 0.5, twinkle: 0.7, seed: 12, name: 'motes' });
      root.add(motes.points); foyer.motes = motes;
    }
    // the velvet rope on gold stanchions, the nearest thing, cut by the frame at the lower right
    {
      const st = [], P = [[1.65, 8.9], [1.65, 6.5], [1.65, 4.1]];
      for (const [x, z] of P) st.push(put(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 20), x, 0.025, z), put(new THREE.CylinderGeometry(0.03, 0.035, 0.95, 10), x, 0.5, z), put(new THREE.SphereGeometry(0.075, 14, 10), x, 1.0, z));
      root.add(mesh(merge(ctx, st), gold));
      const ropeM = kit.sway(ctx, kit.velvet(ctx, 0xc8102a), { amp: 0.05, speed: 1.1, wave: 3, hang: 'none', dir: [1, 0, 0], across: 2, seed: 4 });
      const ropes = [];
      for (let i = 0; i < P.length - 1; i++) { const [x, z0] = P[i], z1 = P[i + 1][1];
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.95, z0), new THREE.Vector3(x, 0.45, (z0 + z1) / 2), new THREE.Vector3(x, 0.95, z1));
        ropes.push(keep(new THREE.TubeGeometry(curve, 24, 0.035, 8, false))); }
      const rope = mesh(merge(ctx, ropes), ropeM); rope.name = 'velvet-rope'; root.add(rope);
    }
    // (v9: no foyer chandelier; its cropped arcs didn't read, mentor 12-08) the clouds over the sun, the popcorn's glow
    {
      const fl = kit.flicker({ seed: 7, rate: 3, depth: 0.3 }), fl2 = kit.flicker({ seed: 19, rate: 0.3, depth: 0.45 });
      M.ticks.push(t => {
        // clouds passing the sun: slow, deep dips (noise, not a sine), so the grille's shadows fade and return
        foyer.sun.intensity = 6.5 * (0.72 + 0.28 * fl2(t)); if (foyer.popM) foyer.popM.emissiveIntensity = 0.7 * (0.8 + 0.2 * fl(t + 3.1)); });
    }
  }
  // the ceiling: coffers, and a great gold sunburst ring round the chandelier
  {
    const ceil = mesh(new THREE.PlaneGeometry(W, L), std({ color: 0x604058, roughness: 0.9 }), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -L / 2); root.add(ceil);
    const beams = [];
    for (let z = -2; z > -L; z -= 4) beams.push(put(new THREE.BoxGeometry(W, 0.5, 0.35), 0, H - 0.25, z));
    for (const x of [-6, -2, 2, 6]) beams.push(put(new THREE.BoxGeometry(0.35, 0.5, L), x, H - 0.25, -L / 2));
    root.add(mesh(merge(ctx, beams), std({ color: 0x60443e, roughness: 0.8 }), { cast: false }));   // dark coffers: the ceiling stays quiet, only the sunburst ring reads
    const rays = [];
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, len = i % 2 ? 2.2 : 3.4; rays.push(put(new THREE.BoxGeometry(len, 0.05, 0.12), Math.cos(a) * (1.4 + len / 2), H - 0.55, -13 + Math.sin(a) * (1.4 + len / 2), { ry: -a })); }
    root.add(mesh(merge(ctx, rays), gold, { cast: false }));
    const ring = mesh(new THREE.TorusGeometry(5.2, 0.12, 8, 80), gold, { cast: false }); ring.rotation.x = Math.PI / 2; ring.position.set(0, H - 0.55, -13); root.add(ring);
  }
  // the chandelier: tiers of glowing glass rings on gold, hanging over the middle of the hall
  {
    const ch = new THREE.Group(); ch.position.set(0, H - 2.4, -13); root.add(ch);   // high, mostly above the projector's cone (its light turned the tiers white)
    const glowMat = std({ color: 0x6a5a44, emissive: 0xffd590, emissiveIntensity: 0.1, roughness: 0.2 });   // low: through the dots its tiers must hold, not bloom
    [[1.6, 0.0], [1.15, -0.55], [0.7, -1.05], [0.3, -1.45]].forEach(([rad, y]) => {
      const t = mesh(new THREE.TorusGeometry(rad, 0.06, 8, 48), gold, { cast: false }); t.rotation.x = Math.PI / 2; t.position.y = y; ch.add(t);
      const band = mesh(new THREE.CylinderGeometry(rad, rad * 0.92, 0.32, 40, 1, true), glowMat, { cast: false }); band.position.y = y - 0.18; ch.add(band);
    });
    const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), gold, { cast: false }); rod.position.y = 1.2; ch.add(rod);
    const drop = mesh(new THREE.ConeGeometry(0.22, 0.6, 16), glowMat, { cast: false }); drop.rotation.x = Math.PI; drop.position.y = -1.9; ch.add(drop);
    // (v9: no lamp; the light budget goes to the film's light)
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
    const st = mesh(boxM(ctx, W, STAGE_H, 7, 1), std({ color: 0x60404a, roughness: 0.5 })); st.position.set(0, STAGE_H / 2, STAGE_Z - 3.5); root.add(st);
    const lip = mesh(new THREE.BoxGeometry(W, 0.08, 0.1), basic({ color: 0xffc070, toneMapped: false }), { cast: false }); lip.position.set(0, STAGE_H - 0.05, STAGE_Z + 0.02); root.add(lip);   // footlights
    // the proscenium: nested gold frames stepping in, like a ziggurat
    const frames = [];
    const OW = 14, OH = 8.2;   // the opening
    for (let k = 0; k < 4; k++) {
      const w = OW + 2.4 - k * 0.6, h = OH + 1.2 - k * 0.3, z = STAGE_Z - 0.3 - k * 0.25, t = 0.32;
      frames.push(put(new THREE.BoxGeometry(w, t, 0.3), 0, STAGE_H + h, z), put(new THREE.BoxGeometry(t, h, 0.3), -w / 2, STAGE_H + h / 2, z), put(new THREE.BoxGeometry(t, h, 0.3), w / 2, STAGE_H + h / 2, z));
    }
    root.add(mesh(merge(ctx, frames), gold));
    // the wall around the opening, dark, and the sunburst above it: gold rays fanning from the top of the arch
    const surround = [put(new THREE.BoxGeometry(3, H, 0.5), -OW / 2 - 2.7, H / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(3, H, 0.5), OW / 2 + 2.7, H / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(W, H - STAGE_H - OH - 1.5, 0.5), 0, (H + STAGE_H + OH + 1.5) / 2, STAGE_Z - 0.2)];
    root.add(mesh(merge(ctx, surround), std({ color: 0x603a4c, roughness: 0.8 })));
    const rays = [];
    for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18), len = i % 2 ? 1.4 : 2.2; rays.push(put(new THREE.BoxGeometry(0.1, len, 0.06), Math.cos(a) * (0.6 + len / 2), STAGE_H + OH + 1.55 + Math.sin(a) * (0.6 + len / 2), STAGE_Z + 0.08, { rz: a - Math.PI / 2 })); }
    root.add(mesh(merge(ctx, rays), gold, { cast: false }));
    const sun = mesh(new THREE.CircleGeometry(0.55, 32, 0, Math.PI), std({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 0.45 }), { cast: false }); sun.position.set(0, STAGE_H + OH + 1.55, STAGE_Z + 0.1); root.add(sun);
    // the screen (the hero, v9): a teal-and-orange film. Two shots cross-fade: a sunset sea (orange sky, a low sun, teal
    // swells rolling, a boat crossing) and a teal night street (orange windows sliding past); its light follows the shot
    const film = ctx.canvas(256, 160), lg = film.getContext('2d');
    const screenTex = new THREE.CanvasTexture(film); screenTex.colorSpace = THREE.SRGBColorSpace; keep(screenTex);
    const shotW = t => { const u = (t % 9) / 9; return u < 0.4 ? 0 : u < 0.5 ? (u - 0.4) / 0.1 : u < 0.9 ? 1 : 1 - (u - 0.9) / 0.1; };   // 0 sea, 1 street
    const drawFilm = t => {
      const w = 256, h = 160, k = shotW(t);
      lg.globalAlpha = 1;
      // the sea
      lg.fillStyle = gradient(lg, 0, 0, 0, h * 0.55, [[0, '#ff6a1a'], [1, '#ffc060']]); lg.fillRect(0, 0, w, h * 0.56);
      lg.fillStyle = '#fff0b0'; if (lg.beginPath) { lg.beginPath(); lg.arc && lg.arc(w * 0.62, h * 0.52, 22, Math.PI, 0); lg.fill && lg.fill(); }
      lg.fillStyle = '#0a7a80'; lg.fillRect(0, h * 0.56, w, h * 0.44);
      for (let i = 0; i < 7; i++) { const y = h * 0.6 + i * 9 + i * i, off = (t * (18 + i * 6) + i * 37) % 64; lg.fillStyle = i % 2 ? '#18b0b0' : '#ff9a40';
        for (let x = -64 + off; x < w; x += 64) lg.fillRect(x, y, 30 - i * 2, 3 + (i >> 1)); }
      const bx = ((t * 14) % (w + 80)) - 40; lg.fillStyle = '#20141a'; lg.fillRect(bx, h * 0.5, 42, 8); lg.fillRect(bx + 16, h * 0.34, 4, 18);
      // the street, over it
      if (k > 0) { lg.globalAlpha = k;
        lg.fillStyle = gradient(lg, 0, 0, 0, h, [[0, '#0e6a78'], [1, '#20c8c0']]); lg.fillRect(0, 0, w, h);
        const off = (t * 30) % 48;
        for (let x = -48 + off, n = 0; x < w; x += 48, n++) { lg.fillStyle = '#102830'; lg.fillRect(x, h * 0.18 + (n % 3) * 10, 40, h); lg.fillStyle = '#ff9a30';
          for (let r = 0; r < 5; r++) for (let c2 = 0; c2 < 3; c2++) if ((n * 7 + r * 3 + c2) % 4) lg.fillRect(x + 5 + c2 * 12, h * 0.26 + (n % 3) * 10 + r * 20, 7, 10); }
        lg.globalAlpha = 1; }
      screenTex.needsUpdate = true;
    };
    drawFilm(20);
    const screenMat = std({ color: 0x606060, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1.6, roughness: 1 });
    const screen = mesh(new THREE.PlaneGeometry(10.4, 6.5), screenMat, { cast: false }); screen.position.set(0, STAGE_H + 4.4, STAGE_Z - 4.5); root.add(screen);
    screen.name = 'screen';
    // the screen's light down the polished aisle toward you: the hall's glitter path
    { const gp = glitterPath(ctx, { at: [0, STAGE_Z - 4.5], low: 1.2, top: 8.6, width: 2.0, color: 0xffd8a0, strength: 0.16, reach: 26, grain: 3 }); disposables.push(...gp.geos, ...gp.mats); root.add(gp.mesh); }
    const screenBorder = mesh(new THREE.PlaneGeometry(10.7, 6.8), std({ color: 0x605860, roughness: 0.7 }), { cast: false }); screenBorder.position.set(0, STAGE_H + 4.4, STAGE_Z - 4.52); root.add(screenBorder);
    // the great curtain, drawn back to both sides (a kit curtain, held open), and a pelmet swag across the top
    const cur = kit.curtain(ctx, { width: OW + 0.6, height: OH + 0.2, color: 0xc0101e, folds: 11 });
    // fully drawn: at 0.82 the hems masked the screen's lower corners and it read as a trapezoid
    cur.open(1); cur.group.position.set(0, STAGE_H + (OH + 0.2) / 2, STAGE_Z - 1.2); root.add(cur.group);
    cur.group.name = 'curtains';
    kit.sway(ctx, cur.halves[0].mesh.material, { amp: 0.12, speed: 0.7, wave: 1.3, hang: 'top', dir: [0, 0, 1], across: 0, seed: 23 });
    // the film's light (the hero motion): the screen's colour thrown down the hall and out through the doors, orange on
    // the sea shot and teal on the street, flickering like a projector, on the seats, the rope and the terrazzo
    { const glow = new THREE.PointLight(0xff8a30, 26, 22, 1.2); glow.position.set(0, 2.2, -1.2); root.add(glow); foyer.film = glow;
      const fl = kit.flicker({ seed: 53, rate: 5, depth: 0.4, drop: 0.12, dropLen: 0.1, floor: 0.35 }), ORANGE = new THREE.Color(0xff7a20), TEALL = new THREE.Color(0x10d8d0);
      const tick = t => { drawFilm(t); const k = shotW(t); glow.color.copy(ORANGE).lerp(TEALL, k); glow.intensity = 26 * fl(t) * (1 + 0.35 * k); };
      tick(20); M.ticks.push(tick); }
    const swag = mesh(new THREE.CylinderGeometry(0.7, 0.7, OW + 0.6, 24, 1, false, Math.PI / 2, Math.PI), kit.velvet(ctx, 0xb00c1c)); swag.rotation.z = Math.PI / 2; swag.scale.set(1, 1, 0.6); swag.position.set(0, STAGE_H + OH - 0.3, STAGE_Z - 1.0); root.add(swag);
    const tassels = []; for (let i = 0; i < 28; i++) tassels.push(put(new THREE.ConeGeometry(0.05, 0.22, 6), -OW / 2 + i * (OW / 27), STAGE_H + OH - 1.05, STAGE_Z - 0.62));
    root.add(mesh(merge(ctx, tassels), gold, { cast: false }));
    // a stage spot on the curtain and the screen: the second shadow-casting light
    const spot = new THREE.SpotLight(0xffd8b0, 220, 40, 0.42, 0.55, 1.4); spot.position.set(0, 9.5, STAGE_Z + 10); spot.target.position.set(0, STAGE_H + 2.5, STAGE_Z - 1.5);
    kit.shadowCaster(ctx, spot); root.add(spot, spot.target);
  }

  // ---------------------------------------------------------------- the projector's beam, from the booth over the balcony
  {
    const booth = new THREE.Vector3(0, 7.6, 0.2), aim = new THREE.Vector3(0, STAGE_H + 4.4, STAGE_Z - 4.5);
    const port = mesh(new THREE.CircleGeometry(0.22, 20), basic({ color: 0xfff6e0, toneMapped: false }), { cast: false }); port.position.set(booth.x, booth.y, 0.4); port.rotation.y = Math.PI; root.add(port);
    const len = booth.distanceTo(aim);
    const beam = new THREE.Mesh(keep(beamGeo(ctx, len, 0.15, 3.4, 28)), beamMaterial(ctx, 0xbfd8ff, { strength: 0.035, fall: 0.8 })); disposables.push(beam.material);
    const piv = new THREE.Group(); piv.position.copy(booth); piv.lookAt(aim); piv.add(beam); beam.rotation.x = Math.PI / 2; root.add(piv);
    // (v2: no projector spotlight; the light budget goes to the foyer's sun, and the screen glows on its own)
    const dust = motes(ctx, Math.round(220 * q), [-1.0, 5.0, -24, 1.0, 7.8, -1], { color: 0x8890a0, size: 0.016, drift: [0.03, -0.02, -0.05], seed: 14, twinkle: 2 });
    root.add(dust.points); tickers.push((dt, t) => dust.update(t));
    // flicker: a projector's light breathes a little with the film
    tickers.push((dt, t) => { const k = 1 + 0.06 * Math.sin(t * 47) * Math.sin(t * 13); beam.material.uniforms.uStrength.value = 0.07 * k; });
  }

  // ---------------------------------------------------------------- the balcony over the entrance
  {
    const bz = -4.2, by = 4.6;
    const slab = mesh(boxM(ctx, W, 0.5, 4.8, 1), std({ color: 0x604058, roughness: 0.8 })); slab.position.set(0, by, bz + 2.4); root.add(slab);
    const front = mesh(new THREE.BoxGeometry(W, 1.1, 0.25), std({ color: 0x5a2a42, roughness: 0.6 })); front.position.set(0, by + 0.3, bz); root.add(front);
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
    const im = new THREE.InstancedMesh(velvetGeo, kit.velvet(ctx, 0x881828), n); im.castShadow = true; im.receiveShadow = true;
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
    for (let row = 0; row < rows; row++) for (const sx of [-1, 1]) rails.push(put(new THREE.BoxGeometry(per * 0.58, 0.035, 0.04), sx * (1.6 + (per - 1) * 0.29), 1.04, -7 - row * 1.4 + 0.24));
    root.add(mesh(merge(ctx, rails), basic({ color: new THREE.Color(0xffc070).multiplyScalar(0.75), toneMapped: false }), { cast: false, receive: false }));
    // row-end lights along the aisle, low on the seat ends
    // (large and warm: through the dots the rows read by these, two lines of lights running away down the aisle)
    const ends = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.06, 0.14, 0.22)), basic({ color: new THREE.Color(0xffb860).multiplyScalar(1.3), toneMapped: false }), rows * 2);
    for (let row = 0; row < rows; row++) for (const sx of [-1, 1]) ends.setMatrixAt(row * 2 + (sx > 0 ? 1 : 0), new THREE.Matrix4().makeTranslation(sx * 1.32, 0.28, -7 - row * 1.4));
    root.add(ends);
    // the aisle's floor lights: a low gold line along each edge of the carpet runner, to the stage
    const runner = [put(new THREE.BoxGeometry(0.03, 0.012, 20.5), -1.24, 0.006, -12.25), put(new THREE.BoxGeometry(0.03, 0.012, 20.5), 1.24, 0.006, -12.25)];   // to the back of the hall: the lines lead the eye from your feet
    root.add(mesh(merge(ctx, runner), basic({ color: new THREE.Color(0xffc070).multiplyScalar(0.4), toneMapped: false }), { cast: false, receive: false }));
  }

  // ---------------------------------------------------------------- the things you tap
  const thing = (tid, kind, m, o = {}) => { things.push({ id: tid, kind, mesh: m, light: tid, ...o }); };

  // lock: the ticket booth at the head of the aisle, a little to your right
  {
    const g = new THREE.Group(); g.position.set(-2.15, 0, 3.0); g.rotation.y = 0.85; root.add(g);   // v2: in the foyer, against its left wall by the doors
    g.name = 'ticket-booth';
    const base = mesh(new THREE.CylinderGeometry(0.7, 0.75, 1.1, 32, 1, false, -Math.PI / 2, Math.PI), std({ color: 0x6a1424, roughness: 0.5 })); base.position.y = 0.55; g.add(base);
    const back = mesh(new THREE.BoxGeometry(1.4, 2.5, 0.12), std({ color: 0x4a2030, roughness: 0.6 })); back.position.set(0, 1.25, -0.02); g.add(back);
    const band = mesh(new THREE.TorusGeometry(0.72, 0.03, 6, 32, Math.PI), gold); band.rotation.x = Math.PI / 2; band.rotation.z = Math.PI; band.position.y = 1.1; g.add(band);
    const top = mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.12, 32, 1, false, -Math.PI / 2, Math.PI), gold); top.position.y = 2.5; g.add(top);
    for (let k = 0; k < 3; k++) { const step = mesh(new THREE.BoxGeometry(0.9 - k * 0.25, 0.14, 0.14), gold); step.position.set(0, 2.62 + k * 0.14, 0.02); g.add(step); }
    const glassMat = std({ color: 0x3a3028, emissive: 0xffcd60, emissiveIntensity: 0.5, roughness: 0.1, transparent: true, opacity: 0.9 });
    const glass = mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.3, 32, 1, true, -Math.PI / 2, Math.PI), glassMat, { cast: false }); glass.position.y = 1.78; g.add(glass);
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { const bar = mesh(new THREE.BoxGeometry(0.025, 1.3, 0.025), gold); bar.position.set(Math.sin(a) * 0.68, 1.78, Math.cos(a) * 0.68); g.add(bar); }
    // the padlock on the glass, and its keyhole
    const padMat = std({ color: 0x383a3c, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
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
    spots.lock = { pos: [0.2, 1.65, 6.2], look: [-2.15, 1.5, 3.0] };
  }
  // l1: the cine camera on its tripod below the stage, left of the aisle, facing the screen
  {
    const g = new THREE.Group(); g.position.set(-2.3, 0, -22.7); g.rotation.y = -0.15; root.add(g);   // below the stage, left of the aisle's end: the aisle stays clear
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5, leg = mesh(new THREE.CylinderGeometry(0.022, 0.03, 1.5, 6), std({ color: 0x5a3a22, roughness: 0.6 })); leg.position.set(Math.cos(a) * 0.3, 0.7, Math.sin(a) * 0.3); leg.lookAt(0, 1.5, 0); leg.rotateX(Math.PI / 2); g.add(leg); }
    const head = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12), black); head.position.y = 1.42; g.add(head);
    const body = mesh(boxM(ctx, 0.3, 0.32, 0.5, 1), std({ color: 0x3a3a42, roughness: 0.4, metalness: 0.6 })); body.position.set(0, 1.64, 0); g.add(body);
    for (const [y, z] of [[1.95, 0.1], [1.95, -0.22]]) { const mag = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 24), std({ color: 0x3a3a42, metalness: 0.7, roughness: 0.3 })); mag.rotation.z = Math.PI / 2; mag.position.set(0, y, z); g.add(mag); }
    const lens = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 18), std({ color: 0x3a3a3c, metalness: 0.9, roughness: 0.2 })); lens.rotation.x = Math.PI / 2; lens.position.set(0, 1.64, -0.36); g.add(lens);
    const glassMat = std({ color: 0x383a3c, emissive: 0xff4fb0, emissiveIntensity: 2.4, roughness: 0.05 });
    const lensGlass = mesh(new THREE.CircleGeometry(0.065, 18), glassMat, { cast: false }); lensGlass.position.set(0, 1.64, -0.495); lensGlass.rotation.y = Math.PI; g.add(lensGlass);
    const tallyMat = std({ color: 0x3a3838, emissive: 0xff2040, emissiveIntensity: 3 });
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
      const film = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 36), std({ color: 0x40342a, roughness: 0.4 })); film.rotation.x = Math.PI / 2; reel.add(film);
      const glowMat = std({ color: 0x383a3c, emissive: new THREE.Color(`rgb(${c})`), emissiveIntensity: 2.6 });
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
    const dial = mesh(new THREE.CircleGeometry(0.3, 32, 0, Math.PI), std({ color: 0x3a3428, emissive: 0xffc070, emissiveIntensity: 1.6 }), { cast: false }); dial.position.set(0, 3.25, 0.12); g.add(dial);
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
    const hole = mesh(new THREE.PlaneGeometry(1.8, 3.0), std({ color: 0x606864, emissive: 0x2be8d6, emissiveIntensity: 0.9 }), { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.01; g.add(hole);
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
  spots.start = { pos: [1.2, 1.6, 9.8], look: [1.02, 1.9, 0.0], yaw: [-80, 80], pitch: [-30, 45], fov: 72, portrait: { vfov: 70, eye: 1.6, pitch: -5 } };   // the doors and the screen on the left third, 40%+ of the frame's height (mentor 12-08)
  spots.hall = { pos: [0, 1.65, -3.8], look: [0, 2.4, -26], yaw: [-80, 80], pitch: [-30, 45] };
  spots.aisle = { pos: [0, 1.65, -17.5], look: [0, 4.2, -30], yaw: [-70, 70], pitch: [-25, 50] };
  spots.stage = { pos: [2.4, 1.65, -22.8], look: [-1, 3.4, -29], yaw: [-80, 80], pitch: [-25, 45] };
  for (const k of ['l1', 'g1', 'lock', 'up', 'down']) Object.assign(spots[k], { yaw: [-40, 40], pitch: [-30, 30], ...spots[k] });
  spots.g2 = { ...spots.g1 }; spots.g3 = { ...spots.g1 };
  const paths = {
    'start>g1': [[0.3, 1.65, 8.6], [0, 1.65, 0.6], [0, 1.65, -13], [-0.6, 1.65, -19.5]],
    'start>stage': [[0.3, 1.65, 8.6], [0, 1.65, 0.6], [0, 1.65, -18.5]],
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
    root, background, fog, environment, camera: { portrait: { vfov: 66, eye: 1.7, pitch: 1 } }, spots, start: 'start', paths, things, lights, passages: {},
    update, freezeAt: 4.2, grade: { exposure: 1.8 },   // the dot pass's exposure (?expo= for an A/B): albedos first, key:fill ~3.5:1 on the floor, then this
    status: () => `film light ${foyer.film.color.getHexString()} · marquee ${foyer.bulbs} bulbs · motes ${foyer.motes.live} · projector 24 fps`,
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
