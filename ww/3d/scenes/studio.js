// studio.js: the studio in 3D (brief 2026-12-07-ww-3d, scene d): an art-deco cinema palace at a matinee.
// v10 (owner 12-08, briefs/2026-12-08-ww-3d-fixed-view.md): ONE fixed view, square to the screen wall in one-point
// perspective. You stand at the back of the hall behind a velvet rope; the aisle runs away between red velvet rows to a
// stepped gold proscenium ringed with marquee bulbs, the curtain drawn back from a screen playing a teal-and-orange film
// whose light flickers back over the seats. A low sun through a sunburst grille in the left wall lays its fan across the
// rows; a mirror and the lift on the right wall, the stairs down on the left, a tiered chandelier overhead, the projector's
// beam above you. Nothing is modelled outside that frame.
// The things you tap keep the 2D room's ids and kinds (ww/portal/scenes/rooms.js), so ww/district.js lights them:
//   l1          kind 'lesson'  the cine camera on its tripod by the rope, right of the aisle
//   g1, g2, g3  kind 'files'   three film reels on a gilded rack at the foot of the stage, right
//   lock        kind 'buy'     the ticket booth, near left: lit, a padlock on its glass, while locked
//   up          kind 'up'      the lift in the right wall, its dial pointing up: up, to the rooftop
//   down        kind 'down'    the stairs down at the foot of the stage, left, teal light rising: down, to the lab
// Units are metres. You stand at z = -3.2 and look along -z to the stage (its front edge at z = -25).
import { canvasTex, gradient, merge, put, beamMaterial, beamGeo, switchable, motes, boxM, hitBox, envGlow, glitterPath } from '../rooms-kit.js';

export const meta = { id: 'studio', name: 'the.studio' };

const W = 10, L = 32, H = 10;         // the hall: x -5..5, z 0..-32, ceiling 10 m up
const STAGE_Z = -25, STAGE_H = 1.0;   // the stage's front edge and its height
const OW = 7.6, OH = 5.6;             // the proscenium's opening
const PINK = [255, 79, 176], TEAL = [43, 232, 214], GOLDC = [255, 205, 96];

