// The family's one price history (23 Dec 2026): GET /api/chart?s=TCS&span=2y|max on Alpha, Tripwire and Rulebook, and through
// Tripwire on Radar. Every daily open, high, low, close and volume Yahoo holds, back to the first trade, packed small enough to
// load on a phone (Reliance since 1996: about 64 KB on the wire instead of 167 KB). The page builds every range and bar size from it.
// Prices are split-adjusted; dividends are not included. Yahoo Finance is delayed and unofficial, and the answer says so.
import { listedDay } from './listing-dates.mjs';
export const HISTORY_SOURCE = 'Yahoo Finance, delayed and unofficial';
/** Instruments that are not NSE shares, by the name the apps use. Asked for as ^NAME, so they can never be mistaken for a share. */
export const INSTRUMENTS = { NIFTY: '^NSEI', BANKNIFTY: '^NSEBANK', INDIAVIX: '^INDIAVIX', SENSEX: '^BSESN', GOLD: 'GC=F', SILVER: 'SI=F', BRENT: 'BZ=F', WTI: 'CL=F', USDINR: 'INR=X', MYRINR: 'MYRINR=X', USDMYR: 'MYR=X', BTC: 'BTC-USD' };
export const SPANS = ['2y', 'max'];
const SYM = /^[A-Z0-9&-]{1,20}$/, FIRST = 631152000;      // 1 Jan 1990, before any NSE listing; Yahoo starts at the first trade
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** Pure. The upstream symbol for a requested one, or null when it is not one this route serves. */
export const historySymbol = (s) => (s[0] === '^' ? (own(INSTRUMENTS, s.slice(1)) ? INSTRUMENTS[s.slice(1)] : null) : SYM.test(s) ? `${s}.NS` : null);

const JUMP = 1.8, RUN = 10, BREAK_UP = 2.5, BREAK_DOWN = 0.205;
/** Pure. Yahoo's old NSE rows hold impossible prices: Reliance reads 4.4 times its price for one day in July 2005, Tata Steel ten
 *  times on fifteen separate days. A run of up to ten rows is a source error when the close jumps by 1.8 times or more in one day
 *  and one later day jumps back to near where it was; those rows are left out, never repaired. A single jump that never comes back
 *  (2.5 times up, or down to a fifth) means the rows before it are on another basis, so the history starts after it. A real crash
 *  stays: Yes Bank's 56% fall in March 2020 did not reverse in one day. Returns the rows kept and what was left out. */
export function cleanRows(rows) {
  const kept = []; let dropped = 0, from = null;
  for (let i = 0; i < rows.length; i++) {
    const prev = kept.at(-1); const r = prev ? rows[i].c / prev.c : 1;
    if (r >= JUMP || r <= 1 / JUMP) {
      let back = -1;
      for (let j = i + 1; j <= i + RUN && j < rows.length; j++) {
        const step = rows[j].c / rows[j - 1].c, level = rows[j].c / prev.c;
        if ((r > 1 ? step <= 1 / JUMP : step >= JUMP) && level > 0.65 && level < 1.55) { back = j; break; }
      }
      if (back > 0) { dropped += back - i; i = back - 1; continue; }
      if (r >= BREAK_UP || r <= BREAK_DOWN) { from = rows[i].day; dropped = 0; kept.length = 0; }
    }
    kept.push(rows[i]);
  }
  return { rows: kept, dropped, from };
}

/** Pure. Rows before NSE's listing date. Most are real: a share often traded on NSE for years before it was formally listed there
 *  (Aurobindo Pharma from 1996, listed in 2000), so traded days stay. Two kinds go. Days on which nothing traded and the source
 *  only repeats the last price. And everything before a listing that began a new company, which shows in one of two ways: the price
 *  moved by half up or 30% down in one step (Bajaj Auto after its 2008 demerger), or twenty times as many shares traded a day from
 *  then on (TCS, 210 times: the source has rows from May 2004 for a company first listed in August). Among the thousand companies the
 *  apps cover no continuing share came near either (926 checked on 23 Dec 2026: 13 times at most). A smaller step proves nothing and stays. */
const middle = (a) => (a.length ? a.sort((p, q) => p - q)[a.length >> 1] : null);
export function sinceListing(rows, listed) {
  if (listed === null || !(rows[0]?.day < listed)) return rows;
  const at = rows.findIndex((x) => x.day >= listed); if (at < 1) return rows;
  const step = rows[at].c / rows[at - 1].c; const vols = (a) => a.map((x) => x.v).filter((v) => v > 0);
  const before = middle(vols(rows.slice(0, at)).slice(-60)), after = middle(vols(rows.slice(at, at + 80)).slice(0, 60));
  if (step > 1.5 || step < 0.7 || (before && after > before * 20)) return rows.slice(at);
  return rows.filter((x, i) => i >= at || x.v > 0 || x.c !== rows[i ? i - 1 : 1].c);
}

/** Pure. A Yahoo chart result as packed columns, or null when there is too little to draw.
 *  d: days since 1970, the first absolute and the rest as steps. c: close in units of 1/k, the first absolute and the rest as steps.
 *  o: open minus close. h: high above the higher of open and close. l: low below the lower of the two. All in the same units; a day
 *  whose open, high and low are missing or impossible has null in all three and keeps its close. v: shares to three figures, or null. */
