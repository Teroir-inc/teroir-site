// strip.js: the slice of the world at the top of the guides page (12-06). The page stands on Free Street, in front of the
// shop; the beach is to the left. Dragging the scene to the beach goes home, so the guides view is one more place in the
// same world. A tap on a door goes where that door goes (the shop's own door: down to the guides on this page).
const root = document.getElementById('street');
function start(api) {
  let leave = 0;
  root.addEventListener('portal:place', e => {
    clearTimeout(leave);
    if (e.detail.id === 'home') leave = setTimeout(() => { location.href = '/'; }, 320);   // a moment, so a drag that turns back does not leave
  });
  root.addEventListener('portal:hit', e => {
    const href = e.detail.href || '';
    if (href.startsWith('/free')) {
      api.setRoom('world', { place: 'free-street' });
      const el = document.getElementById('guides'); if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    } else if (href) location.href = href;
    else api.setRoom('world', { place: 'free-street' });
  });
}
if (root) { if (root.portal) start(root.portal); else root.addEventListener('portal:ready', () => start(root.portal), { once: true }); }
