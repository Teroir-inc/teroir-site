// gl.js: the shared dot renderer's WebGL2 backend (12-06). One point sprite per dot.
// The scene's layers (grids of dots made by ww/portal/portal.js `raster`) live in three textures. The vertex shader
// stacks the layers for each dot (parallax, zoom, lights, wind, water, stars), so a frame costs the main thread a few
// uniform writes and nothing per dot. Nothing here allocates per frame: every buffer is made once and written in place.
// The same layers can feed a WebXR renderer later: each one carries its depth.
// makeGL(canvas, { force }) -> the backend, or null when WebGL2 is missing or would run in software (the caller then
// uses ww/dots/flat.js). `force` skips the software check (tests).
// The first frame: the canvas is see-through until a frame of the scene has really been drawn. (Made opaque, a WebGL
// canvas is a black rectangle from the moment it is shown until its first frame reaches the screen: on WebKit that was
// one or more all-black frames at every page of the world, over the door's light and over the still picture.) Every
// frame is drawn fully opaque, so nothing shows through afterwards. The first drawn frame is announced once on the
// canvas (`dots:drawn`, bubbles): ww/portal/boot.js keeps what was on the screen until then.
const KMAX = 8, RIPS = 5, SPRITES = 320, LW = 1024;

const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const int KMAX = ${KMAX};
const float TAU = 6.283185307;
uniform sampler2D uC, uM, uG, uL;
uniform ivec2 uGrid;        // dots across and down the screen
uniform float uP;           // dot pitch, canvas px
uniform vec2 uRes;          // canvas px
uniform int uK;             // layers in use
uniform vec4 uA[KMAX];      // x offset in dots (float), y offset in dots, this layer's columns, rows
uniform vec4 uB[KMAX];      // first atlas row, flags (1 = wraps), this layer's zoom factor, unused
uniform vec4 uD[KMAX];      // world x of the layer's column 0, world y of its row 0, camera x in this layer, camera y in it
uniform float uT, uZoom, uWhite, uRows, uAsp;
uniform vec2 uFocus;
uniform vec3 uFlash, uBg;
uniform vec4 uPtr;          // pointer: x, y in dots, glow strength (0 = away), radius in dots
uniform vec3 uRip[${RIPS}]; // taps: x, y in dots, age in seconds (< 0 = none)
flat out vec4 vCol;
flat out float vSize;

