// rooms.js: inside the lab, the studio and on the rooftop (12-06, owner: "these should go in and up after each tap and
// the areas should be settings"). DATA ONLY, like every scene (the format: kit.js). Same room size as the guide shop
// (shop.js): a phone shows x from -0.43 to 0.43 and y from about -0.4 down to 1; everything you can tap sits inside
// x -0.43..0.43, y -0.3..1.
// What a place offers lives in the room as things, and a thing says only what KIND it is; the lessons' names and the
// download links stay on the server until a pass opens them (the page asks, ww/district.js):
//   l1, l2, ...  kind 'lesson'  one per lesson, in the order of the place's list (the lab: sixteen screens on the wall)
//   g1, g2, ...  kind 'files'   the deep guides (the lab: three flasks on the bench)
//   list         kind 'list'    the list of lessons by name (the clipboard), where there are many
//   lock         kind 'buy'     the lit terminal: the price is on it while the room is locked, and the way to buy opens from it
//   up, down     the ways on: a ladder or the dish UP to the next place, the hatch in the floor back DOWN
// A locked room is dark: every thing's light starts off, and the page switches them on when the server says the pass
// is good. The counts here are held equal to the server's lists by cloudflare/test_street.mjs.
// 12-07: each room is its own file (room-lab.js, room-studio.js, room-rooftop.js, on room-kit.js); a room page's boot
// loads only its room. This file gathers the three for the tests and keeps the counts.
export { COUNTS } from './room-kit.js';
export { ROOF_VIEWS } from './room-rooftop.js';
import { lab } from './room-lab.js';
import { studio } from './room-studio.js';
import { rooftop } from './room-rooftop.js';
export const rooms = { lab, studio, rooftop };
