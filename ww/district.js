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

  // a district page: ask the server what this device's passes open
  const box = document.getElementById('district');
  if (!box) return;
  const id = box.dataset.id, $ = s => box.querySelector(s), K = encodeURIComponent(passes.join(','));
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const arrow = ch => { const a = el('span', '', ch || '→'); a.setAttribute('aria-hidden', 'true'); return a; };
  const plain = e => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button);   // a plain tap, not "open in a new tab"
  const portal = document.getElementById('portal');                                     // the district's portal, where it has one
  const P = () => (portal && portal.portal) || null;
  const art = $('.d-read'), titleEl = art.querySelector('h1, .d-title'), bodyEl = art.querySelector('.post-body');
  let nextEl = art.querySelector('.d-next');
  if (!nextEl) { nextEl = el('nav', 'd-next'); nextEl.setAttribute('aria-label', 'Next'); art.append(nextEl); }
  let reads = [], next = { guide: null, district: null }, reading = '', seen = null, asked = 0;

  // ---- Free Street's path: the door (its start page, opened in place), then the first free guide, then the next district.
  // The next step is the bright one. What is done is remembered on this device only.
  const steps = portal ? [...portal.querySelectorAll('.step[data-step]')] : [];
  const stepOf = name => steps.find(a => a.dataset.step === name);
  const WALK = 'ww-walk';
  const walk = (() => { try { return JSON.parse(localStorage.getItem(WALK) || '{}') || {}; } catch { return {}; } })();
  const mark = k => { if (walk[k]) return; walk[k] = 1; try { localStorage.setItem(WALK, JSON.stringify(walk)); } catch {} paintSteps(); };
  const at = () => (!walk.door ? 0 : !walk.guide ? 1 : 2);
  function paintSteps() {
    if (!steps.length) return;
    const k = at();
    steps.forEach((a, i) => {
      a.classList.toggle('is-done', i < k); a.classList.toggle('is-next', i === k && !(reading && a.dataset.step === 'door'));
      if (a.dataset.step !== 'door') return;
      // while its page is open the first step is where you are, not a link back to it
      if (reading) { a.removeAttribute('href'); a.setAttribute('aria-current', 'step'); } else { a.setAttribute('href', `?l=${encodeURIComponent(first())}`); a.removeAttribute('aria-current'); }
    });
    portal.dataset.step = String(k);
    const p = P(); if (p && p.room === 'street') p.setStep(k);
  }
  const first = () => (reads[0] && reads[0].slug) || 'start-here';
  // a step, taken: from the scene (a tap on the door) or from the path under it (a tap or the keyboard)
  function act(name) {
    if (name === 'door') return openLesson(first(), true);
    if (name === 'out') return closeLesson(true);
    const a = stepOf(name); if (!a) return;
    if (name === 'guide') mark('guide');
    location.assign(a.href);
  }
  if (portal) {
    portal.addEventListener('portal:hit', e => act(e.detail.id));
    portal.addEventListener('portal:ready', () => { const p = P(); if (reading) p.setRoom('inside'); else p.setStep(at()); });
    steps.forEach(a => {
      a.addEventListener('click', e => {
        if (!a.hasAttribute('href')) return e.preventDefault();
        if (!plain(e)) return;
        e.preventDefault();
        const p = P(); if (p && p.room === 'street') p.enter(a.dataset.step); else act(a.dataset.step);   // the scene plays the way in, then says portal:hit
      });
      a.addEventListener('focus', () => { const p = P(); if (p && p.room === 'street') p.look(a.dataset.step); });
    });
    paintSteps();
  }

  // ---- a lesson opens in place: no reload, and no row or button that leads to the page you are already on
  const urlFor = slug => { const q = new URLSearchParams(location.search); slug ? q.set('l', slug) : q.delete('l'); const t = q.toString(); return location.pathname + (t ? `?${t}` : ''); };
  function paintRows() {
    const rl = $('.d-reads'); if (!rl) return;
    rl.replaceChildren(...reads.map(l => {
      const here = l.slug === reading, a = el(here ? 'span' : 'a', 'btn-ghost');
      if (here) a.setAttribute('aria-current', 'true'); else { a.href = `?l=${encodeURIComponent(l.slug)}`; a.addEventListener('click', e => { if (plain(e)) { e.preventDefault(); openLesson(l.slug, true); } }); }
      a.append(el('b', '', l.title), el('span', 'muted', here ? 'reading' : 'read →'));
      return a;
    }));
  }
  function paintNext() {
    const out = [], i = reads.findIndex(l => l.slug === reading), after = reads[i + 1];
    const link = (cls, text, href) => { const a = el('a', cls); a.href = href; a.append(`${text} `, arrow()); return a; };
    if (portal && next.guide) {            // Free Street: out to the first free guide, opened, then on to the next district
      const g = link('btn is-next', 'first guide', `/free?src=street#read=${encodeURIComponent(next.guide.id)}`);
      g.addEventListener('click', () => { mark('door'); mark('guide'); });
      out.push(g);
    } else if (after) {
      const b = link('btn', `next: ${after.title}`, `?l=${encodeURIComponent(after.slug)}`);
      b.addEventListener('click', e => { if (plain(e)) { e.preventDefault(); openLesson(after.slug, true); } });
      out.push(b);
    }
    if (!after && next.district) { const d = link(out.length ? 'btn-ghost' : 'btn', `next district: ${next.district.name}`, `/d/${next.district.id}`); d.addEventListener('click', () => mark('door')); out.push(d); }
    if (!out.length) out.push(link('btn', 'the guides', '/free?src=district'));
    nextEl.replaceChildren(...out);
  }
  async function openLesson(slug, push) {
    if (!reads.some(l => l.slug === slug)) { if (!reads.length && portal) slug = first(); else return; }
    if (slug === reading) return;
    $('.d-error').hidden = true;
    let x; const mine = ++asked;   // two quick taps: only the last one asked for is shown
    try { x = await fetch(`/api/lesson?d=${encodeURIComponent(id)}&s=${encodeURIComponent(slug)}&k=${K}`).then(r => r.json()); if (!x.ok) throw 0; }
    catch { if (mine !== asked) return; $('.d-error').hidden = false; const p = P(); if (p) p.setRoom('street', { step: at() }); return; }
    if (mine !== asked) return;
    reading = slug;
    titleEl.textContent = x.title;
    bodyEl.innerHTML = x.html;   // rendered and escaped at build time; no raw HTML from authors. The server turns written-out addresses into links.
    $('.d-open').hidden = false; art.hidden = false;
    const st = history.state || {};
    if (push) { try { history.pushState({ l: slug, n: (st.n || 0) + 1, direct: !!st.direct }, '', urlFor(slug)); } catch {} }
    else if (!st.l) { try { history.replaceState({ l: slug, n: 0, direct: true }, '', location.href); } catch {} }   // arrived by a link straight to a lesson: the list is not behind us   // n: how many lessons deep, so the way out can step back that far
    paintRows(); paintNext(); paintSteps();
    const p = P(); if (p) p.setRoom('inside'); else if (portal) portal.dataset.room = 'inside';
    art.classList.remove('is-arriving'); void art.offsetWidth; art.classList.add('is-arriving');
    if (portal) scrollTo({ top: 0 }); else art.scrollIntoView({ block: 'start' });
    titleEl.tabIndex = -1; titleEl.focus({ preventScroll: true });
    // read to the end = this step is done: the next one lights up
    if (seen) seen.disconnect();
    if (portal && 'IntersectionObserver' in window) { seen = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { mark('door'); seen.disconnect(); } }, { threshold: 0.6 }); seen.observe(nextEl); }
  }
  function closeLesson(push, here) {
    asked++;
    if (!reading) return;
    // the way out goes BACK through the lessons opened here, so the browser's own back button never reopens one you just left
    const st = history.state || {}, n = push && !here && !st.direct && st.n;
    if (n > 0) { try {
      const was = reading; history.go(-n);   // popstate brings us back here with push = false
      setTimeout(() => { if (reading === was) closeLesson(true, true); }, 700);   // a browser that would not step back: close it here instead
      return;
    } catch {} }
    reading = ''; art.hidden = true; bodyEl.replaceChildren();
    if (seen) seen.disconnect();
    if (push) { try { history.replaceState({}, '', urlFor('')); } catch {} }   // opened by a link straight to the lesson: nothing to step back to
    paintRows(); paintSteps();
    const p = P(); if (p) p.setRoom('street', { step: at() }); else if (portal) portal.dataset.room = 'street';
    const to = portal ? steps[at()] : $('.d-reads a');
    if (portal) scrollTo({ top: 0 }); else { const w = $('.d-lessons-wrap'); if (w) w.scrollIntoView({ block: 'start' }); }
    if (to) to.focus({ preventScroll: true });
  }
  const back = art.querySelector('.d-back');
  if (back) back.addEventListener('click', () => closeLesson(true));
  const follow = () => { const want = new URLSearchParams(location.search).get('l') || ''; if (want && want !== reading) openLesson(want, false); else if (!want) closeLesson(false); };
  addEventListener('popstate', follow);

  fetch(`/api/district?d=${encodeURIComponent(id)}&k=${K}`).then(r => r.json()).then(j => {
    if (!j.ok) throw 0;
    const gate = document.querySelector('.gate[data-id]');
    if (!j.open) {
      $('.d-locked').hidden = false;
      const d = j.district, st = gate && gate.querySelector('.gate-status');
      if (st) st.textContent = `opens with ${d.kind === 'all-access pass' ? 'the' : 'an'} ${d.kind} · $${Math.round(d.price / 100)}`;
      return;
    }
    if (gate) { gate.classList.replace('gate--locked', 'gate--open'); gate.querySelector('.gate-status').textContent = 'open'; }
    $('.d-open').hidden = false;
    const who = $('.d-who');
    if (who) { if (j.email) who.textContent = j.email; else { const b = box.querySelector('.readout b'); if (b) b.textContent = 'open to everyone'; } }
    const ul = $('.d-files');
    if (ul) { for (const g of j.guides) { const li = document.createElement('li'); const a = document.createElement('a'); a.href = g.url; a.textContent = g.title; li.append(a); ul.append(li); }
      $('.d-files-wrap').hidden = !j.guides.length; }
    const lv = $('.d-lessons');
    if (lv) for (const l of j.lessons || []) {
      const f = document.createElement('figure'); f.className = 'lesson';
      const fr = document.createElement('iframe'); fr.loading = 'lazy'; fr.title = l.title; fr.allow = 'encrypted-media; picture-in-picture'; fr.allowFullscreen = true;
      fr.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(l.youtube)}`;
      const c = document.createElement('figcaption'); c.textContent = l.title; f.append(fr, c); lv.append(f);
    }
    reads = j.reads || []; next = j.next || next;
    const g2 = stepOf('guide'); if (g2 && next.guide) g2.href = `/free?src=street#read=${encodeURIComponent(next.guide.id)}`;
    const d3 = stepOf('lab'); if (d3 && next.district) d3.href = `/d/${next.district.id}`;
    paintRows(); paintSteps();
    const wrap = $('.d-lessons-wrap'); if (wrap) wrap.hidden = !((j.lessons || []).length || reads.length);
    follow();
  }).catch(() => {
    const st = document.querySelector('.gate[data-id] .gate-status'); if (st) st.textContent = 'pass check unavailable';
    if (!portal) { $('.d-error').hidden = false; return; }
    follow();   // Free Street needs no pass: its path still works, and its start page is asked for on its own
  });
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
