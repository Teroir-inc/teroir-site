// portal_page.mjs (12-07): a pretend page in Node, just enough of a browser to mount ww/portal/portal.js and drive it the way
// a visitor does (pointer events, the wheel, a window that loses focus) on a clock the test owns. The unit checks
// (test_world.mjs) test what the renderer DOES through it, not lines of its source: a correct change to the code no longer
// fails a deploy (12-07: #188's deploy failed on two pinned lines). The browser walks (scripts/world_e2e.py) still prove the
// same things in real engines; this is the quick check that runs on every deploy.
//   const P = await page({ reduced, dpr, w, h });   const api = P.mount(rooms, opts);   P.drag(...); P.run(ms); api._state()
// What it is not: a browser. No layout, no CSS, no real canvas (the 2D context takes every call and draws nothing). Only the
// plain-canvas backend runs here (window.__dots = '2d'); WebGL is the walks' job.

class Ev {
  constructor(type, init = {}) { Object.assign(this, { bubbles: false, cancelable: true }, init); this.type = type; this.defaultPrevented = false; this.propagationStopped = false; }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this.propagationStopped = true; }
}
class Target {
  constructor() { this._on = {}; }
  addEventListener(type, fn, o) { (this._on[type] ||= []).push({ fn, capture: o === true || !!(o && o.capture), passive: !!(o && o.passive) }); }
  removeEventListener(type, fn) { this._on[type] = (this._on[type] || []).filter(l => l.fn !== fn); }
  listeners(type) { return this._on[type] || []; }
  _fire(e, capture) { for (const l of [...this.listeners(e.type)]) if (l.capture === capture || capture === null) { e.currentTarget = this; if (l.passive) { const pd = e.preventDefault; e.preventDefault = () => { e.passiveIgnored = true; }; l.fn.call(this, e); e.preventDefault = pd; } else l.fn.call(this, e); } }
  dispatchEvent(e) {
    if (!e.target) e.target = this;
    const path = []; for (let n = this.parentNode; n; n = n.parentNode) path.push(n);
    if (this instanceof El && this.ownerWin) path.push(this.ownerWin.document, this.ownerWin);
    for (let i = path.length - 1; i >= 0 && !e.propagationStopped; i--) path[i]._fire(e, true);
    if (!e.propagationStopped) this._fire(e, null);
    if (e.bubbles) for (const n of path) { if (e.propagationStopped) break; n._fire(e, false); }
    return !e.defaultPrevented;
  }
}
class El extends Target {
  constructor(tag, win) {
    super(); this.tagName = tag.toUpperCase(); this.ownerWin = win; this.children = []; this.parentNode = null; this.attrs = {};
    this.style = { setProperty(k, v) { this[k] = v; } }; this.dataset = {}; this.hidden = false; this.textContent = ''; this.className = '';
    const self = this; this.classList = { add: (...c) => { const s = new Set(self.className.split(' ').filter(Boolean)); c.forEach(x => s.add(x)); self.className = [...s].join(' '); }, remove: (...c) => { self.className = self.className.split(' ').filter(x => x && !c.includes(x)).join(' '); }, contains: c => self.className.split(' ').includes(c), toggle: (c, on) => { (on ?? !self.classList.contains(c)) ? self.classList.add(c) : self.classList.remove(c); } };
    this.box = null; this.offsetWidth = 60; this.captured = new Set();
  }
  append(...k) { for (const c of k) { if (typeof c === 'string') { this.textContent += c; continue; } c.parentNode = this; this.children.push(c); } }
  replaceChildren(...k) { for (const c of this.children) c.parentNode = null; this.children = []; this.textContent = ''; this.append(...k); }
  remove() { const p = this.parentNode; if (p) { p.children.splice(p.children.indexOf(this), 1); this.parentNode = null; } }
  insertAdjacentElement(where, el) { const p = this.parentNode, i = p.children.indexOf(this); el.parentNode = p; p.children.splice(i + 1, 0, el); }
  replaceWith(el) { const p = this.parentNode, i = p.children.indexOf(this); el.parentNode = p; p.children[i] = el; this.parentNode = null; }
  get nextElementSibling() { const p = this.parentNode; return p ? p.children[p.children.indexOf(this) + 1] || null : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  matches(sel) { return sel.split(',').map(s => s.trim()).some(s => s.startsWith('.') ? this.classList.contains(s.slice(1)) : this.tagName === s.toUpperCase()); }
  closest(sel) { for (let n = this; n instanceof El; n = n.parentNode) if (n.matches(sel)) return n; return null; }
  querySelector(sel) { for (const c of this.children) { if (c.matches(sel)) return c; const d = c.querySelector(sel); if (d) return d; } return null; }
  querySelectorAll(sel) { const out = []; for (const c of this.children) { if (c.matches(sel)) out.push(c); out.push(...c.querySelectorAll(sel)); } return out; }
  getBoundingClientRect() { const b = this.box || (this.parentNode && this.parentNode.getBoundingClientRect()) || { left: 0, top: 0, width: 0, height: 0 }; return { ...b, x: b.left, y: b.top, right: b.left + b.width, bottom: b.top + b.height }; }
  setPointerCapture(id) { this.captured.add(id); }
  releasePointerCapture(id) { if (this.captured.delete(id)) this.dispatchEvent(new Ev('lostpointercapture', { pointerId: id })); }
  hasPointerCapture(id) { return this.captured.has(id); }
  cloneNode() { const c = new El(this.tagName, this.ownerWin); c.className = this.className; c.hidden = this.hidden; if (this.tagName === 'CANVAS') c.getContext = this.getContext; return c; }
}
const ctx2d = () => new Proxy({}, { get: (o, k) => k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });

// page({ reduced: false, dpr: 2, w: 390, h: 844 }) -> the pretend page. Installs its globals (window, document, the clock); P.close() takes them away.
// buttons: the scene's speaker and tilt buttons, with a pretend AudioContext and an iPhone's motion question that count
// how often they are made or asked (P.audio, P.asked).
export async function page({ reduced = false, dpr = 2, w = 390, h = 844, coarse = true, buttons = false } = {}) {
  const saved = {}, G = globalThis;
  let clock = 1000, frames = [], timers = [], tid = 0;
  const win = new Target();
  const doc = new Target(); doc.hidden = false; doc.createElement = tag => new El(tag, win);
  const set = (k, v) => { saved[k] = Object.getOwnPropertyDescriptor(G, k); Object.defineProperty(G, k, { value: v, configurable: true, writable: true }); };
  Object.assign(win, { devicePixelRatio: dpr, __dots: '2d', document: doc, screen: { orientation: { angle: 0 } } });
  set('window', win); set('document', doc); set('location', { search: '', hash: '', pathname: '/' });
  set('performance', { now: () => clock });
  set('matchMedia', q => ({ matches: /reduce/.test(q) ? reduced : /coarse/.test(q) ? coarse : false, addEventListener() {}, removeEventListener() {} }));
  let fid = 0;
  set('requestAnimationFrame', fn => { frames.push({ id: ++fid, fn }); return fid; });
  set('cancelAnimationFrame', id => { frames = frames.filter(f => f.id !== id); });
  set('setTimeout', (fn, ms = 0) => { timers.push({ id: ++tid, at: clock + ms, fn }); return tid; });
  set('clearTimeout', id => { timers = timers.filter(t => t.id !== id); });
  set('CustomEvent', class extends Ev { constructor(t, i = {}) { super(t, i); this.detail = i.detail; } });
  set('addEventListener', (...a) => win.addEventListener(...a)); set('removeEventListener', (...a) => win.removeEventListener(...a));
  set('reportError', e => { P.errors.push(e.message); });
  const IO = class { constructor(cb) { P.seeIt = on => cb([{ isIntersecting: on }]); } observe() {} disconnect() {} };   // P.seeIt(false): scrolled off screen
  set('IntersectionObserver', IO); win.IntersectionObserver = IO;
  if (buttons) {
    const node = () => { const o = {}; return new Proxy(function () {}, { get: (f, k) => (k in o ? o[k] : (o[k] = node())), set: (f, k, v) => { o[k] = v; return true; }, apply: () => node() }); };   // takes any call, any property
    win.AudioContext = class { constructor() { P.audio++; } createGain() { return node(); } createOscillator() { return node(); } createBuffer() { return { getChannelData: () => new Float32Array(8) }; } createBufferSource() { return node(); } createBiquadFilter() { return node(); } get currentTime() { return clock / 1000; } get sampleRate() { return 8; } get destination() { return node(); } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } };
    win.webkitAudioContext = class extends win.AudioContext {};   // Safari's older name: counted the same
    win.DeviceOrientationEvent = class {}; win.DeviceOrientationEvent.requestPermission = () => { P.asked++; return Promise.resolve('denied'); };
  }

