// doors3d.js: the doors between a page's 2D world and its rooms in real 3D (12-08: a site where some rooms run in 3D and
// some do not). Pure: the 2D page (boot.js) and the 3D engine both ask it, and cloudflare/test_3d.mjs tests it.
// A page lists its 3D scenes (data-3d="shop den"); boot.js works out which of them run in 3D here (rooms3d).

// The address of a door into another room of this page: ?room=<scene>, and #<spot> for where to stand. boot.js reads
// it: when that room runs in 3D here it mounts its scene at that spot; when it does not, the page's 2D world opens at the
// place of that name (a 2D place or a curtain, e.g. #backroom).
// flat: the place is not 3D yet (a scene's `flat` list), so ?flat=1 gives the page's 2D world there (only for this room:
// the page's other 3D rooms stay 3D, and ?3d=0 keeps meaning "3D failed, stay 2D").
export function doorURL(href, scene, spot = '', flat = false) {
  if (!/^[a-z0-9-]+$/.test(scene || '')) return '';
  const u = new URL(href); u.searchParams.set('room', scene); u.hash = /^[a-z0-9-]+$/.test(spot || '') ? spot : '';
  if (flat) u.searchParams.set('flat', '1'); else u.searchParams.delete('flat');
  return u.href;
}

// From the 2D world: a curtain whose id names a room that runs in 3D here (and the browser can draw it) is a door into
// that room's 3D scene, not a pan along the 2D room. `here` is the 3D scene the address already names, if any.
export function panInto3d(id, rooms3d, webgl2, here = '') {
  return !!webgl2 && /^[a-z0-9-]+$/.test(id || '') && id !== here && (rooms3d || []).includes(id);
}
