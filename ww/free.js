// wyattworldwide.com/free: the guide carousel, the free day pass form, Stripe Checkout for the rest, links after payment.
// What is open on this device comes from the server (/api/library reads the signed, httpOnly library cookie). This file
// only shows it: an open card links to the guide's page, and the server checks again there (api/g.js is the lock).
(() => {
  const $ = id => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const B = location.pathname.startsWith('/ww/') ? '/ww' : ''; // a preview address serves these pages under /ww
  const slides = [...document.querySelectorAll('.gc-slide')];
  const slideOf = id => slides.find(s => s.dataset.guide === id);
  const TITLES = {};
  slides.forEach(s => { TITLES[s.dataset.guide] = s.querySelector('h2').textContent; });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SORRY = 'Something went wrong. Please try again, or email wyatt@teroir.com.';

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
      if (e.target.closest('input,select,textarea')) return;
      const to = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: slides.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); go(to);
    });
    addEventListener('resize', paint);
    paint();
  }
  const showSlide = id => { const i = slides.indexOf(slideOf(id)); if (i >= 0) go(i); };

  // ---- where the visitor came from (ManyChat link: /free?src=manychat)
  let src = (qs.get('src') || qs.get('utm_source') || '').replace(/[^\w.\-]/g, '').slice(0, 60);
  if (!src && document.referrer) { try { const h = new URL(document.referrer).hostname; if (!h.endsWith('teroir.com') && !h.endsWith('wyattworldwide.com')) src = h.replace(/^www\./, ''); } catch {} }
  $('gd-src').value = src;
  document.querySelectorAll('.gd-src').forEach(i => { i.value = src; });
  $('gd-t').value = Date.now();
  // a friend's share link: /free?r=<code>. Kept for this visit so a reload still credits them.
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };
  const ref = (qs.get('r') || ss.get('wr-ref') || '').toLowerCase().replace(/[^a-z2-9]/g, '').slice(0, 8);
  if (ref.length === 8) { $('gd-ref').value = ref; ss.set('wr-ref', ref); if (!src) { src = 'share'; $('gd-src').value = src; } }

  // ---- the free day pass: a free card picks its guide in the form; the form sends it
  const form = $('gd-form'), msg = $('gd-msg'), done = $('gd-done'), pick = $('gd-pick'), email = $('gd-email');
  const isFree = id => [...pick.options].some(o => o.value === id);
  document.querySelectorAll('.gc-go[data-pick]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    pick.value = a.dataset.pick;
    if (form.hidden) { done.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); return; }
    form.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
    email.focus({ preventScroll: true });
  }));
  const want = qs.get('guide') && TITLES[qs.get('guide')] ? qs.get('guide') : '';
  if (want && isFree(want)) pick.value = want;
  if (want) addEventListener('load', () => showSlide(want));

  const show = (h, p) => { form.hidden = true; done.hidden = false; $('gd-done-h').textContent = h; $('gd-done-p').textContent = p; };
  const claimed = id => show('This email already has its day pass.',
    `${id && TITLES[id] ? `It got "${TITLES[id]}". ` : ''}Check your inbox for the link, or see the upgrades above.`);

  // the share block: your link, how many friends count so far, and the bonus pick once 3 count. Numbers come from the server.
  const sh = $('share');
  async function loadShare(me) {
    try {
      const d = await (await fetch(`/api/claim?me=${encodeURIComponent(me)}`)).json();
      if (!d.ok) return;
      sh.hidden = false;
      $('sh-link').value = d.link;
      const f = d.friends;
      $('sh-count').textContent = f >= 10 ? `${f} friends so far. You unlocked every guide. Check your inbox.`
        : f >= 3 ? `${f} friends so far. You unlocked a bonus guide. ${10 - f} more to unlock every guide.`
        : `${f} of 3 friends so far.`;
      if (d.bonus === 'open' && d.choices.length) {
        const list = $('sh-pick');
        d.choices.forEach((c, i) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="guide"${i ? '' : ' checked'}><span><b></b></span>`;
          l.querySelector('input').value = c.id; l.querySelector('b').textContent = c.title; list.appendChild(l); });
        const bf = $('sh-bonus'); bf.hidden = false;
        bf.addEventListener('submit', async e => {
          e.preventDefault();
          const btn = bf.querySelector('button'); btn.disabled = true; $('sh-msg').textContent = 'Sending…';
          try {
            const r = await (await fetch('/api/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bonus: me, guide: new FormData(bf).get('guide') }) })).json();
            if (r.ok) { bf.hidden = true; $('sh-msg').textContent = 'Your bonus guide is on its way. Check your inbox.'; }
            else { $('sh-msg').textContent = r.error === 'sent' ? 'Your bonus guide was already sent. Check your inbox.' : SORRY; btn.disabled = false; }
          } catch { $('sh-msg').textContent = SORRY; btn.disabled = false; }
        });
      } else if (d.bonus === 'sent') $('sh-msg').textContent = 'Your bonus guide was sent. Check your inbox.';
    } catch {}
  }
  $('sh-copy').addEventListener('click', async () => {
    const i = $('sh-link');
    try { await navigator.clipboard.writeText(i.value); } catch { i.select(); document.execCommand && document.execCommand('copy'); }
    $('sh-copy').textContent = 'copied'; setTimeout(() => { $('sh-copy').textContent = 'copy link'; }, 2000);
  });
  if (qs.get('me')) loadShare(qs.get('me'));

  if (qs.get('sent')) show('Check your inbox.', "Your day pass is on its way. If it's not there in a few minutes, look in spam or promotions.");
  if (qs.get('claimed')) claimed();

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!/^\S+@\S+\.\S+$/.test(data.email || '')) { msg.textContent = 'Please enter a valid email.'; return; }
    const btn = form.querySelector('button'); btn.disabled = true; msg.textContent = 'Sending…';
    try {
      const r = await fetch('/api/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) {
        if (j.me) loadShare(j.me);
        show('Check your inbox.', `"${TITLES[data.guide]}" is on its way to ${data.email}. Open the link in that email on this device and the guide opens here too. If it's not there in a few minutes, look in spam or promotions.`);
      } else if (j.error === 'claimed') { claimed(j.guide); }
      else { msg.textContent = j.error === 'email' ? 'Please check your email address.' : SORRY; }
    } catch { msg.textContent = SORRY; }
    btn.disabled = false;
  });

  // ---- 24-hour $29 offer link from the free-guide email: /free?offer=<token>. The server checks the token; this only shows the price.
  const offer = qs.get('offer');
  let offerEnd = 0, offerEmail = '';
  try { ({ x: offerEnd, e: offerEmail } = JSON.parse(atob(offer.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')))); } catch {}
  const upgrades = [...document.querySelectorAll('.gc-slide form[data-guide]')].filter(f => f.dataset.guide !== 'bundle');
  if (offerEnd > Date.now()) {
    upgrades.forEach(f => {
      f.insertAdjacentHTML('beforeend', '<input type="hidden" name="offer">'); f.elements.offer.value = offer;
      const p = f.querySelector('.gd-price'), was = p.textContent; p.textContent = ''; const s = document.createElement('s'); s.textContent = was; p.append(s, '$29 · 24 hours');
      f.querySelector('.gc-amt').textContent = '$29';
    });
    if (upgrades[0]) addEventListener('load', () => showSlide(upgrades[0].dataset.guide));
  }

  // ---- buy: one tap. With an email already typed on this page it is locked into Checkout (a wallet can't swap it);
  // without one the plain form post goes to Stripe, which asks for it.
  const buyMsg = $('gd-buy-msg');
  document.querySelectorAll('.gc-slide form').forEach(f => f.addEventListener('submit', async e => {
    const btn = f.querySelector('button');
    if (!btn) { e.preventDefault(); return; } // already open: its link goes to the guide
    const typed = (offerEnd > Date.now() && offerEmail) || email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(typed)) return;
    e.preventDefault(); btn.disabled = true; buyMsg.textContent = '';
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(new FormData(f)), email: typed }) });
      const j = await r.json();
      if (j.url) { location.href = j.url; return; }
    } catch {}
    btn.disabled = false; f.submit();
  }));

  // ---- the library: which cards are open on this device (the server's answer, from its signed cookie)
  function open(slide, href, label) {
    if (!slide || slide.hasAttribute('data-open')) return;
    const a = document.createElement('a'); a.className = 'btn-ghost gc-go'; a.href = href;
    a.append(`${label} `); const arrow = document.createElement('span'); arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '→'; a.append(arrow);
    slide.querySelector('.gc-go').replaceWith(a);
    slide.querySelector('.gc-lock').textContent = 'open';
    slide.querySelector('.gd-price').textContent = 'yours';
    slide.setAttribute('data-open', ''); // ww/cards.js sees this and lets the dots settle into the cover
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
      for (const id of j.open || []) open(slideOf(id), `${B}/g/${encodeURIComponent(id)}`, 'open the guide');
      if ((j.passes || []).includes('rooftop-hq')) {
        // The district page opens with the pass link this device keeps. A device signed in by the library link alone
        // keeps none, so its card says what is true and goes back to the first guide.
        const kept = (j.kept || []).includes('rooftop-hq'), card = slideOf('bundle');
        open(card, kept ? `${B}/d/rooftop-hq` : '#guides', kept ? 'open Rooftop HQ' : 'every guide is open');
        if (!kept && card) card.querySelector('.gc-go').addEventListener('click', () => go(0));
      }
    } catch {}
  }
  if (qs.get('link') === 'old') buyMsg.textContent = 'That link is not valid or has expired. Reply to the email it came in and Wyatt will send you a fresh one.';

  // ---- back from Stripe: /free?paid=<session id>. The order check also signs this device in, so the cards open.
  const paid = qs.get('paid');
  if (paid) {
    show('Payment received.', 'Getting your guides…');
    fetch(`/api/order?session=${encodeURIComponent(paid)}`).then(r => r.json()).then(j => {
      if (!j.ok) throw 0;
      $('gd-done-p').textContent = `Your guides are open above, and the links are in your inbox at ${j.email} too.`;
      const ul = $('gd-links');
      if (j.pass) { const li = document.createElement('li'); const a = document.createElement('a'); a.href = j.pass.url; a.textContent = `Enter ${j.pass.name} →`; li.append(a); ul.append(li); }
      for (const l of j.links) { const li = document.createElement('li'); const a = document.createElement('a');
        a.href = l.url; a.textContent = `Download: ${l.title}`; a.className = 'more'; li.append(a); ul.append(li); }
      return library().then(() => { if (j.links[0]) showSlide(j.links[0].id); });
    }).catch(() => { $('gd-done-p').textContent = "Your payment went through. If the guides aren't in your inbox in a few minutes, email wyatt@teroir.com and I'll send them right away."; library(); });
  } else library();
})();
