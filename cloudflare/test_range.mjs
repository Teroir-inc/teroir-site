// node cloudflare/test_range.mjs : ranged answers for video files (src/range.js)
import assert from 'node:assert';
import { parseRange, rangedVideo } from './src/range.js';

// the header alone
assert.deepEqual(parseRange('bytes=0-1', 100), [0, 1]);
assert.deepEqual(parseRange('bytes=10-', 100), [10, 99]);
assert.deepEqual(parseRange('bytes=90-500', 100), [90, 99]);
assert.deepEqual(parseRange('bytes=-10', 100), [90, 99]);
assert.deepEqual(parseRange('bytes=-500', 100), [0, 99]);
assert.deepEqual(parseRange(' bytes=0-0 ', 100), [0, 0]);
assert.equal(parseRange('bytes=100-', 100), 'none');
assert.equal(parseRange('bytes=-0', 100), 'none');
for (const bad of ['', 'bytes=-', 'bytes=5-2', 'bytes=0-1,5-6', 'items=0-1', 'bytes=a-b', 'bytes=1.5-2']) assert.equal(parseRange(bad, 100), null, bad);

// whole answers
const FILE = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const asset = (extra = {}) => new Response(FILE, { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': '1000', etag: '"abc"', ...extra } });
const ask = (headers = {}, method = 'GET') => new Request('https://x.test/ww/dusk/tall.mp4', { method, headers });
const bytes = async r => [...new Uint8Array(await r.arrayBuffer())];
let n = 0;
const same = async (req, resp, path = '/ww/dusk/tall.mp4') => { assert.equal(await rangedVideo(req, resp, path), resp, 'must be left as it came'); n++; };

// the two requests an iPhone opens with: the first two bytes, then the whole file as a range
let r = await rangedVideo(ask({ range: 'bytes=0-1' }), asset(), '/ww/dusk/tall.mp4'); n++;
assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), 'bytes 0-1/1000'); assert.equal(r.headers.get('content-length'), '2');
assert.equal(r.headers.get('accept-ranges'), 'bytes'); assert.equal(r.headers.get('content-type'), 'video/mp4'); assert.equal(r.headers.get('etag'), '"abc"');
assert.deepEqual(await bytes(r), [0, 1]);
r = await rangedVideo(ask({ range: 'bytes=0-999' }), asset(), '/ww/dusk/tall.mp4'); n++;
assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), 'bytes 0-999/1000'); assert.deepEqual(await bytes(r), [...FILE]);
// the middle, the tail, past the end
r = await rangedVideo(ask({ range: 'bytes=250-253' }), asset(), '/ww/dusk/wide.webm'); n++;
assert.equal(r.status, 206); assert.deepEqual(await bytes(r), [250, 0, 1, 2]);
r = await rangedVideo(ask({ range: 'bytes=-3' }), asset(), '/ww/dusk/tall.mp4'); n++;
assert.equal(r.headers.get('content-range'), 'bytes 997-999/1000'); assert.deepEqual(await bytes(r), [...FILE.slice(997)]);
r = await rangedVideo(ask({ range: 'bytes=1000-' }), asset(), '/ww/dusk/tall.mp4'); n++;
assert.equal(r.status, 416); assert.equal(r.headers.get('content-range'), 'bytes */1000'); assert.equal(r.headers.get('content-length'), null);
// the asset server gave no length: the real size is still used
r = await rangedVideo(ask({ range: 'bytes=998-' }), new Response(new Blob([FILE]).stream(), { status: 200 }), '/ww/dusk/tall.mp4'); n++;
assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), 'bytes 998-999/1000');
// If-Range: the same file gets its slice, a changed file comes whole
r = await rangedVideo(ask({ range: 'bytes=0-1', 'if-range': '"abc"' }), asset(), '/ww/dusk/tall.mp4'); n++;
assert.equal(r.status, 206);
await same(ask({ range: 'bytes=0-1', 'if-range': '"old"' }), asset());

// left alone: no range, not a video, not a GET, not a 200, already a slice, a header that is not one range, a large file
await same(ask(), asset());
await same(ask({ range: 'bytes=0-1' }), asset(), '/ww/dusk/tall.jpg');
await same(ask({ range: 'bytes=0-1' }), asset(), '/ww/index.html');
await same(ask({ range: 'bytes=0-1' }), asset(), '/api/video.mp4x');
await same(ask({ range: 'bytes=0-1' }, 'HEAD'), asset());
await same(ask({ range: 'bytes=0-1' }), new Response('Not found', { status: 404 }));
await same(ask({ range: 'bytes=0-1' }), new Response(FILE.slice(0, 2), { status: 206, headers: { 'content-range': 'bytes 0-1/1000' } }));
await same(ask({ range: 'bytes=0-1,5-6' }), asset());
await same(ask({ range: 'bytes=5-2' }), asset());
const big = asset({ 'content-length': String(16 * 1024 * 1024 + 1) });
await same(ask({ range: 'bytes=0-1' }), big);
assert.equal(big.bodyUsed, false, 'a large file must not be read');
const untouched = asset(); await same(ask(), untouched); assert.equal(untouched.bodyUsed, false);

console.log('range: ' + n + ' answers pass');
