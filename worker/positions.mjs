// What the two paper books did with one share (23 Dec 2026): GET /api/position?s=TCS → { ok, sym, positions, missing }.
// Tripwire and Rulebook answer from the /data/positions.json their own build wrote; Alpha reads both files (edge-cached five
// minutes, never through the sites' rate-limited routes) and joins the rows. A book that does not answer is named in `missing`, so a page never reads silence as "no position". Nothing is computed here.
const SYM = /^[A-Z0-9&-]{1,20}$/;
export const BOOKS = [['Tripwire', 'https://tripwire.askakshay.com'], ['Rulebook', 'https://lockedfree.askakshay.com']];
const answer = (o, status, cc, headers) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', ...headers, 'cache-control': cc } });
/** The share asked for, or null. */
export const positionSym = (request) => { const s = (new URL(request.url).searchParams.get('s') || '').toUpperCase().trim(); return SYM.test(s) ? s : null; };
/** Pure. One share's rows out of a book's file, or null when the file is not one. */
export function rowsFor(file, sym) {
  if (file?.schema !== 'paper-positions/1' || !file.bySym || typeof file.bySym !== 'object') return null;
  const rows = Object.prototype.hasOwnProperty.call(file.bySym, sym) ? file.bySym[sym] : []; return Array.isArray(rows) ? rows : null;
}
/** On Tripwire and Rulebook: this site's own book. */
export async function ownPosition(request, env, headers = {}) {
  const sym = positionSym(request); if (!sym) return answer({ ok: false, error: 'bad request' }, 400, 'no-store', headers);
  try {
    const r = await env.ASSETS.fetch(new Request(new URL('/data/positions.json', request.url))), file = r.ok ? await r.json() : null, positions = rowsFor(file, sym);
    if (positions) return answer({ ok: true, sym, asOf: file.asOf ?? null, positions, missing: [] }, 200, 'public, max-age=60, s-maxage=300', headers);
  } catch { /* the file is missing or broken: say so below */ }
  return answer({ ok: false, error: 'the paper book could not be read' }, 502, 'no-store', headers);
}
/** On Alpha: both books, each link made a full address on its own site. */
const fetchBook = (url) => fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 300 } });
export async function familyPosition(request, ctx, { get = fetchBook, headers = {}, tag = '' } = {}) {
  const sym = positionSym(request); if (!sym) return answer({ ok: false, error: 'bad request' }, 400, 'no-store', headers);
  const cache = typeof caches !== 'undefined' ? caches.default : null, key = new Request(`https://positions.internal/v1/${tag ? tag + '/' : ''}${encodeURIComponent(sym)}`);
  const hit = cache && await cache.match(key); if (hit) return new Response(hit.body, { status: hit.status, headers: hit.headers });
  const got = await Promise.all(BOOKS.map(async ([book, site]) => {
    try { const r = await get(`${site}/data/positions.json`), rows = r.ok ? rowsFor(await r.json(), sym) : null; if (!rows) return null;
      return rows.map((p) => ({ ...p, book, href: typeof p?.href === 'string' && /^\/(?!\/)/.test(p.href) ? site + p.href : site + '/' })); } catch { return null; }
  }));
  const missing = BOOKS.filter((_, i) => !got[i]).map(([book]) => book);
  if (missing.length === BOOKS.length) return answer({ ok: false, error: 'the paper books did not answer' }, 502, 'no-store', headers);
  const res = answer({ ok: true, sym, positions: got.flatMap((x) => x ?? []), missing }, 200, missing.length ? 'no-store' : 'public, max-age=60, s-maxage=180', headers);
  if (cache && !missing.length) { const put = cache.put(key, res.clone()); if (ctx?.waitUntil) ctx.waitUntil(put); else await put; }
  return res;
}
/** On Tripwire and Rulebook (31 Dec 2026, owner: "if they are part of LockedFree and Tripwire, it should show across all the 4 apps"):
 *  both books, as Alpha answers, with this site's own book read from its own files and the other book over the network. */
export function bothPositions(request, env, ctx, own, headers = {}) {
  const site = BOOKS.find(([book]) => book === own)?.[1];
  const get = (url) => (site && url.startsWith(site + '/') ? env.ASSETS.fetch(new Request(new URL(url.slice(site.length), request.url))) : fetchBook(url));
  return familyPosition(request, ctx, { get, headers, tag: own });
}
