#!/usr/bin/env node
// raea_models.mjs: builds ww/3d/models/<name>.glb from ww/3d/models/src/<name>.ts (raea Manifold solids, one part per
// material). raea exports each part on its own (`raea make solid export --part`); this joins them into one glb, one named
// mesh per part, positions as floats and indices as 16-bit where they fit, nothing else (the scene computes normals and
// gives each part its material by name). Usage: node scripts/raea_models.mjs [name ...]   (no names: every source)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), SRC = path.join(ROOT, 'ww/3d/models/src'), OUT = path.join(ROOT, 'ww/3d/models');
const RAEA = process.env.RAEA || path.join(os.homedir(), '.local/bin/raea');
const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(SRC).filter(f => f.endsWith('.ts')).map(f => f.slice(0, -3));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'raea-models-'));
const run = (args) => { try { return execFileSync(RAEA, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { throw new Error(`raea ${args.slice(0, 3).join(' ')} refused:\n${e.stdout || ''}${e.stderr || ''}`); } };
const readGlb = f => { const b = fs.readFileSync(f); const jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()); const bin = b.subarray(28 + jl, 28 + jl + b.readUInt32LE(20 + jl)); return { j, bin }; };
let failed = 0;
for (const name of names) {
  const src = path.join(SRC, `${name}.ts`);
  const info = run(['make', 'solid', 'info', src]);
  const parts = [...info.matchAll(/^part\s+([A-Za-z0-9_-]+):/gm)].map(m => m[1]);
  if (!parts.length) { console.error(`${name}: raea lists no parts`); failed++; continue; }
  const chunks = [], views = [], accessors = [], meshes = [], nodes = []; let off = 0, tris = 0;
  const push = buf => { const pad = (4 - (buf.length % 4)) % 4; chunks.push(buf, Buffer.alloc(pad)); const v = views.length; views.push({ buffer: 0, byteOffset: off, byteLength: buf.length }); off += buf.length + pad; return v; };
  for (const part of parts) {
    const f = path.join(tmp, `${name}-${part}.glb`);
    run(['make', 'solid', 'export', src, '--part', part, '-o', f]);
    const { j, bin } = readGlb(f), prim = j.meshes[0].primitives[0];
    const pa = j.accessors[prim.attributes.POSITION], pv = j.bufferViews[pa.bufferView];
    const pos = Buffer.from(bin.subarray((pv.byteOffset || 0) + (pa.byteOffset || 0), (pv.byteOffset || 0) + (pa.byteOffset || 0) + pa.count * 12));
    const ia = j.accessors[prim.indices], iv = j.bufferViews[ia.bufferView], isz = ia.componentType === 5125 ? 4 : 2;
    const ib = bin.subarray((iv.byteOffset || 0) + (ia.byteOffset || 0), (iv.byteOffset || 0) + (ia.byteOffset || 0) + ia.count * isz);
    let idx = ib, ct = ia.componentType;
    if (isz === 4 && pa.count < 65536) { idx = Buffer.alloc(ia.count * 2); for (let i = 0; i < ia.count; i++) idx.writeUInt16LE(ib.readUInt32LE(i * 4), i * 2); ct = 5123; }
    const pvI = push(pos); views[pvI].target = 34962; const ivI = push(Buffer.from(idx)); views[ivI].target = 34963;
    accessors.push({ bufferView: pvI, componentType: 5126, count: pa.count, type: 'VEC3', min: pa.min, max: pa.max }, { bufferView: ivI, componentType: ct, count: ia.count, type: 'SCALAR' });
    meshes.push({ name: part, primitives: [{ attributes: { POSITION: accessors.length - 2 }, indices: accessors.length - 1 }] });
    nodes.push({ name: part, mesh: meshes.length - 1 }); tris += ia.count / 3;
  }
  const bin = Buffer.concat(chunks);
  const json = { asset: { version: '2.0', generator: 'raea make solid export + scripts/raea_models.mjs' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.write('JSON', 4); const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.write('BIN\0', 4);
  const glb = Buffer.concat([head, jh, js, bh, bin]); fs.writeFileSync(path.join(OUT, `${name}.glb`), glb);
  const kb = glb.length / 1e3; console.log(`${name}.glb: ${parts.join(', ')} · ${tris} triangles · ${kb.toFixed(0)} kB${kb > 200 ? '  OVER 200 kB' : ''}`); if (kb > 200) failed++;
}
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
