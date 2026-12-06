// flat.js: the shared dot renderer's plain 2D backend (12-06). The canvas holds ONE pixel per dot; CSS scales it up
// (no smoothing) and a mask of round holes lies over it, so the browser's compositor does the drawing. A frame is one
// putImageData of a few thousand pixels: nothing is rasterised at screen size on the main thread, and nothing is
// allocated per frame. Used for the small guide-card screens, and for a whole scene wherever WebGL2 is missing or
// would run in software.
// makeFlat(canvas) -> { kind: '2d', size(cols, rows) -> the RGBA bytes to write, present() }
const HOLES = 'radial-gradient(circle closest-side, transparent 0 84%, #0b0a12 93%)';

export function makeFlat(canvas) {
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return null;
  let img = null, mask = canvas.nextElementSibling && canvas.nextElementSibling.classList.contains('dots-mask') ? canvas.nextElementSibling : null;
  canvas.style.imageRendering = 'pixelated';
  return {
    kind: '2d',
    mask: () => mask,
    size(cols, rows) {
      canvas.width = cols; canvas.height = rows;
      img = ctx.createImageData(cols, rows); img.data.fill(255);
      if (!mask) {   // the holes: one tile per dot, laid over the canvas's own box
        mask = document.createElement('i'); mask.className = 'dots-mask'; mask.setAttribute('aria-hidden', 'true');
        canvas.insertAdjacentElement('afterend', mask);
      }
      mask.style.backgroundImage = HOLES; mask.style.backgroundSize = `${100 / cols}% ${100 / rows}%`;
      return img.data;
    },
    present() { if (img) ctx.putImageData(img, 0, 0); },
  };
}
