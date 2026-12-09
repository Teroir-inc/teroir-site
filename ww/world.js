// world.js: the hub page's side of the world (12-06). The renderer (ww/portal/portal.js) draws the scene and moves the
// camera; this file is what the page does about it: the address (#lab ...), the chevrons and the keys, the dot map, the
// doors (a tap zooms through, then this file goes to the place's page), and what each locked door says.
// Nothing here decides what a pass opens: the server does, on the place's own page. A door only stops showing its price
// when this device already holds a pass for it.
const root = document.getElementById('world');
const list = document.getElementById('places');

function start(api) {
  const places = api.places(), ids = places.map(p => p.id);
  const idx = () => Math.max(0, ids.indexOf(api.place));
  const here = () => places[idx()];

  // ---- the address: #lab lands on the lab; moving rewrites it without filling the history
  const fromHash = () => { const h = location.hash.slice(1); return ids.includes(h) ? h : ''; };
  addEventListener('hashchange', () => { const h = fromHash(); if (h && h !== api.place && api.room === 'world') api.go(h); else if (!location.hash && api.room === 'world') api.go('home'); });

  // #sky: straight up from the rooftop's own page (its dish) into the night sky; the way back is the roof
  if (location.hash === '#sky') { api.go('socials', true); api.setRoom('sky'); }

  // ---- the ways on: a chevron at each edge that has a neighbour that way
  const goBox = root.querySelector('.world-go'), btn = {};
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const neighbour = (dx, dy) => {
    const k = idx();
    for (const n of [k + 1, k - 1]) {
      if (n < 0 || n >= places.length) continue;
      const vx = places[n].x - places[k].x, vy = places[n].y - places[k].y;
      if ((dx && vx * dx > 0 && Math.abs(vx) > Math.abs(vy)) || (dy && vy * dy > 0 && Math.abs(vy) >= Math.abs(vx))) return places[n];
    }
    return null;
  };
  let moved = false;
  if (goBox) {
    goBox.hidden = false;
    for (const b of goBox.querySelectorAll('button[data-go]')) {
      btn[b.dataset.go] = b;
      b.addEventListener('click', () => { const [dx, dy] = DIRS[b.dataset.go]; moved = true; api.move(dx, dy); });
    }
  }
  // ---- the dot map: one dot per place, laid out as the places lie
  const map = root.querySelector('.world-map'), dots = [];
  if (map) {
    const xs = [...new Set(places.map(p => p.x))].sort((a, b) => a - b), ys = [...new Set(places.map(p => p.y))].sort((a, b) => b - a);
    for (const p of places) { const d = document.createElement('i'); d.style.left = `${6 + xs.indexOf(p.x) * 13}px`; d.style.bottom = `${ys.indexOf(p.y) * 8}px`; map.append(d); dots.push(d); }
    map.hidden = false;
  }
  function paint() {
    const k = idx();
    dots.forEach((d, q) => d.classList.toggle('is-here', q === k));
    for (const [name, [dx, dy]] of Object.entries(DIRS)) {
      const b = btn[name]; if (!b) continue;
      const n = neighbour(dx, dy);
      b.hidden = !n; if (n) b.setAttribute('aria-label', `go ${name}: ${n.id.replace(/-/g, ' ')}`);
      b.classList.toggle('is-hint', !!n && !moved && here().id === 'home');   // the first screen shows where to go; after one move the hint has done its work
    }
  }
  root.addEventListener('portal:place', e => {
    if (e.detail.room !== 'world') return;
    if (e.detail.id !== 'home') moved = true;
    const want = e.detail.id === 'home' ? location.pathname + location.search : `#${e.detail.id}`;
    if ((location.hash || location.pathname + location.search) !== want) history.replaceState(null, '', want);
    paint();
  });

  // ---- the keys: arrows walk, Enter goes in, Home goes home
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || api.room !== 'world') return;
    const t = e.target;
    if (t && t.closest && t.closest('a, button, input, textarea, select, [contenteditable]')) return;
    const k = e.key;
    let done = true;
    if (k === 'ArrowRight') api.move(1, 0); else if (k === 'ArrowLeft') api.move(-1, 0); else if (k === 'ArrowUp') api.move(0, -1); else if (k === 'ArrowDown') api.move(0, 1);
    else if (k === 'PageDown' || k === ' ') api.stepBy(1); else if (k === 'PageUp') api.stepBy(-1); else if (k === 'Home') api.go('home');
    else if (k === 'Enter') { const li = list && list.querySelector(`li[data-place="${here().id}"]`); if (li) api.enter(li.dataset.spot); else done = false; }
    else done = false;
    if (done) { moved = true; e.preventDefault(); }
  });

  root.addEventListener('portal:hit', e => { const d = e.detail; if (d.to) { api.setRoom(d.to, d.place ? { place: d.place } : {}); return; } if (d.href) door(api, d.href, d.flash); });
  locks(api);
  paint();
}

