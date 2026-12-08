// studio.js: the studio in 3D (brief 2026-12-07-ww-3d, scene d): an art-deco cinema palace at a matinee.
// v10 (owner 12-08, briefs/2026-12-08-ww-3d-fixed-view.md): ONE fixed view, square to the screen wall in one-point
// perspective. You stand at the back of the hall (its near wall cut away, like a stage set) behind a velvet rope; the aisle runs away between red velvet rows to a
// stepped gold proscenium ringed with marquee bulbs, the curtain drawn back from a screen playing a teal-and-orange film
// whose light flickers back over the seats. v12 (owner 12-08, penthouse views; hero ~30% of the frame): the screen wall is
// floor-to-ceiling deco glazing either side of the stage house and over it, on the dusk city (kit.city); its cool light
// is the fill that throws the mullions' lattice across the floor; the warm chandelier is the key. A gilded lift cage on
// the right, the stairs down at the stage's foot on the left, the projector's beam above you. Nothing is modelled outside that frame.
// The things you tap keep the 2D room's ids and kinds (ww/portal/scenes/rooms.js), so ww/district.js lights them:
//   l1          kind 'lesson'  the film on the screen
//   g1, g2, g3  kind 'files'   three film reels on a gilded rack, near right (one chip: downloads)
//   lock        kind 'buy'     the ticket booth, right: lit, a padlock on its glass, while locked
//   up          kind 'up'      the gilded lift cage, right, its dial pointing up: up, to the rooftop
//   down        kind 'down'    a gold arched doorway at the stage's left foot, stairs down, teal light rising: down, to the lab
// Units are metres. You stand at z = 0.4 and look along -z to the stage (its front edge at z = -12.5).
import { canvasTex, gradient, merge, put, beamMaterial, beamGeo, switchable, motes, boxM, hitBox, envGlow, glitterPath } from '../rooms-kit.js';

export const meta = { id: 'studio', name: 'the.studio' };

const W = 14, L = 20, H = 15;         // the hall: x -7..7, z 0..-20, ceiling 15 m up (a sliver in the frame); the screen wall is glass either side of the stage (the penthouse)
const STAGE_Z = -12.5, STAGE_H = 1.0;   // the stage's front edge and its height
const OW = 7.6, OH = 5.6;             // the proscenium's opening
const PINK = [255, 79, 176], TEAL = [43, 232, 214], GOLDC = [255, 205, 96];

