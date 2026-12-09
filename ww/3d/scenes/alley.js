// alley.js: free.street as a Tokyo backstreet (brief 2026-12-08-ww-world-tower, "THE STREET" and "More Tokyo, less
// Roblox"). ONE fixed view, phone portrait first: you stand in a narrow lane at dusk (4.3 m wide, the fronts 10-22 m
// tall), the lane runs away to a bright cross street under a railway viaduct, and in the slot of sky over it THE TOWER
// rises, its floors lit from world-data.js. A matte painting in depth:
//   near (0-6 m)    real geometry and texture: the vending machine, crates, the cat on the low wall, the guide shop's
//                   window and door (books, the red curtain, FREE in neon, a cloth half-curtain), the sandwich board,
//                   potted plants, the drain, the kiosk with its glowing magazine, the steam vent
//   middle (6-44 m) simpler boxes, but dense: blade signs stacked on both sides, AC units with rust streaks, pipes, the
//                   pole with its transformer and the tangle of cables, the lamp and its moths, the izakaya counter with
//                   stools and swaying lanterns, the poster wall (socials), the two empty fronts (future tenants: one
//                   shuttered, one half open on lit shelves), festoons, a bicycle, the exit sign on its arm (EXITS)
//   far (44 m on)   cards and the city: the cross street's lit shop row, the viaduct and its train, kit.city, and the
//                   stand-in tower (bands from TOWER.floors: anchors bright, the suite distinct and unlabelled, betweens
//                   ordinary windows; the hoop and the city's searchlights on its roof)
// The real tower view is site-street's; this one only looms. Slot depths from STREET.slots are scaled by DEPTH_K so the
// guide shop sits near the camera (the data's depths are a plan, not metres in this view).
import { TOWER, STREET, EXITS } from '../world-data.js';

export const meta = { id: 'alley', name: 'free.street' };
export const inventory = ['ground', 'guide-shop', 'shop-window', 'shop-books', 'shop-curtain', 'noren', 'kiosk', 'magazine', 'poster-wall', 'exit-sign', 'beach-sign', 'tower', 'tower-hoop',
  'vending', 'crates', 'cat', 'bicycle', 'plants', 'sandwich-board', 'drain', 'pole', 'transformer', 'cables', 'festoon', 'lamp', 'ac-units', 'blade-signs', 'pipes',
  'izakaya', 'stools', 'lanterns', 'slot-1', 'slot-2', 'shutter', 'steam', 'moths', 'viaduct', 'train', 'far-street', 'city-sky', 'city-searchlights'];

const DEG = Math.PI / 180;
const LW = 2.15;            // the lane's half width: fronts at x = +-LW
const END = -44;            // the lane's end: the cross street beyond
const DEPTH_K = 0.75;       // STREET.slots depth (plan) -> metres down this lane
const CAM = [0.25, 1.55, 4.6];
const TZ = -150, TW = 50, LEVEL_H = 9, TH = TOWER.floors.length * LEVEL_H;   // the stand-in tower

