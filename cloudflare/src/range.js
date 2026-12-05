// range.js: answer a ranged GET for a video file with just the bytes asked for (206).
// iPhone Safari will not play a video that comes without byte ranges. On teroir.com and wyattworldwide.com Cloudflare's
// cache in front already serves them; a pages.dev address (deploy previews, the smoke) and a cache miss hand the whole
// file back instead. Kept cheap: every other request leaves after one header lookup, only a whole-file 200 for a video
// is touched, and a file over MAX is left as it came, so nothing large is ever held in memory.
const VIDEO = /\.(mp4|webm)$/i;
const MAX = 16 * 1024 * 1024;

// -> [start, end] (inclusive), 'none' when no byte of the file is in the range, or null when the header is not one
// plain byte range (several ranges, another unit, a malformed one): then the whole file is the right answer
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  if (!m[1]) {                                             // "-N": the last N bytes
    const n = parseInt(m[2], 10);
    return n > 0 && size > 0 ? [Math.max(0, size - n), size - 1] : 'none';
  }
  const start = parseInt(m[1], 10), end = m[2] ? parseInt(m[2], 10) : size - 1;
  if (m[2] && end < start) return null;
  return start >= size ? 'none' : [start, Math.min(end, size - 1)];
}

export async function rangedVideo(request, resp, path) {
  const range = request.headers.get('range');
  if (!range || request.method !== 'GET' || resp.status !== 200 || !VIDEO.test(path)) return resp;
  const len = parseInt(resp.headers.get('content-length') || '', 10);
  if (len > MAX) return resp;
  // If-Range: the slice is only wanted while the file is still the one the visitor holds a part of
  const cond = request.headers.get('if-range');
  if (cond && cond !== resp.headers.get('etag')) return resp;
  const first = parseRange(range, Number.isFinite(len) ? len : MAX);
  if (first === null) return resp;
  const buf = await resp.arrayBuffer(), size = buf.byteLength;
  const h = new Headers(resp.headers); h.set('accept-ranges', 'bytes');
  const r = parseRange(range, size);
  if (r === 'none') {
    h.set('content-range', `bytes */${size}`); h.delete('content-length');
    return new Response(null, { status: 416, headers: h });
  }
  h.set('content-range', `bytes ${r[0]}-${r[1]}/${size}`); h.set('content-length', String(r[1] - r[0] + 1));
  return new Response(buf.slice(r[0], r[1] + 1), { status: 206, headers: h });
}