export const models = ['studio-seat'];   // raea models (ww/3d/models/src), preloaded by the engine into ctx.models
// inventory: the named objects the build must contain (cloudflare/test_3d.mjs fails if one is missing)
export const inventory = ['screen', 'curtains', 'marquee', 'proscenium', 'seats', 'chandelier', 'glazing', 'city', 'lift', 'stairs',
  'ticket-booth', 'reel-rack', 'velvet-rope', 'terrazzo', 'pilasters', 'projector-beam'];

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
  const fog = new THREE.Fog(0x241a3a, 120, 1400),   // far: a near fog turned the city's towers (90-230 m) into flat fog colour
   background = new THREE.Color(0x070407);
  const environment = envGlow(ctx, [[0, '#6a6058'], [0.2, '#54463c'], [0.5, '#3e302a'], [0.55, '#30221e'], [1, '#201612']],
    [[0.75, 0.45, 0.09, '#fff8ec'], [0.5, 0.05, 0.12, '#ffd890'], [0.25, 0.42, 0.06, '#ffb060'], [0.0, 0.42, 0.06, '#40d8d0'], [0.5, 0.42, 0.06, '#ffb060']]);
  root.add(new THREE.HemisphereLight(0xa8c0e8, 0x7a4a40, 2.0));   // a cool sky fill against the gold (mentor 12-08: everything was yellow-brown)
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
  const floor = mesh(new THREE.PlaneGeometry(W, L), std({ map: terr, bumpMap: terr, bumpScale: 6, roughness: 0.7, metalness: 0.05 }), { cast: false });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2); root.add(named(floor, 'terrazzo'));
  // the near floor falls into shadow toward your feet (judges 12-08: the bottom third read as empty washed-out carpet)
  {
    const N = 32, a = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) { const v = i / (N - 1), k = Math.round(255 * 0.8 * Math.pow(Math.max(0, 1 - v), 1.2)); a.set([k, k, k, 255], i * 4); }
    const fade = keep(new THREE.DataTexture(a, 1, N)); fade.needsUpdate = true;
    const shade = new THREE.Mesh(keep(new THREE.PlaneGeometry(W, 4.5)), basic({ color: 0x000000, alphaMap: fade, transparent: true, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2; shade.position.set(0, 0.012, -0.8 - 2.25); shade.renderOrder = 1; root.add(shade);
  }
  // the walls: deep teal silk with a faint gold chevron (cool, against the gold and the red)
  const wallTex = canvasTex(ctx, 256, 512, (g, w, h) => {
    g.fillStyle = gradient(g, 0, 0, 0, h, [[0, '#2e6a70'], [0.6, '#3a7c80'], [1, '#2a5e64']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220,170,90,0.22)'; g.lineWidth = 3;
    for (let y = 0; y < h; y += 40) { g.beginPath && g.beginPath(); g.moveTo(0, y + 20); g.lineTo(w / 2, y); g.lineTo(w, y + 20); g.stroke && g.stroke(); }
  }, { repeat: true });
  wallTex.repeat.set(L / 4, H / 8);
  const wallMat = std({ map: wallTex, bumpMap: wallTex, bumpScale: 2, roughness: 0.8 });
  const HZ = STAGE_Z - 0.2, SHW = OW / 2 + 1.2, TOPY = STAGE_H + OH + 0.75, SHH = TOPY + 2.4;   // the hall's end; the stage house's half-width and height
  {
    // the side walls (just past the frame's edges on a phone), the ceiling: oxblood coffers between gold ribs, a sunburst ring
    const ws = [put(new THREE.BoxGeometry(0.2, H, -HZ), -W / 2 - 0.1, H / 2, HZ / 2), put(new THREE.BoxGeometry(0.2, H, -HZ), W / 2 + 0.1, H / 2, HZ / 2)];
    root.add(mesh(merge(ctx, ws), kit.surface(ctx, 'panel', { tone: [66, 100, 102], repeat: [4, 2], panel: [1.2, 2.4], seed: 3 })));
    const ceilTex = canvasTex(ctx, 256, 256, (g, w, h) => { g.fillStyle = '#6a2026'; g.fillRect(0, 0, w, h); const rr = ctx.rand(5); for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? '#5a1a20' : '#7a2a2e'; g.fillRect(rr() * w, rr() * h, 2, 2); }
      g.strokeStyle = '#8a3a34'; g.lineWidth = 6; g.strokeRect(20, 20, w - 40, h - 40); g.strokeStyle = '#4a1218'; g.lineWidth = 4; g.strokeRect(34, 34, w - 68, h - 68); }, { repeat: true });
    ceilTex.repeat.set(W / 3, -HZ / 3);
    const ceil = mesh(new THREE.PlaneGeometry(W, -HZ), kit.surface(ctx, 'plaster', { tone: [100, 50, 54], repeat: [W / 2, -HZ / 2], seed: 5 }), { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, HZ / 2); root.add(ceil);
    const ribs = [];
    for (let z = -1.5; z > HZ; z -= 3) ribs.push(put(new THREE.BoxGeometry(W, 0.3, 0.2), 0, H - 0.15, z));
    for (const x of [-4.5, 4.5]) ribs.push(put(new THREE.BoxGeometry(0.2, 0.3, -HZ), x, H - 0.15, HZ / 2));
    root.add(mesh(merge(ctx, ribs), gold, { cast: false }));
    const rays = [];
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, len = i % 2 ? 1.0 : 1.7; rays.push(put(new THREE.BoxGeometry(len, 0.05, 0.1), Math.cos(a) * (0.9 + len / 2), H - 0.33, -7.0 + Math.sin(a) * (0.9 + len / 2), { ry: -a })); }
    root.add(mesh(merge(ctx, rays), gold, { cast: false }));
    const ring = mesh(new THREE.TorusGeometry(2.8, 0.09, 8, 64), gold, { cast: false }); ring.rotation.x = Math.PI / 2; ring.position.set(0, H - 0.33, -7.0); root.add(ring);
    // fluted gold pilasters flanking the stage house, and a gold skirting
    const pil = [];
    for (const sx of [-1, 1]) {
      pil.push(put(new THREE.BoxGeometry(0.5, H, 0.4), sx * (SHW + 0.25), H / 2, HZ + 0.1));
      for (let k = -1; k <= 1; k++) pil.push(put(new THREE.BoxGeometry(0.07, H - 0.6, 0.08), sx * (SHW + 0.25) + k * 0.14, H / 2, HZ + 0.32));
      pil.push(put(new THREE.BoxGeometry(0.06, 0.22, -HZ), sx * (W / 2 - 0.03), 0.11, HZ / 2));
    }
    root.add(named(mesh(merge(ctx, pil), gold), 'pilasters'));
  }

  // ---------------------------------------------------------------- the stage: proscenium, marquee, curtain, screen
  {
    const stg = mesh(boxM(ctx, 2 * SHW, STAGE_H, 7, 1), kit.surface(ctx, 'wood', { tone: [128, 74, 44], repeat: [4, 1], plank: 0.2, seed: 6 })); stg.position.set(0, STAGE_H / 2, STAGE_Z - 3.5); root.add(stg);
    const lip = mesh(new THREE.BoxGeometry(2 * SHW, 0.08, 0.1), basic({ color: 0xffc070, toneMapped: false }), { cast: false }); lip.position.set(0, STAGE_H - 0.05, STAGE_Z + 0.02); root.add(lip);   // footlights
    // the proscenium: nested gold frames stepping in, like a ziggurat
    const frames = [];
    for (let k = 0; k < 4; k++) {
      const w = OW + 1.3 - k * 0.3, h = OH + 0.7 - k * 0.15, z = STAGE_Z - 0.3 - k * 0.2, t = 0.24;
      frames.push(put(new THREE.BoxGeometry(w, t, 0.3), 0, STAGE_H + h, z), put(new THREE.BoxGeometry(t, h, 0.3), -w / 2, STAGE_H + h / 2, z), put(new THREE.BoxGeometry(t, h, 0.3), w / 2, STAGE_H + h / 2, z));
    }
    root.add(named(mesh(merge(ctx, frames), gold), 'proscenium'));
    // the stage house: its front round the opening (deep teal like the walls), its sides and roof; the sunburst above the arch
    const side = SHW - OW / 2, topY = TOPY;
    const surround = [put(new THREE.BoxGeometry(side, SHH, 0.5), -(OW / 2 + side / 2), SHH / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(side, SHH, 0.5), OW / 2 + side / 2, SHH / 2, STAGE_Z - 0.2), put(new THREE.BoxGeometry(OW, SHH - topY, 0.5), 0, (SHH + topY) / 2, STAGE_Z - 0.2),
      put(new THREE.BoxGeometry(0.3, SHH, 6), -SHW + 0.15, SHH / 2, STAGE_Z - 3.2), put(new THREE.BoxGeometry(0.3, SHH, 6), SHW - 0.15, SHH / 2, STAGE_Z - 3.2), put(new THREE.BoxGeometry(2 * SHW, 0.3, 6), 0, SHH, STAGE_Z - 3.2), put(new THREE.BoxGeometry(2 * SHW, SHH, 0.3), 0, SHH / 2, STAGE_Z - 6.1)];
    root.add(mesh(merge(ctx, surround), kit.surface(ctx, 'panel', { tone: [66, 100, 102], repeat: [2, 3], panel: [1.0, 1.6], seed: 4 })));
    const rays = [];
    for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18), len = i % 2 ? 0.8 : 1.4; rays.push(put(new THREE.BoxGeometry(0.08, len, 0.06), Math.cos(a) * (0.45 + len / 2), topY + 0.35 + Math.sin(a) * (0.45 + len / 2), STAGE_Z + 0.08, { rz: a - Math.PI / 2 })); }
    root.add(mesh(merge(ctx, rays), std({ color: 0xc8a050, roughness: 0.55, metalness: 0.6 }), { cast: false }));
    const disc = mesh(new THREE.CircleGeometry(0.4, 32, 0, Math.PI), std({ color: 0xb08850, emissive: 0xffb050, emissiveIntensity: 0.25 }), { cast: false }); disc.position.set(0, topY + 0.35, STAGE_Z + 0.1); root.add(disc);
    // the marquee: bulbs up both sides of the proscenium and over its top, a chase running round them (3 lit, 4 dark, 2.6 a second:
    // at 7 or 6 a second it came back to the same pattern each second and read as still)
    const pts = [], MW = OW / 2 + 0.85, MY0 = STAGE_H + 0.25, MY1 = STAGE_H + OH + 0.95;
    for (let y = MY0; y <= MY1; y += 0.3) pts.push([-MW, y], [MW, y]);
    for (let x = -MW + 0.3; x < MW - 0.1; x += 0.3) pts.push([x, MY1]);
    pts.sort((a, b) => Math.atan2(a[1] - MY0, a[0]) - Math.atan2(b[1] - MY0, b[0]));
    const bulbs = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.08, 10, 8)), basic({ color: 0xffffff, toneMapped: false }), pts.length);
    pts.forEach(([x, y], i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, STAGE_Z + 0.12)));
    const lit = new THREE.Color(0xffe0a0).multiplyScalar(1.25), dim = new THREE.Color(0xffb060).multiplyScalar(0.12), c = new THREE.Color();
    const chase = t => { const head = t * 2.6; for (let i = 0; i < pts.length; i++) { const d = ((head - i) % 7 + 7) % 7; c.copy(dim).lerp(lit, d < 3 ? 1 : 0); bulbs.setColorAt(i, c); } bulbs.instanceColor.needsUpdate = true; };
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
    const screenMat = basic({ map: screenTex, color: new THREE.Color(0xffffff).multiplyScalar(0.8) });   // the film itself: unlit, saturated, never clipped to white
    const screen = mesh(new THREE.PlaneGeometry(SW, SH), screenMat, { cast: false }); screen.position.set(0, SY, SZ); root.add(named(screen, 'screen')); st.scr = { SW, SH, SY, SZ };
    const screenBorder = mesh(new THREE.PlaneGeometry(SW + 0.3, SH + 0.3), std({ color: 0x605860, roughness: 0.7 }), { cast: false }); screenBorder.position.set(0, SY, SZ - 0.02); root.add(screenBorder);
    { const gp = glitterPath(ctx, { at: [0, SZ], low: SY - SH / 2, top: SY + SH / 2, width: 1.6, color: 0xffd8a0, strength: 0.12, reach: 26, grain: 3 }); disposables.push(...gp.geos, ...gp.mats); root.add(gp.mesh); }
    // the great curtain, drawn back to both sides, and a pelmet swag across the top
    const cur = kit.curtain(ctx, { width: OW + 0.4, height: OH + 0.2, color: 0xc0101e, folds: 9 });
    cur.open(1); cur.group.position.set(0, STAGE_H + (OH + 0.2) / 2, STAGE_Z - 1.0); root.add(cur.group);
    cur.group.name = 'curtains';
    kit.sway(ctx, cur.halves[0].mesh.material, { amp: 0.3, speed: 1.3, wave: 1.3, hang: 'top', dir: [1, 0, 0.4], across: 0, seed: 23 });   // both halves share it: the hems swing
    const swag = mesh(new THREE.CylinderGeometry(0.5, 0.5, OW + 0.4, 24, 1, false, Math.PI / 2, Math.PI), kit.velvet(ctx, 0xb00c1c)); swag.rotation.z = Math.PI / 2; swag.scale.set(1, 1, 0.6); swag.position.set(0, STAGE_H + OH - 0.2, STAGE_Z - 0.8); root.add(swag);
    const tassels = []; for (let i = 0; i < 20; i++) tassels.push(put(new THREE.ConeGeometry(0.05, 0.2, 6), -OW / 2 + i * (OW / 19), STAGE_H + OH - 0.75, STAGE_Z - 0.5));
    root.add(mesh(merge(ctx, tassels), gold, { cast: false }));
    // the film's light (the hero motion): the screen's colour thrown back down the hall over the rows, the rope and the
    // floor, orange on the sea shot and teal on the street, flickering like a projector
    { const glow = new THREE.PointLight(0xff8a30, 45, 30, 1.2); glow.position.set(0, 3.4, STAGE_Z + 1.2); root.add(glow); st.film = glow;
      const fl = kit.flicker({ seed: 53, rate: 5, depth: 0.55, drop: 0.15, dropLen: 0.12, floor: 0.3 }), ORANGE = new THREE.Color(0xff7a20), TEALL = new THREE.Color(0x10d8d0);
      const tick = t0 => { const t = t0 * 1.4 + 6; drawFilm(t); const k = shotW(t); glow.color.copy(ORANGE).lerp(TEALL, k); glow.intensity = 45 * fl(t) * (1 + 0.35 * k); };
      tick(20); M.ticks.push(tick); }
    // (v11: no stage spot; the light budget goes to the chandelier, the warm key)
  }

  // ---------------------------------------------------------------- the glazing, the city beyond, its cool light through the mullions
  {
    // the screen wall's glass: either side of the stage house and over it, gold deco mullions, a sunburst fan at each bay's head
    const mu = [], Z = HZ - 0.05, panes = [], T1 = 3.4, T2 = 7.6;
    const bays = [[-W / 2, -SHW - 0.5, 0], [SHW + 0.5, W / 2, 0], [-SHW - 0.5, SHW + 0.5, SHH]];   // [x0, x1, y0]
    for (const [x0, x1, y0] of bays) {
      const n = Math.max(1, Math.round((x1 - x0) / 1.3)), bw = (x1 - x0) / n;
      panes.push([x0, x1, y0]);
      for (let k = 0; k <= n; k++) mu.push(put(new THREE.BoxGeometry(0.14, H - y0, 0.14), x0 + k * bw, (H + y0) / 2, Z));
      for (const y of [0.45, T1, T2, H - 0.1]) if (y > y0) mu.push(put(new THREE.BoxGeometry(x1 - x0, 0.12, 0.12), (x0 + x1) / 2, y, Z));
      if (y0 > 0) for (let k = 0; k < n; k++) { const xc = x0 + (k + 0.5) * bw, yb = y0 + 0.1; for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6, len = Math.min(bw * 0.48, 0.9); mu.push(put(new THREE.BoxGeometry(0.05, len, 0.05), xc + Math.cos(a) * len / 2, yb + Math.sin(a) * len / 2, Z, { rz: a - Math.PI / 2 })); } }
    }
    root.add(named(mesh(merge(ctx, mu), gold), 'glazing'));
    const glassM = keep(kit.glass(ctx, 0xbcd4ff)); glassM.opacity = 0.08;
    for (const [x0, x1, y0] of panes) { const pn = mesh(new THREE.PlaneGeometry(x1 - x0, H - y0), glassM, { cast: false, receive: false }); pn.position.set((x0 + x1) / 2, (H + y0) / 2, Z - 0.02); root.add(pn); }
    // the city: dusk into blue hour, the club tower's searchlights, beacons, windows switching (kit.city: no lights of its own)
    const C = kit.city(ctx, { facing: 0, height: 14, time: 0.15, mid: { count: 36, near: 90, far: 230 }, club: { at: [-58, -150], h: 78 } }); root.add(C.group); st.city = C;
    M.ticks.push(t => C.update(0, t));
    // the sky's light: cool, high, through the glass over the stage house: the mullions' lattice across the aisle and the near floor
    // (the one shadow caster), drifting slowly as the light goes
    const sky = new THREE.DirectionalLight(0x8fb0ff, 6.0); sky.target.position.set(0, 0, -3.0); sky.position.set(2.5, 13, -15.0);
    // the shadow box covers the whole hall: outside it the light would shine through walls
    if (kit.shadowCaster(ctx, sky)) { const c = sky.shadow.camera; c.left = -17; c.right = 17; c.top = 17; c.bottom = -17; c.near = 1; c.far = 60; sky.shadow.normalBias = 0.03; }
    root.add(sky, sky.target); st.sun = sky;
    const nz = kit.noise(61);
    M.ticks.push(t => { sky.position.x = 2.5 + (nz(t * 0.05) - 0.5) * 3.0; });
    const mo = kit.particles(ctx, { count: 200, box: { x: [-4, 5], y: [0.5, 7.5], z: [-11.5, -3] }, drift: [-0.05, 0.03, 0.03], wobble: 0.08, size: 0.018, color: [200, 215, 255], power: 0.4, twinkle: 0.7, seed: 12, name: 'motes' });
    root.add(mo.points); st.motes = mo;
  }
  // the chandelier: tiers of glowing glass rings on gold over the middle of the hall, its light breathing
  {
    const ch = new THREE.Group(); ch.position.set(0, 8.0, -7.0); ch.scale.setScalar(0.75); root.add(named(ch, 'chandelier'));
    const glowM = std({ color: 0x7a5c2e, emissive: 0xffc060, emissiveIntensity: 0.06, metalness: 0.6, roughness: 0.35 });
    [[1.2, 0.0], [0.85, -0.42], [0.5, -0.8], [0.22, -1.1]].forEach(([rad, y]) => {
      const t = mesh(new THREE.TorusGeometry(rad, 0.05, 8, 48), gold, { cast: false }); t.rotation.x = Math.PI / 2; t.position.y = y; ch.add(t);
      const band = mesh(new THREE.CylinderGeometry(rad, rad * 0.92, 0.26, 40, 1, true), glowM, { cast: false }); band.position.y = y - 0.14; ch.add(band);
    });
    const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, (H - 8.0) / 0.75, 6), gold, { cast: false }); rod.position.y = (H - 8.0) / 1.5; ch.add(rod);
    const drop = mesh(new THREE.ConeGeometry(0.18, 0.5, 16), glowM, { cast: false }); drop.rotation.x = Math.PI; drop.position.y = -1.5; drop.material = gold; ch.add(drop);
    // crystal drops round each tier, glinting one by one (each on its own blink, so they never flash together)
    const drops = [];
    [[1.2, -0.3, 14], [0.85, -0.7, 10], [0.5, -1.05, 7]].forEach(([rad, y, n]) => { for (let i = 0; i < n; i++) { const a = (i + (n % 2) * 0.5) / n * Math.PI * 2; drops.push([Math.cos(a) * rad, y, Math.sin(a) * rad]); } });
    const cry = new THREE.InstancedMesh(keep(new THREE.OctahedronGeometry(0.2, 0)), basic({ color: 0xffffff, toneMapped: false }), drops.length);
    drops.forEach(([x, y, z], i) => cry.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z))); ch.add(named(cry, 'crystals'));
    const blinks = drops.map((_, i) => kit.blink({ seed: 70 + i, on: 0.6, off: 1.1, jitter: 0.6 })), cOn = new THREE.Color(0xfff4d8).multiplyScalar(2.2), cOff = new THREE.Color(0x8a7050).multiplyScalar(0.3), cc = new THREE.Color();
    const glints = t => { for (let i = 0; i < drops.length; i++) cry.setColorAt(i, cc.copy(blinks[i](t) ? cOn : cOff)); cry.instanceColor.needsUpdate = true; };
    glints(0); M.ticks.push(glints);
    const lamp = new THREE.PointLight(0xffc27a, 40, 30, 1.3); lamp.position.set(0, -2.2, 0); ch.add(lamp);   // the warm key: below the tiers, so it lights the hall and not its own bands
    const fl = kit.flicker({ seed: 7, rate: 3, depth: 0.3 }), fl2 = kit.flicker({ seed: 19, rate: 0.3, depth: 0.45 });
    // the chandelier breathing; the sky's light dimming and lifting as the clouds pass; the popcorn's glow
    M.ticks.push(t => { const k = fl(t); glowM.emissiveIntensity = 0.32 * k; lamp.intensity = 40 * (0.9 + 0.1 * k); st.sun.intensity = 6.0 * (0.8 + 0.2 * fl2(t)); if (st.popM) st.popM.emissiveIntensity = 0.7 * (0.8 + 0.2 * fl(t + 3.1)); });
  }
  // the projector's beam over your head, from the booth behind you to the screen, full of dust
  {
    const booth = new THREE.Vector3(0, 4.8, 0.6), aim = new THREE.Vector3(0, STAGE_H + 2.9, STAGE_Z - 4.5);
    const len = booth.distanceTo(aim);
    const beam = new THREE.Mesh(keep(beamGeo(ctx, len, 0.15, 2.6, 28)), beamMaterial(ctx, 0xbfd8ff, { strength: 0.035, fall: 0.8 })); disposables.push(beam.material);
    const piv = new THREE.Group(); piv.position.copy(booth); piv.lookAt(aim); piv.add(beam); beam.rotation.x = Math.PI / 2; root.add(named(piv, 'projector-beam'));
    const dust = motes(ctx, Math.round(160 * q), [-1.0, 3.6, -15, 1.0, 5.0, -1], { color: 0x8890a0, size: 0.016, drift: [0.03, -0.02, -0.05], seed: 14, twinkle: 2 });
    root.add(dust.points); tickers.push((dt, t) => dust.update(t));
    tickers.push((dt, t) => { const k = 1 + 0.06 * Math.sin(t * 47) * Math.sin(t * 13); beam.material.uniforms.uStrength.value = 0.06 * k; });
  }

  // ---------------------------------------------------------------- the seats: two blocks of red velvet, either side of the aisle
  {
    const sm = kit.model(ctx, seatModel, {}), velvetGeo = sm.parts.velvet.geometry, frameGeo = sm.parts.frame.geometry;
    disposables.push(...sm.geos);
    const rows = 5, per = 4, n = rows * per * 2, Z0 = -5.4, DZ = 1.15;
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
    const runner = [put(new THREE.BoxGeometry(0.03, 0.012, 9), -1.24, 0.006, -7.5), put(new THREE.BoxGeometry(0.03, 0.012, 9), 1.24, 0.006, -7.5)];
    root.add(mesh(merge(ctx, runner), basic({ color: new THREE.Color(0xffc070).multiplyScalar(0.4), toneMapped: false }), { cast: false, receive: false }));
  }

  // ---------------------------------------------------------------- near you: the rope
  {
    // the velvet rope across the head of the aisle, on gold stanchions: the nearest thing
    const P = [[-0.75, -2.5], [1.15, -2.5]], sts = [];
    for (const [x, z] of P) sts.push(put(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 20), x, 0.025, z), put(new THREE.CylinderGeometry(0.03, 0.035, 0.7, 10), x, 0.37, z), put(new THREE.SphereGeometry(0.075, 14, 10), x, 0.75, z));
    root.add(mesh(merge(ctx, sts), gold));
    const ropeM = kit.sway(ctx, kit.velvet(ctx, 0xc8102a), { amp: 0.05, speed: 1.1, wave: 3, hang: 'none', dir: [0, 0, 1], across: 0, seed: 4 });
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(P[0][0], 0.7, P[0][1]), new THREE.Vector3((P[0][0] + P[1][0]) / 2, 0.35, P[0][1]), new THREE.Vector3(P[1][0], 0.7, P[1][1]));
    root.add(named(mesh(keep(new THREE.TubeGeometry(curve, 24, 0.035, 8, false)), ropeM), 'velvet-rope'));
  }

  // ---------------------------------------------------------------- the things you tap
  const thing = (tid, kind, m, o = {}) => { things.push({ id: tid, kind, mesh: m, light: tid, ...o }); };

  // lock: the ticket booth, right, facing you
  {
    const g = new THREE.Group(); g.position.set(2.35, 0, -5.6); g.rotation.y = -0.4; root.add(named(g, 'ticket-booth'));
    const base = mesh(new THREE.CylinderGeometry(0.62, 0.66, 1.0, 32, 1, false, -Math.PI / 2, Math.PI), std({ color: 0x8a1828, roughness: 0.5 })); base.position.y = 0.5; g.add(base);
    const back = mesh(new THREE.BoxGeometry(1.25, 2.3, 0.12), std({ color: 0x6a2434, roughness: 0.6 })); back.position.set(0, 1.15, -0.02); g.add(back);
    const band = mesh(new THREE.TorusGeometry(0.64, 0.03, 6, 32, Math.PI), gold); band.rotation.x = Math.PI / 2; band.rotation.z = Math.PI; band.position.y = 1.0; g.add(band);
    const top = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.12, 32, 1, false, -Math.PI / 2, Math.PI), gold); top.position.y = 2.3; g.add(top);
    for (let k = 0; k < 3; k++) { const step = mesh(new THREE.BoxGeometry(0.8 - k * 0.22, 0.13, 0.13), gold); step.position.set(0, 2.42 + k * 0.13, 0.02); g.add(step); }
    const glassMat = std({ color: 0x3a3028, emissive: 0xffb850, emissiveIntensity: 0.14, roughness: 0.1, transparent: true, opacity: 0.9 });
    const glass = mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.2, 32, 1, true, -Math.PI / 2, Math.PI), glassMat, { cast: false }); glass.position.y = 1.65; g.add(glass);
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { const bar = mesh(new THREE.BoxGeometry(0.025, 1.2, 0.025), gold); bar.position.set(Math.sin(a) * 0.6, 1.65, Math.cos(a) * 0.6); g.add(bar); }
    const padMat = std({ color: 0x383a3c, emissive: 0x2a1a06, emissiveIntensity: 1, roughness: 0.3 });
    const pad = new THREE.Group(); pad.position.set(0, 1.5, 0.62); g.add(pad);
    pad.add(mesh(new THREE.BoxGeometry(0.2, 0.16, 0.02), padMat, { cast: false }));
    const shackle = mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 20, Math.PI), padMat, { cast: false }); shackle.position.y = 0.08; pad.add(shackle);
    const key = mesh(new THREE.CircleGeometry(0.022, 14), basic({ color: 0xffcd60 }), { cast: false }); key.position.set(0, 0, 0.012); pad.add(key);
    const lamp = new THREE.PointLight(0xffb860, 2.2, 4, 1.8); lamp.position.set(0, 2.0, 1.0); g.add(lamp);
    lights.lock = switchable(ctx, 'lock', { mats: [glassMat], lamps: [lamp], on: true, pulse: 0.1 });
    lights['lock-pad'] = switchable(ctx, 'lock-pad', { objs: [pad], on: true });
    lights['lock-key'] = switchable(ctx, 'lock-key', { objs: [key], on: true });
    g.updateMatrixWorld(true); const wp = g.localToWorld(new THREE.Vector3(0, 1.75, 0.9));
    thing('lock', 'buy', hitBox(ctx, g, 1.5, 2.8, 1.4, 0, 1.4, 0.1), { label: 'the pass ›', at: [wp.x, wp.y, wp.z], flash: GOLDC });
  }
  // l1: the lesson is the film on the screen (its chip on the apron just below the screen, so the picture shows; mentor v20)
  {
    const { SW, SH, SY, SZ } = st.scr;
    lights.l1 = switchable(ctx, 'l1', { pulse: 0.1 });
    thing('l1', 'lesson', hitBox(ctx, root, SW, SH, 0.4, 0, SY, SZ + 0.25), { label: 'the lesson ›', at: [0, SY - SH / 2 - 0.3, SZ + 0.45], flash: PINK });
  }
  // g1..g3: three film reels upright on a gilded rack, near right, just past the rope
  {
    const g = new THREE.Group(); g.position.set(1.05, 0, -3.3); g.rotation.y = -0.25; g.scale.setScalar(0.7); root.add(named(g, 'reel-rack'));
    const rack = [put(new THREE.BoxGeometry(1.75, 0.08, 0.5), 0, 0.5, 0), put(new THREE.BoxGeometry(1.75, 0.06, 0.06), 0, 0.12, 0.2), put(new THREE.BoxGeometry(1.75, 0.06, 0.06), 0, 0.12, -0.2)];
    for (const x of [-0.84, 0.84]) rack.push(put(new THREE.BoxGeometry(0.08, 0.6, 0.5), x, 0.3, 0));
    g.add(mesh(merge(ctx, rack), gold));
    const COLS = [PINK, TEAL, GOLDC], lamps = [];
    const reelLamp = new THREE.PointLight(0xffd0a0, 6, 5, 1.8); reelLamp.position.set(0, 1.6, 0.6); g.add(reelLamp);
    COLS.forEach((c, k) => {
      const reel = new THREE.Group(); reel.position.set(-0.56 + k * 0.56, 0.84, 0); g.add(reel);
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
  // up: a gilded lift on the right by the stage house, its open cage shaft rising to the ceiling (seen over the booth), a dial pointing up
  {
    const g = new THREE.Group(); g.position.set(4.75, 0, -11.6); g.rotation.y = -0.15; root.add(named(g, 'lift'));
    const shaft = [];
    for (const x of [-1.0, 1.0]) shaft.push(put(new THREE.BoxGeometry(0.14, H, 0.14), x, H / 2, 0.1));   // two clean rails (the lattice cluttered the window)
    g.add(mesh(merge(ctx, shaft), gold));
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
    const lamp = new THREE.PointLight(0xffb070, 3, 5, 1.8); lamp.position.set(0, 2.5, 0.9); g.add(lamp);
    lights.up = switchable(ctx, 'up', { lamps: [lamp], on: true, pulse: 0.12 });
    g.updateMatrixWorld(true); const wp = g.localToWorld(new THREE.Vector3(0, 6.2, 0.45));
    thing('up', 'up', hitBox(ctx, g, 2.4, 7.0, 1.2, 0, 3.5, -0.3), { label: '↑ rooftop', at: [wp.x, wp.y, wp.z], flash: [255, 176, 96] });
  }
  // down: a gold arched doorway at the stage's left foot, the stairs going down through it, the lab's teal light coming up
  {
    const g = new THREE.Group(); g.position.set(-3.4, 0, -11.4); root.add(named(g, 'stairs'));
    const R = 0.75, PH = 2.3, door = std({ color: 0x606864, emissive: 0x2be8d6, emissiveIntensity: 0.55, roughness: 0.6 });
    const panel = mesh(new THREE.PlaneGeometry(2 * R, PH), door, { cast: false }); panel.position.set(0, PH / 2, -0.05); g.add(panel);
    const fan = mesh(new THREE.CircleGeometry(R, 24, 0, Math.PI), door, { cast: false }); fan.position.set(0, PH, -0.05); g.add(fan);
    const fr = [put(new THREE.BoxGeometry(0.16, PH, 0.16), -R - 0.08, PH / 2, 0), put(new THREE.BoxGeometry(0.16, PH, 0.16), R + 0.08, PH / 2, 0)];
    for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; fr.push(put(new THREE.BoxGeometry(0.16, 0.22, 0.16), Math.cos(a) * (R + 0.08), PH + Math.sin(a) * (R + 0.08), 0, { rz: a })); }
    for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6; fr.push(put(new THREE.BoxGeometry(0.04, R, 0.04), Math.cos(a) * R / 2, PH + Math.sin(a) * R / 2, -0.02, { rz: a - Math.PI / 2 })); }
    g.add(mesh(merge(ctx, fr), gold));
    const steps = []; for (let k = 0; k < 5; k++) steps.push(put(new THREE.BoxGeometry(1.5, 0.05, 0.3), 0, 0.3 - k * 0.07, -0.25 - k * 0.3, { tint: [0.4 - k * 0.05, 0.42 - k * 0.05, 0.44 - k * 0.05] }));
    g.add(mesh(merge(ctx, steps), std({ vertexColors: true, roughness: 0.7 }), { cast: false }));
    const glow = new THREE.Mesh(keep(beamGeo(ctx, 2.0, 0.7, 1.0, 16)), beamMaterial(ctx, 0x2be8d6, { strength: 0.14, fall: 1.8 })); glow.position.set(0, 0, 0.2); g.add(glow); disposables.push(glow.material);
    const lamp = new THREE.PointLight(0x2be8d6, 5, 5, 1.8); lamp.position.set(0, 1.2, 0.6); g.add(lamp);
    lights.down = switchable(ctx, 'down', { mats: [door], lamps: [lamp], on: true, pulse: 0.1 });
    thing('down', 'down', hitBox(ctx, g, 2.0, 3.2, 1.0, 0, 1.6, 0), { label: '↓ the lab', at: [g.position.x, PH + R + 0.45, g.position.z + 0.3], flash: TEAL });
  }

  // the one fixed view (owner 12-08): square to the screen wall from the back of the hall (its near wall cut away), behind the rope
  const VIEW = { pos: [0.2, 1.8, -0.4], look: [0.2, 3.2, -16], yaw: [-4, 4], pitch: [-3, 6], fov: 64, portrait: { vfov: 96, eye: 1.8, pitch: 3.5 } };   // ~54 degrees across on a phone (owner: wider)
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
    labels: [{ id: 'reels', text: 'downloads ›', at: [0.98, 0.62, -3.05], covers: ['g1', 'g2', 'g3'], enter: 'g1' }],
    root, background, fog, environment, camera: { far: 900, portrait: { vfov: 96, eye: 1.8, pitch: 3.5 } }, spots, start: 'start', paths, things, lights, passages: {},
    update, freezeAt: 4.2, grade: { exposure: 2.35 },   // the dot pass's exposure (?expo= for an A/B): albedos first, key:fill ~3.5:1, then this
    status: () => `city ${st.city.status ? st.city.status() : ''} · film light ${st.film.color.getHexString()} · marquee ${st.bulbs} bulbs · motes ${st.motes.live}`,
    dispose() {
      root.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) for (const x of [].concat(m)) { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); } });
      for (const d of disposables) d.dispose && d.dispose();
    },
  };
}