export const models = ['studio-seat'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models
// inventory: the named objects the build must contain (cloudflare/test_3d.mjs fails if one is missing)
export const inventory = ['screen', 'curtains', 'marquee', 'proscenium', 'seats', 'chandelier', 'sun-window', 'mirror', 'lift', 'stairs',
  'ticket-booth', 'cine-camera', 'reel-rack', 'concession', 'velvet-rope', 'terrazzo', 'pilasters', 'projector-beam'];

export function build(ctx) {
  const seatModel = ctx.models['studio-seat'];
  const { THREE, kit, tier = 1, reduced = false } = ctx, q = [0.45, 0.7, 1][tier] ?? 1;
  const root = new THREE.Group(); root.name = 'studio';
  const lights = {}, things = [], spots = {}, tickers = [], states = [], disposables = [];
  const keep = x => (disposables.push(x), x);
  const std = o => keep(new THREE.MeshStandardMaterial(o));
  const basic = o => keep(new THREE.MeshBasicMaterial(o));
  const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };
  const named = (o, n) => (o.name = n, o);
  const gold = std({ color: 0xd4a640, roughness: 0.28, metalness: 1 });
  const black = std({ color: 0x3a3238, roughness: 0.5, metalness: 0.3 });
  const M = kit.motion(ctx);
  const st = { sun: null, film: null, bulbs: 0, motes: null };

  // ---------------------------------------------------------------- the hall: floor, walls, ceiling
  const fog = new THREE.Fog(0x1a0c14, 34, 90), background = new THREE.Color(0x070407);
  const environment = envGlow(ctx, [[0, '#6a6058'], [0.2, '#54463c'], [0.5, '#3e302a'], [0.55, '#30221e'], [1, '#201612']],
    [[0.75, 0.45, 0.09, '#fff8ec'], [0.5, 0.05, 0.12, '#ffd890'], [0.25, 0.42, 0.06, '#ffb060'], [0.0, 0.42, 0.06, '#40d8d0'], [0.5, 0.42, 0.06, '#ffb060']]);
  root.add(new THREE.HemisphereLight(0xa8c0e8, 0x7a4a40, 2.9));   // a cool sky fill against the gold (mentor 12-08: everything was yellow-brown)
  // the floor: a deco terrazzo in oxblood and gold, diamonds 1.6 m across (big enough for the dots), darker than the screen
  const terr = canvasTex(ctx, 256, 256, (g, w, h) => {
    g.fillStyle = '#6e1a26'; g.fillRect(0, 0, w, h);
    const rr = ctx.rand(9); for (let i = 0; i < 500; i++) { g.fillStyle = ['#5a1420', '#86283a', '#4a1018', '#7a2232'][i % 4]; g.fillRect(rr() * w, rr() * h, 3, 3); }
    if (g.beginPath) for (const [cx, cy, odd] of [[w / 2, h / 2, 0], [0, 0, 1], [w, 0, 1], [0, h, 1], [w, h, 1]]) {
      const D = w;
      g.beginPath(); g.moveTo(cx, cy - D / 2); g.lineTo(cx + D / 2, cy); g.lineTo(cx, cy + D / 2); g.lineTo(cx - D / 2, cy); g.closePath && g.closePath();
      g.fillStyle = odd ? '#4c1018' : '#7e2230'; g.fill && g.fill(); g.strokeStyle = '#c8962e'; g.lineWidth = 16; g.stroke && g.stroke();
      g.beginPath(); g.moveTo(cx, cy - D / 5); g.lineTo(cx + D / 5, cy); g.lineTo(cx, cy + D / 5); g.lineTo(cx - D / 5, cy); g.closePath && g.closePath();
      g.fillStyle = odd ? '#b8862a' : '#3e0c14'; g.fill && g.fill();
    }
  }, { repeat: true });
  terr.repeat.set(W / 1.6, L / 1.6);
  const floor = mesh(new THREE.PlaneGeometry(W, L), std({ map: terr, roughness: 0.55, metalness: 0.05 }), { cast: false });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2); root.add(named(floor, 'terrazzo'));
  // the walls: deep teal silk with a faint gold chevron (cool, against the gold and the red)
  const wallTex = canvasTex(ctx, 256, 512, (g, w, h) => {
    g.fillStyle = gradient(g, 0, 0, 0, h, [[0, '#2e6a70'], [0.6, '#3a7c80'], [1, '#2a5e64']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220,170,90,0.22)'; g.lineWidth = 3;
    for (let y = 0; y < h; y += 40) { g.beginPath && g.beginPath(); g.moveTo(0, y + 20); g.lineTo(w / 2, y); g.lineTo(w, y + 20); g.stroke && g.stroke(); }
  }, { repeat: true });
  wallTex.repeat.set(L / 4, H / 8);
  const wallMat = std({ map: wallTex, roughness: 0.8 });
  const WZ0 = -21.6, WZ1 = -17.8, WY0 = 4.2, WY1 = 8.2, WHZ = (WZ0 + WZ1) / 2;   // the window high in the left wall (clear of the booth)
  {
    const ws = [];
    // the right wall whole; the left round its window
    ws.push(put(new THREE.BoxGeometry(0.2, H, L), W / 2 + 0.1, H / 2, -L / 2));
    ws.push(put(new THREE.BoxGeometry(0.2, H, -WZ1), -W / 2 - 0.1, H / 2, WZ1 / 2), put(new THREE.BoxGeometry(0.2, H, L + WZ0), -W / 2 - 0.1, H / 2, (WZ0 - L) / 2),
      put(new THREE.BoxGeometry(0.2, WY0, WZ1 - WZ0), -W / 2 - 0.1, WY0 / 2, WHZ), put(new THREE.BoxGeometry(0.2, H - WY1, WZ1 - WZ0), -W / 2 - 0.1, (H + WY1) / 2, WHZ));
    root.add(mesh(merge(ctx, ws), wallMat));
    const back = mesh(new THREE.PlaneGeometry(W, H), std({ color: 0x6a4a5c, roughness: 0.9 })); back.position.set(0, H / 2, 0.2); back.rotation.y = Math.PI; root.add(back);   // behind you: a plain wall
    const endWall = mesh(new THREE.PlaneGeometry(W, H), std({ color: 0x6a4a5c, roughness: 0.9 })); endWall.position.set(0, H / 2, -L); root.add(endWall);
    // the ceiling: oxblood coffers between gold ribs, a gold sunburst ring round the chandelier
    const ceil = mesh(new THREE.PlaneGeometry(W, L), std({ color: 0x6a2026, roughness: 0.7 }), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -L / 2); root.add(ceil);
    const ribs = [];
    for (let z = -2; z > -L; z -= 3) ribs.push(put(new THREE.BoxGeometry(W, 0.3, 0.2), 0, H - 0.15, z));
    for (const x of [-3, 3]) ribs.push(put(new THREE.BoxGeometry(0.2, 0.3, L), x, H - 0.15, -L / 2));
    root.add(mesh(merge(ctx, ribs), gold, { cast: false }));
    const rays = [];
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, len = i % 2 ? 1.0 : 1.7; rays.push(put(new THREE.BoxGeometry(len, 0.05, 0.1), Math.cos(a) * (0.9 + len / 2), H - 0.33, -12 + Math.sin(a) * (0.9 + len / 2), { ry: -a })); }
    root.add(mesh(merge(ctx, rays), gold, { cast: false }));
    const ring = mesh(new THREE.TorusGeometry(2.8, 0.09, 8, 64), gold, { cast: false }); ring.rotation.x = Math.PI / 2; ring.position.set(0, H - 0.33, -12); root.add(ring);
    // fluted gold pilasters where the side walls show (near the stage), and a gold skirting
    const pil = [];
    for (const sx of [-1, 1]) for (const z of [-16.4, -24.2]) {
      pil.push(put(new THREE.BoxGeometry(0.3, H - 0.3, 0.6), sx * (W / 2 - 0.15), (H - 0.3) / 2, z));
      for (let k = -1; k <= 1; k++) pil.push(put(new THREE.BoxGeometry(0.06, H - 0.9, 0.07), sx * (W / 2 - 0.31), (H - 0.3) / 2, z + k * 0.17));
    }
    pil.push(put(new THREE.BoxGeometry(0.06, 0.22, L), -W / 2 + 0.03, 0.11, -L / 2), put(new THREE.BoxGeometry(0.06, 0.22, L), W / 2 - 0.03, 0.11, -L / 2));
    root.add(named(mesh(merge(ctx, pil), gold), 'pilasters'));
  }

  // ---------------------------------------------------------------- the stage: proscenium, marquee, curtain, screen
  {
    const stg = mesh(boxM(ctx, W, STAGE_H, 7, 1), std({ color: 0x60404a, roughness: 0.5 })); stg.position.set(0, STAGE_H / 2, STAGE_Z - 3.5); root.add(stg);
    const lip = mesh(new THREE.BoxGeometry(W, 0.08, 0.1), basic({ color: 0xffc070, toneMapped: false }), { cast: false }); lip.position.set(0, STAGE_H - 0.05, STAGE_Z + 0.02); root.add(lip);   // footlights
    // the proscenium: nested gold frames stepping in, like a ziggurat
    const frames = [];
    for (let k = 0; k < 4; k++) {
      const w = OW + 1.3 - k * 0.3, h = OH + 0.7 - k * 0.15, z = STAGE_Z - 0.3 - k * 0.2, t = 0.24;
      frames.push(put(new THREE.BoxGeometry(w, t, 0.3), 0, STAGE_H + h, z), put(new THREE.BoxGeometry(t, h, 0.3), -w / 2, STAGE_H + h / 2, z), put(new THREE.BoxGeometry(t, h, 0.3), w / 2, STAGE_H + h / 2, z));
    }
    root.add(named(mesh(merge(ctx, frames), gold), 'proscenium'));
    // the wall round the opening (deep teal like the walls), the sunburst above the arch
    const side = (W - OW) / 2, topY = STAGE_H + OH + 0.75;
    const surround = [put(new THREE.BoxGeometry(side, H, 0.5), -(OW + side) / 2, H / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(side, H, 0.5), (OW + side) / 2, H / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(OW, H - topY, 0.5), 0, (H + topY) / 2, STAGE_Z - 0.2)];
    root.add(mesh(merge(ctx, surround), wallMat));
    const rays = [];
    for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18), len = i % 2 ? 0.8 : 1.4; rays.push(put(new THREE.BoxGeometry(0.08, len, 0.06), Math.cos(a) * (0.45 + len / 2), topY + 0.35 + Math.sin(a) * (0.45 + len / 2), STAGE_Z + 0.08, { rz: a - Math.PI / 2 })); }
    root.add(mesh(merge(ctx, rays), std({ color: 0xc8a050, roughness: 0.55, metalness: 0.6 }), { cast: false }));
    const disc = mesh(new THREE.CircleGeometry(0.4, 32, 0, Math.PI), std({ color: 0xb08850, emissive: 0xffb050, emissiveIntensity: 0.25 }), { cast: false }); disc.position.set(0, topY + 0.35, STAGE_Z + 0.1); root.add(disc);
    // the marquee: bulbs up both sides of the proscenium and over its top, a chase running round them
    const pts = [], MW = OW / 2 + 0.95, MY0 = STAGE_H + 0.25, MY1 = STAGE_H + OH + 0.95;
    for (let y = MY0; y <= MY1; y += 0.3) pts.push([-MW, y], [MW, y]);
    for (let x = -MW + 0.3; x < MW - 0.1; x += 0.3) pts.push([x, MY1]);
    pts.sort((a, b) => Math.atan2(a[1] - MY0, a[0]) - Math.atan2(b[1] - MY0, b[0]));
    const bulbs = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.08, 10, 8)), basic({ color: 0xffffff, toneMapped: false }), pts.length);
    pts.forEach(([x, y], i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, STAGE_Z + 0.12)));
    const lit = new THREE.Color(0xffd890).multiplyScalar(0.95), dim = new THREE.Color(0xffb060).multiplyScalar(0.35), c = new THREE.Color();
    const chase = t => { const head = t * 7; for (let i = 0; i < pts.length; i++) { const d = ((head - i) % 6 + 6) % 6; c.copy(dim).lerp(lit, Math.max(0, 1 - d / 1.8)); bulbs.setColorAt(i, c); } bulbs.instanceColor.needsUpdate = true; };
    chase(0); M.ticks.push(chase); root.add(named(bulbs, 'marquee')); st.bulbs = pts.length;
    // the screen (the hero): a teal-and-orange film. Two shots cross-fade: a sunset sea (orange sky, a low sun, teal
    // swells rolling, a boat crossing) and a teal night street (orange windows sliding past); its light follows the shot
    const film = ctx.canvas(256, 144), lg = film.getContext('2d');
    const screenTex = new THREE.CanvasTexture(film); screenTex.colorSpace = THREE.SRGBColorSpace; keep(screenTex);
    const shotW = t => { const u = (t % 9) / 9; return u < 0.4 ? 0 : u < 0.5 ? (u - 0.4) / 0.1 : u < 0.9 ? 1 : 1 - (u - 0.9) / 0.1; };   // 0 sea, 1 street
    const drawFilm = t => {
      const w = 256, h = 144, k = shotW(t);
      lg.globalAlpha = 1;
      lg.fillStyle = gradient(lg, 0, 0, 0, h * 0.55, [[0, '#ff6a1a'], [1, '#ffc060']]); lg.fillRect(0, 0, w, h * 0.56);
      lg.fillStyle = '#fff0b0'; if (lg.beginPath) { lg.beginPath(); lg.arc && lg.arc(w * 0.62, h * 0.52, 20, Math.PI, 0); lg.fill && lg.fill(); }
      lg.fillStyle = '#0a7a80'; lg.fillRect(0, h * 0.56, w, h * 0.44);
      for (let i = 0; i < 6; i++) { const y = h * 0.6 + i * 9 + i * i, off = (t * (18 + i * 6) + i * 37) % 64; lg.fillStyle = i % 2 ? '#18b0b0' : '#ff9a40';
        for (let x = -64 + off; x < w; x += 64) lg.fillRect(x, y, 30 - i * 2, 3 + (i >> 1)); }
      const bx = ((t * 14) % (w + 80)) - 40; lg.fillStyle = '#20141a'; lg.fillRect(bx, h * 0.5, 42, 8); lg.fillRect(bx + 16, h * 0.34, 4, 18);
      if (k > 0) { lg.globalAlpha = k;
        lg.fillStyle = gradient(lg, 0, 0, 0, h, [[0, '#0e6a78'], [1, '#20c8c0']]); lg.fillRect(0, 0, w, h);
        const off = (t * 30) % 48;
        for (let x = -48 + off, n = 0; x < w; x += 48, n++) { lg.fillStyle = '#102830'; lg.fillRect(x, h * 0.18 + (n % 3) * 10, 40, h); lg.fillStyle = '#ff9a30';
          for (let r = 0; r < 5; r++) for (let c2 = 0; c2 < 3; c2++) if ((n * 7 + r * 3 + c2) % 4) lg.fillRect(x + 5 + c2 * 12, h * 0.26 + (n % 3) * 10 + r * 18, 7, 9); }
        lg.globalAlpha = 1; }
      screenTex.needsUpdate = true;
    };
    const SW = 6.4, SH = 3.6, SY = STAGE_H + 2.9, SZ = STAGE_Z - 4.5;
    const screenMat = std({ color: 0x606060, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.8, roughness: 1 });
    const screen = mesh(new THREE.PlaneGeometry(SW, SH), screenMat, { cast: false }); screen.position.set(0, SY, SZ); root.add(named(screen, 'screen'));
    const screenBorder = mesh(new THREE.PlaneGeometry(SW + 0.3, SH + 0.3), std({ color: 0x605860, roughness: 0.7 }), { cast: false }); screenBorder.position.set(0, SY, SZ - 0.02); root.add(screenBorder);
    { const gp = glitterPath(ctx, { at: [0, SZ], low: SY - SH / 2, top: SY + SH / 2, width: 1.6, color: 0xffd8a0, strength: 0.12, reach: 26, grain: 3 }); disposables.push(...gp.geos, ...gp.mats); root.add(gp.mesh); }
    // the great curtain, drawn back to both sides, and a pelmet swag across the top
    const cur = kit.curtain(ctx, { width: OW + 0.4, height: OH + 0.2, color: 0xc0101e, folds: 9 });
    cur.open(1); cur.group.position.set(0, STAGE_H + (OH + 0.2) / 2, STAGE_Z - 1.0); root.add(cur.group);
    cur.group.name = 'curtains';
    kit.sway(ctx, cur.halves[0].mesh.material, { amp: 0.1, speed: 0.7, wave: 1.3, hang: 'top', dir: [0, 0, 1], across: 0, seed: 23 });
    const swag = mesh(new THREE.CylinderGeometry(0.5, 0.5, OW + 0.4, 24, 1, false, Math.PI / 2, Math.PI), kit.velvet(ctx, 0xb00c1c)); swag.rotation.z = Math.PI / 2; swag.scale.set(1, 1, 0.6); swag.position.set(0, STAGE_H + OH - 0.2, STAGE_Z - 0.8); root.add(swag);
    const tassels = []; for (let i = 0; i < 20; i++) tassels.push(put(new THREE.ConeGeometry(0.05, 0.2, 6), -OW / 2 + i * (OW / 19), STAGE_H + OH - 0.75, STAGE_Z - 0.5));
    root.add(mesh(merge(ctx, tassels), gold, { cast: false }));
    // the film's light (the hero motion): the screen's colour thrown back down the hall over the rows, the rope and the
    // floor, orange on the sea shot and teal on the street, flickering like a projector
    { const glow = new THREE.PointLight(0xff8a30, 45, 30, 1.2); glow.position.set(0, 3.4, STAGE_Z + 1.2); root.add(glow); st.film = glow;
      const fl = kit.flicker({ seed: 53, rate: 5, depth: 0.55, drop: 0.15, dropLen: 0.12, floor: 0.3 }), ORANGE = new THREE.Color(0xff7a20), TEALL = new THREE.Color(0x10d8d0);
      const tick = t => { drawFilm(t); const k = shotW(t); glow.color.copy(ORANGE).lerp(TEALL, k); glow.intensity = 45 * fl(t) * (1 + 0.35 * k); };
      tick(20); M.ticks.push(tick); }
    // a stage spot on the curtain and the screen: the second shadow-casting light
    const spot = new THREE.SpotLight(0xffd8b0, 70, 34, 0.36, 0.6, 1.4); spot.position.set(0, 8.5, STAGE_Z + 9); spot.target.position.set(0, STAGE_H + 0.6, STAGE_Z - 0.8);   // on the curtains' feet and the apron, not the screen
    kit.shadowCaster(ctx, spot); root.add(spot, spot.target);
  }

  // ---------------------------------------------------------------- the window, the sun through its grille, the dust in the beam
  {
    const gr = [], hubY = WY0, X = -W / 2 - 0.1, rim = (a) => { const cx = Math.cos(a), cy = Math.sin(a); let t = 1e9;
      if (cx > 1e-3) t = Math.min(t, (WZ1 - WHZ) / cx); if (cx < -1e-3) t = Math.min(t, (WZ0 - WHZ) / cx); if (cy > 1e-3) t = Math.min(t, (WY1 - hubY) / cy); return t; };
    for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12, len = rim(a); gr.push(put(new THREE.BoxGeometry(0.12, len, 0.08), X, hubY + Math.sin(a) * len / 2, WHZ + Math.cos(a) * len / 2, { rx: -(a - Math.PI / 2) })); }
    for (const rad of [0.9, 1.9, 2.9]) { const n = 18; for (let i = 0; i < n; i++) { const a0 = Math.PI * i / n, a1 = Math.PI * (i + 1) / n, am = (a0 + a1) / 2, seg = 2 * rad * Math.sin((a1 - a0) / 2);
      const y = hubY + Math.sin(am) * rad, z = WHZ + Math.cos(am) * rad; if (y > WY1 - 0.05 || z < WZ0 + 0.05 || z > WZ1 - 0.05) continue;
      gr.push(put(new THREE.BoxGeometry(0.12, seg + 0.02, 0.08), X, y, z, { rx: -am })); } }
    gr.push(put(new THREE.BoxGeometry(0.34, 0.16, WZ1 - WZ0), X, WY0, WHZ), put(new THREE.BoxGeometry(0.34, 0.16, WZ1 - WZ0), X, WY1, WHZ), put(new THREE.BoxGeometry(0.34, WY1 - WY0, 0.16), X, (WY0 + WY1) / 2, WZ0), put(new THREE.BoxGeometry(0.34, WY1 - WY0, 0.16), X, (WY0 + WY1) / 2, WZ1));
    root.add(named(mesh(merge(ctx, gr), gold), 'sun-window'));
    const sky = mesh(new THREE.PlaneGeometry(10, 8), basic({ color: new THREE.Color(0xffd6a0).multiplyScalar(0.85), toneMapped: false }), { cast: false, receive: false });
    sky.position.set(-W / 2 - 3, 6, WHZ); sky.rotation.y = Math.PI / 2; root.add(sky);
    // the sun: low, warm, from the left, a little toward you: its fan of grille shadows lies across the rows (the one key)
    const sun = new THREE.DirectionalLight(0xffcf94, 7.0); sun.target.position.set(0, 0, WHZ + 0.5); sun.position.set(-10, 12, WHZ + 0.5 - 3.0);
    if (kit.shadowCaster(ctx, sun)) { const c = sun.shadow.camera; c.left = -17; c.right = 17; c.top = 17; c.bottom = -17; c.near = 1; c.far = 60;   // the whole hall: outside the box the sun shines through walls sun.shadow.normalBias = 0.03; }
    root.add(sun, sun.target); st.sun = sun;
    const mo = kit.particles(ctx, { count: 220, box: { x: [-W / 2 + 0.2, 2.5], y: [0.5, 7.5], z: [WZ0 - 0.5, WZ1 + 1.5] }, drift: [0.06, 0.04, 0.03], wobble: 0.08, size: 0.02, color: [255, 226, 170], power: 0.5, twinkle: 0.7, seed: 12, name: 'motes' });
    root.add(mo.points); st.motes = mo;
  }
  // the mirror in the right wall by the stage, in a gold sunburst frame; a glint crosses it now and then
  {
    const mirM = std({ color: 0xe8e0d0, roughness: 0.08, metalness: 1 });
    kit.glint(ctx, mirM, { dir: [0, 0.3, -1], from: -12, to: -4, width: 0.5, cross: 1.4, every: 5, power: 0.6, seed: 31 });
    const z = -22.5, x = W / 2 - 0.03, mf = [];
    const mirror = mesh(new THREE.PlaneGeometry(1.5, 3.0), mirM, { cast: false }); mirror.position.set(x, 2.2, z); mirror.rotation.y = -Math.PI / 2; root.add(named(mirror, 'mirror'));
    mf.push(put(new THREE.BoxGeometry(0.06, 3.15, 0.08), x - 0.02, 2.2, z - 0.79), put(new THREE.BoxGeometry(0.06, 3.15, 0.08), x - 0.02, 2.2, z + 0.79), put(new THREE.BoxGeometry(0.06, 0.08, 1.66), x - 0.02, 0.66, z));
    for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8, len = i % 2 ? 0.5 : 0.8; mf.push(put(new THREE.BoxGeometry(0.05, len, 0.06), x - 0.02, 3.7 + Math.sin(a) * (0.15 + len / 2), z + Math.cos(a) * (0.15 + len / 2), { rx: a - Math.PI / 2 })); }
    root.add(mesh(merge(ctx, mf), gold, { cast: false }));
  }
  // the chandelier: tiers of glowing glass rings on gold over the middle of the hall, its light breathing
  {
    const ch = new THREE.Group(); ch.position.set(0, 6.9, -12); root.add(named(ch, 'chandelier'));
    const glowM = std({ color: 0x6a5a44, emissive: 0xffd590, emissiveIntensity: 0.55, roughness: 0.2 });
    [[1.2, 0.0], [0.85, -0.42], [0.5, -0.8], [0.22, -1.1]].forEach(([rad, y]) => {
      const t = mesh(new THREE.TorusGeometry(rad, 0.05, 8, 48), gold, { cast: false }); t.rotation.x = Math.PI / 2; t.position.y = y; ch.add(t);
      const band = mesh(new THREE.CylinderGeometry(rad, rad * 0.92, 0.26, 40, 1, true), glowM, { cast: false }); band.position.y = y - 0.14; ch.add(band);
    });
    const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, H - 6.9, 6), gold, { cast: false }); rod.position.y = (H - 6.9) / 2; ch.add(rod);
    const drop = mesh(new THREE.ConeGeometry(0.18, 0.5, 16), glowM, { cast: false }); drop.rotation.x = Math.PI; drop.position.y = -1.5; ch.add(drop);
    const fl = kit.flicker({ seed: 7, rate: 3, depth: 0.3 }), fl2 = kit.flicker({ seed: 19, rate: 0.3, depth: 0.45 });
    // the chandelier breathing; clouds passing the sun (slow, deep dips, so the grille's shadows fade and return); the popcorn's glow
    M.ticks.push(t => { glowM.emissiveIntensity = 0.55 * fl(t); st.sun.intensity = 7.0 * (0.72 + 0.28 * fl2(t)); if (st.popM) st.popM.emissiveIntensity = 0.7 * (0.8 + 0.2 * fl(t + 3.1)); });
  }
  // the projector's beam over your head, from the booth behind you to the screen, full of dust
  {
    const booth = new THREE.Vector3(0, 4.6, 0.1), aim = new THREE.Vector3(0, STAGE_H + 2.9, STAGE_Z - 4.5);
    const len = booth.distanceTo(aim);
    const beam = new THREE.Mesh(keep(beamGeo(ctx, len, 0.15, 2.6, 28)), beamMaterial(ctx, 0xbfd8ff, { strength: 0.035, fall: 0.8 })); disposables.push(beam.material);
    const piv = new THREE.Group(); piv.position.copy(booth); piv.lookAt(aim); piv.add(beam); beam.rotation.x = Math.PI / 2; root.add(named(piv, 'projector-beam'));
    const dust = motes(ctx, Math.round(160 * q), [-1.0, 3.6, -24, 1.0, 5.0, -4], { color: 0x8890a0, size: 0.016, drift: [0.03, -0.02, -0.05], seed: 14, twinkle: 2 });
    root.add(dust.points); tickers.push((dt, t) => dust.update(t));
    tickers.push((dt, t) => { const k = 1 + 0.06 * Math.sin(t * 47) * Math.sin(t * 13); beam.material.uniforms.uStrength.value = 0.06 * k; });
  }

  // ---------------------------------------------------------------- the seats: two blocks of red velvet, either side of the aisle
  {
    const sm = kit.model(ctx, seatModel, {}), velvetGeo = sm.parts.velvet.geometry, frameGeo = sm.parts.frame.geometry;
    disposables.push(...sm.geos);
    const rows = 10, per = 5, n = rows * per * 2, Z0 = -10.2, DZ = 1.15;
    const im = new THREE.InstancedMesh(velvetGeo, kit.velvet(ctx, 0xa81828), n); im.castShadow = true; im.receiveShadow = true;
    const fm = new THREE.InstancedMesh(frameGeo, std({ color: 0xc89a48, roughness: 0.35, metalness: 0.85 }), n + rows * 2); fm.castShadow = true; fm.receiveShadow = true;
    const m = new THREE.Matrix4(); let i = 0, j = 0;
    for (let row = 0; row < rows; row++) for (const sx of [-1, 1]) {
      const z = Z0 - row * DZ;
      for (let k = 0; k < per; k++) { m.makeTranslation(sx * (1.3 + 0.3 + k * 0.58), 0, z); im.setMatrixAt(i++, m); fm.setMatrixAt(j++, m); }
      m.makeTranslation(sx < 0 ? -(1.6 + per * 0.58) : 1.6 - 0.58, 0, z); fm.setMatrixAt(j++, m);
    }
    im.name = 'seats'; root.add(im, fm);
    const rails = [];
    for (let row = 0; row < rows; row++) for (const sx of [-1, 1]) rails.push(put(new THREE.BoxGeometry(per * 0.58, 0.035, 0.04), sx * (1.6 + (per - 1) * 0.29), 1.04, Z0 - row * DZ + 0.24));
    root.add(mesh(merge(ctx, rails), basic({ color: new THREE.Color(0xffc070).multiplyScalar(0.6), toneMapped: false }), { cast: false, receive: false }));
    const ends = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.06, 0.14, 0.22)), basic({ color: new THREE.Color(0xffb860).multiplyScalar(1.2), toneMapped: false }), rows * 2);
    for (let row = 0; row < rows; row++) for (const sx of [-1, 1]) ends.setMatrixAt(row * 2 + (sx > 0 ? 1 : 0), new THREE.Matrix4().makeTranslation(sx * 1.32, 0.28, Z0 - row * DZ));
    root.add(ends);
    const runner = [put(new THREE.BoxGeometry(0.03, 0.012, 19), -1.24, 0.006, -14.5), put(new THREE.BoxGeometry(0.03, 0.012, 19), 1.24, 0.006, -14.5)];
    root.add(mesh(merge(ctx, runner), basic({ color: new THREE.Color(0xffc070).multiplyScalar(0.4), toneMapped: false }), { cast: false, receive: false }));
  }

  // ---------------------------------------------------------------- near you: the rope, the concession
  {
    // the velvet rope across the head of the aisle, on gold stanchions: the nearest thing
    const P = [[-0.85, -5.9], [0.85, -5.9]], sts = [];
    for (const [x, z] of P) sts.push(put(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 20), x, 0.025, z), put(new THREE.CylinderGeometry(0.03, 0.035, 0.95, 10), x, 0.5, z), put(new THREE.SphereGeometry(0.075, 14, 10), x, 1.0, z));
    root.add(mesh(merge(ctx, sts), gold));
    const ropeM = kit.sway(ctx, kit.velvet(ctx, 0xc8102a), { amp: 0.05, speed: 1.1, wave: 3, hang: 'none', dir: [0, 0, 1], across: 0, seed: 4 });
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(P[0][0], 0.95, P[0][1]), new THREE.Vector3(0, 0.5, P[0][1]), new THREE.Vector3(P[1][0], 0.95, P[1][1]));
    root.add(named(mesh(keep(new THREE.TubeGeometry(curve, 24, 0.035, 8, false)), ropeM), 'velvet-rope'));
    // the concession counter, right, behind the cine camera: red lacquer, gold bands, a glass case, the popcorn machine, its menu
    const g = new THREE.Group(); g.position.set(2.25, 0, -9.0); g.rotation.y = -0.25; root.add(named(g, 'concession'));
    const body = mesh(boxM(ctx, 2.4, 1.0, 0.8, 1), std({ color: 0x8a1020, roughness: 0.3, metalness: 0.2 })); body.position.y = 0.5; g.add(body);
    const bands = [put(new THREE.BoxGeometry(2.42, 0.05, 0.82), 0, 0.98, 0), put(new THREE.BoxGeometry(2.42, 0.05, 0.82), 0, 0.12, 0)];
    for (let k = -2; k <= 2; k++) bands.push(put(new THREE.BoxGeometry(0.05, 0.76, 0.02), k * 0.48, 0.55, 0.41));
    g.add(mesh(merge(ctx, bands), gold));
    const caseM = std({ color: 0x504030, emissive: 0xffd8a0, emissiveIntensity: 0.55, roughness: 0.1, transparent: true, opacity: 0.85 });
    const cs = mesh(new THREE.BoxGeometry(1.3, 0.3, 0.6), caseM, { cast: false }); cs.position.set(0.45, 1.16, 0); g.add(cs);
    const pop = new THREE.Group(); pop.position.set(-0.7, 1.0, 0); g.add(pop);
    const pf = [put(new THREE.BoxGeometry(0.5, 0.06, 0.5), 0, 0.03, 0), put(new THREE.BoxGeometry(0.52, 0.14, 0.52), 0, 0.85, 0)];
    for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) pf.push(put(new THREE.BoxGeometry(0.03, 0.8, 0.03), x, 0.44, z));
    pop.add(mesh(merge(ctx, pf), std({ color: 0xc01828, roughness: 0.35, metalness: 0.3 })));
    const popM = std({ color: 0x4a3008, emissive: 0xffd070, emissiveIntensity: 0.7, roughness: 0.6 });
    const corn = mesh(new THREE.BoxGeometry(0.46, 0.4, 0.46), popM, { cast: false }); corn.position.y = 0.3; pop.add(corn); st.popM = popM;
    const menu = canvasTex(ctx, 256, 128, (c, w, h) => { c.fillStyle = '#1a0c06'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8a848'; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#f0dca8'; for (let k = 0; k < 4; k++) c.fillRect(24, 26 + k * 22, k % 2 ? 120 : 160, 8); c.fillStyle = '#e8b048'; for (let k = 0; k < 4; k++) c.fillRect(w - 64, 26 + k * 22, 36, 8); });
    const board = mesh(new THREE.PlaneGeometry(1.5, 0.5), std({ color: 0x606264, emissive: 0xffffff, emissiveMap: menu, emissiveIntensity: 0.75 }), { cast: false }); board.position.set(0.2, 1.75, -0.35); g.add(board);
    const posts = [put(new THREE.BoxGeometry(0.05, 0.9, 0.05), -0.55, 1.45, -0.36), put(new THREE.BoxGeometry(0.05, 0.9, 0.05), 0.95, 1.45, -0.36)];
    g.add(mesh(merge(ctx, posts), gold));
  }

  // ---------------------------------------------------------------- the things you tap
  const thing = (tid, kind, m, o = {}) => { things.push({ id: tid, kind, mesh: m, light: tid, ...o }); };

  // lock: the ticket booth, near left, facing you
  {
    const g = new THREE.Group(); g.position.set(-1.75, 0, -9.0); g.rotation.y = 0.3; root.add(named(g, 'ticket-booth'));
    const base = mesh(new THREE.CylinderGeometry(0.62, 0.66, 1.0, 32, 1, false, -Math.PI / 2, Math.PI), std({ color: 0x8a1828, roughness: 0.5 })); base.position.y = 0.5; g.add(base);
    const back = mesh(new THREE.BoxGeometry(1.25, 2.3, 0.12), std({ color: 0x6a2434, roughness: 0.6 })); back.position.set(0, 1.15, -0.02); g.add(back);
    const band = mesh(new THREE.TorusGeometry(0.64, 0.03, 6, 32, Math.PI), gold); band.rotation.x = Math.PI / 2; band.rotation.z = Math.PI; band.position.y = 1.0; g.add(band);
    const top = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.12, 32, 1, false, -Math.PI / 2, Math.PI), gold); top.position.y = 2.3; g.add(top);
    for (let k = 0; k < 3; k++) { const step = mesh(new THREE.BoxGeometry(0.8 - k * 0.22, 0.13, 0.13), gold); step.position.set(0, 2.42 + k * 0.13, 0.02); g.add(step); }
    const glassMat = std({ color: 0x3a3028, emissive: 0xffcd60, emissiveIntensity: 0.5, roughness: 0.1, transparent: true, opacity: 0.9 });
    const glass = mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.2, 32, 1, true, -Math.PI / 2, Math.PI), glassMat, { cast: false }); glass.position.y = 1.65; g.add(glass);
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { const bar = mesh(new THREE.BoxGeometry(0.025, 1.2, 0.025), gold); bar.position.set(Math.sin(a) * 0.6, 1.65, Math.cos(a) * 0.6); g.add(bar); }
    const padMat = std({ color: 0x383a3c, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, 1.5, 0.62); g.add(pad);
    pad.add(mesh(new THREE.BoxGeometry(0.2, 0.16, 0.02), padMat, { cast: false }));
    const shackle = mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.08; pad.add(shackle);
    const key = mesh(new THREE.CircleGeometry(0.022, 14), basic({ color: 0xffcd60 }), { cast: false }); key.position.set(0, 0, 0.012); pad.add(key);
    const lamp = new THREE.PointLight(0xffc060, 5, 4, 1.8); lamp.position.set(0, 1.8, 0.8); g.add(lamp);
    lights.lock = switchable(ctx, 'lock', { mats: [glassMat], lamps: [lamp], on: true, pulse: 0.1 });
    lights['lock-pad'] = switchable(ctx, 'lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable(ctx, 'lock-key', { objs: [key], on: true });
    const wp = g.localToWorld(new THREE.Vector3(0, 2.9, 0));
    thing('lock', 'buy', hitBox(ctx, g, 1.5, 2.8, 1.4, 0, 1.4, 0.1), { label: '', at: [wp.x, wp.y, wp.z], flash: GOLDC });
  }
  // l1: the cine camera on its tripod by the rope, right of the aisle, facing the screen
  {
    const g = new THREE.Group(); g.position.set(1.05, 0, -7.2); g.rotation.y = -0.1; root.add(named(g, 'cine-camera'));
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
    thing('l1', 'lesson', hitBox(ctx, g, 1.0, 2.2, 1.1), { flash: PINK });
  }
  // g1..g3: three film reels upright on a gilded rack at the foot of the stage, right of the aisle
  {
    const g = new THREE.Group(); g.position.set(2.7, 0, -23.4); g.rotation.y = -0.2; root.add(named(g, 'reel-rack'));
    const rack = [put(new THREE.BoxGeometry(2.4, 0.08, 0.5), 0, 0.5, 0), put(new THREE.BoxGeometry(2.4, 0.06, 0.06), 0, 0.12, 0.2), put(new THREE.BoxGeometry(2.4, 0.06, 0.06), 0, 0.12, -0.2)];
    for (const x of [-1.15, 1.15]) rack.push(put(new THREE.BoxGeometry(0.08, 0.6, 0.5), x, 0.3, 0));
    g.add(mesh(merge(ctx, rack), gold));
    const COLS = [PINK, TEAL, GOLDC], lamps = [];
    const reelLamp = new THREE.PointLight(0xffd0a0, 6, 5, 1.8); reelLamp.position.set(0, 1.6, 0.6); g.add(reelLamp);
    COLS.forEach((c, k) => {
      const reel = new THREE.Group(); reel.position.set(-0.8 + k * 0.8, 0.84, 0); g.add(reel);
      const metal = std({ color: 0xb8b8c4, metalness: 0.9, roughness: 0.3 });
      for (const dz of [-0.06, 0.06]) { const side = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.012, 36), metal); side.rotation.x = Math.PI / 2; side.position.z = dz; reel.add(side); }
      const filmR = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 36), std({ color: 0x40342a, roughness: 0.4 })); filmR.rotation.x = Math.PI / 2; reel.add(filmR);
      const glowMat = std({ color: 0x383a3c, emissive: new THREE.Color(`rgb(${c})`), emissiveIntensity: 2.6 });
      const rim = mesh(new THREE.TorusGeometry(0.3, 0.014, 6, 36), glowMat, { cast: false }); rim.position.z = 0.07; reel.add(rim);
      for (let h = 0; h < 3; h++) { const hole = mesh(new THREE.CircleGeometry(0.06, 12), black, { cast: false }); const a = h / 3 * Math.PI * 2; hole.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.067); reel.add(hole); }
      const id = `g${k + 1}`;
      lights[id] = switchable(ctx, id, { mats: [glowMat], pulse: 0.08 });
      thing(id, 'files', hitBox(ctx, reel, 0.66, 0.66, 0.5, 0, 0, 0), { flash: c });
      lamps.push(lights[id]);
    });
    states.push(() => { reelLamp.intensity = 6 * Math.max(...lamps.map(L => L.k)); });
  }
  // up: the lift in the right wall between the pilaster and the mirror, gold doors and a dial whose hand points up
  {
    const g = new THREE.Group(); g.position.set(W / 2 - 0.05, 0, -19.6); g.rotation.y = -Math.PI / 2; root.add(named(g, 'lift'));
    const frame = mesh(new THREE.BoxGeometry(2.1, 3.0, 0.2), gold); frame.position.y = 1.5; g.add(frame);
    const doorTex = canvasTex(ctx, 128, 256, (c, w, h) => {
      c.fillStyle = '#c8963a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#6a4a18'; c.lineWidth = 3;
      for (let k = 0; k < 9; k++) { const a = Math.PI * (k / 8); c.beginPath(); c.moveTo(w, h * 0.38); c.lineTo(w - Math.sin(a) * w, h * 0.38 - Math.cos(a) * w); c.stroke(); }
      for (let y = h * 0.5; y < h; y += 18) { c.beginPath(); c.moveTo(6, y); c.lineTo(w - 6, y); c.stroke(); }
    });
    const doorMat = std({ map: doorTex, roughness: 0.3, metalness: 0.9, emissive: 0xffb060, emissiveIntensity: 0.0 });
    for (const sx of [-1, 1]) { const d = mesh(new THREE.PlaneGeometry(0.88, 2.55), doorMat); d.position.set(sx * 0.45, 1.3, 0.11); if (sx > 0) d.scale.x = -1; g.add(d); }
    const dial = mesh(new THREE.CircleGeometry(0.28, 32, 0, Math.PI), std({ color: 0x3a3428, emissive: 0xffc070, emissiveIntensity: 1.6 }), { cast: false }); dial.position.set(0, 3.08, 0.12); g.add(dial);
    const hand = mesh(new THREE.BoxGeometry(0.025, 0.24, 0.01), basic({ color: 0x1a0a04 }), { cast: false }); hand.position.set(0, 3.08 + 0.12, 0.13); g.add(hand);
    const lamp = new THREE.PointLight(0xffb070, 6, 5, 1.8); lamp.position.set(0, 2.5, 0.9); g.add(lamp);
    lights.up = switchable(ctx, 'up', { lamps: [lamp], on: true, pulse: 0.12 });
    const wp = g.localToWorld(new THREE.Vector3(0, 3.5, 0.3));
    thing('up', 'up', hitBox(ctx, g, 2.4, 3.6, 1.0, 0, 1.8, 0.3), { label: '↑ rooftop', at: [wp.x, wp.y, wp.z], flash: [255, 176, 96] });
  }
  // down: the stairs down at the foot of the stage, left, under a brass rail, the lab's teal light coming up them
  {
    const g = new THREE.Group(); g.position.set(-3.4, 0, -23.0); g.rotation.y = Math.PI / 2; root.add(named(g, 'stairs'));
    const hole = mesh(new THREE.PlaneGeometry(1.6, 2.6), std({ color: 0x606864, emissive: 0x2be8d6, emissiveIntensity: 0.9 }), { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.01; g.add(hole);
    const steps = []; for (let k = 0; k < 5; k++) steps.push(put(new THREE.BoxGeometry(1.5, 0.04, 0.4), 0, 0.012 + 0.002 * k, -1.1 + k * 0.45, { tint: [0.4 - k * 0.05, 0.42 - k * 0.05, 0.44 - k * 0.05] }));
    g.add(mesh(merge(ctx, steps), std({ vertexColors: true, roughness: 0.7 }), { cast: false }));
    const railBits = [put(new THREE.BoxGeometry(0.06, 0.06, 2.6), 0.85, 1.0, 0), put(new THREE.BoxGeometry(0.06, 0.06, 2.6), -0.85, 1.0, 0)];
    for (const z of [-1.2, -0.4, 0.4, 1.2]) railBits.push(put(new THREE.BoxGeometry(0.04, 1.0, 0.04), 0.85, 0.5, z), put(new THREE.BoxGeometry(0.04, 1.0, 0.04), -0.85, 0.5, z));
    g.add(mesh(merge(ctx, railBits), gold));
    const glow = new THREE.Mesh(keep(beamGeo(ctx, 2.2, 0.8, 1.2, 16)), beamMaterial(ctx, 0x2be8d6, { strength: 0.16, fall: 1.8 })); g.add(glow); disposables.push(glow.material);
    const lamp = new THREE.PointLight(0x2be8d6, 5, 5, 1.8); lamp.position.set(0, 0.5, 0); g.add(lamp);
    lights.down = switchable(ctx, 'down', { mats: [hole.material], lamps: [lamp], on: true, pulse: 0.1 });
    thing('down', 'down', hitBox(ctx, g, 2.0, 1.4, 2.8), { label: '↓ the lab', at: [g.position.x, 1.5, g.position.z], flash: TEAL });
  }

  // the one fixed view (owner 12-08): square to the screen wall from the back of the hall, behind the rope
  const VIEW = { pos: [0, 1.75, -3.2], look: [0, 2.9, -29], yaw: [-4, 4], pitch: [-3, 3], fov: 60, portrait: { vfov: 80, eye: 1.75, pitch: -3 } };
  spots.start = VIEW;
  const paths = {};

  // ---------------------------------------------------------------- the frame
  let frames = 0;
  function update(dt, t) {
    if (!reduced) { for (const f of tickers) f(dt, t); frames++; }
    for (const f of states) f(dt, t);
    for (const k in lights) lights[k].step(dt, t);
  }
  for (const f of tickers) f(0, 0);
  update(0, 0);
  return {
    root, background, fog, environment, camera: { portrait: { vfov: 80, eye: 1.75, pitch: -3 } }, spots, start: 'start', paths, things, lights, passages: {},
    update, freezeAt: 4.2, grade: { exposure: 1.8 },   // the dot pass's exposure (?expo= for an A/B): albedos first, key:fill ~3.5:1, then this
    status: () => `film light ${st.film.color.getHexString()} · marquee ${st.bulbs} bulbs · motes ${st.motes.live}`,
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
