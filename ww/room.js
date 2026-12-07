// room.js: what a room page does about its scene (12-06). The renderer (ww/portal/portal.js) draws the room and says
// which thing was tapped (`portal:hit`); the list of things in the page (#things) says what each one is: a link with
// data-open brings the sheet up on that part of the page, any other link is a way out of the room (the door, the way
// up) and is followed in the door's own light. The page's own script (ww/free.js, ww/district.js) fills the sheet; it
// hears `ww:open`, and may ask for another part with `ww:show`. A thing with no entry of its own goes to the entry of
// its kind (data-kind), or to the one that takes the rest (data-rest: a locked room, where every thing is the way to buy).
// The address keeps step (#g=<guide>, #news, #start, ?l=<lesson> ...), so "back" closes the sheet and a link can open one.
const html = document.documentElement, root = document.querySelector('.portal.room'), sheet = document.getElementById('main'), list = document.getElementById('things');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HASH = /^#(?:g=([a-z0-9-]{1,60})|read=([a-z0-9-]{1,60})|(news|start|buy|files|lessons))$/;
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
  const thing = (id, kind) => list.querySelector(`a[data-thing="${CSS.escape(id)}"]`) || (kind ? list.querySelector(`a[data-kind="${CSS.escape(kind)}"]`) : null) || list.querySelector('a[data-rest]');
  const BUY = sheet.dataset.buy || 'guides', LESSONS = !!document.getElementById('district');   // a place with lessons: ?l=<lesson> opens one
  function want() {
    const m = HASH.exec(location.hash);
    if (m) return m[1] || m[2] ? { show: 'guides', id: m[1] || m[2] } : m[3] === 'news' ? { show: 'news' } : m[3] === 'start' ? { show: 'note' } : { show: m[3] === 'buy' ? BUY : m[3], id: '' };
    const q = new URLSearchParams(location.search);
    if (LESSONS && /^[a-z0-9-]{1,80}$/.test(q.get('l') || '')) return { show: 'lesson', id: q.get('l') };
    if (q.get('news')) return { show: 'news' };
    return ASKS.some(k => q.has(k)) ? { show: 'guides', id: q.get('guide') || '' } : null;
  }
  let up = null, pushed = 0, from = null;   // pushed: how many steps of the address this page has made for the sheet
  const shade = document.querySelector('.sheet-shade'), closeBtn = document.querySelector('.sheet-close');
  // while it is up the sheet is a dialog to a screen reader: it has a name, the focus is in it, and the room under it
  // (the scene and the list of things) is out of reach until it closes. Down, it is the page's plain <main> again.
  const NAMES = { guides: 'guide', news: 'new guides first', note: 'start here', buy: 'unlock', lesson: 'lesson', lessons: 'lessons', files: 'downloads' };
  const nameOf = w => { const a = (w.id && list.querySelector(`a[data-thing="${CSS.escape(w.id)}"]`)) || (w.show !== 'guides' && list.querySelector(`a[data-open="${CSS.escape(w.show)}"]`)); return ((a && w.show !== 'buy' && a.textContent.trim()) || NAMES[w.show] || w.show).slice(0, 80); };
  const modal = on => {
    if (on && !html.classList.contains('no-room')) { sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', nameOf(up)); }
    else for (const k of ['role', 'aria-modal', 'aria-label']) sheet.removeAttribute(k);
    root.inert = list.inert = !!on && !html.classList.contains('no-room');
  };
  function show(w, how) {
    const same = up && up.show === w.show && up.id === w.id;
    up = w; sheet.dataset.show = w.show; sheet.inert = false; html.classList.add('sheet-open');
    if (!same) { sheet.scrollTop = 0; document.dispatchEvent(new CustomEvent('ww:open', { detail: { show: w.show, id: w.id || '', how: how || '' } })); }
    modal(true);
    if (closeBtn && !html.classList.contains('no-room') && !sheet.contains(document.activeElement)) closeBtn.focus({ preventScroll: true });
  }
  function hide() {
    if (!up) return;
    up = null; pushed = 0; html.classList.remove('sheet-open'); sheet.inert = true; modal(false);
    document.dispatchEvent(new CustomEvent('ww:shut'));
    if (document.activeElement && sheet.contains(document.activeElement)) { if (from && from.isConnected) from.focus({ preventScroll: true }); else document.activeElement.blur(); }   // never leave the focus inside a sheet that is put away
    from = null;
  }
  function open(a, how) {
    const w = { show: a.dataset.open, id: a.dataset.id !== undefined ? a.dataset.id : a.dataset.open === 'guides' ? a.dataset.thing : '' };
    if (up && up.show === w.show && up.id === w.id) return;
    from = how === 'key' && !up ? a : from;
    if (how === 'key' && root.portal && root.portal.show && a.dataset.thing) root.portal.show(a.dataset.thing);   // a room in parts: a pick from the list brings the part that holds it into view, behind the sheet (a tap in the scene is already there)
    show(w, 'tap');
    try { history.pushState({ sheet: pushed + 1 }, '', a.getAttribute('href')); pushed++; } catch {}
  }
  // the way out goes back through the address when this page made the step, so "back" never reopens a sheet you closed
  // (opened by a link, there is no step to take back: the address is cleared of what asked for the sheet, so a later "back" does not bring it up again)
  const bare = () => { const q = new URLSearchParams(location.search); for (const k of [...ASKS, 'news', 'l']) q.delete(k); const t = q.toString(); return location.pathname + (t ? `?${t}` : ''); };
  let closing = false;
  const shut = () => { closing = false; if (want()) { try { history.replaceState(null, '', bare()); } catch {} } hide(); };   // closed means closed, also where the first address (a link) asked for a sheet
  const close = () => {
    if (!up) return;
    if (!pushed) return shut();
    closing = true; try { history.go(-pushed); } catch { return shut(); }
    setTimeout(() => { if (closing) shut(); }, 700);   // a browser that would not step back: close it here
  };
  // a way out of the room: the scene has gone through it and the screen is its light. Hand that light to the next page.
  function leave(href, flash, kind) {
    try {
      const st = root.portal && root.portal._state(), r = root.querySelector('.portal-screen').getBoundingClientRect();
      if (Array.isArray(flash) && !calm.matches) sessionStorage.setItem('ww-arrive', JSON.stringify({ c: flash.map(Math.round), p: st && st.cols ? +(r.width / st.cols).toFixed(2) : 5, t: Date.now(), v: kind === 'up' ? 'down' : kind === 'down' ? 'up' : '' }));   // v: where you come in to the next room (up a ladder: out of its hatch)
    } catch {}
    const u = new URL(href, location.href), B = location.pathname.startsWith('/ww/') && u.origin === location.origin && !u.pathname.startsWith('/ww/') ? '/ww' : '';   // a preview address serves these pages under /ww
    location.href = B ? B + u.pathname + u.search + u.hash : href;
  }
  root.addEventListener('portal:hit', e => { const a = thing(e.detail.id, e.detail.kind); if (!a) return; if (a.dataset.open) open(a, 'tap'); else leave(a.href, e.detail.flash, e.detail.kind); });
  list.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[data-thing]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (a.dataset.open) { e.preventDefault(); open(a, 'key'); }
    else if (root.portal && !calm.matches) { e.preventDefault(); root.portal.enter(a.dataset.thing); }   // the scene plays the way out, then says portal:hit
  });
  if (shade) shade.addEventListener('click', close);
  if (closeBtn) closeBtn.addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && up && !html.classList.contains('gr-on')) { e.preventDefault(); close(); } });
  // an open sheet keeps the keyboard: Tab goes round inside it, not on to the list that lies under it
  addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !up || html.classList.contains('gr-on') || html.classList.contains('no-room')) return;
    const f = [...sheet.querySelectorAll('a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => x.getClientRects().length);
    if (!f.length) return;
    const at = document.activeElement, inside = sheet.contains(at);
    if (e.shiftKey ? !inside || at === f[0] : !inside || at === f[f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  });
  addEventListener('popstate', () => { if (closing) return shut(); const w = want(), n = (history.state && history.state.sheet) || 0; if (w) { show(w, 'back'); pushed = n; } else hide(); });
  // the page's own script asks for another part of the sheet (a locked room: the way to buy, whatever was asked for)
  document.addEventListener('ww:show', e => { const d = e.detail || {}; if (!d.show) return; show({ show: d.show, id: d.id || '' }, 'link'); if (typeof d.href === 'string') { try { history.replaceState(history.state, '', d.href); } catch {} } });
  addEventListener('pageshow', e => { if (e.persisted) { const w = want(); if (w) show(w, 'back'); else hide(); } });

  // start: the sheet is down unless the address asks for something. A scene that cannot start leaves a plain page.
  sheet.inert = true;
  // (a reload with the sheet up: the address still holds the step this page made for it, and the browser kept its note
  // of how many; closing steps back over them, so the room is not left twice in the history)
  addEventListener('DOMContentLoaded', () => { const w0 = want(); if (w0) { show(w0, 'link'); pushed = (history.state && history.state.sheet) || 0; } });   // after the page's own script is listening (a module runs before it)
  const live = () => { html.classList.add('room-on'); if (html.classList.contains('no-room')) { html.classList.remove('no-room'); if (!up) sheet.inert = true; else show(up, 'link'); } };   // a slow scene that starts after all: the room again, whole (and a sheet that was asked for comes up again: the fallback had put it down as a plain page)
  if (root.portal) live(); else root.addEventListener('portal:ready', live, { once: true });
  const plain = () => { html.classList.add('no-room'); html.classList.remove('arriving', 'sheet-open'); modal(false); sheet.inert = false; delete sheet.dataset.show; };
  setTimeout(() => { if (!root.portal) plain(); }, 7000);
  // the page's own head script names the plain page too (its clock starts first, so it is usually first): whoever says it,
  // the dialog and the out-of-reach room go with it at once (review 12-07: a slow room.js left them on a plain page for seconds)
  new MutationObserver(() => { if (html.classList.contains('no-room') && (sheet.hasAttribute('role') || root.inert || list.inert)) plain(); }).observe(html, { attributes: true, attributeFilter: ['class'] });
}
