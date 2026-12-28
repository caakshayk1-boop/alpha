// /api/pnl-live (28 Dec 2026, owner: "Why P&L is not live?" then "Do both"): each paper book's open P&L marked to today's delayed
// prices, beside, never instead of, the ledger's own figures. The ledger stays the record: this route only adds the move since the
// ledger's mark on each open position, at the shares still held, and withholds the estimate unless every open position the ledger
// counts has a comparable price. Sell charges are not included, as on each book's own estimate.
import { readPnl } from './pnl.js';
import { sparkMany, marketOpenNow } from './market.js';

const POSITIONS = [
  ['lockedfree', 'https://lockedfree.askakshay.com/data/positions.json'],
  ['tripwire', 'https://tripwire.askakshay.com/data/positions.json'],
];
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const r2 = (v) => Math.round(v * 100) / 100;
const istDay = (sec) => new Date((sec + 19800) * 1000).toISOString().slice(0, 10);

/** Pure. A paper-positions/1 document -> its open positions with shares still held and the ledger's dated mark. */
export function openPositions(doc) {
  const out = [];
  for (const [sym, list] of Object.entries(doc?.bySym ?? {})) {
    for (const p of Array.isArray(list) ? list : []) {
      if (p?.state !== 'open') continue;
      const shares = fin(p.held) ? p.held : fin(p.qty) ? p.qty : null;
      out.push({ sym, id: p.id ?? null, shares, mark: fin(p.mark?.px) && /^\d{4}-\d{2}-\d{2}$/.test(p.mark?.day ?? '') ? { px: p.mark.px, day: p.mark.day } : null });
    }
  }
  return out;
}

/**
 * Pure. One book's live view. A price counts only when it is from a later session than the ledger's mark and within 25% of it
 * (a split or a bad print is never marked). `quotes[sym]` is { px, pt } with pt in epoch seconds.
 */
export function liveBook(brief, positions, quotes, nowMs = Date.now()) {
  const n = positions.length, ledgerN = brief?.open?.n ?? null;
  let priced = 0, delta = 0, oldest = null, newest = null; const unpriced = [];
  for (const p of positions) {
    const q = quotes?.[p.sym];
    const ok = p.mark && fin(p.shares) && p.shares > 0 && q && fin(q.px) && q.px > 0 && fin(q.pt) && q.pt * 1000 <= nowMs
      && istDay(q.pt) > p.mark.day && Math.abs(q.px / p.mark.px - 1) <= 0.25;
    if (!ok) { unpriced.push(p.sym); continue; }
    priced++; delta += p.shares * (q.px - p.mark.px);
    oldest = oldest == null ? q.pt : Math.min(oldest, q.pt); newest = newest == null ? q.pt : Math.max(newest, q.pt);
  }
  const sameSet = ledgerN === n;
  const complete = n > 0 && sameSet && priced === n && fin(brief?.open?.value);
  return {
    site: brief?.site ?? null, name: brief?.name ?? null, asOf: brief?.asOf ?? null,
    n, priced, unpriced: unpriced.slice(0, 10), sameSet,
    ledgerOpen: brief?.open?.value ?? null, ledgerTotal: brief?.total ?? null,
    delta: complete ? r2(delta) : null,
    liveOpen: complete ? r2(brief.open.value + delta) : null,
    liveTotal: complete && fin(brief.total) ? r2(brief.total + delta) : null,
    oldest, newest, complete,
  };
}

/** The route. Cached 20 s at the edge so every open copy of the apps shares one reading. */
export async function pnlLive(ctx, { get = fetch, spark = sparkMany, nowMs = Date.now() } = {}) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request('https://alpha.askakshay.com/__pnl_live_v1');
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const [briefs, ...docs] = await Promise.all([
    readPnl(get),
    ...POSITIONS.map(async ([id, url]) => {
      try { const r = await get(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 300 } }); return [id, r.ok ? await r.json() : null]; }
      catch { return [id, null]; }
    }),
  ]);
  const byId = new Map(docs.map(([id, doc]) => [id, doc?.schema === 'paper-positions/1' ? openPositions(doc) : null]));
  const syms = [...new Set([...byId.values()].flatMap((list) => (list ?? []).map((p) => p.sym)))].filter((s) => /^[A-Z0-9&-]{1,20}$/.test(s));
  let quotes = {};
  if (syms.length) { try { quotes = (await spark(syms.map((s) => [s, s + '.NS']), ctx, nowMs)).out ?? {}; } catch { quotes = {}; } }
  const books = [], missing = [...briefs.missing];
  for (const b of briefs.books) {
    const list = byId.get(b.site);
    if (!list) { missing.push(b.site); continue; }
    books.push(liveBook(b, list, quotes, nowMs));
  }
  const open = marketOpenNow(nowMs);
  const body = { schema: 'pnl-live/1', at: new Date(nowMs).toISOString(), marketOpen: open, source: 'Yahoo Finance, delayed', books, missing };
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${open ? 15 : 120}` } });
  if (cache && books.length) { const put = cache.put(key, new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${open ? 20 : 300}` } })); if (ctx?.waitUntil) ctx.waitUntil(put.catch(() => {})); }
  return res;
}