export function packHistory(res, nowMs = Date.now(), listed = null) {
  const ts = res?.timestamp, q = res?.indicators?.quote?.[0]; if (!Array.isArray(ts) || !Array.isArray(q?.close)) return null;
  const zone = Number.isFinite(res?.meta?.gmtoffset) ? res.meta.gmtoffset : 19800; const byDay = new Map();
  ts.forEach((t, i) => {
    const c = q.close[i]; if (!(c > 0 && Number.isFinite(c) && t > 0)) return;
    const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], v = q.volume?.[i];
    const e = c * 1e-6;                                    // the feed prints single-precision numbers: a high may sit a hair under its own close
    const whole = [o, h, l].every((x) => x > 0 && Number.isFinite(x)) && h >= Math.max(o, c) - e && l <= Math.min(o, c) + e;
    byDay.set(Math.floor((t + zone) / 86400), { day: Math.floor((t + zone) / 86400), t, c, o: whole ? o : null, h: whole ? h : null, l: whole ? l : null, v: v >= 0 && Number.isFinite(v) ? v : null });
  });
  const { rows: clean, dropped, from } = cleanRows([...byDay.values()].sort((a, b) => a.day - b.day)), rows = sinceListing(clean, listed); if (rows.length < 2) return null;
  const low = rows.reduce((m, x) => Math.min(m, x.c), Infinity), k = low < 20 ? 10000 : 100, u = (x) => Math.round(x * k);
  const out = { k, d: [], c: [], o: [], h: [], l: [], v: [] }; let day = 0, close = 0;
  for (const x of rows) {
    const c = u(x.c); out.d.push(x.day - day); out.c.push(c - close); day = x.day; close = c;
    if (x.o === null) { out.o.push(null); out.h.push(null); out.l.push(null); }
    else { const o = u(x.o), top = Math.max(o, c), foot = Math.min(o, c); out.o.push(o - c); out.h.push(Math.max(0, u(x.h) - top)); out.l.push(Math.max(0, foot - u(x.l))); }
    out.v.push(x.v === null ? null : Number(x.v.toPrecision(3)));
  }
  const now = new Date(nowMs + zone * 1000), today = Math.floor((nowMs / 1000 + zone) / 86400), mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  // Today's row is still moving until the NSE close is in; an instrument that trades round the clock moves all day.
  out.forming = rows.at(-1).day === today && (zone !== 19800 || mins < 15 * 60 + 45);
  if (dropped) out.dropped = dropped; if (from !== null && rows[0].day === from) out.from = from; if (listed !== null) out.listed = listed;
  // The source's own first day, so a page holding two years knows at once whether five would show more.
  const first = Math.floor((res?.meta?.firstTradeDate + zone) / 86400); if (first > 0 && first <= rows[0].day) out.first = first;
  return out;
}

/** Answer /api/chart?s=…&span=…, or null when the request does not ask for a span (the older shapes of the route are unchanged).
 *  `limit` runs only on a cache miss and returns a Response to refuse with, or null. */
export async function priceHistory(request, ctx, { limit = async () => null, headers = {} } = {}) {
  const url = new URL(request.url), span = url.searchParams.get('span'); if (span === null) return null;
  const reply = (o, status, cc) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', ...headers, 'cache-control': cc } });
  const s = (url.searchParams.get('s') || '').toUpperCase().trim(), y = historySymbol(s);
  if (!y || !SPANS.includes(span)) return reply({ ok: false, error: 'bad request' }, 400, 'no-store');
  const cache = typeof caches !== 'undefined' ? caches.default : null, key = new Request(`https://history.internal/v3/${span}/${encodeURIComponent(s)}`);
  const hit = cache && await cache.match(key); if (hit) return new Response(hit.body, { status: hit.status, headers: hit.headers });
  const refused = await limit(); if (refused) return refused;
  const now = Date.now(), day = Math.floor(now / 1000) + 86400;
  try {
    // Explicit dates, never range=max: for a long history Yahoo answers range=max with monthly bars.
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(y)}?period1=${span === 'max' ? FIRST : day - 86400 * 740}&period2=${day}&interval=1d&includePrePost=false`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
    const packed = r.ok ? packHistory((await r.json())?.chart?.result?.[0], now, s[0] === '^' ? null : listedDay(s)) : null;
    if (!packed && !r.ok && r.status !== 404) return reply({ ok: false, error: 'the price source did not answer' }, 502, 'no-store');
    const res = packed ? reply({ ok: true, sym: s, span, source: HISTORY_SOURCE, fetched_at: new Date(now).toISOString(), ...packed }, 200, 'public, max-age=300, s-maxage=900')
      : reply({ ok: false, error: 'no price history for this symbol' }, 404, 'public, max-age=60, s-maxage=600');
    if (cache) { const put = cache.put(key, res.clone()); if (ctx?.waitUntil) ctx.waitUntil(put); else await put; }
    return res;
  } catch { return reply({ ok: false, error: 'the price source did not answer' }, 502, 'no-store'); }
}
