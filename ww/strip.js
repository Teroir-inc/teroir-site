// strip.js: the slice of the world at the top of a page that stands in it (12-06): the guides page stands on Free Street,
// in front of the shop; a district page stands at its own door on the high rise. The slice moves sideways only, so the
// page scrolls under a finger. On Free Street, dragging it to the beach goes home. A tap on a door goes where that door
// goes; the door of the page you are on brings the page's own content up instead.
const root = document.querySelector('.portal.strip');
function start(api) {
  const here = root.dataset.place, down = document.getElementById(root.dataset.down || 'main');
  let leave = 0;
  root.addEventListener('portal:place', e => {
    clearTimeout(leave);
    if (e.detail.id === 'home') leave = setTimeout(() => { location.href = '/'; }, 320);   // a moment, so a drag that turns back does not leave
  });
  root.addEventListener('portal:hit', e => {
    const d = e.detail, href = d.href || (d.to ? `/#${d.id}` : '');           // a door into another room of the world (the dish): the hub, at that door
    if (href && href.split(/[?#]/)[0] !== location.pathname) { location.href = href; return; }
    api.setRoom('world', { place: here });   // this page's own door: zoom back out, and bring the page up
    if (down) down.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
}
if (root) { if (root.portal) start(root.portal); else root.addEventListener('portal:ready', () => start(root.portal), { once: true }); }
