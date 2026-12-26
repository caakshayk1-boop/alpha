// /api/nse/* on Alpha's Worker. See worker/nse.mjs for the source, its terms and the rules kept.
import { nseTool, LABEL } from './nse.mjs';
import { istClock, isTradingDay } from '../apps/tripwire/src/calendar.ts';

// Index names as NSE's live feed spells them, in the order pages show them.
export const INDICES = ['NIFTY 50', 'NIFTY BANK', 'NIFTY NEXT 50', 'NIFTY MIDCAP 100', 'NIFTY SMLCAP 100', 'NIFTY 500', 'INDIA VIX'];
const SYMBOL = /^[A-Z0-9&-]{1,20}$/;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v) ? +v : null);

/** Pure. Is NSE's cash market open or about to be (09:00 to 16:05 IST on a trading day)? Decides how long intraday answers live. */
export function sessionLive(now = Date.now()) {
  const { day, mins } = istClock(now);
  return isTradingDay(day) && mins >= 540 && mins <= 965;
}
/** Pure. Today's date in India, for NSE's end-of-day tools (they step back to the nearest trading day themselves). */
export const istDay = (now = Date.now()) => istClock(now).day;
/** Pure. NSE's "2026-12-24 16:00:28" or "24-Dec-2026 15:50[:00]" (India time) -> ISO, or null. */
export function nseTime(s) {
  if (typeof s !== 'string') return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}+05:30`).toISOString();
  m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const mon = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[2][0].toUpperCase() + m[2].slice(1, 3).toLowerCase()) / 3;
  if (mon < 0) return null;
  return new Date(`${m[3]}-${String(mon + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}T${m[4]}:${m[5]}:${m[6] || '00'}+05:30`).toISOString();
}
/** Pure. NSE's live index groups -> our short list, in INDICES order. */
export function pickIndices(data) {
  const all = Object.values(data?.indices || {}).flat().filter((r) => r && typeof r.indexName === 'string');
  const by = new Map(all.map((r) => [r.indexName.toUpperCase(), r]));
  return INDICES.map((name) => by.get(name)).filter(Boolean).map((r) => ({ name: r.indexName, last: num(r.last), change: num(r.change), pct: num(r.percChange), prev: num(r.previousClose), at: nseTime(r.timeVal) }))
    .filter((r) => r.last != null);
}
const mover = (r) => ({ sym: String(r.symbol || ''), ltp: num(r.ltp), prev: num(r.prev_price), pct: num(r.perChange) });
/** Pure. One cm_get_stock_quote answer -> our quote, or null. */
export function quoteOf(data) {
  const q = data?.stock;
  if (!q || typeof q.symbol !== 'string') return null;
  const px = num(q.lastTradedPrice);
  if (px == null || px <= 0) return null;
  return { px, prev: num(q.preClosePrice), pct: num(q.perChange), change: num(q.change), open: num(q.openPrice), high: num(q.highPrice), low: num(q.lowPrice), volume: num(q.volume), t: nseTime(q.latestTimestamp) };
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

export async function market(ctx, now = Date.now()) {
  const ttl = sessionLive(now) ? 60 : 900, day = istDay(now);
  const [ix, mv, br, val] = await Promise.all([
    nseTool('live', 'cm_get_live_indices', { group: '', nameFilter: '' }, { ttl, ctx }),
    nseTool('live', 'nse_get_market_movers', { indexName: 'NIFTY', limit: 5 }, { ttl, ctx }),
    nseTool('eod', 'get_market_breadth', { date: day }, { ttl: 1800, ctx }),
    nseTool('eod', 'get_index_valuation', { indexName: 'Nifty 50', months: 60, date: day }, { ttl: 21600, ctx }),
  ]);
  const part = (r, fn) => (r.ok ? { ok: true, ...(r.stale ? { stale: true } : {}), ...fn(r.data) } : { ok: false });
  const indices = part(ix, (d) => ({ list: pickIndices(d), at: nseTime(d?.nseTimestamp) }));
  const movers = part(mv, (d) => ({ index: 'NIFTY 50', gainers: (d?.gainers || []).map(mover).filter((r) => r.sym && r.ltp != null), losers: (d?.losers || []).map(mover).filter((r) => r.sym && r.ltp != null), at: d?.gainersUpdatedAt || null }));
  const breadth = part(br, (d) => ({ date: d?.date || null, advances: num(d?.advances), declines: num(d?.declines), unchanged: num(d?.unchanged), total: num(d?.total_stocks), ratio: num(d?.ad_ratio) }));
  const valuation = part(val, (d) => ({ index: d?.index || 'Nifty 50', date: d?.date || null, from: d?.window_from || null, pe: num(d?.pe?.current), pe_pct: num(d?.pe?.percentile), pe_median: num(d?.pe?.median), pb: num(d?.pb?.current), dy: num(d?.div_yield_pct?.current) }));
  const ok = [indices, movers, breadth, valuation].some((p) => p.ok);
  return { ok, live: sessionLive(now), fetched_at: new Date(now).toISOString(), indices, movers, breadth, valuation };
}

export async function quotes(url, ctx, now = Date.now()) {
  const syms = [...new Set((url.searchParams.get('s') || '').toUpperCase().split(',').map((x) => x.trim()).filter((x) => SYMBOL.test(x)))].slice(0, 50);
  if (!syms.length) return { ok: false, error: 'no symbols' };
  const ttl = sessionLive(now) ? 60 : 900;
  const got = await pool(syms, 8, async (sym) => [sym, await nseTool('live', 'cm_get_stock_quote', { symbol: sym }, { ttl, ctx })]);
  const out = {}, missing = [];
  for (const [sym, r] of got) { const q = r.ok ? quoteOf(r.data) : null; if (q) out[sym] = q; else missing.push(sym); }
  const body = { ok: Object.keys(out).length > 0, live: sessionLive(now), fetched_at: new Date(now).toISOString(), quotes: out, missing };
  if (url.searchParams.get('close') === '1') {
    const eod = await nseTool('eod', 'get_bulk_quote', { symbols: [...syms].sort() }, { ttl: 1800, ctx });
    body.closes = eod.ok ? Object.fromEntries((eod.data?.quotes || []).filter((q) => q && SYMBOL.test(q.symbol || '') && num(q.close) != null).map((q) => [q.symbol, { close: num(q.close), date: q.date || null }])) : null;
  }
  return body;
}


const out = (body, maxAge = 30) => new Response(JSON.stringify({ ...LABEL, ...body }), {
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${maxAge}`, 'access-control-allow-origin': '*' },
});

