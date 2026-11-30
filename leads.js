// /websites and /ai-check forms: post JSON to /api/waitlist?list=..., show the answer in place.
// Without JS each form posts normally and the function redirects back with ?sent=1.
(function () {
  var qs = new URLSearchParams(location.search);
  var src = (qs.get('src') || '').replace(/[^\w.\-]/g, '').slice(0, 60);
  document.querySelectorAll('form[data-lead]').forEach(function (f) {
    var kind = f.getAttribute('data-lead');
    var msg = f.querySelector('.wl-msg'), btn = f.querySelector('button[type=submit]');
    var out = document.getElementById(f.getAttribute('data-out') || '');
    f.elements.t.value = String(Date.now());
    f.elements.src.value = src;
    if (qs.get('sent') === '1') { f.classList.add('done'); msg.className = 'wl-msg ok'; msg.textContent = f.getAttribute('data-done'); }
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var ERR = {
      email: 'Please enter a valid email address.', fields: 'Please fill in your business name and what you do.',
      url: "That doesn't look like a website address. Try something like yourbusiness.com.",
      unreachable: "We couldn't open that site. It may be down, or it may block automatic checks. Email wyatt@teroir.com and we'll look by hand.",
      limit: "That's a lot of checks in a short time. Please try again later, or email wyatt@teroir.com."
    };
    f.addEventListener('submit', function (e) {
      if (!window.fetch) return;
      e.preventDefault();
      if (!f.checkValidity()) { f.reportValidity(); return; }
      var body = {};
      new FormData(f).forEach(function (v, k) { body[k] = v; });
      btn.disabled = true; msg.className = 'wl-msg'; msg.textContent = f.getAttribute('data-wait') || 'Sending…';
      if (out) out.hidden = true;
      fetch('/api/waitlist?list=' + kind, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (d) {
          btn.disabled = false;
          if (!d.ok) { msg.className = 'wl-msg err'; msg.textContent = ERR[d.error] || 'Something went wrong. Please email wyatt@teroir.com.'; return; }
          msg.className = 'wl-msg ok';
          if (kind === 'aicheck' && out && d.items && d.items.length) {
            msg.textContent = d.emailed ? 'Done. A copy is on its way to your inbox.' : "Done. We couldn't send the email copy, so save this page.";
            out.querySelector('[data-score]').textContent = d.passed + ' of ' + d.total + ' look good for ' + d.site;
            out.querySelector('ul').innerHTML = d.items.map(function (i) {
              return '<li class="' + (i.ok ? 'ok' : 'fix') + '"><span aria-hidden="true">' + (i.ok ? '✓' : '!') + '</span><span class="vh">' + (i.ok ? 'Good: ' : 'To fix: ') + '</span>' + esc(i.line) + '</li>';
            }).join('');
            out.hidden = false;
            out.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            f.classList.add('done'); msg.textContent = f.getAttribute('data-done');
          }
        })
        .catch(function () { btn.disabled = false; msg.className = 'wl-msg err'; msg.textContent = 'Something went wrong. Please email wyatt@teroir.com.'; });
    });
  });
})();
