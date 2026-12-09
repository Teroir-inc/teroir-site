// motion.js: one door, one speed (owner 12-09: "every room-to-room transition must run at the SAME speed"). Every way
// between places, in 3D and in 2D, up/down and side to side, and the hand-over from one page to the next, runs for
// DOOR_S seconds on doorEase (cubic in-out; the same curve in CSS is DOOR_CSS). Nothing else sets a door's duration.
export const DOOR_S = 0.8;
export const doorEase = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const DOOR_CSS = 'cubic-bezier(0.65, 0, 0.35, 1)';
export const RISE = 0.7;   // how far an up or down door moves you, in metres (3D): up doors rise, down doors sink
// the page's side: the CSS fades (the canvas out into the door's light, and in out of it) read these
export function doorVars(el = document.documentElement) { el.style.setProperty('--door-s', `${DOOR_S}s`); el.style.setProperty('--door-ease', DOOR_CSS); }
// leaving: the screen dissolves into the door's light (its colour, in dots of this pitch), the same light the next page opens in
export function leaving(c, p) {
  const d = document.documentElement; doorVars(d);
  if (Array.isArray(c)) d.style.setProperty('--arrive', `rgb(${c.map(Math.round).join(',')})`);
  d.style.setProperty('--arrive-dot', `${+p > 0 ? +p : 5}px`); d.classList.add('leaving');
}
// the light handed to the next page (its head script reads ww-arrive): the colour, the dot pitch, which way you come in
export function handOff(c, p, v) {
  try { if (Array.isArray(c) && !matchMedia('(prefers-reduced-motion: reduce)').matches) sessionStorage.setItem('ww-arrive', JSON.stringify({ c: c.map(Math.round), p: +p > 0 ? +(+p).toFixed(2) : 5, t: Date.now(), v: /^(up|down)$/.test(v) ? v : '' })); } catch {}
}
