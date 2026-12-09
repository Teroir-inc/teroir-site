// boot.js: starts the portal on a district page. The page names its scene (<section class="portal" data-scene="free-street">);
// the scene file is ww/portal/scenes/<name>.js. A page whose scene is missing keeps its still image and its links.
import { mount } from './portal.js';
import { panInto3d, doorURL } from './doors3d.js';
import { DOOR_S, doorVars, leaving, handOff } from './motion.js';

try { sessionStorage.removeItem('ww-arrive'); } catch {}   // a door's light is for the very next page only: a page that does not open in it (no start script) must not leave it for a later one
// Until the scene's first frame is on the screen, the screen keeps what it had: the door's light (html.arriving) or the
// still picture. The plain canvas draws its first frame at once, so two animation frames are enough (as before). The
// WebGL canvas says when it has drawn its first frame (`dots:drawn`, ww/dots/gl.js) and is see-through until then;
// the light and the still stay three more animation frames, so the frame is on the glass before they go. A scene
// that never draws (off the screen, say) lets go after 240 animation frames, about four seconds of a page in view
// (frames, not the clock: a tab opened in the background runs none, and must not let go the moment it is shown).
const root = document.querySelector('.portal[data-scene]');
// 12-07 (brief 2026-12-07-ww-3d): a page that names 3D scenes (data-3d="shop den": the first is where the page starts,
// ?room=<id> picks another) runs the chosen one in real 3D when that room has passed its gates (data-3d-on="shop": each
// room flips on its own), and any of them on a preview or with ?3d=1. ?3d=0 keeps the 2D world; no WebGL2: the 2D world.
// Nothing is stored.
const q = new URLSearchParams(location.search), scenes3d = root ? (root.dataset['3d'] || '').split(/\s+/).filter(s => /^[a-z0-9-]+$/.test(s)) : [];
const scene3d = scenes3d.includes(q.get('room')) ? q.get('room') : scenes3d[0], on3d = root ? (root.dataset['3dOn'] || '').split(/\s+/) : [];
const force3d = q.get('3d') === '1' || /\.pages\.dev$/.test(location.hostname), rooms3d = q.get('3d') === '0' ? [] : scenes3d.filter(s => force3d || on3d.includes(s));   // the rooms that run in 3D here
const flatHere = q.get('flat') === '1';   // a place of this room still in 2D (doors3d flat): this room in 2D, the page's other 3D rooms stay 3D
// 12-09 (owner: the home opens on the 2D dusk beach): a page with data-3d-at="free-street" starts its 3D only at that
// place (/#free-street, the street door) or when ?room= names a 3D room; a 2D step onto that place goes into the 3D
const at3d = root && /^[a-z0-9-]+$/.test(root.dataset['3dAt'] || '') ? root.dataset['3dAt'] : '';
const atHere = !at3d || scenes3d.includes(q.get('room')) || location.hash === '#' + at3d;
const want3d = !!scene3d && rooms3d.includes(scene3d) && !flatHere && atHere;
let three = false;
const webgl2 = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
if (want3d) three = webgl2();
if (three && at3d && location.hash === '#' + at3d) { const u = new URL(location.href); u.hash = ''; u.searchParams.set('room', scene3d); history.replaceState(null, '', u.pathname + u.search); }
if (three) {
  // (still=1: full detail, no governor: the stills and the screenshots)
  // 12-09: the scene fades in out of the door's light over DOOR_S (the camera comes onto its spot meanwhile, engine.js);
  // the light stays under it until the fade is done
  doorVars();
  const arrive = document.documentElement.classList.contains('arriving') && Array.isArray(window.__arrive) ? { arrive: window.__arrive, arriveVia: window.__arriveVia || '' } : {};
  import('../3d/engine.js').then(m => m.mount(root, scene3d, q.get('still') === '1' ? { still: true, tier: 2, rooms3d } : { rooms3d, ...arrive })).then(() => {
    let n = 0; const tick = () => {
      if (++n < 3) { requestAnimationFrame(tick); return; }
      const c = root.querySelector('.w3-canvas'); if (c) c.classList.add('in');
      setTimeout(() => document.documentElement.classList.remove('arriving'), arrive.arrive ? DOOR_S * 1000 + 50 : 0);
    }; requestAnimationFrame(tick);
  }).catch(e => {   // 3D failed (a model, the build, the GPU): the 2D world instead, the same address with ?3d=0
    console.error('ww 3d:', e); document.documentElement.classList.remove('arriving');
    if (q.get('still') !== '1') { const u = new URL(location.href); u.searchParams.set('3d', '0'); location.replace(u.href); }
  });
} else if (root && /^[a-z0-9-]+$/.test(root.dataset.scene)) {
  const html = document.documentElement, screen = root.querySelector('.portal-screen');
  let held = false;
  const hold = () => { if (!screen || html.classList.contains('arriving')) return; root.classList.add('is-held'); held = true; };   // 12-07: a class, not the computed picture copied inline (an image-set() need not survive that copy)   // the still stays under the scene (the page's own rule takes it away as soon as the scene starts)
  const letGo = () => { html.classList.remove('arriving'); if (held) { root.classList.remove('is-held'); held = false; } };
  import(`./scenes/${root.dataset.scene}.js`).then(m => {
    hold();
    let drawn = false, n = 0, all = 0;
    root.addEventListener('dots:drawn', () => { drawn = true; n = 0; }, { once: true });
    mount(root, m.rooms, { room: root.dataset.room, step: Number(root.dataset.step) || 0, place: root.dataset.place || (/^#[a-z-]+$/.test(location.hash) ? location.hash.slice(1) : ''), flat: root.hasAttribute('data-flat'), span: Number(root.dataset.span) || 0, lift: Number(root.dataset.lift) || 0, arrive: window.__arrive || null, arriveVia: window.__arriveVia || '' });
    const tick = () => {
      n++; all++; let kind = ''; try { kind = root.portal ? root.portal._state().backend : ''; } catch {}
      if ((kind === 'gl' ? drawn && n >= 4 : n >= 2) || all > 240) letGo();   // (n is 1 in the frame that drew: 4 = that frame and three more)   // the scene has drawn its first frame, in the light it was handed
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // the 2D step onto data-3d-at's place goes into the 3D room (after the page's own handler has written the address);
    // the beach stays in the history under it, so "back" comes out to the beach
    if (at3d && rooms3d.includes(scene3d) && !flatHere && webgl2()) {
      let gone = false;
      root.addEventListener('portal:place', e => {
        if (gone || !e.detail || e.detail.id !== at3d) return;
        gone = true; const out = new URL(location.href); out.hash = ''; const to = new URL(out.href); to.searchParams.set('room', scene3d);
        // (12-09) the street dissolves into its light over DOOR_S, and the 3D street opens out of the same light
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, light = [255, 190, 120];
        if (!calm) { leaving(light, 5); handOff(light, 5, ''); }
        setTimeout(() => { history.replaceState(null, '', out.pathname + out.search); location.assign(to.href); }, calm ? 0 : DOOR_S * 1000);
      });
      addEventListener('pageshow', e => { if (e.persisted && gone) { document.documentElement.classList.remove('leaving'); location.reload(); } });   // a page kept in memory comes back on the street: open it on the beach
    }
  }).catch(() => { document.documentElement.classList.remove('arriving'); });   // no scene: the still picture, not the light
  // 12-08: a curtain into a room that runs in 3D here (data-3d-on, ?3d=1, a preview) opens that room's 3D scene
  if (rooms3d.length) root.addEventListener('portal:pan', e => {
    const id = e.detail && e.detail.id;
    if (panInto3d(id, rooms3d, webgl2(), want3d ? scene3d : '')) location.assign(doorURL(location.href, id));
    // on a flat page (this room's 3D is on but this place is still 2D), a curtain to another of its places goes back to 3D there
    else if (flatHere && rooms3d.includes(scene3d) && webgl2() && /^[a-z0-9-]+$/.test(id || '') && id !== location.hash.slice(1)) location.assign(doorURL(location.href, scene3d, id));
  });
}