  const root = new El('section', win), screen = new El('div', win), canvas = new El('canvas', win);
  root.className = 'portal world'; screen.className = 'portal-screen'; canvas.getContext = k => (k === '2d' ? ctx2d() : null);
  screen.box = { left: 0, top: 0, width: w, height: h }; screen.append(canvas); root.append(screen);
  if (buttons) for (const c of ['portal-snd', 'portal-tilt']) { const b = new El('button', win); b.className = c; b.hidden = true; b.click = () => b.dispatchEvent(new Ev('click', { bubbles: true })); root.append(b); }
  const { mount } = await import('../ww/portal/portal.js');
  const P = {
    root, screen, win, errors: [], hits: [], places: [], audio: 0, asked: 0,
    get now() { return clock; },
    mount(rooms, opts) { root.addEventListener('portal:hit', e => P.hits.push(e.detail)); root.addEventListener('portal:place', e => P.places.push(e.detail.id)); const api = mount(root, rooms, opts); P.api = api; return api; },
    // the clock moves on by ms, a frame every 16 ms, timers on the way
    run(ms) { const end = clock + ms; while (clock < end) { clock = Math.min(end, clock + 16); for (const t of timers.filter(t => t.at <= clock).sort((a, b) => a.at - b.at)) { timers = timers.filter(x => x !== t); t.fn(); } const f = frames; frames = []; for (const x of f) x.fn(clock); } },
    // a pointer event on the screen (or `on`), stamped with the clock (the page reads a touch's own time)
    ptr(type, x, y, more = {}) { const e = new Ev(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true, buttons: type === 'pointerup' ? 0 : 1, timeStamp: clock, ...more }); (more.on || screen).dispatchEvent(e); return e; },
    // a finger drag by (dx, dy) in n moves, dt ms apart; hold: ms it rests before it lifts; end: the event that ends it (or none)
    drag(dx, dy, { x0 = w / 2, y0 = h * 0.55, n = 8, dt = 16, hold = 0, end = 'pointerup' } = {}) {
      P.ptr('pointerdown', x0, y0);
      for (let k = 1; k <= n; k++) { P.run(dt); P.ptr('pointermove', x0 + dx * k / n, y0 + dy * k / n); }
      if (hold) P.run(hold);
      if (end) { P.run(dt); P.ptr(end, x0 + dx, y0 + dy); }
    },
    wheel(deltaY, more = {}) { const e = new Ev('wheel', { bubbles: true, deltaX: 0, deltaY, deltaMode: 0, timeStamp: clock, ...more }); screen.dispatchEvent(e); return e; },
    // settle: run until the camera rests on a place (or ms run out); the place it rests on
    settle(ms = 4000) { for (let t = 0; t < ms; t += 50) { P.run(50); const s = P.api._state(), p = P.api.places().find(q => q.id === P.api.place); if (p && Math.abs(s.cam - p.x) < 0.004 && Math.abs(s.camY - p.y) < 0.004) return P.api.place; } return '(still moving) ' + P.api.place; },
    // close(): the pretend page goes; returns the errors the renderer reported (a missing letter, ...): a check passes only with none
    close() { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(G, k, d); else delete G[k]; } return P.errors; },
  };
  return P;
}