float hash(int i, int j, int s) {
  uint h = (uint(i) * 0x27d4eb2du) ^ (uint(j) * 0x165667b1u) ^ (uint(s) * 0x9e3779b1u);
  h ^= h >> 15; h *= 0x85ebca6bu; h ^= h >> 13; h *= 0xc2b2ae35u; h ^= h >> 16;
  return float(h) / 4294967296.0;
}
int byte(float v) { return int(v * 255.0 + 0.5); }
int wrapi(int a, int b) { return a - b * int(floor((float(a) + 0.5) / float(b))); }   // a mod b for any sign (% with a negative operand is undefined in GLSL ES 3.00)
vec4 light(int id) { return texelFetch(uL, ivec2(id, 0), 0); }   // rgb, a = level / 1.5
// one dot of one layer with its lights applied; meta comes back for the effects
vec4 lit(ivec2 q, out vec4 meta) {
  vec4 c = texelFetch(uC, q, 0); meta = texelFetch(uM, q, 0);
  int fx = byte(meta.r);
  if (fx != 2 && fx != 5) {
    int tag = byte(meta.b) + byte(meta.a) * 256;
    if (tag > 0) { vec4 l = light(tag - 1); c.rgb = mix(c.rgb, l.rgb, min(1.0, l.a * 1.5)); }
  }
  vec4 g = texelFetch(uG, q, 0); int gi = byte(g.r) + byte(g.g) * 256;
  if (gi > 0) {
    vec4 l = light(gi - 1); float k = min(1.0, g.b * min(1.2, l.a * 1.5));
    if (c.a < 0.98) { float o = c.a + (1.0 - c.a) * k; c.rgb = (c.rgb * c.a * (1.0 - k) + l.rgb * k) / max(o, 0.0001); c.a = o; }
    else c.rgb = mix(c.rgb, l.rgb, k);
  }
  return c;
}
void main() {
  int n = gl_VertexID, i = n % uGrid.x, j = n / uGrid.x;
  float fi = float(i) + 0.5, fj = float(j) + 0.5;
  vec3 acc = vec3(0.0); float T = 1.0;
  bool zoom = uZoom > 1.001;
  float vx = fi / uRows - uAsp * 0.5, vy = fj / uRows, sw = sin(uT * 1.5 + float(j) * 0.2);
  for (int k = uK - 1; k >= 0; k--) {
    if (T <= 0.02) break;
    vec4 A = uA[k], B = uB[k], D = uD[k];
    int gc = int(A.z), gr = int(A.w), row0 = int(B.x); bool wrap = (int(B.y) & 1) != 0;
    vec4 c, m;
    if (zoom) {
      int cc = int(floor((uFocus.x + (vx - uFocus.x) / B.z + D.z - D.x) * uRows));
      int rr = int(floor((uFocus.y + (vy - uFocus.y) / B.z + D.w - D.y) * uRows));
      if (wrap) cc = wrapi(cc, gc);
      if (cc < 0 || cc >= gc || rr < 0 || rr >= gr) continue;
      c = lit(ivec2(cc, row0 + rr), m);
      if (c.a <= 0.0) continue;
    } else {
      float fl = floor(A.x), f = A.x - fl; int cc = i + int(fl), rr = j + int(A.y);
      if (rr < 0 || rr >= gr) continue;
      if (wrap) cc = wrapi(cc, gc); else if (cc < 0 || cc >= gc - 1) continue;
      vec4 m0 = texelFetch(uM, ivec2(cc, row0 + rr), 0);
      if (byte(m0.r) == 3) {   // wind: these dots lean with the row's sway
        float d = sw * 1.5 * m0.g + f, dc = floor(d); cc += int(dc); f = d - dc;
        if (cc < 0 || cc >= gc - 1) continue;
      }
      int c1 = (wrap && cc == gc - 1) ? 0 : cc + 1;
      vec4 mb; vec4 a0 = lit(ivec2(cc, row0 + rr), m), a1 = lit(ivec2(c1, row0 + rr), mb);
      float w0 = a0.a * (1.0 - f), w1 = a1.a * f, ws = w0 + w1;
      if (ws < 0.004) continue;
      c = vec4((a0.rgb * w0 + a1.rgb * w1) / ws, ws);
      int e = byte(m.r), cell = rr * gc + cc;
      if (e == 1) {            // a star: it twinkles
        int ph = byte(m.g);
        float tw = (0.5 + 0.5 * sin(TAU * (uT * 0.1 * float(1 + (ph & 3)) + m.g))) * 0.8;
        c.rgb = mix(c.rgb, vec3(0.925, 0.886, 1.0), tw);
      } else if (e == 2) {     // water: slow bands, and sparkles on the sun's road
        float R = m.g, dn = m.b, band = sin(55.0 * pow(dn, 0.55) - TAU * 0.3 * uT);
        c.rgb *= 1.0 + 0.1 * band;
        float h = fract(float(cell) * 0.6180339887);
        if (fract((1.0 + float(cell % 3) + 10.0 * R) * uT * 0.1 + h) < (0.008 + 0.5 * pow(R, 1.5)) * (0.7 + 0.5 * band))
          c.rgb = vec3(1.0, mix(0.988, 0.925, R), mix(0.933, 0.745, R));
      } else if (e == 5) {     // sand the surf reaches: the swash runs up it and back
        float xw = (float(cc) + 0.5) / uRows + D.x;
        float run = 0.05 * pow(0.5 - 0.5 * cos(TAU * 0.2 * uT - 1.8 * xw), 1.4);
        float over = (run - m.g * 0.065) * uRows;
        if (over > -0.9) c.rgb = over < 1.25 ? vec3(0.941, 0.957, 0.918) : mix(c.rgb, vec3(0.329, 0.62, 0.627), 0.62);
      }
    }
    acc += T * c.a * c.rgb; T *= 1.0 - c.a;
  }
  if (T > 0.02) acc += T * uBg;
  float sx = fi / float(uGrid.x) - 0.5, sy = fj / float(uGrid.y) - 0.5;
  acc *= (0.9 + 0.14 * hash(i, j, 99)) * (1.0 - 0.3 * (sx * sx + sy * sy));
  // the pointer: the dots near it glow and swell; a tap sends a ring out
  float up = 0.0;
  if (uPtr.z > 0.0) { float d = distance(vec2(fi, fj), uPtr.xy); if (d < uPtr.w) { float u = 1.0 - d / uPtr.w; up = uPtr.z * u * u; } }
  for (int r = 0; r < ${RIPS}; r++) {
    vec3 rp = uRip[r]; if (rp.z < 0.0) continue;
    float d = abs(distance(vec2(fi, fj), rp.xy) - rp.z * 42.0);
    if (d < 2.4) up += (1.0 - d / 2.4) * (1.0 - rp.z / 1.1) * 0.7;
  }
  if (up > 0.02) { up = min(up, 1.0); acc += (vec3(1.0, 0.98, 0.925) - acc) * up * vec3(0.55, 0.5, 0.42); }
  acc = mix(acc, uFlash, uWhite);
  float size = uP * (1.0 + (up > 0.16 ? 0.6 * up : 0.0));
  vCol = vec4(acc, 1.0); vSize = size; gl_PointSize = size;
  gl_Position = vec4(fi * uP / uRes.x * 2.0 - 1.0, 1.0 - fj * uP / uRes.y * 2.0, 0.0, 1.0);
}`;
const FS = `#version 300 es
precision mediump float;
flat in vec4 vCol; flat in float vSize;
out vec4 o;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0, edge = 1.6 / max(vSize, 2.0);   // the soft rim: under a pixel, so a dot fills as much of its square as the plain canvas's mask lets through
  float a = 1.0 - smoothstep(1.0 - edge, 1.0, r);
  if (a <= 0.0) discard;
  o = vec4(vCol.rgb, a);
}`;
// loose discs on top of the grid: marks that sit on a dot (stars, the trail), light that spills, a tap's burst
const SVS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPos;    // x, y of this corner in canvas px, then the corner itself (-1..1)
layout(location = 1) in vec4 aCol;
layout(location = 2) in vec2 aKind;   // size in canvas px, soft (1) or hard (0)
uniform vec2 uRes;
out vec2 vUV; flat out vec4 vCol; flat out float vSoft; flat out float vSize;
void main() {
  vUV = aPos.zw; vCol = aCol; vSize = aKind.x; vSoft = aKind.y;
  gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0);
}`;
const SFS = `#version 300 es
precision mediump float;
in vec2 vUV; flat in vec4 vCol; flat in float vSoft; flat in float vSize;
out vec4 o;
void main() {
  float r = length(vUV);
  if (r >= 1.0) discard;
  float a = vSoft > 0.5 ? 1.0 - r : 1.0 - smoothstep(1.0 - 2.0 / max(vSize, 2.0), 1.0, r);
  o = vec4(vCol.rgb, vCol.a * a);
}`;