// ---- a door: hand its light to the next page, which opens out of it (ww/portal/boot.js), then go (same tab, so "back"
// returns here). A preview address serves these pages under /ww.
function door(api, href, flash) {
  try {
    const st = api._state(), r = root.querySelector('.portal-screen').getBoundingClientRect();
    if (Array.isArray(flash) && href[0] === '/' && !matchMedia('(prefers-reduced-motion: reduce)').matches) sessionStorage.setItem('ww-arrive', JSON.stringify({ c: flash.map(Math.round), p: st.cols ? +(r.width / st.cols).toFixed(2) : 5, t: Date.now() }));
  } catch {}
  location.href = (href[0] === '/' && location.pathname.startsWith('/ww/') ? '/ww' : '') + href;
}

// ---- what a locked door says: its price, from the list in the page (kept true by scripts/guide_counts.py), unless
// this device already holds a pass that opens it. Nothing here decides what a pass opens: the server does.
function locks(api) {
  let held = [];
  try {
    held = JSON.parse(localStorage.getItem('ww-passes') || '[]').map(p => { try { const o = JSON.parse(atob(p.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return o.x > Date.now() && /^district:/.test(o.d) ? o.d.slice(9) : null; } catch { return null; } }).filter(Boolean);
  } catch {}
  const has = id => held.some(h => h === id || h === 'rooftop-hq');
  if (list) for (const li of list.querySelectorAll('li[data-spot]')) {
    const lock = li.querySelector('.lock');
    if (!lock) continue;
    if (has(li.dataset.id)) { lock.textContent = 'open'; api.setLock(li.dataset.spot, ''); } else api.setLock(li.dataset.spot, lock.textContent);
  }
}

// ---- the hub in real 3D (ww/3d/scenes/street.js, on ?3d=1 or a preview): the street is a place you walk down; a tap on
// a door walks you to it and the engine tells this page (portal:hit { id }). Each thing's address is the page's own link
// for it in the list of places (the same list a screen reader uses), so the two can never disagree.
const CHANNELS = ['instagram', 'tiktok', 'youtube', 'x', 'video'];   // the stars over the sea, in the order of the socials links
function href3d(id) {
  if (id === 'beach') return '/';   // the alley's way out to the beach: the hub itself, which opens in 2D (12-09)
  if (!list) return '';
  const ch = CHANNELS.indexOf(id);
  const a = ch >= 0 ? list.querySelectorAll('li[data-spot="socials"] a')[ch] : list.querySelector(`li[data-spot="${id}"] a`);
  return a ? a.getAttribute('href') : '';
}
function start3d(api) {
  root.addEventListener('portal:hit', e => { const h = href3d(e.detail.id); if (h) door(api, h, e.detail.flash); });
  // a pick from the list of places walks to the thing first (the engine's show), then follows the link as usual
  locks(api);
}

const begin = api => { let b = ''; try { b = api._state().backend; } catch {} if (b === '3d') start3d(api); else start(api); };
if (root) {
  if (root.portal) begin(root.portal); else root.addEventListener('portal:ready', () => begin(root.portal), { once: true });
}
