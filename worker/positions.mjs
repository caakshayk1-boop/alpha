// What the two paper books did with one share (23 Dec 2026): GET /api/position?s=TCS → { ok, sym, positions, missing }.
// Tripwire and Rulebook answer from the /data/positions.json their own build wrote; Alpha reads both files (edge-cached five
// minutes, never through the sites' rate-limited routes) and joins the rows. A book that does not answer is named in `missing`, so a page never reads silence as "no position".
// One thing is added: the date a time limit falls on, when the book gives only the sessions left (dateLimit).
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
/** Pure. Names the last day a trade may be held when the book's own calendar could not. Only when the calendar's count of sessions
 *  from the day of the mark agrees with the book's: a book that skipped a session keeps its own words, never a wrong date. */
export function dateLimit(p, cal) {
  if (!cal || p?.state !== 'open' || p.lastDay || !p.entry?.day || !p.mark?.day || !(p.of > 0) || !(p.left >= 0)) return p;
  const day = cal.lastSession(p.entry.day, p.of); return day && day >= p.mark.day && cal.sessionsBetween(p.mark.day, day) === p.left ? { ...p, lastDay: day } : p;
}
/** On Alpha: both books, each link made a full address on its own site. */
export async function familyPosition(request, ctx, { get = (url) => fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 300 } }), headers = {}, calendar = null } = {}) {
  const sym = positionSym(request); if (!sym) return answer({ ok: false, error: 'bad request' }, 400, 'no-store', headers);
  const cache = typeof caches !== 'undefined' ? caches.default : null, key = new Request(`https://positions.internal/v2/${encodeURIComponent(sym)}`);
  const hit = cache && await cache.match(key); if (hit) return new Response(hit.body, { status: hit.status, headers: hit.headers });
  const got = await Promise.all(BOOKS.map(async ([book, site]) => {
    try { const r = await get(`${site}/data/positions.json`), rows = r.ok ? rowsFor(await r.json(), sym) : null; if (!rows) return null;
      return rows.map((p) => ({ ...dateLimit(p, calendar), book, href: typeof p?.href === 'string' && /^\/(?!\/)/.test(p.href) ? site + p.href : site + '/' })); } catch { return null; }
  }));
  const missing = BOOKS.filter((_, i) => !got[i]).map(([book]) => book);
  if (missing.length === BOOKS.length) return answer({ ok: false, error: 'the paper books did not answer' }, 502, 'no-store', headers);
  const res = answer({ ok: true, sym, positions: got.flatMap((x) => x ?? []), missing }, 200, missing.length ? 'no-store' : 'public, max-age=60, s-maxage=180', headers);
  if (cache && !missing.length) { const put = cache.put(key, res.clone()); if (ctx?.waitUntil) ctx.waitUntil(put); else await put; }
  return res;
}
