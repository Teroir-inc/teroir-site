// room.js: what a room page does about its scene (12-06). The renderer (ww/portal/portal.js) draws the room and says
// which thing was tapped (`portal:hit`); the list of things in the page (#things) says what each one is: a link with
// data-open brings the sheet up on that part of the page, any other link is a way out of the room (the door, the way
// up) and is followed in the door's own light. The page's own script (ww/free.js) fills the sheet; it hears `ww:open`.
// The address keeps step (#g=<guide>, #news, #start), so the back button closes the sheet and a link can open one.
const html = document.documentElement, root = document.querySelector('.portal.room'), sheet = document.getElementById('main'), list = document.getElementById('things');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HASH = /^#(?:g=([a-z0-9-]{1,60})|read=([a-z0-9-]{1,60})|(news|start|buy))$/;
const ASKS = ['paid', 'offer', 'guide', 'sent', 'claimed', 'link', 'me', 'r'];   // an address that brings news of its own (a payment, an offer): the sheet is up to show it

if (root && sheet && list) {
  // every card on the page is a thing in the room: add them to the list (the list is how a keyboard or a screen reader gets around)
  const ul = list.querySelector('ul'), first = ul.querySelector('li');
  for (const s of document.querySelectorAll('.gc-slide[data-guide]')) {
    const li = document.createElement('li'), a = document.createElement('a'), h = s.querySelector('h2'), p = s.querySelector('.gd-price');
    a.dataset.thing = s.dataset.guide; a.dataset.open = 'guides'; a.href = `#g=${s.dataset.guide}`; a.textContent = h ? h.textContent : s.dataset.guide;
    li.append(a); if (p) { const i = document.createElement('span'); i.className = 'lock'; i.textContent = ` ${p.textContent}`; li.append(i); }
    ul.insertBefore(li, first ? first.nextSibling : null);
  }
  const thing = id => list.querySelector(`a[data-thing="${CSS.escape(id)}"]`);
  const hashOf = w => (w.show === 'guides' ? (w.id ? `#g=${w.id}` : '#buy') : w.show === 'news' ? '#news' : '#start');
  function want() {
    const m = HASH.exec(location.hash);
    if (m) return m[1] || m[2] ? { show: 'guides', id: m[1] || m[2] } : m[3] === 'news' ? { show: 'news' } : m[3] === 'start' ? { show: 'note' } : { show: 'guides', id: '' };
    const q = new URLSearchParams(location.search);
    if (q.get('news')) return { show: 'news' };
    return ASKS.some(k => q.has(k)) ? { show: 'guides', id: q.get('guide') || '' } : null;
  }
  let up = null, pushed = false, from = null;
  const shade = document.querySelector('.sheet-shade'), closeBtn = document.querySelector('.sheet-close');
  function show(w, how) {
    const same = up && up.show === w.show && up.id === w.id;
    up = w; sheet.dataset.show = w.show; sheet.inert = false; html.classList.add('sheet-open');
    if (!same) { sheet.scrollTop = 0; document.dispatchEvent(new CustomEvent('ww:open', { detail: { show: w.show, id: w.id || '', how: how || '' } })); }
    if (how === 'tap' && closeBtn) closeBtn.focus({ preventScroll: true });
  }
  function hide() {
    if (!up) return;
    up = null; pushed = false; html.classList.remove('sheet-open'); sheet.inert = true;
    document.dispatchEvent(new CustomEvent('ww:shut'));
    if (document.activeElement && sheet.contains(document.activeElement)) { if (from && from.isConnected) from.focus({ preventScroll: true }); else document.activeElement.blur(); }   // never leave the focus inside a sheet that is put away
    from = null;
  }
  function open(a, how) {
    const w = a.dataset.open === 'guides' ? { show: 'guides', id: a.dataset.thing } : { show: a.dataset.open };
    from = how === 'key' ? a : null;
    show(w, 'tap');
    try { history.pushState({ sheet: 1 }, '', hashOf(w)); pushed = true; } catch { pushed = false; }
  }
  // the way out goes back through the address when this page made the step, so "back" never reopens a sheet you closed
  // (opened by a link, there is no step to take back: the address is cleared of what asked for the sheet, so a later "back" does not bring it up again)
  const bare = () => { const q = new URLSearchParams(location.search); for (const k of [...ASKS, 'news']) q.delete(k); const t = q.toString(); return location.pathname + (t ? `?${t}` : ''); };
  const close = () => { if (!up) return; if (pushed) return history.back(); try { history.replaceState(null, '', bare()); } catch {} hide(); };
  // a way out of the room: the scene has gone through it and the screen is its light. Hand that light to the next page.
  function leave(href, flash) {
    try {
      const st = root.portal && root.portal._state(), r = root.querySelector('.portal-screen').getBoundingClientRect();
      if (Array.isArray(flash) && !calm.matches) sessionStorage.setItem('ww-arrive', JSON.stringify({ c: flash.map(Math.round), p: st && st.cols ? +(r.width / st.cols).toFixed(2) : 5, t: Date.now() }));
    } catch {}
    const u = new URL(href, location.href), B = location.pathname.startsWith('/ww/') && u.origin === location.origin && !u.pathname.startsWith('/ww/') ? '/ww' : '';   // a preview address serves these pages under /ww
    location.href = B ? B + u.pathname + u.search + u.hash : href;
  }
  root.addEventListener('portal:hit', e => { const a = thing(e.detail.id); if (!a) return; if (a.dataset.open) open(a, 'tap'); else leave(a.href, e.detail.flash); });
  list.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[data-thing]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (a.dataset.open) { e.preventDefault(); open(a, 'key'); }
    else if (root.portal && !calm.matches) { e.preventDefault(); root.portal.enter(a.dataset.thing); }   // the scene plays the way out, then says portal:hit
  });
  if (shade) shade.addEventListener('click', close);
  if (closeBtn) closeBtn.addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && up && !html.classList.contains('gr-on')) { e.preventDefault(); close(); } });
  addEventListener('popstate', () => { const w = want(); pushed = !!(history.state && history.state.sheet); if (w) show(w, 'back'); else hide(); });
  addEventListener('pageshow', e => { if (e.persisted) { const w = want(); if (w) show(w, 'back'); else hide(); } });

  // start: the sheet is down unless the address asks for something. A scene that cannot start leaves a plain page.
  sheet.inert = true;
  addEventListener('DOMContentLoaded', () => { const w0 = want(); if (w0) show(w0, 'link'); });   // after the page's own script is listening (a module runs before it)
  const live = () => { html.classList.add('room-on'); if (html.classList.contains('no-room')) { html.classList.remove('no-room'); if (!up) sheet.inert = true; } };   // a slow scene that starts after all: the room again, whole
  if (root.portal) live(); else root.addEventListener('portal:ready', live, { once: true });
  setTimeout(() => { if (!root.portal) { html.classList.add('no-room'); html.classList.remove('arriving', 'sheet-open'); sheet.inert = false; delete sheet.dataset.show; } }, 7000);
}
