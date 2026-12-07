// test_3d.mjs: the W world's 3D scenes held to their contract (ww/3d/SCENE-API.md). Each scene in ww/3d/scenes/ is
// built in node (no WebGL; a stand-in canvas) and checked: it builds, its spots and ways lead somewhere, its things are
// tappable meshes with known kinds, the page's ids are there, it keeps the budgets, and under reduced motion it is still.
//   node --no-warnings cloudflare/test_3d.mjs        (also run by test_world.mjs, so the deploy runs it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE = await import(pathToFileURL(path.join(ROOT, 'ww/3d/vendor/three.min.js')).href);
const kit = await import(pathToFileURL(path.join(ROOT, 'ww/3d/kit.js')).href);
let n = 0, bad = 0;
const ok = (cond, what) => { n++; if (!cond) { bad++; console.error('FAIL', what); } };

ok(THREE.REVISION === '187', `three.js is the pinned 0.187 (${THREE.REVISION})`);
const KINDS = new Set(['lesson', 'files', 'list', 'buy', 'up', 'down', 'guide', 'pick', 'news', 'note', 'door', 'link']);
const NEEDS = { rooftop: ['lock', 'up', 'down', 'l1', 'g1'], studio: ['lock', 'up', 'down', 'l1', 'g1', 'g2', 'g3'], lab: ['lock', 'up', 'down', 'list', 'l1', 'l16', 'g1', 'g2', 'g3'], shop: ['bundle'] };
const ctxFor = (tier, reduced) => ({ THREE, kit, tier, reduced, rand: kit.seeded, canvas: kit.stubCanvas });

const dir = path.join(ROOT, 'ww/3d/scenes'), files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort() : [];
for (const f of files) {
  const id = f.replace(/\.js$/, ''), mod = await import(pathToFileURL(path.join(dir, f)).href);
  ok(mod.meta && mod.meta.id === id && typeof mod.meta.name === 'string' && typeof mod.build === 'function', `${id}: exports meta { id: '${id}', name } and build(ctx)`);
  let S; try { S = mod.build(ctxFor(2, false)); } catch (e) { ok(false, `${id}: build() throws (${e.message})`); continue; }
  ok(S.root && S.root.isObject3D, `${id}: build returns a root Object3D`);
  const spots = S.spots || {}, ids = Object.keys(spots);
  ok(ids.length >= 1 && spots[S.start], `${id}: a start spot that exists (${S.start})`);
  const box = new THREE.Box3().setFromObject(S.root).expandByScalar(0.5);
  for (const [k, sp] of Object.entries(spots)) {
    const p = new THREE.Vector3(...sp.pos);
    ok(Array.isArray(sp.pos) && Array.isArray(sp.look) && box.containsPoint(p), `${id}: spot ${k} stands inside the place`);
    ok(sp.fly || (sp.pos[1] >= 1.2 && sp.pos[1] <= 2.0), `${id}: spot ${k} is at eye height (${sp.pos[1]})`);
  }
  for (const [k, pth] of Object.entries(S.paths || {})) {
    const [a, b] = k.split('>'), via = pth && pth.via;
    ok(spots[a] && spots[b], `${id}: path ${k} joins two spots`);
    ok(!via || (S.passages && S.passages[via] && typeof S.passages[via].open === 'function'), `${id}: path ${k} passes through a passage that exists (${via})`);
  }
  const things = S.things || [], seen = new Set(), inRoot = new Set(); S.root.traverse(o => inRoot.add(o));
  for (const t of things) {
    ok(typeof t.id === 'string' && !seen.has(t.id), `${id}: thing ${t.id} has a unique id`); seen.add(t.id);
    ok(KINDS.has(t.kind) || (t.go && t.kind === 'way'), `${id}: thing ${t.id} has a known kind (${t.kind})`);
    ok(t.mesh && inRoot.has(t.mesh), `${id}: thing ${t.id}'s mesh is in the place`);
    ok(!t.go || spots[t.go], `${id}: thing ${t.id} leads to a spot that exists (${t.go})`);
    ok(!t.light || (S.lights && S.lights[t.light]), `${id}: thing ${t.id}'s light exists (${t.light})`);
  }
  for (const need of NEEDS[id] || []) ok(seen.has(need), `${id}: the page's thing ${need} is there`);
  for (const [k, l] of Object.entries(S.lights || {})) ok(typeof l.set === 'function' && typeof l.on === 'boolean', `${id}: light ${k} can be switched`);
  // budgets
  let tris = 0, lights = 0; const texs = new Set();
  S.root.traverse(o => {
    if (o.isLight && !o.isAmbientLight && !o.isHemisphereLight) lights++;
    if (o.isMesh && o.geometry) { const g = o.geometry, c = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0); tris += c / 3 * (o.isInstancedMesh ? o.count : 1); }
    for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v && v.isTexture) texs.add(v);
  });
  ok(tris <= 150e3, `${id}: ${Math.round(tris / 1e3)}k triangles (budget 150k)`);
  ok(lights <= 8 + (S.extraLights || 0) && (S.extraLights || 0) <= 4, `${id}: ${lights} lights (budget 8)`);
  ok(texs.size <= 24, `${id}: ${texs.size} textures (budget 24)`);
  // it runs, and under reduced motion it is still
  try { for (let i = 0; i < 100; i++) S.update && S.update(1 / 30, i / 30); ok(true, `${id}: update runs`); } catch (e) { ok(false, `${id}: update throws (${e.message})`); }
  ok(typeof S.status === 'function' && typeof S.status() === 'string', `${id}: status() is a string`);
  { const R = mod.build(ctxFor(1, true)), snap = () => { const a = []; R.root.updateMatrixWorld(true); R.root.traverse(o => a.push(...o.matrixWorld.elements)); return a; };
    R.update && R.update(1 / 30, 0); const a = snap(); for (let i = 1; i < 60; i++) R.update && R.update(1 / 30, i / 30); const b = snap();
    ok(a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6), `${id}: nothing moves under reduced motion`); R.dispose && R.dispose(); }
  S.dispose && S.dispose();
}
// the kit itself
{ const ctx = ctxFor(2, false), c = kit.curtain(ctx, { width: 2, height: 2.6 }), g = c.halves[1].g.attributes.position.array;
  c.open(0); const shutX = Math.min(...[...g].filter((_, i) => i % 3 === 0)); c.open(1); const openX = Math.min(...[...g].filter((_, i) => i % 3 === 0));
  ok(shutX < 0.01 && openX > 0.5, `kit: a curtain's right half reaches the middle when shut and is drawn to the side when open (${shutX.toFixed(2)} -> ${openX.toFixed(2)})`); }
console.log(bad ? `${bad} of ${n} 3d checks FAILED` : `3d: ${n} checks pass (${files.length} scenes)`);
if (bad) process.exitCode = 1;
