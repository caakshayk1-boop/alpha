// GET /api/ticker — the family's tape in a few hundred bytes (4 Dec 2026): the seven instruments every
// askakshay surface carries, as delayed Yahoo quotes in ONE contract the three sites share:
//   { fetched_at, quotes: { NIFTY: { price, prevClose, ts }, BANKNIFTY: {...}, INDIAVIX: {...},
//                           USDINR: {...}, GOLD: {...}, SILVER: {...}, BRENT: {...} } }
// ts is the last trade's epoch seconds. A symbol Yahoo does not price is OMITTED — never null, never
// zero: a dead feed and a flat market must not look alike. Delayed and unofficial, like every quote
// here; nothing on any surface may call it live. Cross-origin reads are open to the two sibling
// sites only (Tripwire and Rulebook render the same tape from this one source).
export const TICKER_SYMBOLS = { NIFTY: '^NSEI', BANKNIFTY: '^NSEBANK', INDIAVIX: '^INDIAVIX', USDINR: 'USDINR=X', GOLD: 'GC=F', SILVER: 'SI=F', BRENT: 'BZ=F' };
export const TICKER_ORIGINS = ['https://tripwire.askakshay.com', 'https://lockedfree.askakshay.com'];
const r4 = (x) => Math.round(x * 10000) / 10000;

/** Pure: one Yahoo chart answer reduced to the tape's quote, or null when it carries no usable price,
 *  previous close or trade time. The previous close is the chart's own (chartPreviousClose over a
 *  one-day range is the previous session's close — the rule /api/px already follows). */
export function parseTickerQuote(res) {
  const m = res?.chart?.result?.[0]?.meta;
  const price = Number(m?.regularMarketPrice);
  const prev = Number(m?.chartPreviousClose ?? m?.previousClose);
  const ts = Number(m?.regularMarketTime);
  if (!(price > 0) || !(prev > 0) || !(ts > 0)) return null;
  return { price: r4(price), prevClose: r4(prev), ts };
}

async function fetchTickerQuote(symbol) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(7000) });
  if (!r.ok) return null;
  return parseTickerQuote(await r.json());
}

const corsFor = (request) => {
  const origin = request.headers.get('origin');
  return origin && TICKER_ORIGINS.includes(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {};
};

export async function ticker(request, ctx) {
  const cors = corsFor(request);
  if (request.method === 'OPTIONS') {
    if (!cors['access-control-allow-origin']) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'accept, content-type', 'access-control-max-age': '86400' } });
  }
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ ok: false, error: 'GET only' }), { status: 405, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors } });
  }
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request('https://alpha.askakshay.com/__ticker_v2');
  const hit = cache && await cache.match(key).catch(() => null);
  if (hit) {
    // The cached copy carries whichever origin (if any) warmed it; the reader's own origin is stamped on top.
    const res = new Response(hit.body, hit);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  }
  const quotes = {};
  await Promise.all(Object.entries(TICKER_SYMBOLS).map(async ([k, symbol]) => {
    try { const q = await fetchTickerQuote(symbol); if (q) quotes[k] = q; } catch { /* absent, never zero */ }
  }));
  const res = new Response(JSON.stringify({ fetched_at: new Date().toISOString(), quotes }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': Object.keys(quotes).length ? 'public, max-age=0, s-maxage=8' : 'no-store', 'x-content-type-options': 'nosniff', ...cors },
  });
  if (cache && ctx && Object.keys(quotes).length) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
