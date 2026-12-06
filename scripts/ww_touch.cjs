// Real finger drags for Playwright's WebKit. Loaded into Playwright's own driver process by scripts/ww_engine.py
// (NODE_OPTIONS=--require); nothing in the site loads it.
// Why: Playwright only knows a TAP on WebKit, but the engine itself takes whole touches (Input.dispatchTouchEvent:
// touchStart, touchMove, touchEnd, touchCancel) and turns them into trusted touch and pointer events, the way a finger does.
// How: a tap whose x is -(kind * 10000 + x) is not a tap: kind 1 = start, 2 = move, 3 = end, 4 = cancel, at (x, y).
// A page never has a negative x, so an ordinary tap is left alone. Checked against Playwright 1.64 (WebKit 27.2);
// ww_engine.py proves the bridge on a blank page before every WebKit walk and stops if it does not answer.
'use strict';
const Module = require('module');
const KINDS = [null, 'touchStart', 'touchMove', 'touchEnd', 'touchCancel'];
const load = Module._load;
let done = false;
function patch(Dispatcher) {
  const tap = Dispatcher.prototype.touchscreenTap;
  if (typeof tap !== 'function') throw new Error('ww_touch: this Playwright has no touchscreenTap to extend');
  Dispatcher.prototype.touchscreenTap = async function (params, progress) {
    if (!(params.x <= -10000)) return tap.call(this, params, progress);
    const code = Math.round(-params.x), type = KINDS[Math.floor(code / 10000)];
    const session = this._page && this._page.delegate && this._page.delegate._pageProxySession;
    if (!type || !session) throw new Error('ww_touch: a finger drag needs the WebKit engine (and a kind 1 to 4)');
    await session.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x: code % 10000, y: Math.round(params.y), id: 1 }] });
  };
  done = true;
}
Module._load = function () {
  const out = load.apply(this, arguments);
  if (!done) {
    let Dispatcher;
    try { Dispatcher = out && out.server && out.server.PageDispatcher; } catch { Dispatcher = null; }
    if (Dispatcher) patch(Dispatcher);
  }
  return out;
};
