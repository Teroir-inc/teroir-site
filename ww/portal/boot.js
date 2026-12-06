// boot.js: starts the portal on a district page. The page names its scene (<section class="portal" data-scene="free-street">);
// the scene file is ww/portal/scenes/<name>.js. A page whose scene is missing keeps its still image and its links.
import { mount } from './portal.js';

try { sessionStorage.removeItem('ww-arrive'); } catch {}   // a door's light is for the very next page only: a page that does not open in it (no start script) must not leave it for a later one
const root = document.querySelector('.portal[data-scene]');
if (root && /^[a-z0-9-]+$/.test(root.dataset.scene)) {
  import(`./scenes/${root.dataset.scene}.js`).then(m => {
    mount(root, m.rooms, { room: root.dataset.room, step: Number(root.dataset.step) || 0, place: root.dataset.place || (/^#[a-z-]+$/.test(location.hash) ? location.hash.slice(1) : ''), flat: root.hasAttribute('data-flat'), span: Number(root.dataset.span) || 0, lift: Number(root.dataset.lift) || 0, arrive: window.__arrive || null, arriveVia: window.__arriveVia || '' });
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('arriving')));   // the scene has drawn its first frame, in the light it was handed
  }).catch(() => { document.documentElement.classList.remove('arriving'); });   // no scene: the still picture, not the light
}
