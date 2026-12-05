// hero.js: runs the dusk loop in the hub hero.
// The video raea rendered plays by default. Where the video cannot play (no file this browser can read, or the file
// fails), the same scene is drawn live in the canvas instead. Nothing moves for visitors who ask for reduced motion, and
// nothing runs while the hero is off screen.
import { LOOP, layout, makeScene, paint } from './scene.js';

const root = document.getElementById('dusk');
if (root) {
  const screen = root.querySelector('.dusk-screen'), video = root.querySelector('video'), canvas = root.querySelector('canvas');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const FPS = 24, STILL_AT = 4.1;
  let live = false;                        // true once the video has failed: the canvas takes over
  let S = null, L = null, prev = null, raf = 0, last = -1, onScreen = true;

  const fit = () => {
    const r = screen.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (!W || !H) return false;
    canvas.width = W; canvas.height = H;
    L = layout(W, H, r.width < 760 ? 90 : 192); S = makeScene(L.cols, L.rows); prev = null;
    return true;
  };
  const draw = t => {
    const ctx = canvas.getContext('2d');
    if (prev) paint(ctx, S, L, t, prev);
    else { paint(ctx, S, L, t, null); prev = new Uint8ClampedArray(S.buf); }
  };
  const tick = now => {
    raf = requestAnimationFrame(tick);
    const f = Math.floor(now / 1000 * FPS);
    if (f === last) return;
    last = f; draw((f / FPS) % LOOP);
  };
  // the file that fits this screen: tall for phones, wide for the rest; mp4 where it plays, else webm
  const pick = () => {
    const name = matchMedia('(min-width:760px)').matches ? 'wide' : 'tall';
    const src = `/ww/dusk/${name}.${video.canPlayType('video/mp4; codecs="avc1.640028"') ? 'mp4' : 'webm'}`;
    if (video.getAttribute('src') !== src) video.src = src;
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; video.pause(); };
  const run = () => {
    stop();
    const moving = !calm.matches && onScreen && !document.hidden;
    canvas.hidden = !live; video.hidden = live;
    if (live) {
      if (!S && !fit()) return;
      if (moving) raf = requestAnimationFrame(tick); else draw(STILL_AT);
    } else if (moving) {
      pick();
      const p = video.play();
      if (p && p.catch) p.catch(() => {});   // autoplay refused (low power mode): the still stays
    }
  };
  // the video cannot play (no source this browser can read, or the file did not arrive): draw the scene instead
  video.addEventListener('error', () => { if (!live) { live = true; run(); } });
  calm.addEventListener('change', run);
  document.addEventListener('visibilitychange', run);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { onScreen = es[0].isIntersecting; run(); }).observe(screen);
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { S = null; if (live) run(); }, 150); });
  run();
}
