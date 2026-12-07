// wyattworldwide.com/free: the guide cards. A card's front is in the page (ww/free.html, generated). This file does
// the rest: the carousel, unlocking a card (the lock opens, the card turns over, its back shows the guide's tips),
// the full guide over the whole page, Stripe Checkout for the upgrades, and the "new guides" email box.
// WHAT OPENS IS THE SERVER'S CALL. A free guide is open to everyone. A paid guide's tips and text come from
// /api/g?id=<id>&card=1 only when this device's signed library cookie holds it (api/g.js is the lock). Nothing of a
// locked guide is in this page or this file.
(() => {
  const $ = id => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const B = location.pathname.startsWith('/ww/') ? '/ww' : ''; // a preview address serves these pages under /ww
  const slides = [...document.querySelectorAll('.gc-slide')];
  const slideOf = id => slides.find(s => s.dataset.guide === id);
  const isFree = s => s.hasAttribute('data-free'), isPass = s => s.hasAttribute('data-pass');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const SORRY = 'Something went wrong. Please try again, or email wyatt@teroir.com.';
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const arrow = () => { const a = el('span', '', '→'); a.setAttribute('aria-hidden', 'true'); return a; };

  // ---- the carousel: swipe (native scroll with snap), arrow buttons, arrow keys, a count
  const track = $('gc-track'), count = $('gc-count'), prev = $('gc-prev'), next = $('gc-next');
  const wide = matchMedia('(min-width:760px)');
  let active = 0;
  const go = i => {
    const k = Math.max(0, Math.min(slides.length - 1, i));
    const s = slides[k], left = wide.matches ? s.offsetLeft - track.offsetLeft - 16 : s.offsetLeft - track.offsetLeft - (track.clientWidth - s.offsetWidth) / 2;
    track.scrollTo({ left, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  const paint = () => {
    const x = track.scrollLeft + (wide.matches ? 16 : track.clientWidth / 2);
    let best = 0, gap = Infinity;
    slides.forEach((s, i) => { const at = s.offsetLeft - track.offsetLeft + (wide.matches ? 0 : s.offsetWidth / 2), d = Math.abs(at - x); if (d < gap) { gap = d; best = i; } });
    if (track.scrollLeft >= track.scrollWidth - track.clientWidth - 2) best = slides.length - 1;
    active = best;
    const text = `${String(best + 1).padStart(2, '0')} / ${slides.length}`;
    if (count.textContent !== text) count.textContent = text;
    prev.disabled = best === 0; next.disabled = best === slides.length - 1;
  };
  if (track && slides.length) {
    let rf = 0;
    track.addEventListener('scroll', () => { if (!rf) rf = requestAnimationFrame(() => { rf = 0; paint(); }); }, { passive: true });
    prev.addEventListener('click', () => go(active - 1));
    next.addEventListener('click', () => go(active + 1));
    track.addEventListener('keydown', e => {
      if (e.target.closest('input,select,textarea,.gc-tips')) return;   // the tips window scrolls with its own keys
      const to = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: slides.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); go(to);
    });
    addEventListener('resize', paint);
    paint();
  }
  const showSlide = id => { const i = slides.indexOf(slideOf(id)); if (i >= 0) go(i); };
  // ---- the room (ww/room.js) brings the sheet up on a thing: a book is its card, the note on the counter is "start here"
  const jump = id => { const s = slideOf(id); if (!s) return; track.scrollTo({ left: wide.matches ? s.offsetLeft - track.offsetLeft - 16 : s.offsetLeft - track.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: 'auto' }); };
  let startAsked = false;
  async function startHere() {
    const box = $('start'); if (!box || startAsked) return; startAsked = true;
    try {
      const x = await fetch('/api/lesson?d=free-street&s=start-here&k=').then(r => r.json()); if (!x.ok) throw 0;
      $('start-h').textContent = x.title; $('start-body').innerHTML = x.html;   // rendered and escaped on the server at build time, never visitor text
      box.hidden = false;
      try { const w = JSON.parse(localStorage.getItem('ww-walk') || '{}') || {}; if (!w.door) { w.door = 1; localStorage.setItem('ww-walk', JSON.stringify(w)); } } catch {}
    } catch { startAsked = false; $('start-h').textContent = 'start here'; $('start-body').textContent = SORRY; box.hidden = false; }
  }
  document.addEventListener('ww:open', e => { const d = e.detail || {}; if (d.show === 'guides' && d.id) { jump(d.id); requestAnimationFrame(() => jump(d.id)); } else if (d.show === 'note') startHere(); });

  // ---- where the visitor came from (ManyChat link: /free?src=manychat)
  let src = (qs.get('src') || qs.get('utm_source') || '').replace(/[^\w.\-]/g, '').slice(0, 60);
  if (!src && document.referrer) { try { const h = new URL(document.referrer).hostname; if (!h.endsWith('teroir.com') && !h.endsWith('wyattworldwide.com')) src = h.replace(/^www\./, ''); } catch {} }
  if (!src && /^[a-z2-9]{8}$/.test(qs.get('r') || '')) src = 'share';   // an old share link: it lands here like any visit
  document.querySelectorAll('.gd-src').forEach(i => { i.value = src; });

  // ---- the cards this device has opened before (only a memory of taps: the server still decides what a card may show)
  const KEY = 'ww-opened';
  const opened = new Set((() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(x => typeof x === 'string'); } catch { return []; } })());
  const remember = (id, yes = true) => { yes ? opened.add(id) : opened.delete(id); try { localStorage.setItem(KEY, JSON.stringify([...opened].slice(-40))); } catch {} glow(id, yes); };

  // ---- in the room (12-07): a guide glows once this device has opened it (free) or holds it (bought), and the chain
  // across THE DEN drops once the pass is held here. No accounts: the device remembers (the server still decides what a
  // card may show; a memory only lights a book).
  const OWN = 'ww-owned', DEN = 'ww-den';
  const owned = new Set((() => { try { return JSON.parse(localStorage.getItem(OWN) || '[]').filter(x => typeof x === 'string'); } catch { return []; } })());
  let denOpen = (() => { try { return localStorage.getItem(DEN) === '1'; } catch { return false; } })();
  const roomEl = document.getElementById('room');
  const withRoom = f => { if (!roomEl) return; if (roomEl.portal) f(roomEl.portal); else roomEl.addEventListener('portal:ready', () => f(roomEl.portal), { once: true }); };
  function glow(id, on = true) { withRoom(p => { p.setLight(`g-${id}`, on); if (on && owned.has(id)) p.setLight(`b-${id}`, true); }); }
  function dropChain() { withRoom(p => { p.setLight('chain', false); p.setLight('chain-down', true); }); }
  function own(ids, pass) {
    for (const id of ids) owned.add(id);
    if (pass) denOpen = true;
    try { localStorage.setItem(OWN, JSON.stringify([...owned].slice(-40))); if (denOpen) localStorage.setItem(DEN, '1'); } catch {}
    for (const id of ids) glow(id);
    if (denOpen) dropChain();
  }
  for (const id of opened) glow(id);
  own([...owned], denOpen);

  // ---- a card's front: its state, its one button, its status line
  // state: 'locked' (as generated) | 'yours' (paid for, not opened here yet) | 'open'
  const stateOf = s => s.dataset.state || 'locked';
  const goOf = s => s.querySelector('.gc-front .gc-go');
  function label(s, text) {
    const b = goOf(s), first = b.firstChild;
    if (first && first.nodeType === 1) first.textContent = text; else if (first) first.textContent = `${text} `;
  }
  function setState(s, state) {
    s.dataset.state = state;
    s.querySelector('.gc-front .gc-lock').textContent = state === 'open' ? 'open' : 'yours';
    s.querySelector('.gc-front .gd-price').textContent = state === 'open' ? (isFree(s) ? 'free' : 'yours') : '';
    label(s, state === 'open' ? 'open' : 'unlock');
  }
  // a card opened on an earlier visit: the cover is clear and the button turns it over
  const showOpen = s => { if (stateOf(s) === 'open') return; setState(s, 'open'); if (!s.hasAttribute('data-open')) s.setAttribute('data-open', ''); };

  // ---- the guide behind a card, from the server: { name, title, tips: [{ h, p }], html }
  const cards = new Map();
  function load(id) {
    if (!cards.has(id)) {
      cards.set(id, fetch(`/api/g?id=${encodeURIComponent(id)}&card=1`, { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then(async r => {
        const j = await r.json().catch(() => ({}));
        if (r.status === 403) throw new Error('locked');
        if (!r.ok || !j.ok) throw new Error('read');
        return j;
      }).catch(e => { cards.delete(id); throw e; }));
    }
    return cards.get(id);
  }

  // ---- the back of a card: its name, a small window of tips to skim, and the way into the full guide
  function backOf(s) {
    let back = s.querySelector('.gc-back');
    if (back) return back;
    const name = s.querySelector('.gc-front h2').textContent;
    back = el('div', 'gc-card gc-back'); back.inert = true;
    const head = el('div', 'gc-backhead');
    const strip = el('p', 'gc-status'); strip.append(el('b', '', s.querySelector('.gc-front .gc-status b').textContent), el('span', 'gc-lock', 'open'));
    const turn = el('button', 'gc-turn', '↺'); turn.type = 'button'; turn.setAttribute('aria-label', `Turn the ${name} card back over`);
    head.append(strip, turn);
    const tips = el('div', 'gc-tips'); tips.tabIndex = 0; tips.setAttribute('role', 'region'); tips.setAttribute('aria-label', `Tips from ${name}. Scroll to skim them.`);
    tips.append(el('p', 'gc-wait', 'opening…'));
    const read = el('button', 'btn gc-read'); read.type = 'button'; read.append('read the full guide ', arrow()); read.disabled = true;
    back.append(head, el('h3', 'gc-name', name), tips, read);
    s.querySelector('.gc-flip').append(back);
    turn.addEventListener('click', () => turnTo(s, 'front'));
    read.addEventListener('click', () => openReader(s, read));
    // a tap on the tips opens the full guide; a swipe or a scroll is not a tap, and the browser sends no click for one
    tips.addEventListener('click', () => { if (!String(getSelection ? getSelection() : '')) openReader(s, tips); });
    tips.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); openReader(s, tips); } });
    return back;
  }
  function fill(s, d) {
    s._card = d;
    const back = backOf(s), tips = back.querySelector('.gc-tips'), ol = el('ol', 'gc-tiplist');
    for (const t of d.tips) { const li = el('li'); li.append(el('b', '', t.h), el('span', '', t.p)); ol.append(li); }
    tips.replaceChildren(ol, el('p', 'gc-more', 'tap to read the full guide'));
    back.querySelector('.gc-read').disabled = false;
  }
  function turnTo(s, side, focus = true) {
    const front = s.querySelector('.gc-front'), back = backOf(s);
    s.dataset.side = side;
    front.inert = side === 'back'; back.inert = side !== 'back';     // the hidden side takes no focus and no taps
    if (focus) (side === 'back' ? back.querySelector('.gc-tips') : goOf(s)).focus({ preventScroll: true });
  }

  // ---- unlock: the lock opens (ww/cards.js draws it), the card turns over, the tips arrive
  const buyMsg = $('gd-buy-msg');
  // quick: no lock animation and no focus move (a link straight to a guide). -> true when the card's guide arrived
  async function unlock(s, quick) {
    if (s.dataset.busy) return false;
    s.dataset.busy = '1'; buyMsg.textContent = '';
    const id = s.dataset.guide, first = stateOf(s) !== 'open', still = quick || calm.matches, data = load(id);
    data.catch(() => {});                                            // handled below; never an unhandled rejection
    backOf(s);
    if (first) { s.setAttribute('data-open', still ? '' : 'now'); setState(s, 'open'); remember(id); await wait(still ? 0 : 900); }
    turnTo(s, 'back', !quick);
    let ok = true;
    try { fill(s, await data); }
    catch (e) {
      ok = false; turnTo(s, 'front', !quick);
      if (e.message === 'locked' && !isFree(s)) relock(s, quick);
      else buyMsg.textContent = "That guide didn't open just now. Please try again in a minute.";
    }
    delete s.dataset.busy;
    return ok;
  }
  // the server says this device does not hold the guide after all (a cleared or expired cookie): back to the buy button
  function relock(s, quiet) {
    const id = s.dataset.guide, f = s.querySelector('form');
    remember(id, false); delete s.dataset.state; s.removeAttribute('data-open');
    s.querySelector('.gc-front .gc-lock').textContent = 'locked';
    if (f) { const usd = f.dataset.usd || ''; s.querySelector('.gc-front .gd-price').textContent = usd; goOf(s).firstChild.replaceChildren('unlock · ', el('span', 'gc-amt', usd)); }
    if (!quiet) buyMsg.textContent = 'Open the link in your email on this device to unlock that guide again.';
  }
  slides.forEach(s => { const f = s.querySelector('form'); if (f) f.dataset.usd = f.querySelector('.gd-price').textContent; });

  // one listener for every card's button: unlock or turn over, or (a locked upgrade) let the form go to Checkout
  track.addEventListener('click', e => {
    const b = e.target.closest('.gc-front .gc-go'), s = b && b.closest('.gc-slide');
    if (!s || isPass(s)) return;
    if (stateOf(s) === 'locked' && !isFree(s)) return;               // a locked upgrade: buy
    e.preventDefault(); unlock(s);
  });

  // ---- the full guide, over the whole page. The address becomes /free#read=<id>: back returns to the card, and a
  // reload or a shared link comes back to this page, which opens the same guide again (the server checks again).
  // (Not /g/<id>: that address is the server's own guide page, which runs no script, so after a reload there the
  // back button would change the address and leave the page as it was.)
  const gr = $('gr'), rest = [document.querySelector('header.hud'), $('main'), document.querySelector('footer.foot')].filter(Boolean);
  const hashId = () => { const m = /^#read=([a-z0-9-]{1,60})$/.exec(location.hash); return m && slideOf(m[1]) && !isPass(slideOf(m[1])) ? m[1] : ''; };
  let reading = null, cameFrom = null, pushed = false;
  function showReader(s, from) {
    const d = s._card;
    if (!d || reading) return false;
    reading = s; cameFrom = from || null;
    $('gr-kicker').textContent = `${s.querySelector('.gc-front .gc-status b').textContent} · ${d.name}`;
    $('gr-h').textContent = d.title;
    $('gr-body').innerHTML = d.html;   // the guide page's own HTML, built on the server at release time (scripts/guides_web.py), never visitor text
    const pdf = `/api/g?id=${encodeURIComponent(d.id)}&pdf=1`; $('gr-pdf').href = pdf; $('gr-pdf2').href = pdf;
    gr.hidden = false; gr.scrollTop = 0;
    document.documentElement.classList.add('gr-on');
    rest.forEach(x => { x.inert = true; });
    if (from && gr.animate && !calm.matches) {
      const r = from.getBoundingClientRect(), W = innerWidth, H = innerHeight;
      gr.animate([{ transform: `translate(${r.left}px,${r.top}px) scale(${r.width / W},${r.height / H})`, opacity: 0.5 }, { transform: 'none', opacity: 1 }],
        { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    $('gr-h').focus({ preventScroll: true });
    return true;
  }
  function openReader(s, from) {
    if (!showReader(s, from)) return;
    try { history.pushState({ read: s.dataset.guide }, '', `#read=${s.dataset.guide}`); pushed = true; } catch { pushed = false; }
  }
  function shutReader() {
    if (!reading) return;
    const s = reading, from = cameFrom; reading = null; cameFrom = null; pushed = false;
    gr.hidden = true; $('gr-body').replaceChildren();
    document.documentElement.classList.remove('gr-on');
    rest.forEach(x => { x.inert = false; });
    const to = from && from.isConnected ? from : s.querySelector(s.dataset.side === 'back' ? '.gc-tips' : '.gc-front .gc-go');
    if (to) to.focus({ preventScroll: true });
  }
  // back fires popstate, which shuts it. Opened straight from a link there is no step back on this page: drop the #read part.
  const closeReader = () => { if (pushed) return history.back(); try { history.replaceState(null, '', location.pathname + location.search); } catch {} shutReader(); };
  $('gr-close').addEventListener('click', closeReader);
  addEventListener('keydown', e => { if (e.key === 'Escape' && reading) { e.preventDefault(); closeReader(); } });
  // the address decides: #read=<id> shows that guide (if this device may read it), anything else shows the cards
  async function follow() {
    const id = hashId(), s = id && slideOf(id);
    if (!s) return shutReader();
    if (reading === s) return;
    shutReader(); showSlide(id);
    if (!isFree(s) && stateOf(s) === 'locked') return;              // a locked upgrade: its card, and nothing more
    if ((s._card || await unlock(s, true)) && hashId() === id && showReader(s, null)) pushed = !!(history.state && history.state.read === id);   // a step this page made: back undoes it
  }
  addEventListener('popstate', follow);

  // ---- 24-hour $29 offer link from an earlier free-guide email: /free?offer=<token>. The server checks the token; this only shows the price.
  const offer = qs.get('offer');
  let offerEnd = 0, offerEmail = '';
  try { ({ x: offerEnd, e: offerEmail } = JSON.parse(atob(offer.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')))); } catch {}
  const upgrades = [...document.querySelectorAll('.gc-slide form[data-guide]')].filter(f => f.dataset.guide !== 'bundle');
  if (offerEnd > Date.now()) {
    upgrades.forEach(f => {
      f.insertAdjacentHTML('beforeend', '<input type="hidden" name="offer">'); f.elements.offer.value = offer;
      const p = f.querySelector('.gd-price'), was = p.textContent; p.textContent = ''; const s = document.createElement('s'); s.textContent = was; p.append(s, '$29 · 24 hours');
      f.querySelector('.gc-amt').textContent = '$29'; f.dataset.usd = '$29';
    });
    if (upgrades[0]) addEventListener('load', () => showSlide(upgrades[0].dataset.guide));
  }

  // ---- buy: one tap. The plain form post goes to Stripe, which asks for the email. An offer link carries its own
  // email, which is locked into Checkout (a wallet can't swap it).
  document.querySelectorAll('.gc-slide form').forEach(f => f.addEventListener('submit', async e => {
    const s = f.closest('.gc-slide'), btn = f.querySelector('button.gc-go');
    if (!btn || stateOf(s) !== 'locked') { e.preventDefault(); return; }   // already this device's: the button unlocks it instead
    const typed = offerEnd > Date.now() && f.elements.offer ? offerEmail : '';
    if (!/^\S+@\S+\.\S+$/.test(typed)) return;
    e.preventDefault(); btn.disabled = true; buyMsg.textContent = '';
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(new FormData(f)), email: typed }) });
      const j = await r.json();
      if (j.url) { location.href = j.url; return; }
    } catch {}
    btn.disabled = false; f.submit();
  }));

  // ---- the library: which upgrades this device holds (the server's answer, from its signed cookie)
  function openPass(slide, href, text) {
    if (!slide || slide.hasAttribute('data-open')) return;
    const a = el('a', 'btn-ghost gc-go'); a.href = href; a.append(`${text} `, arrow());
    goOf(slide).replaceWith(a);
    slide.querySelector('.gc-lock').textContent = 'open';
    slide.querySelector('.gd-price').textContent = 'yours';
    slide.dataset.state = 'open'; slide.setAttribute('data-open', ''); // ww/cards.js sees this and lets the dots settle into the cover
  }
  async function library() {
    try {
      // passes this device already keeps from a district link (ww/district.js): the server checks them and signs the device in
      let passes = [];
      try { passes = JSON.parse(localStorage.getItem('ww-passes') || '[]').filter(p => typeof p === 'string'); } catch {}
      const r = passes.length
        ? await fetch('/api/library', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: passes }) })
        : await fetch('/api/library');
      const j = await r.json();
      if (!j.ok) return;
      { const room = document.getElementById('room'), lit = p => { for (const id of j.open || []) p.setLight(`b-${id}`, true); };   // in the room, a book that is yours is lit like the free ones
        if (room && room.portal) lit(room.portal); else if (room) room.addEventListener('portal:ready', () => lit(room.portal), { once: true }); }
      own(j.open || [], (j.passes || []).includes('rooftop-hq'));   // and it glows, now and on the next visit
      for (const id of j.open || []) {
        const s = slideOf(id);
        if (!s || isFree(s) || stateOf(s) !== 'locked') continue;
        if (opened.has(id)) showOpen(s); else setState(s, 'yours');
      }
      if ((j.passes || []).includes('rooftop-hq')) {
        // The district page opens with the pass link this device keeps. A device signed in by the library link alone
        // keeps none, so its card says what is true and goes back to the first guide.
        const kept = (j.kept || []).includes('rooftop-hq'), card = slideOf('bundle');
        openPass(card, kept ? `${B}/d/rooftop-hq` : '#guides', kept ? 'open Rooftop HQ' : 'every guide is open');
        if (!kept && card) goOf(card).addEventListener('click', () => go(0));
      }
    } catch {}
  }
  // free guides opened here before: clear at once (they are open to everyone, so there is nothing to ask)
  slides.forEach(s => { if (isFree(s) && opened.has(s.dataset.guide)) showOpen(s); });
  if (qs.get('link') === 'old') buyMsg.textContent = 'That link is not valid or has expired. Reply to the email it came in and Wyatt will send you a fresh one.';
  // an older copy of this page (still in a browser's cache) can send the old email form: say what happened
  else if (qs.get('sent') === '1') buyMsg.textContent = 'Your guide is on its way to your inbox. Every free guide is open here now too: tap unlock.';
  else if (qs.get('claimed') === '1') buyMsg.textContent = 'That email already has its guide. Every free guide is open here now: tap unlock.';
  const want = qs.get('guide') && slideOf(qs.get('guide')) ? qs.get('guide') : '';
  if (want) addEventListener('load', () => showSlide(want));

  // ---- back from Stripe: /free?paid=<session id>. The order check also signs this device in; the new card unlocks itself.
  const paid = qs.get('paid'), done = $('gd-done');
  if (paid) {
    done.hidden = false;
    fetch(`/api/order?session=${encodeURIComponent(paid)}`).then(r => r.json()).then(async j => {
      if (!j.ok) throw 0;
      $('gd-done-p').textContent = `Your guides are open above, and the links are in your inbox at ${j.email} too.`;
      const ul = $('gd-links');
      if (j.pass) { const li = el('li'), a = el('a', '', `Enter ${j.pass.name} →`); a.href = j.pass.url; li.append(a); ul.append(li); }
      for (const l of j.links) { const li = el('li'), a = el('a', 'more', `Download: ${l.title}`); a.href = l.url; li.append(a); ul.append(li); }
      await library();
      const s = j.links[0] && slideOf(j.links[0].id);
      if (s) { showSlide(s.dataset.guide); if (j.links.length === 1 && stateOf(s) === 'yours') { await wait(calm.matches ? 0 : 700); unlock(s); } }
    }).catch(() => { $('gd-done-p').textContent = "Your payment went through. If the guides aren't in your inbox in a few minutes, email wyatt@teroir.com and I'll send them right away."; library(); });
  } else library().then(() => { if (hashId()) follow(); });         // a link straight to a guide: once the server has said what this device holds

  // ---- "get new guides first": one email box. The server sends a confirm email; nothing is kept until it is confirmed.
  const nf = $('nw-form'), nmsg = $('nw-msg');
  const newsDone = () => { nf.hidden = true; $('nw-done').hidden = false; };
  $('nw-t').value = Date.now();
  if (qs.get('news') === 'sent') newsDone();
  nf.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(nf));
    if (!/^\S+@\S+\.\S+$/.test(data.email || '')) { nmsg.textContent = 'Please enter a valid email.'; return; }
    const btn = nf.querySelector('button'); btn.disabled = true; nmsg.textContent = 'Sending…';
    try {
      const r = await fetch('/api/waitlist?list=news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) newsDone();
      else nmsg.textContent = { email: 'Please check your email address.', fast: 'That was quick. Please tap the button again.', busy: 'Too many tries from this network today. Please try again tomorrow.' }[j.error] || SORRY;
    } catch { nmsg.textContent = SORRY; }
    btn.disabled = false;
  });

  // ---- an old share link whose bonus guide is waiting (/free?me=<token>): the pick screen. Nobody new starts a share
  // link now that free guides need no email; this only lets an earned bonus be collected.
  const me = qs.get('me');
  if (me) fetch(`/api/claim?me=${encodeURIComponent(me)}`).then(r => r.json()).then(d => {
    if (!d.ok || d.bonus !== 'open' || !d.choices.length) return;
    const list = $('sh-pick'), bf = $('sh-bonus'), smsg = $('sh-msg');
    d.choices.forEach((c, i) => { const l = el('label'), inp = el('input'), sp = el('span'); inp.type = 'radio'; inp.name = 'guide'; inp.value = c.id; inp.checked = !i; sp.append(el('b', '', c.title)); l.append(inp, sp); list.append(l); });
    $('share').hidden = false;
    bf.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = bf.querySelector('button'); btn.disabled = true; smsg.textContent = 'Sending…';
      try {
        const r = await (await fetch('/api/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bonus: me, guide: new FormData(bf).get('guide') }) })).json();
        if (r.ok) { bf.hidden = true; smsg.textContent = 'Your bonus guide is on its way. Check your inbox.'; }
        else { smsg.textContent = r.error === 'sent' ? 'Your bonus guide was already sent. Check your inbox.' : SORRY; btn.disabled = false; }
      } catch { smsg.textContent = SORRY; btn.disabled = false; }
    });
  }).catch(() => {});
})();