export async function nseRoute(request, url, ctx, { preview = false } = {}) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET only', { status: 405 });
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/api/nse/tools') {
    const [eod, live] = await Promise.all(['eod', 'live'].map((s) => nseTool(s, 'tools/list', {}, { ttl: 21600, ctx })));
    const slim = (r) => (r.ok ? { ok: true, tools: (r.data?.tools || []).map((t) => ({ name: t.name, description: t.description, input: t.inputSchema })) } : r);
    return out({ eod: slim(eod), live: slim(live) }, 300);
  }
  // Review copy only: one named tool with given arguments, to read NSE's answer shapes. Live never serves this.
  if (preview && path === '/api/nse/raw') {
    const srv = url.searchParams.get('srv') === 'eod' ? 'eod' : 'live';
    const tool = url.searchParams.get('tool') || '';
    let args = {}; try { args = JSON.parse(url.searchParams.get('args') || '{}'); } catch { return out({ ok: false, error: 'args must be JSON' }, 0); }
    const list = await nseTool(srv, 'tools/list', {}, { ttl: 21600, ctx });
    if (!list.ok || !(list.data?.tools || []).some((t) => t.name === tool)) return out({ ok: false, error: 'unknown tool' }, 0);
    return out(await nseTool(srv, tool, args, { ttl: 60, ctx }), 30);
  }
  if (path === '/api/nse/market') { const b = await market(ctx); return out(b, b.live ? 30 : 300); }
  if (path === '/api/nse/quotes') { const b = await quotes(url, ctx); return out(b, b.live ? 30 : 300); }
  return out({ ok: false, error: 'unknown NSE route' }, 0);
}