export function build(ctx) {
  const { THREE, kit, tier, reduced } = ctx, root = new THREE.Group(), lights = {}, things = [], ups = [];
  const rand = ctx.rand(1208);
  const R_ = (a, b) => a + (b - a) * rand();
  const lin = (c, k = 1) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace).multiplyScalar(k);
  const add = (m, { cast = true, receive = true, to = root } = {}) => { m.castShadow = cast; m.receiveShadow = receive; to.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, o); };
  const cyl = (r0, r1, h, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, o.seg || 12), mat); m.position.set(x, y, z); return add(m, o); };
  const named = (o, n) => { o.name = n; return o; };
  const group = (n, to = root) => { const g = named(new THREE.Group(), n); to.add(g); return g; };
  const glow = (c, k) => new THREE.MeshBasicMaterial({ color: lin(c, k), toneMapped: false });
  const light = (id, on, set) => { lights[id] = { on, set(v) { this.on = v; set(v); } }; set(on); return lights[id]; };
  const hitBox = (g, w, h, d, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); b.visible = false; b.position.set(x, y, z); g.add(b); return b; };
  const thing = o => { things.push(o); return o; };
  const uvm = (mesh, unit) => { const g = mesh.geometry, uv = g.attributes.uv, P = g.parameters, S = [[P.depth, P.height], [P.depth, P.height], [P.width, P.depth], [P.width, P.depth], [P.width, P.height], [P.width, P.height]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * S[f][0] / unit, uv.getY(i) * S[f][1] / unit); } return mesh; };
  const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient ? c.createLinearGradient(x0, y0, x1, y1) : null; if (g) for (const [k, s] of stops) g.addColorStop(k, s); return g; };
  const rg = (c, x, y, r, stops) => { const g = c.createRadialGradient ? c.createRadialGradient(x, y, 0, x, y, r) : null; if (g) for (const [k, s] of stops) g.addColorStop(k, s); return g; };
  const blots = (c, r, w, h, n, s0, s1, col, a0, a1) => { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = s0 + (s1 - s0) * r(), g = rg(c, x, y, s, [[0, `rgba(${col},${(a0 + (a1 - a0) * r()).toFixed(3)})`], [1, `rgba(${col},0)`]]); if (g) { c.fillStyle = g; c.fillRect(x - s, y - s, 2 * s, 2 * s); } } };
  const specks = (c, r, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; c.fillStyle = `rgba(${v},${v},${v},${(a * r()).toFixed(3)})`; c.fillRect(r() * w | 0, r() * h | 0, 1 + (r() * 3 | 0), 1 + (r() * 3 | 0)); } };
  const rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

  // ======== textures (budget: 24 with the city's 5; these are 11)
  // 1-2 concrete: board-formed, joints every 0.9 m, water and rust streaks, soot at the top, a few patched squares (4 m tile)
  const concDraw = B => (c, w, h) => { const r = ctx.rand(31);
    c.fillStyle = B ? '#9a9a9a' : '#d8d2ca'; c.fillRect(0, 0, w, h);
    blots(c, r, w, h, 160, 8, 50, B ? '0,0,0' : '70,60,55', 0.04, 0.12); blots(c, r, w, h, 60, 8, 40, B ? '255,255,255' : '255,250,240', 0.04, 0.1);
    for (let y = 0; y < h; y += h / 4.4) { c.fillStyle = B ? 'rgba(0,0,0,0.55)' : 'rgba(50,44,40,0.35)'; c.fillRect(0, y | 0, w, 3); }       // the lifts' joints
    for (let x = 0; x < w; x += w / 3.3) { c.fillStyle = B ? 'rgba(0,0,0,0.4)' : 'rgba(50,44,40,0.22)'; c.fillRect(x | 0, 0, 2, h); }
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h; c.fillStyle = B ? 'rgba(0,0,0,0.6)' : 'rgba(40,36,34,0.4)'; c.fillRect(x, y, 3, 3); }   // tie holes
    for (let i = 0; i < 26; i++) { const x = r() * w, y0 = r() * h * 0.8, L = 40 + r() * 200, rust = r() < 0.45, g = lg(c, 0, y0, 0, y0 + L, [[0, rust ? 'rgba(120,60,30,0.5)' : 'rgba(40,40,44,0.35)'], [1, 'rgba(40,40,44,0)']]);   // streaks
      if (g) { c.fillStyle = B ? 'rgba(0,0,0,0.2)' : g; c.fillRect(x, y0, 4 + r() * 12, L); } }
    for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h, s = 30 + r() * 60; c.fillStyle = B ? 'rgba(255,255,255,0.3)' : `rgba(${200 + r() * 40 | 0},${190 + r() * 30 | 0},${176 + r() * 30 | 0},0.6)`; c.fillRect(x, y, s, s * (0.5 + r())); }   // patches
    specks(c, r, w, h, 4000, B ? 0.5 : 0.3); };
  const concMap = rep(kit.tex(ctx, 512, 512, concDraw(false))), concBump = rep(kit.tex(ctx, 512, 512, concDraw(true), { srgb: false }));
  const conc = tint => { const m = kit.mat(ctx, { color: tint, rough: 0.92, map: concMap }); m.bumpMap = concBump; m.bumpScale = 1.6; return m; };
  // 3 tile: small square tiles, grout, the odd chipped or missing one (1 m tile; its colour is its bump)
  const tileMap = rep(kit.tex(ctx, 256, 256, (c, w, h) => { const r = ctx.rand(32), n = 10, s = w / n; c.fillStyle = '#585450'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const t = 0.82 + r() * 0.22; c.fillStyle = r() < 0.03 ? '#5a5048' : `rgb(${236 * t | 0},${230 * t | 0},${218 * t | 0})`; c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(i * s + 3, j * s + 3, s - 8, 2); }
    blots(c, r, w, h, 40, 6, 30, '60,50,40', 0.05, 0.15); }));
  const tileM = tint => { const m = kit.mat(ctx, { color: tint, rough: 0.35, map: tileMap }); m.bumpMap = tileMap; m.bumpScale = 1.2; return m; };
  // 4-5 the lane: patched asphalt, cracks, a faded edge line, oil, wet patches (dark in colour, smooth in roughness) (6 m tile)
  const puddles = []; { const r = ctx.rand(33); for (let i = 0; i < 14; i++) puddles.push([r(), r(), 20 + r() * 60, 8 + r() * 26]); }
  const asphalt = B => (c, w, h) => { const r = ctx.rand(34);
    c.fillStyle = B ? '#c8c8c8' : '#7a7680'; c.fillRect(0, 0, w, h);
    specks(c, r, w, h, 9000, B ? 0.25 : 0.4);
    for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h, pw = 40 + r() * 140, ph = 30 + r() * 120; c.fillStyle = B ? '#b0b0b0' : (r() < 0.5 ? 'rgba(60,56,66,0.5)' : 'rgba(170,166,170,0.35)'); c.fillRect(x, y, pw, ph); c.strokeStyle = B ? '#606060' : 'rgba(30,28,34,0.5)'; c.lineWidth = 2; c.strokeRect(x, y, pw, ph); }   // patches
    c.strokeStyle = B ? '#707070' : 'rgba(30,28,34,0.6)'; c.lineWidth = 2;
    for (let i = 0; i < 10; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 10; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; c.lineTo(x, y); } c.stroke(); }   // cracks
    blots(c, r, w, h, 30, 10, 40, B ? '255,255,255' : '40,30,40', 0.1, 0.3);   // oil
    if (!B) { c.fillStyle = 'rgba(230,226,210,0.45)'; for (let y = 0; y < h; y += 24) if (r() < 0.8) c.fillRect(w * 0.06, y, 7, 16); }   // the faded edge line
    for (const [u, v, rx, ry] of puddles) { const g = rg(c, u * w, v * h, rx, [[0, B ? 'rgba(10,10,10,1)' : 'rgba(40,36,48,0.75)'], [0.7, B ? 'rgba(10,10,10,0.9)' : 'rgba(40,36,48,0.6)'], [1, B ? 'rgba(10,10,10,0)' : 'rgba(40,36,48,0)']]); if (g) { c.save && c.save(); c.fillStyle = g; c.fillRect(u * w - rx, v * h - rx, 2 * rx, 2 * rx); c.restore && c.restore(); } }
  };
  const groundMap = rep(kit.tex(ctx, 512, 512, asphalt(false))), groundRough = rep(kit.tex(ctx, 512, 512, asphalt(true), { srgb: false }));
  // 6 corrugated metal (shutters, a fence, the kiosk's back): ribs, rust at the foot, scratches (its colour is its bump)
  const corrMap = rep(kit.tex(ctx, 256, 256, (c, w, h) => { const r = ctx.rand(35); for (let y = 0; y < h; y += 8) { c.fillStyle = '#d0d0d4'; c.fillRect(0, y, w, 4); c.fillStyle = '#8a8a92'; c.fillRect(0, y + 4, w, 4); }
    const g = lg(c, 0, h * 0.6, 0, h, [[0, 'rgba(130,70,30,0)'], [1, 'rgba(130,70,30,0.7)']]); if (g) { c.fillStyle = g; c.fillRect(0, 0, w, h); }
    blots(c, r, w, h, 30, 6, 30, '120,60,30', 0.1, 0.35); c.strokeStyle = 'rgba(40,30,40,0.5)'; c.lineWidth = 3; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(r() * w, r() * h); c.lineTo(r() * w, r() * h); c.stroke(); } }));
  const corr = tint => { const m = kit.mat(ctx, { color: tint, rough: 0.5, metal: 0.3, map: corrMap }); m.bumpMap = corrMap; m.bumpScale = 2; return m; };

  // 7 the sign atlas (1024): 16 blade strips (64 x 512) and the lane's printed things, in invented words, numbers and pictograms
  const A = 1024, REG = {}, reg = (n, x, y, w, h) => { REG[n] = [x, y, w, h]; };
  const BLADE = [['Q', 'U', 'V', 'O'], ['2', '4', 'H'], ['X', 'I', 'M', 'O'], ['@', 'Z', 'E', 'V'], ['R', 'A', 'X', 'U'], ['8', '8', '~'], ['V', 'O', 'K', 'E'], ['☆', '8', '☆'], ['O', 'R', 'B', 'X'], ['3', 'F', '↑'], ['M', 'O', 'X', 'Y'], ['Y', 'U', 'V', 'Q'], ['☾', 'Q', 'O', 'R'], ['K', 'X', 'I', '5'], ['P', 'O', 'Q', 'O'], ['W', '·', 'W']];   // invented syllables, numbers, arrows, pictograms
  const BCOL = [['#c81e3c', '#ffe9d0'], ['#f2d040', '#2a1a10'], ['#1aa0b4', '#f0fff8'], ['#e85ca8', '#fff0f8'], ['#ffffff', '#c81e3c'], ['#ff8a20', '#2a1408'], ['#3c3cd0', '#e8f0ff'], ['#30b060', '#f6fff0'], ['#fff2c8', '#1a3a8a'], ['#d02a2a', '#ffffff'], ['#7a2ac0', '#ffe0ff'], ['#f4f4f0', '#1a1a1a'], ['#202a60', '#ffd860'], ['#ffd0a0', '#7a1a10'], ['#20c0c0', '#102020'], ['#ff6a9a', '#ffffff']];
  for (let i = 0; i < 16; i++) reg(`blade${i}`, i * 64, 0, 64, 512);
  reg('noren', 0, 512, 256, 128); reg('menu', 256, 512, 128, 128); reg('vend', 384, 512, 128, 256); reg('exit', 512, 512, 512, 160);
  reg('mag', 0, 640, 128, 160); reg('flyers', 128, 640, 256, 256); reg('board', 0, 800, 128, 160); reg('fascia', 512, 672, 512, 96);
  reg('shelf', 512, 768, 256, 256); reg('lantern', 768, 768, 64, 128); reg('acface', 832, 768, 64, 64); reg('menu2', 896, 768, 128, 128); reg('izafascia', 0, 960, 512, 64);
  const ex = EXITS[0], slotOf = id => STREET.slots.find(s => s.id === id) || {};
  const atlas = kit.tex(ctx, A, A, (c, w, h) => { const r = ctx.rand(36);
    c.fillStyle = '#404048'; c.fillRect(0, 0, w, h);
    const txt = (s, x, y, size, col, font = 'Arial Black, Arial, sans-serif', align = 'center') => { c.font = `900 ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };
    // blades: a coloured face, an inner rule, letters stacked down it, a pictogram at the foot on some
    BLADE.forEach((word, i) => { const [bg, fg] = BCOL[i], x = i * 64; c.fillStyle = bg; c.fillRect(x, 0, 64, 512); c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(x + 6, 6, 52, 500);
      const step = 440 / word.length; word.forEach((ch, k) => txt(ch, x + 32, 40 + step * (k + 0.5), 48, fg));
      blots(c, r, 64, 512, 0, 0, 0, '0,0,0', 0, 0); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, 470, 64, 42); });
    // noren: indigo cloth, a white crest (a ring and a W) and slits
    c.fillStyle = '#26306a'; c.fillRect(0, 512, 256, 128); c.strokeStyle = '#f0f0e8'; c.lineWidth = 8; c.beginPath(); c.arc(128, 570, 30, 0, Math.PI * 2); c.stroke(); txt('W', 128, 572, 34, '#f0f0e8');
    c.fillStyle = 'rgba(255,255,255,0.08)'; for (let y = 512; y < 640; y += 4) c.fillRect(0, y, 256, 1);
    // menu: a cream board, a red head, rows of lines and numbers
    c.fillStyle = '#f2e6c8'; c.fillRect(256, 512, 128, 128); c.fillStyle = '#b4282c'; c.fillRect(256, 512, 128, 26); txt('MENU', 320, 526, 18, '#fff4e0', 'Arial, sans-serif');
    for (let k = 0; k < 6; k++) { c.fillStyle = '#3a2a20'; c.fillRect(264, 548 + k * 14, 60 + r() * 20, 5); txt(`${(3 + k * 2) * 10 + 8}`, 368, 550 + k * 14, 11, '#3a2a20', 'Arial, sans-serif'); }
    // the vending machine's face: a lit window of cans in rows, coin slot, buttons, the drop
    c.fillStyle = '#2c4a7a'; c.fillRect(384, 512, 128, 256); c.fillStyle = '#e8f2ff'; c.fillRect(394, 524, 108, 146); { const rr = ctx.rand(39); for (let k = 0; k < 9; k++) { c.fillStyle = ['#ffd84a', '#ff5ab0', '#7af0ff', '#ffffff', '#90e070'][k % 5]; c.fillRect(388 + rr() * 110, 676 + rr() * 80, 8 + rr() * 12, 6 + rr() * 10); } }
    const CAN = ['#d02020', '#2050c0', '#f0c020', '#20a060', '#f07020', '#8030b0', '#ffffff', '#202020'];
    for (let row = 0; row < 4; row++) for (let k = 0; k < 6; k++) { c.fillStyle = CAN[(row * 3 + k * 5) % 8]; c.fillRect(396 + k * 18, 528 + row * 36, 12, 24); c.fillStyle = '#ff3040'; c.fillRect(397 + k * 18, 555 + row * 36, 10, 3); }
    c.fillStyle = '#4a6a9a'; c.fillRect(392, 680, 112, 30); c.fillStyle = '#303840'; c.fillRect(400, 724, 96, 30); c.fillStyle = '#40ff90'; c.fillRect(470, 686, 20, 8);
    // the exit sign, from EXITS: road green, a white border, its name, a small line, an arrow up and right, the exit number
    { const [X, Y] = [512, 512], col = `rgb(${ex.colour})`; c.fillStyle = '#16704c'; c.fillRect(X, Y, 512, 160); c.fillStyle = col; c.globalAlpha = 0.25; c.fillRect(X, Y, 512, 160); c.globalAlpha = 1;
      c.strokeStyle = '#eef6ee'; c.lineWidth = 8; c.strokeRect(X + 10, Y + 10, 492, 140);
      txt(ex.name.toUpperCase(), X + 230, Y + 70, 62, '#eef6ee', 'Arial Narrow, Arial, sans-serif'); txt(ex.line.toUpperCase(), X + 230, Y + 122, 22, '#d8eadc', 'Arial, sans-serif');
      c.strokeStyle = '#eef6ee'; c.lineWidth = 14; c.beginPath(); c.moveTo(X + 420, Y + 120); c.lineTo(X + 480, Y + 50); c.stroke(); c.beginPath(); c.moveTo(X + 440, Y + 46); c.lineTo(X + 484, Y + 44); c.lineTo(X + 480, Y + 90); c.stroke();
      c.fillStyle = '#f2c41c'; c.fillRect(X + 18, Y + 18, 70, 26); txt('EXIT 1', X + 53, Y + 32, 16, '#16302a', 'Arial, sans-serif'); }
    // the magazine: hot pink, a big W, cover lines
    c.fillStyle = '#ff6cb4'; c.fillRect(0, 640, 128, 160); c.fillStyle = '#fff6ee'; c.fillRect(8, 648, 112, 24); txt('W', 64, 735, 90, '#6a1040', 'Georgia, serif'); c.fillStyle = '#fff6ee'; c.fillRect(8, 780, 70, 8);
    // flyers: a pasted collage, torn edges, the slot's own handle on the big poster
    { const X = 128, Y = 640; c.fillStyle = '#b8aa98'; c.fillRect(X, Y, 256, 256);
      for (let i = 0; i < 26; i++) { const fw = 34 + r() * 60, fh = 44 + r() * 70, fx = X + r() * (256 - fw), fy = Y + r() * (256 - fh); c.fillStyle = ['#f2ead8', '#ffd84a', '#ff6a50', '#58c8e8', '#f0a0c8', '#90e070', '#ffffff', '#2a2a40'][i % 8]; c.fillRect(fx, fy, fw, fh); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let k = 0; k < 3; k++) c.fillRect(fx + 4, fy + 8 + k * 10, fw * (0.4 + r() * 0.5), 4); }
      c.fillStyle = '#18183a'; c.fillRect(X + 60, Y + 60, 136, 150); c.fillStyle = '#ff5ab0'; c.fillRect(X + 70, Y + 70, 116, 70); txt('W', X + 128, Y + 106, 56, '#18183a', 'Georgia, serif');
      txt(slotOf('socials').sign || '', X + 128, Y + 172, 26, '#7af0ff', 'Arial, sans-serif'); c.fillStyle = '#ffd84a'; c.fillRect(X + 80, Y + 190, 96, 6);
      blots(c, r, 256, 256, 0, 0, 0, '0,0,0', 0, 0); c.fillStyle = 'rgba(80,60,40,0.18)'; for (let i = 0; i < 12; i++) c.fillRect(X + r() * 256, Y + r() * 256, 18 + r() * 30, 3); }
    // the sandwich board: chalk on slate, an arrow, a cup pictogram
    c.fillStyle = '#3c4a44'; c.fillRect(0, 800, 128, 160); c.strokeStyle = '#e8e8dc'; c.lineWidth = 3; c.strokeRect(8, 808, 112, 144); txt('OPEN', 64, 832, 22, '#f2ead0', 'Arial, sans-serif');
    c.beginPath(); c.moveTo(30, 880); c.lineTo(90, 880); c.moveTo(78, 868); c.lineTo(92, 880); c.lineTo(78, 892); c.stroke(); for (let k = 0; k < 3; k++) c.fillRect(24, 906 + k * 12, 50 + r() * 30, 3);
    // the guide shop's fascia: dark green, cream, a W, an open-book pictogram, the slot's sign word
    c.fillStyle = '#1e4a3c'; c.fillRect(512, 672, 512, 96); c.strokeStyle = '#e8d8a8'; c.lineWidth = 4; c.strokeRect(520, 680, 496, 80);
    txt('W', 580, 720, 54, '#e8d8a8', 'Georgia, serif'); txt((slotOf('guides').sign || '') + ' · GUIDES', 800, 722, 40, '#f2e4b8', 'Arial Narrow, Arial, sans-serif');
    c.beginPath(); c.moveTo(640, 700); c.lineTo(672, 708); c.lineTo(704, 700); c.lineTo(704, 742); c.lineTo(672, 750); c.lineTo(640, 742); c.closePath(); c.stroke();
    // shelves seen through a door: warm light, wooden shelves, rows of goods
    { const X = 512, Y = 768; const g = lg(c, X, Y, X, Y + 256, [[0, '#ffd8a0'], [1, '#c87a40']]); c.fillStyle = g || '#e8a870'; c.fillRect(X, Y, 256, 256);
      for (let s = 0; s < 5; s++) { const y = Y + 30 + s * 48; c.fillStyle = '#6a3e22'; c.fillRect(X, y + 34, 256, 8); for (let x = X + 4; x < X + 252;) { const bw = 6 + r() * 14, bh = 16 + r() * 18; c.fillStyle = ['#c83c30', '#3a6ac8', '#e8b840', '#4aa060', '#a050c0', '#f0f0e0', '#e86a30'][r() * 7 | 0]; c.fillRect(x, y + 34 - bh, bw, bh); x += bw + 2; } } }
    // a red lantern: paper ribs, a dark band top and foot, a glyph
    c.fillStyle = '#e83a2a'; c.fillRect(768, 768, 64, 128); c.fillStyle = 'rgba(80,10,10,0.35)'; for (let y = 772; y < 896; y += 9) c.fillRect(768, y, 64, 2); c.fillStyle = '#2a1a1a'; c.fillRect(768, 768, 64, 10); c.fillRect(768, 886, 64, 10); txt('8', 800, 832, 40, '#2a0a0a');
    // an AC unit's face: a fan grille
    c.fillStyle = '#d8d6cc'; c.fillRect(832, 768, 64, 64); c.strokeStyle = '#6a6a66'; c.lineWidth = 2; for (let k = 4; k < 28; k += 5) { c.beginPath(); c.arc(864, 800, k, 0, Math.PI * 2); c.stroke(); }
    // a second menu: dark, lit prices in yellow, a bowl pictogram
    c.fillStyle = '#2a2430'; c.fillRect(896, 768, 128, 128); c.strokeStyle = '#ffd860'; c.lineWidth = 3; c.beginPath(); c.arc(960, 800, 22, 0, Math.PI); c.stroke(); c.fillStyle = '#ffd860'; for (let k = 0; k < 4; k++) { c.fillRect(906, 834 + k * 14, 50, 4); txt(`${5 + k}${k}0`, 1000, 836 + k * 14, 12, '#ffd860', 'Arial, sans-serif'); }
    // the izakaya's fascia: plank brown, cream lettering, two lantern pictograms
    c.fillStyle = '#5a3420'; c.fillRect(0, 960, 512, 64); txt('QOVI · 88', 256, 992, 40, '#f6e6c0', 'Arial Narrow, Arial, sans-serif'); c.fillStyle = '#e83a2a'; c.fillRect(20, 972, 20, 40); c.fillRect(472, 972, 20, 40);
  });
  const uvOf = (n, flipX = false) => { const [x, y, w, h] = REG[n]; return [flipX ? (x + w) / A : x / A, 1 - (y + h) / A, flipX ? x / A : (x + w) / A, 1 - y / A]; };
  const plane = (w, h, n, matl, { flipX = false } = {}) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, [u0, v0, u1, v1] = uvOf(n, flipX);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0); return new THREE.Mesh(g, matl); };
  const signMat = (power, rough = 0.5) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: atlas, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: power, roughness: rough }); return m; };
  const printM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: atlas, roughness: 0.8 });   // printed, not lit: menus, flyers, cloth

  // ======== materials
  const M = {
    iron: kit.mat(ctx, { color: 0x5a5c66, rough: 0.5, metal: 0.5 }),
    rust: kit.mat(ctx, { color: 0x8a5a3c, rough: 0.8, metal: 0.2 }),
    frame: kit.mat(ctx, { color: 0x6a6670, rough: 0.6, metal: 0.3 }),
    wood: kit.mat(ctx, { color: 0x9a6a44, rough: 0.75 }),
    darkwood: kit.mat(ctx, { color: 0x6a4630, rough: 0.7 }),
    ac: kit.mat(ctx, { color: 0xc8c4b8, rough: 0.6 }),
    cable: kit.mat(ctx, { color: 0x605a64, rough: 0.6 }),
    pot: kit.mat(ctx, { color: 0xa85a3a, rough: 0.9 }),
    leaf: kit.mat(ctx, { color: 0x4a8a4a, rough: 0.8 }),
    kiosk: kit.mat(ctx, { color: 0x3a8a6a, rough: 0.55 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xcfe0ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }),
    curtain: kit.mat(ctx, { color: 0xa82434, rough: 0.85 }),
  };
  const WALLS = [0x9a8c84, 0x8a8a9c, 0xa48c74, 0x7c8c8a, 0xb09c8c, 0x8c7c90, 0x9a9488, 0x8a7a6c];
  const wallM = WALLS.map(conc);

  // ======== the lane: asphalt, a kerb strip of concrete each side, the drain and a manhole
  const ground = named(new THREE.Mesh(new THREE.PlaneGeometry(2 * LW + 0.4, 68, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, map: groundMap, roughnessMap: groundRough, roughness: 1, bumpMap: groundRough, bumpScale: 0.6, metalness: 0.05 })), 'ground');
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -22); { const P = ground.geometry.attributes.uv; for (let i = 0; i < P.count; i++) P.setXY(i, P.getX(i) * (2 * LW + 0.4) / 6, P.getY(i) * 68 / 6); } add(ground, { cast: false });
  const kerbM = tileM(0x9c968c); for (const s of [-1, 1]) uvm(box(0.35, 0.08, 54, kerbM, s * (LW - 0.17), 0.04, -17, { cast: false }), 1);
  { const drain = group('drain'); drain.position.set(0.3, 0.012, 0.6); drain.rotation.y = 1.3;   // a grate across the lane: iron bars over a dark slot
    box(0.6, 0.02, 1.4, kit.mat(ctx, { color: 0x60606a, rough: 0.6, metal: 0.4 }), 0, 0, 0, { to: drain, cast: false });
    for (let k = 0; k < 9; k++) box(0.62, 0.03, 0.05, M.iron, 0, 0.01, -0.64 + k * 0.16, { to: drain, cast: false });
    cyl(0.32, 0.32, 0.02, kit.mat(ctx, { color: 0x6a6670, rough: 0.5, metal: 0.4 }), 0.9, 0.01, -9.5, { to: root, cast: false, seg: 24 }); }

  // ======== the buildings: fronts at x = +-LW, each its own height, tint and setback; windows, AC units with rust
  // streaks, pipes, sills; the shopfront at the foot is each segment's own (below)
  const balRec = [], winRec = [], acRec = [], streakRec = [], pipeRec = [], sillRec = [];
  function bld(side, z0, z1, H, k, { set = 0, tile = null, winFrom = 4.2 } = {}) {
    const d = 7, face = side * (LW + set), x = face + side * d / 2, zc = (z0 + z1) / 2, len = z0 - z1;
    uvm(box(d, H, len, wallM[k % wallM.length], x, H / 2, zc), 4).name = 'block';
    if (tile) uvm(box(0.06, 3.2, len, tileM(tile), face + side * 0.02, 1.6, zc, { cast: false }), 1);
    box(0.3, 0.25, len + 0.05, wallM[(k + 3) % wallM.length], face - side * 0.08, H - 0.12, zc, { cast: false });   // the parapet's lip
    box(0.5, 0.12, len, M.frame, face - side * 0.22, 3.35, zc, { cast: false });   // a slab edge over the shops
    if (z0 < 0) { const LB = [[255, 236, 200], [255, 120, 150], [120, 220, 255], [255, 200, 90], [180, 255, 160]]; box(0.1, 0.32, len * R_(0.4, 0.75), glow(LB[(rand() * 5) | 0], R_(0.35, 0.6)), face - side * 0.06, 3.05, zc + R_(-0.5, 0.5), { cast: false }); }   // a lightbox strip along the fascia
    for (let y = winFrom; y < H - 1.4; y += 3.0) for (let z = z0 - 1.0; z > z1 + 0.6; z -= R_(1.9, 2.6)) {
      const lit = rand(), warm = rand() < 0.7;
      winRec.push({ x: face - side * 0.02, y, z, side, c: lit < 0.42 ? (warm ? [255, R_(170, 210), R_(100, 140)] : [170, 205, 255]) : lit < 0.55 ? [120, 90, 160] : [70, 66, 92], k: lit < 0.42 ? R_(0.35, 0.6) : 0.5 });
      sillRec.push([face - side * 0.06, y - 0.72, z]);
      if (y > 6 && y < H - 3 && rand() < 0.22) balRec.push([face, y - 0.75, z, side]);
      if (rand() < 0.38) { const ay = y - R_(0.2, 0.9), az = z + R_(-0.9, 0.9); acRec.push([face - side * 0.2, ay, az]); streakRec.push([face - side * 0.012, ay - 0.95, az + R_(-0.2, 0.2), side]); }
    }
    for (let i = 0; i < (rand() < 0.6 ? 2 : 1); i++) pipeRec.push([face - side * 0.08, H / 2, z0 - 0.25 - rand() * (len - 0.5), H]);
  }
  // left side (the guide shop's block, the pole's narrow tower, slot-1, the izakaya, then lower blocks to the end)
  const zOf = id => -(slotOf(id).depth || 0) * DEPTH_K;
  const GZ = zOf('guides'), NZ = zOf('news'), SZ = zOf('socials'), S1 = zOf('slot-1'), S2 = zOf('slot-2');
  bld(-1, 9, GZ + 2.9, 19, 0, { set: 0.1 }); bld(-1, GZ + 2.9, GZ - 2.6, 15, 1, { tile: 0x8cb4ac }); bld(-1, GZ - 2.6, S1 + 2.0, 22, 2, { set: 0.15 });
  bld(-1, S1 + 2.0, S1 - 2.0, 12, 3); bld(-1, S1 - 2.0, -22, 17, 4, { set: 0.1, tile: 0xd8c8a8 }); bld(-1, -22, -29, 10, 5); bld(-1, -29, -36, 14, 6, { set: -0.1 }); bld(-1, -36, END, 9, 7);
  // right side (the vending machine's corner, the low wall with the cat, the kiosk's block, the poster wall, slot-2, ...)
  const WALLZ = NZ + 1.9;
  bld(1, 9, WALLZ + 0.45, 17, 3); bld(1, WALLZ + 0.45, WALLZ - 0.45, 8, 6, { set: 2.2, winFrom: 3.8 }); bld(1, WALLZ - 0.45, SZ + 2.2, 13, 5, { tile: 0xa8b8c8 });
  bld(1, SZ + 2.2, SZ - 2.2, 20, 0, { set: 0.1 }); bld(1, SZ - 2.2, S2 + 2.0, 11, 7); bld(1, S2 + 2.0, S2 - 2.0, 15, 2, { set: -0.1 }); bld(1, S2 - 2.0, -26, 21, 4); bld(1, -26, -34, 12, 1); bld(1, -34, END, 16, 6);
  // the low wall in the gap: cinder blocks, a coping, the cat on top
  { const wallBlk = conc(0xa8a098); uvm(box(0.3, 2.0, 0.9, wallBlk, LW + 0.15, 1.0, WALLZ), 1); box(0.36, 0.08, 0.96, M.frame, LW + 0.15, 2.04, WALLZ, { cast: false }); }
  // windows (glass lit from inside: warm, cool, curtained violet or dark), sills, AC units, rust streaks, pipes: instanced
  { const wg = new THREE.PlaneGeometry(1.0, 1.35), wm = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), W_ = named(new THREE.InstancedMesh(wg, wm, winRec.length), 'windows'), q = new THREE.Object3D();
    winRec.forEach((w, i) => { q.position.set(w.x, w.y, w.z); q.rotation.set(0, -w.side * Math.PI / 2, 0); q.scale.set(1, 1, 1); q.updateMatrix(); W_.setMatrixAt(i, q.matrix); W_.setColorAt(i, lin(w.c, w.k)); });
    add(W_, { cast: false, receive: false });
    const sill = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.07, 1.15), M.frame, sillRec.length); sillRec.forEach((p, i) => { q.position.set(...p); q.rotation.set(0, 0, 0); q.updateMatrix(); sill.setMatrixAt(i, q.matrix); }); add(sill, { cast: false });
    const acG = new THREE.BoxGeometry(0.32, 0.55, 0.78), acs = named(new THREE.InstancedMesh(acG, M.ac, acRec.length), 'ac-units'); acRec.forEach((p, i) => { q.position.set(...p); q.updateMatrix(); acs.setMatrixAt(i, q.matrix); }); add(acs);
    const stM = new THREE.MeshBasicMaterial({ color: lin([70, 40, 26]), transparent: true, opacity: 0.55, depthWrite: false }), st = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 1.5), stM, streakRec.length);
    streakRec.forEach(([x, y, z, s], i) => { q.position.set(x, y, z); q.rotation.set(0, -s * Math.PI / 2, 0); q.updateMatrix(); st.setMatrixAt(i, q.matrix); }); add(st, { cast: false, receive: false });
    const pp = named(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 8), M.rust, pipeRec.length), 'pipes'); pipeRec.forEach(([x, y, z, h], i) => { q.position.set(x, y, z); q.rotation.set(0, 0, 0); q.scale.set(1, h, 1); q.updateMatrix(); pp.setMatrixAt(i, q.matrix); }); add(pp); }
  { const n = balRec.length, q = new THREE.Object3D(), slab = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.08, 1.9), M.frame, n), rail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.05, 1.9), M.iron, n * 2), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.95, 0.025), M.iron, n * 8);
    const cloth = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32, 0.5), kit.mat(ctx, { color: 0xffffff, rough: 0.9, side: 'double' }), n * 3), CL = [[230, 226, 214], [120, 150, 200], [210, 90, 80], [240, 200, 120], [150, 190, 150]];
    let bi = 0, ci = 0; balRec.forEach(([face, y, z, side], i) => { const x = face - side * 0.43;
      q.rotation.set(0, 0, 0); q.scale.set(1, 1, 1); q.position.set(x, y, z); q.updateMatrix(); slab.setMatrixAt(i, q.matrix);
      q.position.set(face - side * 0.84, y + 0.95, z); q.updateMatrix(); rail.setMatrixAt(2 * i, q.matrix); q.position.set(face - side * 0.84, y + 0.5, z); q.updateMatrix(); rail.setMatrixAt(2 * i + 1, q.matrix);
      for (let k = 0; k < 8; k++) { q.position.set(face - side * 0.84, y + 0.5, z - 0.9 + k * 0.257); q.updateMatrix(); bars.setMatrixAt(bi++, q.matrix); }
      for (let k = 0; k < 3; k++) { const on = rand() < 0.6; q.position.set(face - side * 0.6, y + 1.35, z - 0.6 + k * 0.6); q.rotation.set(0, Math.PI / 2, 0); q.scale.setScalar(on ? 1 : 0); q.updateMatrix(); cloth.setMatrixAt(ci, q.matrix); cloth.setColorAt(ci++, lin(CL[(i + k) % 5])); } });
    named(slab, 'balconies'); for (const m of [slab, rail, bars, cloth]) add(m, { cast: m !== bars }); named(cloth, 'laundry'); }
  const acFaces = []; { const fm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: atlas, roughness: 0.7 }); acRec.forEach(([x, y, z]) => { if (z < -30) return; const f = plane(0.5, 0.5, 'acface', fm); f.position.set(x, y, z + 0.395); add(f, { cast: false }); acFaces.push(f); }); }

  // ======== blade signs: stacked vertical signs sticking out over the lane on both sides, different sizes and colours,
  // each face from the atlas; four flicker groups (noise), a few drop-outs; their colour pooled on the wet lane
  const SIGN_K = [1.05, 0.95, 1.1, 0.9], signMats = SIGN_K.map(p => signMat(p)), bladeRec = [];
  const signBody = kit.mat(ctx, { color: 0x6a6670, rough: 0.6, metal: 0.3 });
  const blades = group('blade-signs');
  const blade = (side, z, y, w, h, strip, gk) => {
    const g = new THREE.Group(), x = side * (LW - 0.12 - w / 2); g.position.set(x, y, z); blades.add(g);
    box(w + 0.08, h + 0.1, 0.16, signBody, 0, 0, 0, { to: g });
    const f = plane(w, h, `blade${strip}`, signMats[gk]); f.position.z = 0.085; add(f, { to: g, cast: false });
    const b = plane(w, h, `blade${(strip + 7) % 16}`, signMats[(gk + 1) % 4]); b.rotation.y = Math.PI; b.position.z = -0.085; add(b, { to: g, cast: false });
    box(0.05, 0.05, 0.05, M.iron, side * (w / 2 + 0.06), h / 2 - 0.1, 0, { to: g, cast: false }); box(0.05, 0.05, 0.05, M.iron, side * (w / 2 + 0.06), -h / 2 + 0.1, 0, { to: g, cast: false });
    bladeRec.push({ x, y, z, w, h, strip, gk }); return g; };
  { let s = 0; for (const [side, zs] of [[-1, [-1.2, GZ - 3.4, -11.6, -14.8, -18.6, -23.5, -27.4, -31.5, -38]], [1, [-0.4, NZ - 2.3, SZ - 2.7, -14.4, S2 - 2.4, -22.4, -25.2, -30.0, -35.5, -40.5]]]) for (const z of zs) {
      let y = R_(3.9, 4.6); const n = z > -12 ? 2 : (rand() < 0.5 ? 2 : 1);
      for (let k = 0; k < n; k++) { const h = R_(1.6, 3.6) * (z > -6 ? 0.85 : 1), w = R_(0.46, 0.78); blade(side, z + R_(-0.3, 0.3), y + h / 2, w, h, s++ % 16, (s * 7 + k) % 4); y += h + R_(0.3, 1.4); } } }

  // ======== reflections on the wet lane: an additive streak under each bright thing (signs, lanterns, the shop window)
  const streakTex = kit.tex(ctx, 32, 128, (c, w, h) => { for (let y = 0; y < h; y++) { const a = Math.pow(1 - y / h, 1.5) * (0.7 + 0.3 * Math.sin(y * 0.9)); for (let x = 0; x < w; x++) { const e = 1 - Math.pow(Math.abs(x / (w - 1) - 0.5) * 2, 1.6); c.fillStyle = `rgba(255,255,255,${(a * e).toFixed(3)})`; c.fillRect(x, y, 1, 1); } } });
  const reflMats = [], refl = (x, z, len, wdt, col, k, gk = -1) => { const m = new THREE.MeshBasicMaterial({ map: streakTex, color: lin(col, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(wdt, len), m); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.008, z + len / 2); add(p, { cast: false, receive: false }); if (gk >= 0) reflMats.push({ m, gk, k, col }); return p; };
  for (const b of bladeRec) if (b.z > -34 && b.y < 9) refl(b.x * 0.75, b.z, Math.min(7, b.y * 0.9), b.w * 0.7, BCOL[b.strip][0] === '#ffffff' || BCOL[b.strip][0] === '#f4f4f0' ? [255, 230, 210] : hexRgb(BCOL[b.strip][0]), b.z > -12 ? 0.8 : 0.45, b.gk);

  // ======== the guide shop (STREET.slots guides, left): a lit window full of books, the red curtain at the back, FREE
  // in neon in the window, the door with its cloth half-curtain (noren), the fascia, a sandwich board and potted plants
  const shop = group('guide-shop'), SX = -LW;
  const interiorM = kit.mat(ctx, { color: 0xd8b088, rough: 0.9, emissive: [255, 170, 100], power: 0.7 });
  box(2.2, 3.0, 0.1, interiorM, SX - 2.2, 1.6, GZ + 0.2, { to: shop, cast: false }).rotation.y = Math.PI / 2;   // the back wall, warm
  box(2.2, 0.1, 3.2, interiorM, SX - 1.1, 0.05, GZ + 0.5, { to: shop, cast: false });   // its floor
  named(box(0.08, 2.4, 1.1, M.curtain, SX - 2.1, 1.5, GZ - 0.6, { to: shop }), 'shop-curtain');   // the red curtain to the back room
  { const n = 96, books = named(new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.045), kit.mat(ctx, { color: 0xffffff, rough: 0.7 }), n), 'shop-books'), q = new THREE.Object3D(), r = ctx.rand(9);
    const BK = [[214, 84, 64], [64, 132, 214], [232, 182, 64], [120, 190, 120], [190, 96, 200], [240, 140, 90], [240, 236, 220]];
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 24), h = 0.2 + r() * 0.1; q.position.set(SX - 2.0 + (i % 2) * 0.02, 0.62 + row * 0.5 + h / 2, GZ + 1.7 - (i % 24) * 0.075); q.rotation.set(0, 0, (r() - 0.5) * 0.15); q.scale.set(1, h, 1); q.updateMatrix(); books.setMatrixAt(i, q.matrix); books.setColorAt(i, lin(BK[Math.floor(r() * 7)])); }
    add(books, { to: shop, cast: false }); for (let row = 0; row < 4; row++) box(0.3, 0.03, 1.9, M.wood, SX - 1.98, 0.6 + row * 0.5, GZ + 0.8, { to: shop, cast: false }); }
  box(0.6, 0.85, 1.2, M.wood, SX - 0.9, 0.43, GZ + 1.0, { to: shop });   // a table of books in the window
  for (let i = 0; i < 6; i++) box(0.22, 0.05, 0.3, kit.mat(ctx, { color: [0xd8543c, 0x4080d8, 0xe8b440, 0x80c080, 0xc060c8, 0xf08c5a][i], rough: 0.7 }), SX - 0.95 + (i % 2) * 0.25, 0.88 + Math.floor(i / 2) * 0.05, GZ + 0.6 + (i % 3) * 0.35, { to: shop, cast: false });
  named(box(0.04, 2.3, 2.3, M.glass, SX + 0.02, 1.55, GZ + 1.0, { to: shop, cast: false, receive: false }), 'shop-window');
  for (const z of [GZ + 2.2, GZ - 0.2]) box(0.14, 2.6, 0.1, M.darkwood, SX + 0.05, 1.3, z, { to: shop });
  box(0.16, 0.12, 2.5, M.darkwood, SX + 0.05, 2.7, GZ + 1.0, { to: shop }); box(0.3, 0.4, 2.5, M.darkwood, SX + 0.1, 0.2, GZ + 1.0, { to: shop });   // header, stall riser
  const free = kit.neonText(ctx, slotOf('guides').sign || 'FREE', { color: [255, 70, 140], height: 0.34, board: false, buzz: 0.03 }); free.group.position.set(SX + 0.07, 2.25, GZ + 1.0); free.group.rotation.y = 0.75; free.group.remove(free.light); shop.add(free.group); ups.push((dt, t) => free.update(dt, t));
  // the door: dark frame, a lit opening, the noren in five strips swaying in the draught
  box(0.06, 2.3, 1.0, glow([255, 196, 130], 0.55), SX - 0.25, 1.15, GZ - 1.2, { to: shop, cast: false });
  for (const dz of [-0.55, 0.55]) box(0.18, 2.6, 0.1, M.darkwood, SX + 0.05, 1.3, GZ - 1.2 + dz, { to: shop });
  const norenM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: atlas, roughness: 0.95, side: THREE.DoubleSide }); kit.sway(ctx, norenM, { amp: 0.06, speed: 1.4, wave: 3, hang: 'top', dir: [1, 0, 0], across: 2, seed: 4 });
  const noren = group('noren', shop); for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.8, 1, 4), norenM), uv = p.geometry.attributes.uv, [u0, v0, u1, v1] = uvOf('noren');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * (k + uv.getX(i)) / 4, v0 + (v1 - v0) * uv.getY(i)); p.rotation.y = Math.PI / 2; p.position.set(SX + 0.08, 2.15, GZ - 1.2 + 0.39 - k * 0.26); add(p, { to: noren, cast: false }); }
  { const f = plane(3.0, 0.56, 'fascia', signMat(0.45)); f.rotation.y = Math.PI / 2; f.position.set(SX + 0.13, 3.0, GZ + 0.3); add(f, { to: shop, cast: false }); box(0.1, 0.6, 3.1, M.darkwood, SX + 0.06, 3.0, GZ + 0.3, { to: shop }); }
  { const sb = group('sandwich-board'); sb.position.set(SX + 0.75, 0, GZ - 2.35); sb.rotation.y = 0.5;   // an A-frame: chalk on slate both sides
    for (const s of [1, -1]) { const p = plane(0.5, 0.72, 'board', printM); p.position.set(0, 0.45, s * 0.14); p.rotation.set(s * 0.18, s < 0 ? Math.PI : 0, 0); add(p, { to: sb }); box(0.56, 0.8, 0.02, M.wood, 0, 0.45, s * 0.13, { to: sb }).rotation.x = s * 0.18; } }
  { const plants = group('plants'); for (const [dz, s] of [[2.55, 1.0], [2.95, 0.75], [-2.1, 0.9], [-0.15, 0.6]]) { const g = new THREE.Group(); g.position.set(SX + 0.4, 0, GZ + dz); plants.add(g);   // pots by the shop
      cyl(0.18 * s, 0.13 * s, 0.34 * s, M.pot, 0, 0.17 * s, 0, { to: g });
      for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 * s, 0), M.leaf); l.position.set(R_(-0.14, 0.14) * s, (0.4 + R_(0, 0.4)) * s, R_(-0.14, 0.14) * s); l.scale.y = 1.4; add(l, { to: g }); } } }
  { const nf = group('near-front'), z = -1.2;   // the near left: a tiny eatery's lit hatch, its own noren, a menu, a stool
    box(0.06, 1.3, 1.6, glow([255, 186, 120], 0.5), -LW - 0.2, 1.55, z, { to: nf, cast: false }); box(0.5, 0.08, 1.8, M.darkwood, -LW + 0.18, 0.9, z, { to: nf });
    box(0.2, 0.12, 1.9, M.darkwood, -LW + 0.05, 2.25, z, { to: nf }); for (const dz of [-0.85, 0.85]) box(0.14, 2.3, 0.12, M.darkwood, -LW + 0.05, 1.15, z + dz, { to: nf });
    const nm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: atlas, roughness: 0.95, side: THREE.DoubleSide }); kit.sway(ctx, nm, { amp: 0.05, speed: 1.1, wave: 3, hang: 'top', dir: [1, 0, 0], across: 2, seed: 6 });
    for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5, 1, 4), nm), uv = p.geometry.attributes.uv, [u0, v0, u1, v1] = uvOf('noren'); for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * (k + uv.getX(i)) / 3, v0 + (v1 - v0) * uv.getY(i)); p.rotation.y = Math.PI / 2; p.position.set(-LW + 0.1, 1.95, z + 0.52 - k * 0.52); add(p, { to: nf, cast: false }); }
    const m = plane(0.42, 0.42, 'menu', printM); m.rotation.y = Math.PI / 2; m.position.set(-LW + 0.03, 1.5, z - 1.25); add(m, { to: nf, cast: false });
    cyl(0.16, 0.16, 0.05, M.curtain, -LW + 0.7, 0.62, z + 0.3, { to: nf }); cyl(0.03, 0.04, 0.6, M.iron, -LW + 0.7, 0.3, z + 0.3, { to: nf, seg: 6 }); }
  const guidesHit = new THREE.Group(); hitBox(guidesHit, 0.8, 2.8, 3.6, SX + 0.3, 1.4, GZ + 0.4); shop.add(guidesHit);
  thing({ id: 'guides', kind: 'door', mesh: guidesHit, label: TOWER.floors[0].chip || 'guides', at: [SX + 0.35, 2.75, GZ - 1.2], flash: [255, 190, 120], light: 'shop' });
  light('shop', true, () => {});

  // ======== the kiosk (STREET.slots news, right): a narrow newsstand against the wall: racks of magazines, the one big
  // glowing magazine (the newsletter), papers on the counter, a bulb under its roof
  const kiosk = group('kiosk'); kiosk.position.set(LW - 0.55, 0, NZ); kiosk.rotation.y = -Math.PI / 2 + 0.35;
  box(1.6, 0.95, 0.9, M.kiosk, 0, 0.47, 0, { to: kiosk }); box(0.08, 1.15, 0.9, M.kiosk, -0.78, 1.52, 0, { to: kiosk }); box(0.08, 1.15, 0.9, M.kiosk, 0.78, 1.52, 0, { to: kiosk });
  uvm(box(1.6, 1.15, 0.05, corr(0x7aa89a), 0, 1.52, -0.42, { to: kiosk }), 1); box(1.9, 0.1, 1.25, M.frame, 0, 2.14, 0.12, { to: kiosk });
  box(1.7, 0.05, 0.36, M.wood, 0, 0.98, 0.5, { to: kiosk }); box(1.4, 0.04, 0.6, glow([255, 226, 180], 0.7), 0, 2.07, 0.0, { to: kiosk, cast: false });
  { const COV = [[255, 120, 90], [120, 200, 255], [255, 210, 110], [190, 140, 255], [120, 230, 170], [255, 160, 120], [240, 240, 230]]; const n = 18, mags = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.27, 0.015), kit.mat(ctx, { color: 0xffffff, rough: 0.5 }), n), q = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 6), k = i % 6; q.position.set(-0.62 + k * 0.24 + (row % 2) * 0.05, 1.22 + row * 0.33, -0.33 + row * 0.06); q.rotation.set(-0.25, 0, 0); q.updateMatrix(); mags.setMatrixAt(i, q.matrix); mags.setColorAt(i, lin(COV[(i * 3) % 7])); } add(mags, { to: kiosk, cast: false });
    for (let k = 0; k < 6; k++) box(0.42, 0.06 + rand() * 0.06, 0.28, kit.mat(ctx, { color: 0xe6e2d8, rough: 0.9 }), -0.55 + (k % 3) * 0.48, 1.03 + Math.floor(k / 3) * 0.08, 0.5, { to: kiosk, cast: false }); }
  const magM = signMat(0.9, 0.3); const magazine = named(plane(0.46, 0.6, 'mag', magM), 'magazine'); magazine.position.set(0.05, 1.62, 0.12); magazine.rotation.x = -0.15; add(magazine, { to: kiosk, cast: false });
  box(0.06, 0.4, 0.06, glow([255, 214, 150], 2.0), 0.5, 1.9, 0.3, { to: kiosk, cast: false });
  const newsHit = new THREE.Group(); hitBox(newsHit, 1.7, 2.2, 1.2, 0, 1.1, 0.1); kiosk.add(newsHit);
  thing({ id: 'news', kind: 'news', mesh: newsHit, label: 'newsletter', at: [LW - 0.35, 1.25, NZ + 0.7], flash: [255, 150, 200], light: 'magazine' });
  let magOn = 1; light('magazine', true, v => { magOn = v ? 1 : 0; }); light('news', true, () => {});

  // ======== the poster wall (STREET.slots socials, right): layers of pasted flyers, the big W poster with the handle,
  // a lamp over it; a phone booth's worth of stickers on the pipe beside it
  const posters = group('poster-wall'); posters.position.set(LW - 0.03, 1.5, -1.1);   // (on the near right wall over the crates: the data's depth would put it on the lane's vanishing line)
  { const p = plane(2.6, 2.4, 'flyers', signMat(0.22, 0.85)); p.rotation.y = -Math.PI / 2; p.position.set(0, 1.55, 0); add(p, { to: posters, cast: false });
    box(0.08, 0.06, 2.8, M.frame, -0.02, 2.82, 0, { to: posters }); box(0.4, 0.06, 0.06, M.iron, -0.2, 2.95, 0, { to: posters, cast: false }); box(0.12, 0.08, 0.4, glow([220, 240, 255], 1.6), -0.38, 2.9, 0, { to: posters, cast: false }); }
  const socialsHit = new THREE.Group(); hitBox(socialsHit, 0.5, 2.6, 2.8, -0.2, 1.5, 0); posters.add(socialsHit);
  thing({ id: 'socials', kind: 'link', mesh: socialsHit, label: 'socials', at: [LW - 0.2, 4.45, -1.0], flash: [120, 255, 255] });

  // ======== the empty fronts (STREET.slots, tenant null): slot-1 shuttered with a dim transom; slot-2's shutter half up
  // on warm light and shelves. Real fronts, unlabelled, waiting for a tenant.
  const emptyFront = (id, side, z, open) => { const g = group(id), face = side * LW; const sh = named(new THREE.Group(), open ? 'shutter' : `${id}-shutter`); g.add(sh);
    const shM = corr(open ? 0xa8b0b8 : 0x98a4a0), hgt = open ? 1.25 : 2.5;
    uvm(box(0.06, hgt, 3.0, shM, face + side * 0.02, 2.75 - hgt / 2, z, { to: sh }), 1);
    box(0.28, 0.3, 3.2, M.frame, face - side * 0.1, 2.9, z, { to: g });   // the shutter box
    for (const dz of [-1.55, 1.55]) box(0.1, 2.8, 0.1, M.iron, face - side * 0.02, 1.4, z + dz, { to: g });
    box(0.05, 0.25, 2.9, glow(open ? [255, 200, 140] : [255, 180, 120], open ? 0.5 : 0.25), face + side * 0.04, 3.2, z, { to: g, cast: false });   // the transom's light
    if (open) { const p = plane(2.9, 1.5, 'shelf', signMat(0.7, 0.9)); p.rotation.y = -side * Math.PI / 2; p.position.set(face + side * 1.2, 0.85, z); add(p, { to: g, cast: false });
      box(0.06, 1.6, 3.0, interiorM, face + side * 1.3, 0.8, z, { to: g, cast: false }); box(1.4, 0.06, 3.0, interiorM, face + side * 0.6, 0.02, z, { to: g, cast: false });
      for (const dz of [-1.4, 1.4]) box(1.3, 1.6, 0.06, interiorM, face + side * 0.65, 0.8, z + dz, { to: g, cast: false });
      refl(face - side * 0.6, z - 1.0, 2.2, 2.4, [255, 190, 120], 0.22); }
    return g; };
  emptyFront('slot-1', -1, S1, false); emptyFront('slot-2', 1, S2, true);

  // ======== the izakaya (left, past slot-1): an open front, a counter with four stools, the cook's warm light, red
  // lanterns swaying, a menu board, the noren, the fascia
  const iza = group('izakaya'), IZ = S1 - 4.6;
  box(0.06, 2.6, 3.4, glow([255, 168, 100], 0.42), -LW - 1.6, 1.3, IZ, { to: iza, cast: false });
  named(box(0.6, 1.05, 3.2, M.wood, -LW + 0.15, 0.52, IZ, { to: iza }), 'counter'); box(0.75, 0.06, 3.3, M.darkwood, -LW + 0.12, 1.08, IZ, { to: iza });
  const stools = group('stools', iza); for (let k = 0; k < 4; k++) { const z = IZ + 1.2 - k * 0.8; cyl(0.17, 0.17, 0.06, M.curtain, -LW + 0.75, 0.72, z, { to: stools }); cyl(0.03, 0.05, 0.7, M.iron, -LW + 0.75, 0.36, z, { to: stools, seg: 6 }); }
  { const f = plane(3.6, 0.45, 'izafascia', signMat(0.5)); f.rotation.y = Math.PI / 2; f.position.set(-LW + 0.12, 2.95, IZ); add(f, { to: iza, cast: false }); }
  { const m = plane(0.5, 0.5, 'menu2', signMat(0.6)); m.rotation.y = Math.PI / 2; m.position.set(-LW + 0.05, 1.75, IZ - 2.1); add(m, { to: iza, cast: false }); const m2 = plane(0.45, 0.45, 'menu', printM); m2.rotation.y = Math.PI / 2; m2.position.set(-LW + 0.05, 1.7, GZ - 3.5); add(m2, { cast: false }); }
  const lanternM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: atlas, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 1.2, roughness: 0.8 });
  const lanterns = group('lanterns'), lanternList = [];
  const lantern = (x, z, y, s) => { const g = new THREE.Group(); g.position.set(x, y, z); lanterns.add(g); const piv = new THREE.Group(); g.add(piv);
    const L = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.5 * s, 14, 1, true), lanternM), uv = L.geometry.attributes.uv, [u0, v0, u1, v1] = uvOf('lantern');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); L.position.y = -0.35 * s; add(L, { to: piv, cast: false });
    for (const yy of [-0.1, -0.6]) cyl(0.17 * s, 0.17 * s, 0.05, kit.mat(ctx, { color: 0x403030, rough: 0.6 }), 0, yy * s, 0, { to: piv, cast: false });
    cyl(0.008, 0.008, 0.2, M.iron, 0, 0.0, 0, { to: g, cast: false }); lanternList.push({ piv, seed: lanternList.length * 1.7 + 0.3 }); return g; };
  for (const z of [IZ + 1.4, IZ - 0.2, IZ - 1.6]) lantern(-LW + 0.55, z, 2.75, 1);
  lantern(LW - 0.5, S2 + 2.3, 3.0, 0.9); lantern(LW - 0.45, NZ - 3.0, 2.6, 0.8); lantern(-LW + 0.5, S1 + 0.6, 2.7, 0.9); lantern(LW - 0.5, -12.6, 2.9, 1.0); lantern(-LW + 0.5, -19.8, 3.0, 0.9); lantern(-LW + 0.5, -27.0, 3.1, 1.1); lantern(LW - 0.5, -31.5, 3.0, 1.0);
  // three big lanterns strung across the lane just ahead of you, swinging wide in the draught (the lane's one unmistakable
  // mover, orchestrator 12-08)
  { const n0 = lanternList.length; for (const x of [-LW * 0.55, 0, LW * 0.55]) lantern(x, -1.4, 3.7, 1.35); const bigM = lanternM.clone(); bigM.emissiveIntensity = 3.2; lanternList.slice(n0).forEach(l => { l.big = true; l.piv.traverse(o => { if (o.material === lanternM) o.material = bigM; }); });
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2 * LW, 6), M.iron); wire.rotation.z = Math.PI / 2; wire.position.set(0, 3.72, -1.4); add(wire, { cast: false }); }
  for (const l of lanternList) refl(l.piv.parent.position.x * 0.8, l.piv.parent.position.z, 3.2, 0.5, [255, 80, 50], 0.35);
  // an awning over the izakaya: corrugated plastic, sloped
  { const aw = box(1.3, 0.04, 3.8, corr(0xb8c0a0), -LW + 0.62, 3.3, IZ); aw.rotation.z = -0.22; }

  // ======== the vending machine (right, near): a white cabinet, its lit window of cans, the drop, a bin beside it
  const vend = group('vending'); vend.position.set(LW - 0.5, 0, 0.2); vend.rotation.y = -Math.PI / 2 + 0.3;
  box(0.95, 1.85, 0.72, kit.mat(ctx, { color: 0x4a6a9a, rough: 0.4 }), 0, 0.93, 0, { to: vend });
  const vendM = signMat(0.4, 0.25); const vf = plane(0.86, 1.72, 'vend', vendM); vf.position.set(0, 0.95, 0.365); add(vf, { to: vend, cast: false });
  box(1.0, 0.12, 0.78, M.frame, 0, 1.9, 0.02, { to: vend });
  cyl(0.2, 0.18, 0.6, kit.mat(ctx, { color: 0x3a7ac0, rough: 0.5 }), 0.75, 0.3, 0.1, { to: vend });   // the can bin
  refl(LW - 0.9, -0.3, 4.6, 1.6, [190, 220, 255], 0.55);

  // ======== crates, a bicycle, the cat
  { const cr = group('crates'), COLS = [0xd8b030, 0x3a70c0, 0xc83a30, 0x50a060], q = new THREE.Object3D(); const pos = [[0.0, 0.16, 0, 0], [0.0, 0.48, 0.02, 1], [0.48, 0.16, 0.05, 2], [0.0, 0.8, -0.02, 3], [0.48, 0.48, 0.0, 0]];
    for (const [dx, y, dz, k] of pos) { const g = new THREE.Group(); g.position.set(LW - 0.55 + dz, y, -1.45 + dx); g.rotation.y = R_(-0.1, 0.1); cr.add(g); const m = kit.mat(ctx, { color: COLS[k], rough: 0.6 });
      for (const s of [-1, 1]) { box(0.5, 0.3, 0.035, m, 0, 0, s * 0.18, { to: g }); box(0.035, 0.3, 0.36, m, s * 0.235, 0, 0, { to: g }); } box(0.5, 0.03, 0.36, m, 0, -0.14, 0, { to: g });
      for (let i = 0; i < 6; i++) cyl(0.03, 0.03, 0.22, kit.mat(ctx, { color: 0x6a9a5a, rough: 0.2 }), -0.18 + (i % 3) * 0.17, 0.0, -0.08 + Math.floor(i / 3) * 0.16, { to: g, seg: 6 }); }   // bottles
    for (let k = 0; k < 2; k++) { const w = box(0.55, 0.4, 0.45, M.wood, -LW + 0.4, 0.2 + k * 0.4, GZ - 3.2 + k * 0.05); w.rotation.y = k * 0.2; } }
  { const bike = group('bicycle'); bike.position.set(-LW + 0.35, 0, S1 + 2.6); bike.rotation.y = Math.PI / 2 + 0.08;
    const frameM = kit.mat(ctx, { color: 0x3c8ab0, rough: 0.4, metal: 0.4 }), tyre = new THREE.TorusGeometry(0.33, 0.03, 6, 22);
    for (const x of [-0.52, 0.52]) { const w = new THREE.Mesh(tyre, M.iron); w.position.set(x, 0.34, 0); add(w, { to: bike }); }
    const tube = (a, b) => { const A_ = new THREE.Vector3(...a), B_ = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, A_.distanceTo(B_), 6), frameM); m.position.copy(A_).add(B_).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B_.clone().sub(A_).normalize()); add(m, { to: bike }); };
    tube([-0.52, 0.34, 0], [-0.12, 0.34, 0]); tube([-0.12, 0.34, 0], [-0.2, 0.82, 0]); tube([-0.12, 0.34, 0], [0.38, 0.78, 0]); tube([-0.2, 0.82, 0], [0.38, 0.78, 0]); tube([0.38, 0.78, 0], [0.52, 0.34, 0]); tube([-0.52, 0.34, 0], [-0.2, 0.82, 0]); tube([0.38, 0.78, 0], [0.4, 0.98, 0]);
    box(0.22, 0.05, 0.1, M.iron, -0.2, 0.86, 0, { to: bike }); box(0.04, 0.04, 0.5, M.iron, 0.4, 0.99, 0, { to: bike }); box(0.3, 0.2, 0.28, kit.mat(ctx, { color: 0xb08a5a, rough: 0.9 }), 0.6, 0.9, 0, { to: bike }); }
  const cat = group('cat'); cat.position.set(LW + 0.15, 2.08, WALLZ - 0.05); cat.rotation.y = -0.4;
  const fur = kit.mat(ctx, { color: 0xd8b088, rough: 0.9 }), furD = kit.mat(ctx, { color: 0x5a4a44, rough: 0.9 });
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), fur); b.scale.set(1, 0.8, 1.6); b.position.y = 0.11; add(b, { to: cat });
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.42, 6), furD); tl.position.set(0.0, 0.03, 0.3); tl.rotation.set(1.45, 0, 0); add(tl, { to: cat });
    for (const s of [-1, 1]) { const pw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), fur); pw.position.set(s * 0.06, 0.02, -0.2); add(pw, { to: cat }); } }
  const catHead = new THREE.Group(); catHead.position.set(0, 0.25, -0.2); cat.add(catHead);
  { const h = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), fur); add(h, { to: catHead }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 4), furD); e.position.set(s * 0.05, 0.08, 0); add(e, { to: catHead }); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), glow([200, 255, 120], 1.5)); eye.position.set(s * 0.032, 0.01, -0.078); add(eye, { to: catHead, cast: false }); } }

  // ======== overhead: the pole with its transformer, the cables tangled across the sky, the festoons, the lamp
  const pole = group('pole'), PX = -LW + 0.35, PZ = GZ - 3.6;
  cyl(0.13, 0.17, 11, kit.mat(ctx, { color: 0x9a9890, rough: 0.8 }), PX, 5.5, PZ, { to: pole });
  for (const y of [9.2, 10.2]) box(1.8, 0.1, 0.12, M.iron, PX + 0.4, y, PZ, { to: pole });
  const trans = named(cyl(0.3, 0.3, 0.9, kit.mat(ctx, { color: 0x8a8e94, rough: 0.5, metal: 0.4 }), PX + 0.45, 7.9, PZ, { to: pole }), 'transformer'); cyl(0.32, 0.32, 0.06, M.iron, PX + 0.45, 8.38, PZ, { to: pole });
  for (let k = 0; k < 3; k++) cyl(0.05, 0.05, 0.16, kit.mat(ctx, { color: 0xd8d8cc, rough: 0.3 }), PX - 0.3 + k * 0.6, 10.33, PZ, { to: pole, cast: false });
  for (let k = 0; k < 7; k++) box(0.25, 0.04, 0.04, M.iron, PX + 0.1, 1.8 + k * 0.45, PZ, { to: pole, cast: false });   // the step bolts
  const P2 = [LW - 0.3, 0, -24.5]; cyl(0.12, 0.16, 10, kit.mat(ctx, { color: 0x9a9890, rough: 0.8 }), P2[0], 5, P2[2], { to: pole }); box(1.6, 0.1, 0.12, M.iron, P2[0] - 0.4, 9.3, P2[2], { to: pole });
  const cables = group('cables'), cableM = M.cable; kit.sway(ctx, cableM, { amp: 0.12, speed: 0.7, wave: 0.5, hang: 'none', dir: [0, 1, 0.3], across: 0, seed: 9 });
  const cable = (a, b, sag, r = 0.02) => { const A_ = new THREE.Vector3(...a), B_ = new THREE.Vector3(...b), pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, p = A_.clone().lerp(B_, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); }
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, r, 4), cableM), { to: cables, cast: true, receive: false }); };
  for (const [y, s] of [[9.2, 0.9], [10.2, 1.2], [9.2, 0.6], [10.2, 0.8]]) cable([PX + R_(-0.4, 1.2), y, PZ], [P2[0] - R_(0, 0.8), y + 0.1, P2[2]], s, 0.025);
  for (let k = 0; k < 7; k++) { const fromL = rand() < 0.5, z0 = PZ + R_(-0.3, 0.3); cable([PX + 0.3, R_(7.5, 10), z0], [LW - 0.05, R_(5, 12), z0 + R_(-6, 6)], R_(0.3, 1.2), 0.016); if (fromL) cable([-LW + 0.05, R_(5, 9), PZ + R_(3, 6)], [PX, R_(8, 10), PZ], 0.3, 0.014); }
  for (let k = 0; k < 6; k++) { const z = R_(-26, -40); cable([P2[0], R_(8, 9.5), P2[2]], [-LW + 0.05, R_(6, 12), z], R_(0.4, 1.0), 0.016); }
  for (let k = 0; k < 4; k++) cable([-LW + 0.05, R_(6, 13), R_(-2, 2)], [PX, R_(8, 10), PZ], R_(0.2, 0.6), 0.014);
  // festoons: two strings of warm bulbs across the lane
  const fest = group('festoon'), fb = [];
  for (const [z0, z1, y, n] of [[GZ - 6.4, GZ - 5.2, 4.6, 14], [-26.5, -27.5, 4.9, 12]]) { const A_ = new THREE.Vector3(-LW, y, z0), B_ = new THREE.Vector3(LW, y + 0.2, z1), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, p = A_.clone().lerp(B_, t); p.y -= 0.7 * 4 * t * (1 - t); pts.push(p); if (i > 0 && i < n) fb.push(p.clone().add(new THREE.Vector3(0, -0.1, 0))); }
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.012, 4), cableM), { to: fest, cast: false }); }
  const fBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), fb.length); { const q = new THREE.Object3D(); fb.forEach((p, i) => { q.position.copy(p); q.updateMatrix(); fBulbs.setMatrixAt(i, q.matrix); fBulbs.setColorAt(i, lin(i % 5 === 2 ? [255, 120, 160] : [255, 210, 140], 1.6)); }); } add(fBulbs, { to: fest, cast: false });
  // the lamp: a bracket on the left wall, a shade, a warm bulb; the key's shadow caster at the top tier; moths round it
  const LMP = [-LW + 0.55, 4.5, S1 + 1.5]; const lamp = group('lamp');
  box(0.6, 0.05, 0.05, M.iron, -LW + 0.28, LMP[1] + 0.2, LMP[2], { to: lamp }); cyl(0.04, 0.22, 0.18, M.frame, LMP[0], LMP[1] + 0.06, LMP[2], { to: lamp, seg: 14 }); cyl(0.07, 0.07, 0.1, glow([255, 220, 160], 3), LMP[0], LMP[1] - 0.04, LMP[2], { to: lamp, cast: false });
  const moths = kit.particles(ctx, { count: 26, box: { x: [LMP[0] - 0.45, LMP[0] + 0.45], y: [LMP[1] - 0.55, LMP[1] + 0.3], z: [LMP[2] - 0.45, LMP[2] + 0.45] }, drift: [0.1, 0.06, -0.12], wobble: 0.22, size: 0.025, color: [255, 236, 200], power: 1.1, twinkle: 0.7, seed: 15, name: 'moths' }); root.add(moths.points);
  // steam from a vent low on the kiosk's block
  const VZ = NZ - 1.9; box(0.12, 0.35, 0.5, M.iron, LW - 0.05, 0.55, VZ, { cast: false }); for (let k = 0; k < 5; k++) box(0.13, 0.025, 0.46, kit.mat(ctx, { color: 0x404048, rough: 0.6 }), LW - 0.06, 0.42 + k * 0.065, VZ, { cast: false });
  const steam = kit.particles(ctx, { count: 140, box: { x: [LW - 1.0, LW - 0.1], y: [0.5, 3.6], z: [VZ - 0.5, VZ + 0.5] }, drift: [-0.08, 0.55, 0.02], wobble: 0.18, size: 0.15, color: [225, 215, 235], power: 0.9, twinkle: 0.4, fade: 'top', seed: 16, name: 'steam' }); root.add(steam.points);

  // ======== the way out to the beach (12-09: the hub opens on the 2D dusk beach, and this lane is one step from it): a
  // small blue enamel street sign on an arm off the right wall, a white arrow pointing back the way you came
  const beachG = group('beach-sign'), BX = LW - 0.62, BY = 3.0, BZ = -1.7;
  box(0.62, 0.05, 0.05, M.iron, LW - 0.31, BY + 0.27, BZ, { to: beachG });
  box(0.86, 0.44, 0.04, kit.mat(ctx, { color: 0x2a5fb0, rough: 0.5, emissive: [70, 140, 255], power: 0.9 }), BX, BY, BZ, { to: beachG, cast: false });
  { const aM = kit.mat(ctx, { color: 0xffffff, rough: 0.5, emissive: [255, 255, 255], power: 1.4 });
    box(0.5, 0.06, 0.02, aM, BX + 0.06, BY, BZ + 0.03, { to: beachG, cast: false });
    for (const sgn of [1, -1]) box(0.2, 0.06, 0.02, aM, BX - 0.13, BY + sgn * 0.06, BZ + 0.03, { to: beachG, cast: false }).rotation.z = sgn * Math.PI / 4; }
  const beachHit = new THREE.Group(); hitBox(beachHit, 1.0, 0.7, 0.4, BX, BY, BZ); beachG.add(beachHit);
  thing({ id: 'beach', kind: 'link', mesh: beachHit, label: '‹ the beach', at: [BX, BY - 0.42, BZ + 0.1], flash: [255, 170, 120] });

  // ======== the exit sign (EXITS): road green on an arm over the lane near its end, from a pole on the right
  const exitG = group('exit-sign'), EZ = -21;
  cyl(0.11, 0.13, 7.4, M.iron, -LW + 0.35, 3.7, EZ, { to: exitG }); box(3.0, 0.1, 0.1, M.iron, -LW + 1.7, 7.1, EZ, { to: exitG });
  const exitM = signMat(0.42, 0.45); { const p = plane(3.0, 0.94, 'exit', exitM); p.position.set(-LW + 1.85, 6.45, EZ + 0.05); add(p, { to: exitG, cast: false }); box(3.06, 1.0, 0.06, M.frame, -LW + 1.85, 6.45, EZ - 0.01, { to: exitG }); }
  const exitHit = new THREE.Group(); hitBox(exitHit, 3.2, 1.4, 0.5, -LW + 1.85, 6.45, EZ); exitG.add(exitHit);
  thing({ id: ex.spot || ex.id, kind: 'link', mesh: exitHit, label: ex.name, at: [-LW + 1.85, 5.8, EZ + 0.4], flash: ex.colour });

  // ======== the far end: the cross street's lit shop row (a card), the viaduct over it, the train
  const farTex = kit.tex(ctx, 512, 256, (c, w, h) => { const r = ctx.rand(37); c.fillStyle = '#6a5a70'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w;) { const bw = 40 + r() * 60, bh = h * (0.45 + r() * 0.5); c.fillStyle = ['#7a6a80', '#8a7468', '#6a7088', '#80788a'][r() * 4 | 0]; c.fillRect(x, h - bh, bw, bh);
      for (let y = h - bh + 8; y < h - 70; y += 18) for (let q = x + 5; q < x + bw - 8; q += 12) { c.fillStyle = r() < 0.45 ? (r() < 0.7 ? '#ffc888' : '#b0d0ff') : '#3a3448'; c.fillRect(q, y, 7, 10); }
      c.fillStyle = ['#ffd890', '#ff9a70', '#ffe8c0', '#a0f0e0'][r() * 4 | 0]; c.fillRect(x + 4, h - 60, bw - 8, 52); c.fillStyle = 'rgba(60,40,40,0.5)'; for (let k = 0; k < 3; k++) c.fillRect(x + 8 + k * (bw / 3), h - 52, 3, 44);
      c.fillStyle = ['#ff3a5a', '#3ad0ff', '#ffd020', '#ff70c0', '#60ff90'][r() * 5 | 0]; c.fillRect(x + bw * 0.3, h - bh - 4 + 10, bw * 0.4, 14); x += bw + 2; } });
  { const ng = group('near-ground'), paint = kit.mat(ctx, { color: 0xd8d2c4, rough: 0.7, map: concMap });   // worn paint, a manhole, glossy puddles with a bright rim
    box(3.8, 0.006, 0.3, paint, 0, 0.004, 2.6, { to: ng, cast: false }); for (const [x, z, w_, d] of [[-0.9, 0.6, 0.18, 1.6], [-0.9, -0.5, 0.6, 0.18], [1.0, -3.5, 0.18, 1.4]]) box(w_, 0.006, d, paint, x, 0.004, z, { to: ng, cast: false });
    cyl(0.3, 0.3, 0.02, kit.mat(ctx, { color: 0x6a6670, rough: 0.7, metal: 0.3, map: tileMap }), 0.9, 0.01, 0.4, { to: ng, cast: false, seg: 28 });
    const pm = new THREE.MeshStandardMaterial({ color: 0x8a8698, roughness: 0.12, metalness: 0.95 }), rimM = glow([255, 200, 170], 0.18);
    for (const [x, z, sx, sz] of [[0.15, 2.0, 0.9, 0.45], [-0.6, -1.6, 0.7, 0.5], [1.2, -0.9, 0.5, 0.8], [-0.2, -5.0, 1.1, 0.5], [0.6, -8.5, 0.8, 0.6]]) {
      const pd = new THREE.Mesh(new THREE.CircleGeometry(1, 28), pm); pd.rotation.x = -Math.PI / 2; pd.scale.set(sx, sz, 1); pd.position.set(x, 0.006, z); add(pd, { to: ng, cast: false });
      const rim = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 28), rimM); rim.rotation.x = -Math.PI / 2; rim.scale.set(sx, sz, 1); rim.position.set(x, 0.007, z); add(rim, { to: ng, cast: false, receive: false }); } }
  const far = named(new THREE.Mesh(new THREE.PlaneGeometry(64, 16), new THREE.MeshBasicMaterial({ map: farTex, color: lin([255, 240, 230], 0.75), toneMapped: false })), 'far-street'); far.position.set(0, 8, -62); add(far, { cast: false, receive: false });
  box(64, 0.1, 18, kit.mat(ctx, { color: 0x6a6070, rough: 0.6, map: groundMap }), 0, -0.04, -53, { cast: false });
  refl(0, -60, 14, 22, [255, 190, 140], 0.25);
  refl(0.1, -46, 48, 2.4, [255, 170, 110], 0.6);   // the cross street's light down the wet lane, toward you
  { const nl = group('near-litter'), cm = kit.mat(ctx, { color: 0xe86a2a, rough: 0.6 });   // knee height, near: a cone, a bucket, crates on the left
    const cone = cyl(0.03, 0.17, 0.5, cm, -1.05, 0.27, 0.9, { to: nl, seg: 14 }); box(0.36, 0.04, 0.36, cm, -1.05, 0.02, 0.9, { to: nl }); cyl(0.105, 0.13, 0.08, kit.mat(ctx, { color: 0xe8e4dc, rough: 0.6 }), -1.05, 0.3, 0.9, { to: nl, seg: 14 });
    cyl(0.16, 0.13, 0.32, kit.mat(ctx, { color: 0x4a7ab0, rough: 0.5 }), -0.55, 0.16, 1.5, { to: nl, seg: 14 });
    for (let k = 0; k < 3; k++) { const w = box(0.5, 0.32, 0.4, kit.mat(ctx, { color: [0xd8b030, 0x3a70c0, 0xd8b030][k], rough: 0.6 }), -1.8, 0.16 + (k > 1 ? 0.32 : 0), -0.3 - (k % 2) * 0.5, { to: nl }); w.rotation.y = k * 0.15; } }
  const via = group('viaduct'); box(90, 1.2, 4, conc(0x8a8490), 0, 9.6, -54, { to: via }); for (const x of [-12, 12]) box(1.6, 9, 3, conc(0x8a8490), x, 4.5, -54, { to: via });
  box(90, 0.6, 0.1, M.iron, 0, 10.5, -52.1, { to: via, cast: false });
  const train = group('train'); train.position.set(-80, 11.4, -54);
  box(22, 2.6, 2.8, kit.mat(ctx, { color: 0xb8bcc4, rough: 0.4, metal: 0.3 }), 0, 0, 0, { to: train }); box(21, 0.8, 0.05, glow([255, 236, 200], 2.6), 0, 0.3, 1.42, { to: train, cast: false }); box(21, 0.18, 0.05, glow([80, 200, 120], 1.0), 0, -0.6, 1.42, { to: train, cast: false });
  cyl(0.18, 0.18, 0.1, glow([255, 250, 230], 4), 11.05, -0.4, 0.9, { to: train, cast: false }).rotation.z = Math.PI / 2;
  const trainAt = t => { const k = (((t % 14) + 14) % 14) / 8; train.visible = k < 1; train.position.x = -60 + 120 * Math.min(1, k); };
  trainAt(7.3 - 17);   // (in the still the train is crossing the gap)

  // ======== the city (shared) and the looming tower (a stand-in from TOWER.floors; the tower view is site-street's)
  const city = kit.city(ctx, { facing: 0, height: 0, sea: false, arc: 60, mid: { count: 16, near: 240, far: 420 }, far: [480, 620], club: { at: [0, TZ - 4], h: TH + 9, w: 18, d: 18 }, sunAz: 0.22, stars: 160, seed: 21 });
  root.add(city.group);
  // the club's searchlights, seen from the lane right under them, read as a solid white V: here they are fainter and three
  // times as long, so they read as beams of light sweeping the sky slot (the hero motion; kit frozen, so done here)
  city.searchlights && city.searchlights.traverse(o => { if (o.isMesh && o.material.blending === THREE.AdditiveBlending) { o.material.color.multiplyScalar(0.38); o.scale.set(1.6, 3, 1.6); } });
  city.sky.material.fragmentShader = city.sky.material.fragmentShader.replace('smoothstep(0.0, 0.09, h)', 'smoothstep(0.05, 0.55, h)').replace('smoothstep(0.07, 0.32, h)', 'smoothstep(0.62, 0.95, h)').replace('smoothstep(0.3, 0.9, h)', 'smoothstep(0.85, 1.0, h)');   // the orange and rose band rides up behind the tower (a street-level eye sees the sky from ~10 degrees up)
  { const ht = kit.tex(ctx, 16, 128, (c, w, h) => { const g = lg(c, 0, 0, 0, h, [[0, 'rgba(255,255,255,0)'], [0.6, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0.8)']]); if (g) { c.fillStyle = g; c.fillRect(0, 0, w, h); } });   // haze between the lane and the tower
    const hz = named(new THREE.Mesh(new THREE.PlaneGeometry(220, 90), new THREE.MeshBasicMaterial({ map: ht, color: lin([200, 120, 130], 0.5), transparent: true, depthWrite: false, toneMapped: false, fog: false })), 'haze'); hz.position.set(0, 45, -110); add(hz, { cast: false, receive: false }); }
  const towerTex = kit.tex(ctx, 256, 1024, (c, w, h) => { const r = ctx.rand(38), n = TOWER.floors.length, bh = h / n;
    c.fillStyle = '#2c2a3c'; c.fillRect(0, 0, w, h);
    TOWER.floors.forEach((f, i) => { const y0 = h - (i + 1) * bh, g = f.window.glow;
      if (f.kind === 'anchor' || f.kind === 'suite') { const k = f.kind === 'suite' ? 0.55 : 1; c.fillStyle = `rgb(${g.map(v => v * k | 0)})`; c.fillRect(6, y0 + 6, w - 12, bh - 12);
        c.fillStyle = 'rgba(30,24,40,0.55)'; for (let x = 6; x < w; x += f.kind === 'suite' ? 10 : 16) c.fillRect(x, y0 + 6, 2, bh - 12); c.fillRect(6, y0 + bh * 0.55, w - 12, 2);
        c.fillStyle = 'rgba(30,20,30,0.6)'; const cx = w / 2, cy = y0 + bh / 2;
        if (f.window.hero === 'shelves') for (let k2 = 0; k2 < 3; k2++) c.fillRect(30, y0 + 14 + k2 * 14, w - 60, 3);
        if (f.window.hero === 'vault' && c.beginPath) { c.strokeStyle = 'rgba(120,70,10,0.8)'; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, bh * 0.3, 0, Math.PI * 2); c.stroke(); }
        if (f.window.hero === 'helix') for (let x = 0; x < 60; x++) { c.fillRect(cx - 30 + x, cy + Math.sin(x * 0.3) * bh * 0.25, 3, 3); c.fillRect(cx - 30 + x, cy - Math.sin(x * 0.3) * bh * 0.25, 3, 3); }
        if (f.window.hero === 'screen') { c.fillStyle = 'rgba(255,240,200,0.9)'; c.fillRect(cx - 50, y0 + 12, 100, bh * 0.45); }
        if (f.window.hero === 'hoop' && c.beginPath) { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, bh * 0.28, 0, Math.PI * 2); c.stroke(); } }
      else for (let row = 0; row < 3; row++) for (let x = 8; x < w - 8; x += 12) { if (r() < 0.12) continue; const on = r() < 0.3, wm = r() < 0.8 ? [255, 190 + r() * 40 | 0, 120 + r() * 40 | 0] : g; c.fillStyle = on ? `rgba(${wm},${(0.45 + r() * 0.5).toFixed(2)})` : (r() < 0.5 ? '#26242f' : '#34303e'); c.fillRect(x + (r() * 2 | 0), y0 + 8 + row * (bh - 12) / 3, 7 + (r() * 3 | 0), (bh - 12) / 3 - 6); }
      c.fillStyle = '#4a4658'; c.fillRect(0, y0, w, 3); });
    for (let x = 0; x < w; x += 64) { c.fillStyle = '#3a3848'; c.fillRect(x, 0, 4, h); } });
  const towerM = new THREE.MeshStandardMaterial({ color: 0x8a84a8, roughness: 0.6, map: towerTex, emissive: 0xffffff, emissiveMap: towerTex, emissiveIntensity: 0.85 });
  const towerSide = new THREE.MeshStandardMaterial({ color: 0x8a84a8, roughness: 0.6, map: towerTex, emissive: 0xffffff, emissiveMap: towerTex, emissiveIntensity: 0.35 });
  const tower = group('tower'); tower.position.set(0, 0, TZ);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(TW, TH, 30), [towerSide, towerSide, towerSide, towerSide, towerM, towerSide]); tb.position.y = TH / 2; add(tb, { to: tower, cast: false, receive: false });
  for (const s of [-1, 1]) box(2.2, TH + 4, 31, kit.mat(ctx, { color: 0x6a6680, rough: 0.6 }), s * (TW / 2 + 0.6), (TH + 4) / 2, 0, { to: tower, cast: false, receive: false });   // the piers up its corners
  for (let i = 1; i < TOWER.floors.length; i++) box(TW + 1.4, 0.8, 31.4, kit.mat(ctx, { color: 0x6a6680, rough: 0.6 }), 0, i * LEVEL_H, 0, { to: tower, cast: false, receive: false });   // slab lines
  box(TW - 8, 6, 24, kit.mat(ctx, { color: 0x8a84a8, rough: 0.6 }), 0, TH + 3, 0, { to: tower, cast: false, receive: false });   // the crown's step
  const hoop = named(new THREE.Mesh(new THREE.TorusGeometry(9, 0.7, 10, 56), glow(TOWER.floors[TOWER.floors.length - 1].window.glow, 1.4)), 'tower-hoop'); hoop.position.set(0, TH + 14, 6); add(hoop, { to: tower, cast: false, receive: false });
  cyl(0.6, 0.6, 26, M.iron, 0, TH + 13, -4, { to: tower, cast: false, receive: false }); const tip = cyl(0.9, 0.9, 1.2, glow([255, 60, 50], 2.5), 0, TH + 26.5, -4, { to: tower, cast: false, receive: false });
  // windows that switch on and off over the evening: small lit patches on the between floors (instanced, own colours)
  const twinRec = []; TOWER.floors.forEach((f, i) => { if (f.kind !== 'between') return; for (let k = 0; k < 3; k++) twinRec.push({ x: R_(-TW / 2 + 3, TW / 2 - 3), y: i * LEVEL_H + R_(3, LEVEL_H - 3), c: f.window.glow, b: kit.blink({ seed: 40 + twinRec.length * 3, on: R_(4, 9), off: R_(3, 8), jitter: 0.6 }) }); });
  const twin = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 2.4), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), twinRec.length);
  { const q = new THREE.Object3D(); twinRec.forEach((w, i) => { q.position.set(w.x, w.y, 15.05); q.updateMatrix(); twin.setMatrixAt(i, q.matrix); twin.setColorAt(i, lin(w.c, w.b(7.3) ? 0.9 : 0.08)); }); }
  add(twin, { to: tower, cast: false, receive: false });
  const towerHit = new THREE.Group(); hitBox(towerHit, TW, TH, 4, 0, TH / 2, 16); tower.add(towerHit);
  thing({ id: 'tower', kind: 'way', go: 'up', to: { scene: 'street', spot: 'street' }, mesh: towerHit, label: 'the tower ›', at: [0, TH - 4, TZ + 17], flash: [255, 150, 220] });

  // ======== lights (8): the dusk sky from the gap (a shadow caster), the lamp's spot (the second, top tier), and six
  // small coloured sources where the emissive things would light their surroundings. Hemisphere fill is free.
  const hemi = new THREE.HemisphereLight(lin([150, 130, 200]), lin([70, 50, 50]), 0.22); root.add(hemi);
  const sky = new THREE.DirectionalLight(lin([150, 160, 240]), 2.2); sky.position.set(6, 40, -70); sky.target.position.set(0, 0, -14); root.add(sky, sky.target);
  if (kit.shadowCaster(ctx, sky)) { const c = sky.shadow.camera; c.left = -14; c.right = 14; c.top = 30; c.bottom = -30; c.near = 1; c.far = 140; c.updateProjectionMatrix(); sky.shadow.bias = -0.0005; sky.shadow.normalBias = 0.03; }
  const lampSpot = new THREE.SpotLight(lin([255, 200, 140]), 28, 14, 0.9, 0.6, 2); lampSpot.position.set(LMP[0], LMP[1] - 0.1, LMP[2]); lampSpot.target.position.set(0.6, 0, LMP[2] + 1.5); root.add(lampSpot, lampSpot.target);
  if (tier >= 2) kit.shadowCaster(ctx, lampSpot);
  const pt = (c, k, d, x, y, z) => { const l = new THREE.PointLight(lin(c), k, d, 2); l.position.set(x, y, z); root.add(l); return l; };
  const shopL = pt([255, 176, 110], 14, 9, SX - 0.6, 2.2, GZ + 0.6);
  const vendL = pt([170, 215, 255], 3.5, 6, LW - 1.3, 0.5, 0.9);   // (low: its light spills on the wet ground in front)
  const kioskL = pt([255, 190, 200], 5, 6, LW - 1.0, 2.0, NZ);
  const izaL = pt([255, 90, 60], 9, 10, -LW + 0.9, 2.6, IZ);
  const tealL = pt([80, 230, 220], 8, 11, LW - 0.8, 4.5, S2 - 2.4);
  const gapL = pt([255, 170, 110], 40, 26, 0, 5, -46);

  // ======== the spots: the fixed view (eye 1.55, pitched up ~12 degrees so the tower fills the sky slot), and the
  // crane up to the tower (the tower chip's way; the tower view proper is site-street's)
  const lookY = CAM[1] + 46 * Math.tan(12 * DEG);
  const spots = {
    street: { pos: CAM, look: [0.05, lookY, -44.5], yaw: [-2, 2], pitch: [-2, 2], fov: 56, portrait: { vfov: 80 } },
    up: { pos: [0.1, 16, -30], look: [0, TH * 0.6, TZ], yaw: [-2, 2], pitch: [-2, 2], fly: true, fov: 50, portrait: { vfov: 74 } },
  };
  const back = new THREE.Group(); hitBox(back, 6, 3, 2, 0, 1.5, -6); root.add(back);   // (from the crane, a way back down)
  thing({ id: 'street', kind: 'way', go: 'street', place: 'up', mesh: back, flash: [255, 210, 160] });   // (no chip: from the crane, back is the phone's back)

  const environment = kit.envMap(ctx, { sky: [80, 64, 140], horizon: [255, 150, 110], floor: [70, 60, 76], spots: [[0.5, 0.46, 0.06, [255, 200, 150]], [0.3, 0.42, 0.04, [255, 60, 120]], [0.7, 0.42, 0.04, [60, 230, 220]], [0.42, 0.4, 0.03, [255, 220, 80]], [0.6, 0.44, 0.03, [255, 90, 60]]] });

  // ======== motion: flicker (signs, lanterns, the magazine), lantern sway, the train, the tower's windows, taps (the
  // camera leaning toward a thing wakes what is near it: the shop's FREE chases, the vending machine brightens, the cat
  // looks up). Nothing synchronised: every source has its own seed.
  const fl = SIGN_K.map((_, i) => kit.flicker({ seed: 70 + i * 11, rate: 5 + i, depth: 0.4, drop: i === 2 ? 0.5 : 0.15, dropLen: 0.12, floor: 0.15 }));
  const lanFl = kit.flicker({ seed: 91, rate: 3, depth: 0.18 }), magFl = kit.flicker({ seed: 93, rate: 8, depth: 0.12, drop: 0.08 }), vendFl = kit.flicker({ seed: 97, rate: 14, depth: 0.08, drop: 0.04, floor: 0.4 });
  let poke = { vend: 0, cat: 0, free: 0 }, camNow = new THREE.Vector3(...CAM);
  const C0 = new THREE.Vector3(...CAM);
  ground.onBeforeRender = (r, s, camera) => { camNow.copy(camera.position); };   // (the scene has no tap hook: a lean toward a thing is how a tap shows here)
  const near = (p, d) => { const v = camNow.clone().sub(C0); if (v.length() < 0.12) return 0; const to = new THREE.Vector3(...p).sub(C0).normalize(); return v.normalize().dot(to) > d ? 1 : 0; };
  const tipBlink = kit.blink({ seed: 5, on: 0.6, off: 1.2 });
  let catYaw = 0, catPitch = 0, lastT = 0;
  const update = (dt, t) => {
    for (const u of ups) u(dt, t);
    if (reduced) return;
    city.update(dt, t); lastT = t;
    signMats.forEach((m, i) => { m.emissiveIntensity = SIGN_K[i] * fl[i](t); });
    for (const r of reflMats) r.m.color.copy(lin(r.col, r.k * fl[r.gk](t)));
    lanternM.emissiveIntensity = 1.2 * lanFl(t);
    for (const l of lanternList) { const k = l.big ? 2.6 : 1; l.piv.rotation.z = k * (0.16 * Math.sin(t * 1.3 + l.seed * 2.1) + 0.04 * Math.sin(t * 2.9 + l.seed)); l.piv.rotation.x = k * 0.06 * Math.sin(t * 1.1 + l.seed * 3.3); }
    magM.emissiveIntensity = (0.35 + 0.55 * magOn) * magFl(t) * (1 + 0.6 * poke.vend);
    // taps: which thing is the camera leaning toward?
    const toVend = near([LW - 0.5, 1, 0.2], 0.7) || near([LW - 0.6, 1.5, NZ], 0.9), toShop = near([SX, 1.5, GZ], 0.85);
    poke.vend = kit.ease(poke.vend, toVend ? 1 : 0, dt, toVend ? 8 : 1); poke.free = kit.ease(poke.free, toShop ? 1 : 0, dt, toShop ? 8 : 0.8); poke.cat = kit.ease(poke.cat, toVend || toShop ? 1 : 0, dt, 3);
    vendM.emissiveIntensity = 0.4 * vendFl(t) * (1 + 0.8 * poke.vend); vendL.intensity = 3.5 * (1 + poke.vend);
    if (poke.free > 0.05) free.group.children[0].material.color.multiplyScalar(0.4 + 0.6 * (Math.floor(t * 8) % 2) * poke.free + (1 - poke.free) * 0.6);   // the chase
    catYaw = kit.ease(catYaw, poke.cat * -0.7 + 0.25 * Math.sin(t * 0.37), dt, 3); catPitch = kit.ease(catPitch, poke.cat * 0.5, dt, 4); catHead.rotation.set(catPitch, catYaw, 0);
    trainAt(t - 17);
    { const q = twin.instanceColor; twinRec.forEach((w, i) => twin.setColorAt(i, lin(w.c, w.b(t) ? 0.9 : 0.08))); q.needsUpdate = true; }
    tip.material.color.copy(lin([255, 60, 50], 0.4 + 2.4 * tipBlink(t)));
    gapL.intensity = 40 * (1 + 0.25 * (train.visible ? Math.max(0, 1 - Math.abs(train.position.x) / 30) : 0));
  };
  // the frozen still's state (a still and reduced motion show this frame)
  if (!reduced) update(0.016, 7.3);

  return {
    root, spots, start: 'street', things, lights,
    camera: { near: 0.08, far: 1500 },
    background: lin([60, 44, 90]),
    fog: new THREE.Fog(lin([110, 80, 130]), 60, 800),
    environment, environmentIntensity: 0.7,
    grade: { exposure: 2.7, shadow: [40, 30, 70], high: [255, 200, 150] },
    freezeAt: 7.3,
    update,
    status: () => `signs ${bladeRec.length} · steam ${steam.live} · moths ${moths.live}${train.visible ? ' · train' : ''}`,
    dispose() { root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } }); environment.dispose(); city.dispose(); },
  };
}

function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