export function makeGL(canvas, opts = {}) {
  let gl;
  try { gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.keep, failIfMajorPerformanceCaveat: !opts.force }); } catch { return null; }
  if (!gl) return null;
  if (!opts.force) {   // software GL would cost more than the plain canvas
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    if (/swiftshader|llvmpipe|software|softpipe/i.test(name)) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return null; }
  }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
  const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link'); return p; };
  let P, SP;
  try { P = prog(VS, FS); SP = prog(SVS, SFS); } catch (e) { if (opts.force) console.warn('dots gl off:', e.message); return null; }
  const U = {}; for (const n of ['uC', 'uM', 'uG', 'uL', 'uGrid', 'uP', 'uRes', 'uK', 'uA', 'uB', 'uD', 'uT', 'uZoom', 'uWhite', 'uRows', 'uAsp', 'uFocus', 'uFlash', 'uBg', 'uPtr', 'uRip']) U[n] = gl.getUniformLocation(P, n);
  const uResS = gl.getUniformLocation(SP, 'uRes');
  const MAXTEX = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const tex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const tC = tex(0), tM = tex(1), tG = tex(2), tL = tex(3);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LW, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  // the sprites: two triangles each, written into one buffer (no instancing: plain arrays run everywhere)
  const vaoGrid = gl.createVertexArray(), vaoSpr = gl.createVertexArray();
  gl.bindVertexArray(vaoSpr);
  const SV = 10, sprBuf = gl.createBuffer(), spr = new Float32Array(SPRITES * 6 * SV); gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, spr.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, SV * 4, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, SV * 4, 16);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, SV * 4, 32);
  gl.bindVertexArray(null);
  const CX = [-1, 1, -1, -1, 1, 1], CY = [-1, -1, 1, 1, -1, 1];
  const quad = (slot, x, y, size, r, g, b, a, soft) => {
    for (let v = 0, o = slot * 6 * SV; v < 6; v++, o += SV) {
      spr[o] = x + CX[v] * size * 0.5; spr[o + 1] = y + CY[v] * size * 0.5; spr[o + 2] = CX[v]; spr[o + 3] = CY[v];
      spr[o + 4] = r / 255; spr[o + 5] = g / 255; spr[o + 6] = b / 255; spr[o + 7] = a; spr[o + 8] = size; spr[o + 9] = soft;
    }
  };
  gl.useProgram(P); gl.uniform1i(U.uC, 0); gl.uniform1i(U.uM, 1); gl.uniform1i(U.uG, 2); gl.uniform1i(U.uL, 3);
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);

  let cols = 0, rows = 0, K = 0, nMark = 0, nGlow = 0, lost = false, gone = false, drawn = false;
  const G = {
    kind: 'gl', maxLayers: KMAX, gl,
    // written by the caller every frame, in place
    A: new Float32Array(KMAX * 4), B: new Float32Array(KMAX * 4), D: new Float32Array(KMAX * 4),
    rip: new Float32Array(RIPS * 3).fill(-1), ptr: new Float32Array(4), focus: new Float32Array(2), flash: new Float32Array(3), bg: new Float32Array([11 / 255, 10 / 255, 18 / 255]),
    lights: new Uint8Array(LW * 4), nLights: 0,
    t: 0, zoom: 1, white: 0, unit: 1, p: 1,
    get lost() { return lost; },
    // the view: dots across and down, canvas px, dot pitch (canvas px), dots per world unit
    view(c, r, W, H, p, unit) { cols = c; rows = r; G.p = p; G.unit = unit; canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); },
    // the layers -> three textures (each layer is a band of rows). False when they do not fit this GPU.
    layers(grids) {
      K = grids.length; if (K > KMAX) return false;
      let w = 1, h = 0; for (const g of grids) { w = Math.max(w, g.cols); h += g.rows; }
      if (w > MAXTEX || h > MAXTEX) return false;
      const C = new Uint8Array(w * h * 4), M = new Uint8Array(w * h * 4), Gh = new Uint8Array(w * h * 4);
      let row0 = 0;
      grids.forEach((g, k) => {
        for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
          const m = j * g.cols + i, o = ((row0 + j) * w + i) * 4, fx = g.fx[m];
          C[o] = g.rgb[m * 3]; C[o + 1] = g.rgb[m * 3 + 1]; C[o + 2] = g.rgb[m * 3 + 2]; C[o + 3] = g.a[m];
          M[o] = fx; M[o + 1] = g.ph[m];
          if (fx === 2) M[o + 2] = g.ex[m]; else if (fx !== 5) { M[o + 2] = g.tag[m] & 255; M[o + 3] = g.tag[m] >> 8; }
        }
        for (const gh of g.ghosts) for (let q = 0; q < gh.cells.length; q++) {
          const m = gh.cells[q], o = ((row0 + Math.floor(m / g.cols)) * w + (m % g.cols)) * 4;
          Gh[o] = (gh.li + 1) & 255; Gh[o + 1] = (gh.li + 1) >> 8; Gh[o + 2] = Math.min(255, Math.round(gh.w[q] * 255));
        }
        G.A[k * 4 + 2] = g.cols; G.A[k * 4 + 3] = g.rows; G.B[k * 4] = row0; G.B[k * 4 + 1] = g.wrap ? 1 : 0;
        G.D[k * 4] = g.x0; G.D[k * 4 + 1] = g.y0 || 0;
        row0 += g.rows;
      });
      const up = (unit, data) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); };
      up(0, C); up(1, M); up(2, Gh);
      return true;
    },
    // loose discs for this frame. mark: sits on the grid, drawn over the dots. glow: light, added on top.
    begin() { nMark = 0; nGlow = 0; },
    mark(x, y, size, r, g, b, a) { if (nMark + nGlow < SPRITES) quad(nMark++, x, y, size, r, g, b, a, 0); },
    glow(x, y, size, r, g, b, a, soft) { if (nMark + nGlow < SPRITES) quad(SPRITES - 1 - nGlow++, x, y, size, r, g, b, a, soft ? 1 : 0); },
    draw() {
      if (lost || !cols) return;
      const W = canvas.width, H = canvas.height;
      gl.colorMask(true, true, true, true); gl.clearColor(G.bg[0], G.bg[1], G.bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.colorMask(true, true, true, false);   // the dots blend their colour only: the frame stays opaque from edge to edge
      gl.useProgram(P); gl.bindVertexArray(vaoGrid);
      gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LW, 1, gl.RGBA, gl.UNSIGNED_BYTE, G.lights);
      gl.uniform2i(U.uGrid, cols, rows); gl.uniform1f(U.uP, G.p); gl.uniform2f(U.uRes, W, H); gl.uniform1i(U.uK, K);
      gl.uniform4fv(U.uA, G.A); gl.uniform4fv(U.uB, G.B); gl.uniform4fv(U.uD, G.D);
      gl.uniform1f(U.uT, G.t); gl.uniform1f(U.uZoom, G.zoom); gl.uniform1f(U.uWhite, G.white); gl.uniform1f(U.uRows, G.unit); gl.uniform1f(U.uAsp, cols / G.unit);
      gl.uniform2fv(U.uFocus, G.focus); gl.uniform3fv(U.uFlash, G.flash); gl.uniform3fv(U.uBg, G.bg); gl.uniform4fv(U.uPtr, G.ptr); gl.uniform3fv(U.uRip, G.rip);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, cols * rows);
      if (nMark || nGlow) {
        gl.useProgram(SP); gl.bindVertexArray(vaoSpr); gl.uniform2f(uResS, W, H);
        gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf);
        if (nMark) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, spr, 0, nMark * 6 * SV); gl.drawArrays(gl.TRIANGLES, 0, nMark * 6); }
        if (nGlow) {
          const first = (SPRITES - nGlow) * 6;
          gl.bufferSubData(gl.ARRAY_BUFFER, first * SV * 4, spr, first * SV, nGlow * 6 * SV);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.drawArrays(gl.TRIANGLES, first, nGlow * 6);
        }
        gl.bindVertexArray(null);
      }
      if (!drawn && K) { drawn = true; canvas.dispatchEvent(new CustomEvent('dots:drawn', { bubbles: true })); }   // the first frame of the scene itself
    },
    onLost(fn) { canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (!gone) fn(); }); },
    // given up for the plain canvas: hand the context back (a page may hold only a few)
    dispose() { gone = lost = true; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
  };
  return G;
}
