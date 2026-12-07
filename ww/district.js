// wyattworldwide.com passes on the visitor's device. A pass is the signed link from the email (?k=...); it is kept in
// localStorage so the doors stay open on return visits. The server decides what a pass opens (/api/district);
// reading the token here only lights the right gates on the map.
(() => {
  const KEY = 'ww-passes';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(Boolean); } catch { return []; } };
  const save = list => { try { localStorage.setItem(KEY, JSON.stringify([...new Set(list)].slice(-6))); } catch {} };
  const qs = new URLSearchParams(location.search);
  const fresh = qs.get('k');
  let passes = load();
  if (fresh) { passes = [fresh, ...passes.filter(p => p !== fresh)]; save(passes); qs.delete('k');
    history.replaceState(null, '', location.pathname + (qs.toString() ? `?${qs}` : '') + location.hash); }
  const held = passes.map(p => { try { const o = JSON.parse(atob(p.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return o.x > Date.now() && /^district:/.test(o.d) ? o.d.slice(9) : null; } catch { return null; } }).filter(Boolean);
  const opens = (h, want) => h === want || h === 'rooftop-hq' || want === 'free-street';
  const has = want => want === 'free-street' || held.some(h => opens(h, want)); // Free Street is open to everyone

  // the map: light every gate this device holds a pass for
  document.querySelectorAll('.gate[data-id]').forEach(g => {
    if (g.classList.contains('gate--soon') || !has(g.dataset.id)) return;
    g.classList.replace('gate--locked', 'gate--open');
    const st = g.querySelector('.gate-status'); if (st) st.textContent = 'open';
    g.href = `/d/${g.dataset.id}`;
  });

  document.querySelectorAll('.pnl[data-id]').forEach(g => {
    if (g.classList.contains('is-soon') || !has(g.dataset.id) || g.dataset.id === 'vip') return;
    g.classList.add('is-open'); const st = g.querySelector('.status'); if (st) st.textContent = g.dataset.id === 'free-street' ? 'open to everyone' : 'open · your pass';
  });

  // a district page is a room (ww/room.js runs the room and its sheet; the scene is ww/portal/scenes/room-<name>.js). This file
  // asks the server what this device's passes open, then says what each thing in the room is: while the room is locked
  // every thing is the way to buy (the price stands on the lit terminal); with a pass the screens are the lessons, by
  // name, and the flasks are the downloads. Nothing about a lesson is in the page until the server sends it.
  const box = document.getElementById('district');
  if (!box) return;
  const id = box.dataset.id, $ = s => box.querySelector(s), K = encodeURIComponent(passes.join(','));
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const arrow = ch => { const a = el('span', '', ch || '→'); a.setAttribute('aria-hidden', 'true'); return a; };
  const plain = e => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);   // a plain tap, not "open in a new tab"
  const root = document.querySelector('.portal.room'), list = document.querySelector('#things ul');
  const scene = fn => { if (!root) return; if (root.portal) fn(root.portal); else root.addEventListener('portal:ready', () => fn(root.portal), { once: true }); };
  const say = (show, sid, href) => document.dispatchEvent(new CustomEvent('ww:show', { detail: { show, id: sid || '', href } }));
  const art = $('.d-read'), titleEl = art.querySelector('.d-title'), bodyEl = art.querySelector('.post-body'), nextEl = art.querySelector('.d-next'), back = art.querySelector('.d-back');
  let reads = [], next = { district: null }, reading = '', asked = 0, isOpen = null, wanted = null;
  const here = () => location.pathname + location.search.replace(/([?&])l=[^&]*&?/, '$1').replace(/[?&]$/, '');

  // a thing in the list of the room (the keyboard's and the screen reader's way around; ww/room.js reads it for taps too)
  function entry(data, href, text) {
    const li = el('li'), a = el('a', '', text);
    for (const k in data) a.dataset[k] = data[k];
    a.href = href; li.append(a);
    const ways = list.querySelector('a[data-thing="up"], a[data-thing="down"]');
    list.insertBefore(li, ways ? ways.closest('li') : null);
    return a;
  }
  const go = slug => { const a = list.querySelector(`a[data-open="lesson"][data-id="${CSS.escape(slug)}"]`); if (a) a.click(); };   // through the room: the address takes the step
  const linkTo = (cls, text, slug) => { const a = el('a', cls); a.href = `?l=${encodeURIComponent(slug)}`; a.append(text); a.addEventListener('click', e => { if (plain(e)) { e.preventDefault(); go(slug); } }); return a; };

  function paintRows() {
    const rl = $('.d-reads'); if (!rl) return;
    rl.replaceChildren(...reads.map(l => {
      if (l.slug === reading) { const sp = el('span', 'btn-ghost'); sp.setAttribute('aria-current', 'true'); sp.append(el('b', '', l.title), el('span', 'muted', 'reading')); return sp; }
      const a = linkTo('btn-ghost', '', l.slug); a.append(el('b', '', l.title), el('span', 'muted', 'read →')); return a;
    }));
  }
  function paintNext() {
    const out = [], after = reads[reads.findIndex(l => l.slug === reading) + 1];
    if (after) { const b = linkTo('btn', `next: ${after.title} `, after.slug); b.append(arrow()); out.push(b); }
    else if (next.district) {
      const d = el('a', 'btn'), up = list.querySelector('a[data-thing="up"]'); d.href = `/d/${next.district.id}`; d.append(`next district: ${next.district.name} `, arrow()); out.push(d);
      // the next district is up the ladder: put the sheet away and climb it (a plain link for a new tab, or when the ladder leads elsewhere)
      if (up && up.getAttribute('href') === d.getAttribute('href')) d.addEventListener('click', e => {
        const x = document.querySelector('.sheet-close');
        if (!x || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
        e.preventDefault(); document.addEventListener('ww:shut', () => up.click(), { once: true }); x.click();
      });
    }
    else { const g = el('a', 'btn'); g.href = '/free?src=district'; g.append('the guides ', arrow()); out.push(g); }
    nextEl.replaceChildren(...out);
  }
  async function openLesson(slug) {
    if (!reads.some(l => l.slug === slug)) return say(reads.length > 1 ? 'lessons' : 'files', '', here());   // no such lesson: what the room does hold
    if (slug === reading) return;
    $('.d-error').hidden = true;
    let x; const mine = ++asked;   // two quick taps: only the last one asked for is shown
    try { x = await fetch(`/api/lesson?d=${encodeURIComponent(id)}&s=${encodeURIComponent(slug)}&k=${K}`).then(r => r.json()); if (!x.ok) throw 0; }
    catch { if (mine === asked) $('.d-error').hidden = false; return; }
    if (mine !== asked) return;
    reading = slug;
    titleEl.textContent = x.title;
    bodyEl.innerHTML = x.html;   // rendered and escaped at build time; no raw HTML from authors. The server turns written-out addresses into links.
    art.hidden = false;
    paintRows(); paintNext();
    const sh = document.getElementById('main'); if (sh) sh.scrollTop = 0;
    art.classList.remove('is-arriving'); void art.offsetWidth; art.classList.add('is-arriving');
  }
  function shutLesson() { asked++; reading = ''; art.hidden = true; titleEl.textContent = ''; bodyEl.replaceChildren(); paintRows(); }

  // what the sheet was asked for, once the server has said whether the room is open
  function act() {
    if (isOpen === null || !wanted) return;
    const w = wanted;
    if (!isOpen) { if (w.show !== 'buy') say('buy', '', `${here()}#buy`); return; }
    if (w.show === 'buy') return say(reads.length > 1 ? 'lessons' : reads.length ? 'lesson' : 'files', reads.length === 1 ? reads[0].slug : '', here());   // the room is yours: nothing to buy here
    if (w.show === 'lesson') openLesson(w.id); else if (reading) shutLesson();
  }
  document.addEventListener('ww:open', e => { wanted = e.detail; act(); });
  document.addEventListener('ww:shut', () => { wanted = null; asked++; if (reading) shutLesson(); });   // (a lesson still on its way is no longer wanted)
  if (back) back.addEventListener('click', () => { const a = list.querySelector('a[data-open="lessons"]'); if (a) a.click(); });

  fetch(`/api/district?d=${encodeURIComponent(id)}&k=${K}`).then(r => r.json()).then(j => {
    if (!j.ok) throw 0;
    if (!j.open) {
      isOpen = false; $('.d-locked').hidden = false;
      scene(p => p.setLock('lock', `$${Math.round(j.district.price / 100)}`, 'unlock'));   // the price, on the thing you tap
      return act();
    }
    isOpen = true; reads = j.reads || []; next = j.next || next;
    $('.d-open').hidden = false;
    const who = $('.d-who'); if (who && j.email) who.textContent = j.email;
    const ul = $('.d-files');
    for (const g of j.guides || []) { const li = el('li'), a = el('a', '', g.title); a.href = g.url; li.append(a); ul.append(li); }
    $('.d-files-wrap').hidden = !(j.guides || []).length;
    const lv = $('.d-lessons');
    if (lv) for (const l of j.lessons || []) {
      const f = el('figure', 'lesson'), fr = document.createElement('iframe'); fr.loading = 'lazy'; fr.title = l.title; fr.allow = 'encrypted-media; picture-in-picture'; fr.allowFullscreen = true;
      fr.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(l.youtube)}`;
      f.append(fr, el('figcaption', '', l.title)); lv.append(f);
    }
    $('.d-lessons-wrap').hidden = !((j.lessons || []).length || reads.length);
    if (back) back.hidden = reads.length < 2;
    // the room: every thing gets its name, and its light
    const buy = list.querySelector('a[data-open="buy"]'); if (buy) buy.closest('li').remove();
    reads.forEach((l, k) => entry({ thing: `l${k + 1}`, open: 'lesson', id: l.slug }, `?l=${encodeURIComponent(l.slug)}`, l.title));
    if (reads.length > 1) entry({ thing: 'list', kind: 'list', open: 'lessons' }, '#lessons', 'lessons');
    if ((j.guides || []).length) entry({ thing: 'g1', kind: 'files', open: 'files' }, '#files', 'downloads');
    { const rest = list.querySelector('a[data-open="lessons"]') || list.querySelector('a[data-open="lesson"]') || list.querySelector('a[data-open="files"]'); if (rest) rest.setAttribute('data-rest', ''); }   // the terminal has nothing to sell now: a tap on it shows what the room holds
    scene(p => {
      p.setLock('lock', '', ''); for (const k of ['lock', 'lock-pad', 'lock-key']) p.setLight(k, false);   // the terminal goes dark, and the padlock leaves it
      reads.forEach((l, k) => p.setLight(`l${k + 1}`, true));
      if (reads.length > 1) p.setLight('list', true);
      (j.guides || []).forEach((g, k) => p.setLight(`g${k + 1}`, true));
    });
    paintRows(); act();
  }).catch(() => { if (isOpen === null) isOpen = false; $('.d-error').hidden = false; act(); });   // the server did not answer: say so, and offer nothing to buy (a pass holder on a bad line must not be asked to pay again)
})();

// a locked district page: buy its pass (Stripe Checkout; the email typed here is the one the pass is locked to)
(() => {
  const f = document.getElementById('d-buy');
  if (!f) return;
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = f.querySelector('.msg'), btn = f.querySelector('button'), email = f.elements.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = 'Please enter a valid email.'; return; }
    btn.disabled = true; msg.textContent = '';
    const src = (new URLSearchParams(location.search).get('src') || 'district').replace(/[^\w.\-]/g, '').slice(0, 60);
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item: f.elements.item.value, email, src }) });
      const j = await r.json();
      if (j.url) { location.href = j.url; return; }
    } catch {}
    msg.textContent = 'Checkout is not available right now. Please try again in a minute.'; btn.disabled = false;
  });
})();
