import { RESEARCH_PATH, researchBrief } from './research-brief.mjs';
// alpha.askakshay.com — one Worker:
//   /data/<feed>.json  cached read-through to the same feeds the old Signal, Vision and Gems read
//   /api/quotes        live prices from Yahoo, cached at the edge for 12 seconds
//   /api/intraday      five-minute closes of the latest session for up to 40 stocks (the Trades page's day curve)
//   everything else    the static export in ./out
//   signal. / vision. / gems.  permanent redirect to alpha.

import { SYSTEM_PROMPT, answerText, limitKey, buildUserMessage, factsFor, factsForMarket, factsForSignal, parseClaims, validateClaims, validateQuestion } from './explain.js';
import { Rum, validateBeacon } from './rum.js';
import { marketRoute, overLimit, slowDown } from './market.js';
import { ticker } from './ticker.js';
import { priceHistory } from './price-history.mjs';
import { familyPosition } from './positions.mjs';
import { makeMarketTicker } from './market-ticker.mjs';
import { equityQuoteCache } from './quote-cache.js';
import { Waitlist, waitlist } from './waitlist.js';
import { readFamily, readHub, useMirror } from './family.js';
import { readPnl } from './pnl.js';
import { finished, roll } from './regime.mjs';
import { extractFeedDate } from './feed-date.js';
import { PROMPTS, cleanThesis, factsForCompare, factsForFiling, factsForMove, factsForWatchlist, noIdentifiedCause, parseSuggestions, validateEntities, validateFiling, validateThesis } from './askalpha.js';

import { Ticks, tickStream } from './ticks.mjs';
import { nseRoute } from './nse-routes.mjs';
import { pnlLive } from './pnl-live.js';
export { Rum, Waitlist, Ticks };

const RAW = 'https://raw.githubusercontent.com/caakshayk1-boop/trading-dashboard/main/docs';
const SIGNAL_RAW = 'https://raw.githubusercontent.com/caakshayk1-boop/signal/main/public';

// Allow-list: a request can only ever reach one of these URLs.
const FEEDS = {
  screen: `${RAW}/screen.json`,
  'screen-detail': `${RAW}/screen-detail.json`,
  pulse: `${RAW}/pulse.json`,
  regime: `${RAW}/regime.json`,
  barometer: `${RAW}/barometer.json`,
  ipo: `${RAW}/ipo.json`,
  news: `${RAW}/news.json`,
  'news-events': 'https://tripwire.askakshay.com/api/news',
  funds: `${RAW}/funds.json`,
  weekly_reads: `${RAW}/weekly_reads.json`,
  seasonality: `${RAW}/seasonality.json`,
  swot: `${RAW}/swot.json`,
  'data-health': `${RAW}/data-health.json`,
  institutional: `${SIGNAL_RAW}/institutional.json`,
  fiidii: 'https://tripwire.askakshay.com/api/fiidii',
};

const SECURITY_HEADERS = {
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'geolocation=(), microphone=(), camera=(), payment=(), usb=()',
};

function withHeaders(res, extra = {}) {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries({ ...SECURITY_HEADERS, ...extra })) out.headers.set(k, v);
  // Data responses get the tightest policy: nothing in a JSON body may load or frame anything. HTML keeps the page
  // policy it already carries from public/_headers (found missing on /api/* by scripts/headers.mjs).
  if (!out.headers.has('content-security-policy') && !/text\/html/.test(out.headers.get('content-type') || '')) out.headers.set('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
  return out;
}

function json(body, status = 200, cache = 'no-store') {
  return withHeaders(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache },
    }),
  );
}

async function feed(name) {
  const upstream = Object.hasOwn(FEEDS, name) ? FEEDS[name] : null;      // own keys only: /data/constructor.json is not a feed
  if (!upstream) return json({ ok: false, error: 'unknown feed' }, 404);
  try {
    const news = name === 'news' || name === 'news-events';
    const r = await fetch(upstream, { cf: { cacheTtl: news ? 120 : 600, cacheEverything: true }, ...(news ? { signal: AbortSignal.timeout(9000) } : {}) });
    // A missing upstream file must not reach the browser as a 404 page named .json.
    if (!r.ok) return json({ ok: false, error: `upstream ${r.status}` }, 502);
    return withHeaders(
      new Response(r.body, {
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': news ? 'public, max-age=60, s-maxage=120' : 'public, max-age=300, s-maxage=600',
        },
      }),
    );
  } catch (e) {
    return json({ ok: false, error: `feed fetch failed: ${e.message}` }, 502);
  }
}

/** The market-state feed, brought to the newest finished Nifty close when the published one is a session behind (worker/regime.mjs). */
async function regimeNow() {
  const r = await fetch(FEEDS.regime, { cf: { cacheTtl: 600, cacheEverything: true }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  const feed = await r.json();
  try {
    const y = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?range=5y&interval=1d', { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, cf: { cacheTtl: 600, cacheEverything: true }, signal: AbortSignal.timeout(6000) });
    return y.ok ? roll(feed, finished((await y.json())?.chart?.result?.[0])) : feed;
  } catch { return feed; }
}
async function regime() {
  try { return json(await regimeNow(), 200, 'public, max-age=300, s-maxage=600'); } catch { return feed('regime'); }
}

// ── one company, sliced out of the big feeds ────────────────────────────
// /c/<SYM>.json  →  { sym, built_on, count, row, years, swot, inst, season }   (a few KB instead of the 1.5 MB the page would otherwise download)
// The slice is cut from the same cached feeds the rest of the site reads, so it is as current as they are and can never disagree with the
// lists: no deploy has to happen for it to refresh. The big strings are never JSON.parse'd: the company's own object is located in the text
// and only that is parsed, which keeps CPU time to a few milliseconds. If anything fails the request falls through to the static snapshot
// built at deploy time (header x-shard: snapshot), so a company page still loads.
const SHARD_TTL = 5 * 60 * 1000;
const textCache = new Map();
async function feedText(name) {
  const hit = textCache.get(name);
  if (hit && Date.now() - hit.at < SHARD_TTL) return hit.text;
  const r = await fetch(FEEDS[name], { cf: { cacheTtl: 600, cacheEverything: true } });
  if (!r.ok) throw new Error(`${name} answered ${r.status}`);
  const text = await r.text();
  textCache.set(name, { at: Date.now(), text });
  return text;
}
const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// the {...} that starts at text[start], respecting strings and escapes
function sliceObject(text, start) {
  let depth = 0, inStr = false;
  for (let i = start; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (inStr) { if (ch === 92) i++; else if (ch === 34) inStr = false; continue; }
    if (ch === 34) inStr = true;
    else if (ch === 123) depth++;
    else if (ch === 125 && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}
const parseLoose = (t) => (t ? JSON.parse(t.replace(/\bNaN\b/g, 'null').replace(/-?\bInfinity\b/g, 'null')) : null);
function rowFor(text, sym) {
  const m = new RegExp(`\\{\\s*"sym"\\s*:\\s*"${reEsc(sym)}"`).exec(text);
  return m ? parseLoose(sliceObject(text, m.index)) : null;
}
function keyed(text, sym, after) {
  const from = after ? Math.max(0, text.indexOf(after)) : 0;
  const m = new RegExp(`"${reEsc(sym)}"\\s*:\\s*\\{`).exec(from ? text.slice(from) : text);
  return m ? parseLoose(sliceObject(text, from + m.index + m[0].length - 1)) : null;
}
async function shard(sym, env) {
  try {
    const [screen, detail, swot, season, inst] = await Promise.all([feedText('screen'), feedText('screen-detail'), feedText('swot'), feedText('seasonality'), feedText('institutional').catch(() => '')]);
    const row = rowFor(screen, sym);
    if (!row || row.sym !== sym) return null;
    const builtOn = /"built_on"\s*:\s*"([^"]+)"/.exec(screen)?.[1] ?? null;
    const count = Number(/"count"\s*:\s*(\d+)/.exec(screen)?.[1]) || null;
    const body = { sym, built_on: builtOn, count, row, years: keyed(detail, sym, '"detail"')?.years ?? null, swot: keyed(swot, sym, '"swot"'), inst: inst ? keyed(inst, sym, '"rows"') : null, season: keyed(season, sym, '"stocks"') };
    return withHeaders(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=120, s-maxage=300', 'x-shard': 'live' } }));
  } catch {
    return null;
  }
}

// ── the market in a few hundred bytes ───────────────────────────────────
// /api/summary  →  { as_of, built_on, count, day: { up, down, flat, counted }, above200: { above, withHistory }, sectors: [{ name, n, median }] }
// The route serves the build's own published summary (publishedSummary below) so its figures are the site's figures. The text
// scan in summarise() is the fallback only: it cannot see per-row price dates, so its day counts include stale rows and run
// ahead of the published ones — never present its output as the edition's breadth when the published file exists.
// The rows are scanned as text (no JSON.parse of the big feed), the same CPU budget as the shard route. `day` is the
// one-day move (r1d); screen.breadth.advancing/declining are one-WEEK counts (stock_screen.py) and are not used here.
const NUM = '([-0-9.eE]+|null|NaN)';
const fin = (s) => s !== 'null' && s !== 'NaN' && Number.isFinite(Number(s));
const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
export function summarise(text) {
  const asOf = /"breadth"\s*:\s*\{[^{}]*"as_of"\s*:\s*"([^"]+)"/.exec(text)?.[1] ?? null;
  const count = (text.match(/"sym"\s*:/g) || []).length;
  const builtOn = /"built_on"\s*:\s*"([^"]+)"/.exec(text.slice(0, 2000))?.[1] ?? null;   // top-level key, near the start
  let above = 0, withHistory = 0;
  for (const m of text.matchAll(new RegExp(`"price"\\s*:\\s*${NUM}[^{}]*?"sma200"\\s*:\\s*${NUM}`, 'g'))) {
    if (fin(m[1]) && fin(m[2])) { withHistory++; if (Number(m[1]) > Number(m[2])) above++; }
  }
  // The day is counted on r1d alone (r1d occurs once per row): a row with no sector key still counts in the day.
  let up = 0, down = 0, flat = 0;
  for (const m of text.matchAll(new RegExp(`"r1d"\\s*:\\s*${NUM}`, 'g'))) {
    if (!fin(m[1])) continue;
    const v = Number(m[1]);
    if (v > 0) up++; else if (v < 0) down++; else flat++;
  }
  const bySector = new Map();
  for (const m of text.matchAll(new RegExp(`"sector"\\s*:\\s*("[^"]*"|null)[^{}]*?"r1d"\\s*:\\s*${NUM}`, 'g'))) {
    const name = m[1] === 'null' ? '' : JSON.parse(m[1]);
    if (name && fin(m[2])) bySector.set(name, [...(bySector.get(name) ?? []), Number(m[2])]);
  }
  const sectors = [...bySector.entries()].map(([name, a]) => ({ name, n: a.length, median: median(a) })).sort((a, b) => b.median - a.median);
  return { as_of: asOf, built_on: builtOn, count, day: { up, down, flat, counted: up + down + flat }, above200: { above, withHistory }, sectors };
}
// The NSE's own sessions: the IST dates of the Nifty's last month of daily bars. A weekday between two of them that has no bar
// was not a session (20 Oct 2026, Diwali), so a page can stop calling data "a session behind" across a holiday. Alpha holds
// no holiday calendar; this reads the market's record instead. Empty when Yahoo does not answer, never guessed.
async function niftySessions() {
  try {
    const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?range=1mo&interval=1d', { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return [];
    const res = (await r.json())?.chart?.result?.[0];
    const cl = res?.indicators?.quote?.[0]?.close || [];
    const ist = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
    return [...new Set((res?.timestamp || []).filter((_, i) => cl[i] > 0).map((t) => ist.format(new Date(t * 1000))))].sort();
  } catch { return []; }
}

/** The summary the site itself publishes at build time (/data/summary.json, from packages/data): its counts are gated on each
 *  row's price being dated to the edition's close, which is the rule every Alpha page prints. The text scan below cannot see
 *  per-row dates, so it counts stale rows into the day and disagrees with the site (4 Dec 2026 audit: 994 counted vs 935).
 *  Prefer the published file; the scan remains only as a fallback for a build that somehow lacks it. */
async function publishedSummary(env) {
  try {
    if (!env?.ASSETS) return null;
    const r = await env.ASSETS.fetch(new Request('https://alpha.askakshay.com/data/summary.json'));
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j.count === 'number' && j.count >= 500 && j.day && Array.isArray(j.sectors) ? j : null;
  } catch { return null; }
}

/** /api/feed-date?name=<feed>: the generation probe (5 Dec 2026). Pages bake the nightly feeds at build time;
 *  this reads the named feed at request time (edge-cached like /data/<feed>.json) and returns only the dates it
 *  carries about itself, so a page can tell whether a newer edition has been published than the one it was
 *  built from — and say so, instead of silently ageing. A name off the feed allow-list is a 404; an upstream
 *  failure is an honest 502; neither is ever a made-up date. */
async function feedDate(url) {
  const name = url.searchParams.get('name') ?? '';
  if (!Object.hasOwn(FEEDS, name)) return json({ ok: false, error: 'unknown feed' }, 404);
  try {
    if (name === 'regime') return json({ ok: true, name, ...extractFeedDate(name, JSON.stringify(await regimeNow())), at: new Date().toISOString() }, 200, 'public, max-age=300, s-maxage=600');
    const r = await fetch(FEEDS[name], { cf: { cacheTtl: 600, cacheEverything: true }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return json({ ok: false, error: `upstream ${r.status}` }, 502);
    const d = extractFeedDate(name, await r.text());
    return json({ ok: true, name, ...d, at: new Date().toISOString() }, 200, 'public, max-age=300, s-maxage=600');
  } catch (e) {
    return json({ ok: false, error: `feed fetch failed: ${e.message}` }, 502);
  }
}

async function summary(ctx, env) {
  const cache = caches.default;
  const key = new Request('https://alpha.askakshay.com/__summary_v4');
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit);
  try {
    const [published, text, sessions] = await Promise.all([publishedSummary(env), feedText('screen'), niftySessions()]);
    const body = { ...(published ?? summarise(text)), sessions };
    if (body.count < 500) return json({ ok: false, error: 'screen looks empty' }, 502);
    const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=600' } });
    ctx.waitUntil(cache.put(key, res.clone()));
    return withHeaders(res);
  } catch (e) {
    return json({ ok: false, error: `summary failed: ${e.message}` }, 502);
  }
}

// ── the whole screened market, live ─────────────────────────────────────
// /api/live?part=0|1  →  { ok, part, parts, fetched_at, count, quotes: { SYM: [price, previousClose, lastTradeEpochS] } }
// Yahoo's batch endpoint answers 20 symbols per call (more returns nothing), so 990 symbols are 50 calls. Each half is 25 calls
// plus one asset read, inside the 50-subrequest limit of any Workers plan. The universe is public/universe.json (built with
// the deploy). A symbol Yahoo does not price is absent, never zero. Active sessions share a short edge cache; off-hours responses can last up to 10 minutes and cannot be reused at the open.
const LIVE_PARTS = 2;
async function live(url, env, ctx) {
  const part = Number(url.searchParams.get('part'));
  if (!Number.isInteger(part) || part < 0 || part >= LIVE_PARTS) return json({ ok: false, error: 'part must be 0 or 1' }, 400);
  const cache = caches.default;
  const now = Date.now();
  const phase = equityQuoteCache(now);
  const key = new Request(`https://alpha.askakshay.com/__live_v3/${phase.key}/${part}`);
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit);
  try {
    const u = await env.ASSETS.fetch(new Request('https://alpha.askakshay.com/universe.json'));
    if (!u.ok) return json({ ok: false, error: `universe ${u.status}` }, 502);
    const all = (await u.json()).rows.map((r) => r[0]);
    const half = Math.ceil(all.length / LIVE_PARTS);
    const syms = all.slice(part * half, (part + 1) * half);
    const batches = [];
    for (let i = 0; i < syms.length; i += 20) batches.push(syms.slice(i, i + 20));
    const quotes = {};
    // Retry missing batches only. Eight additional calls leave ample room within the Worker budget.
    const deadline = Date.now() + 9300;
    await Promise.all(batches.map(async (b) => {
      try {
        const q = b.map((x) => encodeURIComponent(`${x}.NS`)).join(',');
        const r = await fetch(`https://query1.finance.yahoo.com/v7/finance/spark?symbols=${q}&range=1d&interval=1d`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
        if (!r.ok) return;
        for (const x of (await r.json())?.spark?.result ?? []) {
          const m = x?.response?.[0]?.meta;
          const price = Number(m?.regularMarketPrice), prev = Number(m?.chartPreviousClose ?? m?.previousClose), t = Number(m?.regularMarketTime);
          const sym = String(x.symbol).replace(/\.NS$/, '');
          if (b.includes(sym) && [price, prev, t].every(Number.isFinite) && price > 0 && prev > 0 && t > 0 && t * 1000 <= Date.now()) quotes[sym] = [price, prev, t];
        }
      } catch { /* this batch is absent, never zero */ }
    }));
    const missing = syms.filter(sym => !quotes[sym]);
    if (phase.active && missing.length && Date.now() + 500 < deadline) {
      const retries = [];
      for (let i = 0; i < Math.min(missing.length, 160); i += 20) retries.push(missing.slice(i, i + 20));
      await Promise.all(retries.map(async batch => {
        try {
          const names = encodeURIComponent(batch.map(s => s + '.NS').join(','));
          const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/spark?symbols=${names}&range=1d&interval=1m`, {
            headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(Math.max(1, deadline - Date.now()))
          });
          if (!response.ok) return;
          const data = await response.json();
          for (const sym of batch) {
            const item = data?.[sym + '.NS'];
            const prev = item?.chartPreviousClose ?? item?.previousClose;
            if (!Number.isFinite(prev) || prev <= 0 || !Array.isArray(item?.timestamp)) continue;
            for (let i = item.timestamp.length - 1; i >= 0; i--) {
              const px = item.close?.[i], t = item.timestamp[i];
              if (Number.isFinite(px) && px > 0 && Number.isFinite(t) && t > 0 && t * 1000 <= Date.now()) {
                quotes[sym] = [px, prev, t];
                break;
              }
            }
          }
        } catch { /* Preserve valid batches when the secondary quote request fails. */ }
      }));
    }
    const newest = Math.max(0, ...Object.values(quotes).map((q) => q[2]));
    const policy = equityQuoteCache(Date.now(), newest);
    const res = json({ ok: Object.keys(quotes).length > 0, part, parts: LIVE_PARTS, fetched_at: new Date().toISOString(), requested: syms.length, count: Object.keys(quotes).length, quotes }, 200, newest ? `public, max-age=${policy.browserSeconds}, s-maxage=${policy.edgeSeconds}` : 'no-store');
    if (Object.keys(quotes).length) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    return json({ ok: false, error: `live failed: ${e.message}` }, 502);
  }
}

// [id, name, group, yahoo symbol, prefix, decimals]
const INSTRUMENTS = [
  ['nifty', 'Nifty 50', 'India', '^NSEI', '', 0],
  ['sensex', 'Sensex', 'India', '^BSESN', '', 0],
  ['banknifty', 'Nifty Bank', 'India', '^NSEBANK', '', 0],
  ['vix', 'India VIX', 'India', '^INDIAVIX', '', 2],
  ['it', 'Nifty IT', 'Sectors', '^CNXIT', '', 0],
  ['fmcg', 'Nifty FMCG', 'Sectors', '^CNXFMCG', '', 0],
  ['pharma', 'Nifty Pharma', 'Sectors', '^CNXPHARMA', '', 0],
  ['auto', 'Nifty Auto', 'Sectors', '^CNXAUTO', '', 0],
  ['metal', 'Nifty Metal', 'Sectors', '^CNXMETAL', '', 0],
  ['energy', 'Nifty Energy', 'Sectors', '^CNXENERGY', '', 0],
  ['realty', 'Nifty Realty', 'Sectors', '^CNXREALTY', '', 0],
  ['psubank', 'Nifty PSU Bank', 'Sectors', '^CNXPSUBANK', '', 0],
  ['infra', 'Nifty Infra', 'Sectors', '^CNXINFRA', '', 0],
  ['media', 'Nifty Media', 'Sectors', '^CNXMEDIA', '', 0],
  ['spx', 'S&P 500', 'World', '^GSPC', '', 0],
  ['ndx', 'Nasdaq', 'World', '^IXIC', '', 0],
  ['dji', 'Dow Jones', 'World', '^DJI', '', 0],
  ['ftse', 'FTSE 100', 'World', '^FTSE', '', 0],
  ['dax', 'DAX', 'World', '^GDAXI', '', 0],
  ['n225', 'Nikkei 225', 'World', '^N225', '', 0],
  ['hsi', 'Hang Seng', 'World', '^HSI', '', 0],
  ['gold', 'Gold (futures)', 'Commodities', 'GC=F', '$', 1],
  ['silver', 'Silver (futures)', 'Commodities', 'SI=F', '$', 2],
  ['crude', 'WTI crude', 'Commodities', 'CL=F', '$', 2],
  ['brent', 'Brent crude', 'Commodities', 'BZ=F', '$', 2],
  ['gas', 'Natural gas', 'Commodities', 'NG=F', '$', 3],
  ['copper', 'Copper', 'Commodities', 'HG=F', '$', 3],
  ['usdinr', 'USD/INR', 'Currency', 'USDINR=X', '₹', 2],
  ['eurinr', 'EUR/INR', 'Currency', 'EURINR=X', '₹', 2],
  ['dxy', 'Dollar index', 'Currency', 'DX-Y.NYB', '', 2],
  ['us10y', 'US 10-year yield', 'Rates', '^TNX', '', 3],
  ['btc', 'Bitcoin', 'Crypto', 'BTC-USD', '$', 0],
  ['eth', 'Ethereum', 'Crypto', 'ETH-USD', '$', 0],
];

/** Whether the newest daily bar is the session the last trade belongs to. Measured as elapsed time, never as UTC calendar
 *  days: Yahoo stamps a daily bar at the exchange's local midnight or open, and FX bars stamped at London midnight fall on
 *  the previous UTC day during British summer time, which made the forming bar look like yesterday's (a 0% tile). A daily
 *  bar always starts less than 24 hours before any trade in its session, and the previous session's bar starts more. */
export const isSessionBar = (barT, lastTradeT) => Number.isFinite(lastTradeT) && lastTradeT > 0 && lastTradeT >= barT && lastTradeT - barT < 86400;

async function quote([id, name, group, symbol, prefix, dp]) {
  const base = { id, name, group, symbol, prefix, dp };
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=1d`,
      { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(7000) },
    );
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const res = (await r.json())?.chart?.result?.[0];
    const meta = res?.meta;
    const ts = res?.timestamp || [];
    const cl = res?.indicators?.quote?.[0]?.close || [];
    // pair timestamps with closes, dropping the nulls Yahoo leaves for holidays
    const pts = ts.map((t, i) => [t, cl[i]]).filter(([, c]) => typeof c === 'number' && Number.isFinite(c));
    const price = Number(meta?.regularMarketPrice);
    if (!Number.isFinite(price) || price <= 0 || pts.length < 1) throw new Error('no usable price');
    // chartPreviousClose over a 1-month range is the close a MONTH ago, not yesterday's.
    // Yesterday's close is the second-to-last bar while today's bar is still forming,
    // otherwise the last bar.
    const last = pts[pts.length - 1];
    let prev;
    if (pts.length >= 2) prev = isSessionBar(last[0], meta?.regularMarketTime) ? pts[pts.length - 2][1] : last[1];
    // Some sector indices come back with a single bar. With one bar in the window, the close
    // before that window IS the previous session, so chartPreviousClose is right here (and only here).
    else prev = Number(meta?.previousClose ?? meta?.chartPreviousClose);
    if (!Number.isFinite(prev) || prev <= 0) throw new Error('no previous close');
    return {
      ...base,
      price,
      prev,
      pct: Math.round(((price - prev) / prev) * 10000) / 100,
      series: pts.length >= 2 ? pts.map(([, c]) => Math.round(c * 1000) / 1000) : [],
      state: meta?.marketState || null,
      at: meta?.regularMarketTime || null,
      // 52-week range (Yahoo's own, equal to the max high / min low of the daily bars): the live Barometer's trend input
      hi52: Number(meta?.fiftyTwoWeekHigh) > 0 ? Number(meta.fiftyTwoWeekHigh) : null,
      lo52: Number(meta?.fiftyTwoWeekLow) > 0 ? Number(meta.fiftyTwoWeekLow) : null,
      // the session's own range, for the Markets detail sheet; null when Yahoo does not say
      dayHi: Number(meta?.regularMarketDayHigh) > 0 ? Number(meta.regularMarketDayHigh) : null,
      dayLo: Number(meta?.regularMarketDayLow) > 0 ? Number(meta.regularMarketDayLow) : null,
    };
  } catch (e) {
    // Omitted by the client, never drawn as 0%: a flat market and a dead feed must not look alike.
    return { ...base, price: null, error: e.message };
  }
}

// ── one instrument, a year of daily bars ─────────────────────────────────
// /api/instrument?id=nifty  →  { ok, id, name, t:[epoch s], o,h,l,c:[...] }   The Markets detail sheet computes its levels
// (averages, 52-week range, pivots, typical range) from these. Only ids in INSTRUMENTS, so no other symbol can be fetched.
// Cached 15 minutes. A bar missing any of open/high/low/close is dropped, never filled.
async function instrument(url, ctx) {
  const id = String(url.searchParams.get('id') || '').toLowerCase();
  const inst = INSTRUMENTS.find((x) => x[0] === id);
  if (!inst) return json({ ok: false, error: 'unknown instrument' }, 404);
  const cache = caches.default;
  const key = new Request(`https://alpha.askakshay.com/__inst_v1/${id}`);
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit);
  const bars = await yahooBars(inst[3], '1y', '1d').catch(() => null);
  if (!bars) return json({ ok: false, error: 'no history for this instrument' }, 502);
  const out = { ok: true, id, name: inst[1], t: [], o: [], h: [], l: [], c: [] };
  const rr = (x) => Math.round(x * 10000) / 10000;
  bars.t.forEach((t, i) => {
    if (!(bars.o[i] > 0 && bars.h[i] > 0 && bars.l[i] > 0 && bars.c[i] > 0)) return;
    out.t.push(t); out.o.push(rr(bars.o[i])); out.h.push(rr(bars.h[i])); out.l.push(rr(bars.l[i])); out.c.push(rr(bars.c[i]));
  });
  if (out.t.length < 20) return json({ ok: false, error: 'too little history' }, 502);
  const res = json(out, 200, 'public, max-age=300, s-maxage=900');
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function quotes(ctx) {
  const cache = caches.default;
  const key = new Request('https://alpha.askakshay.com/__quotes_v5');
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit);
  const list = await Promise.all(INSTRUMENTS.map(quote));
  const live = list.filter((q) => q.price !== null).length;
  const res = json({ ok: live > 0, fetched_at: new Date().toISOString(), live, total: list.length, quotes: list }, 200, live ? 'public, max-age=0, s-maxage=12' : 'no-store');
  if (live > 0) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// ── live IPO subscription book ───────────────────────────────────────────
// The mirrored ipo.json is up to a week old and an IPO book moves fastest on its last day. NSE
// publishes the live book; one row per active issue, cached 15 minutes at the edge.
const NSE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
  Accept: '*/*',
  'Accept-Language': 'en-US,en;q=0.9',
  Referer: 'https://www.nseindia.com/',
};
const nz = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};
const shortCat = (c) => {
  const s = String(c || '').trim();
  if (/qualified institutional/i.test(s)) return 'QIB';
  if (/^non\s*institutional\s*investors$/i.test(s)) return 'NII';
  if (/retail/i.test(s)) return 'Retail';
  if (/^employee/i.test(s)) return 'Employees';
  if (/^total$/i.test(s)) return 'Total';
  return null;
};

async function ipoLive(ctx) {
  const key = new Request('https://alpha.askakshay.com/__ipo_live_v1');
  const hit = await caches.default.match(key);
  if (hit) return withHeaders(hit);
  try {
    const r = await fetch('https://www.nseindia.com/api/ipo-current-issue', { headers: NSE_HEADERS, signal: AbortSignal.timeout(9000) });
    if (!r.ok) throw new Error(`NSE HTTP ${r.status}`);
    const rows = await r.json();
    if (!Array.isArray(rows)) throw new Error('NSE sent no list');
    const issues = rows.map((x) => ({
      symbol: String(x.symbol || '').trim().toUpperCase(),
      company: x.companyName || null,
      status: x.status || null,
      price_band: x.issuePrice || null,
      opens: x.issueStartDate || null,
      closes: x.issueEndDate || null,
      total_x: nz(x.noOfTime),
    })).filter((x) => x.symbol);
    // per-category split: one detail call per issue
    await Promise.all(issues.map(async (e) => {
      try {
        const d = await fetch(`https://www.nseindia.com/api/ipo-detail?symbol=${encodeURIComponent(e.symbol)}&series=EQ`, { headers: NSE_HEADERS, signal: AbortSignal.timeout(7000) });
        if (!d.ok) return;
        const j = await d.json();
        e.categories = (j.bidDetails || [])
          .map((b) => ({ cat: shortCat(b.category), x: nz(b.noOfTime) }))
          .filter((b) => b.cat && b.cat !== 'Total' && b.x !== null);
      } catch { /* an issue without a split keeps its headline multiple */ }
    }));
    const res = new Response(JSON.stringify({ ok: true, at: new Date().toISOString(), source: 'NSE', issues }), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=900' },
    });
    ctx.waitUntil(caches.default.put(key, res.clone()));      // a Worker's own answer is not cached by its headers alone
    return withHeaders(res);
  } catch (e) {
    // 200 with ok:false: the page keeps working on the mirrored figures and says which it shows.
    return json({ ok: false, error: String(e.message || e), issues: [] }, 200, 'public, max-age=60');
  }
}

// ── live prices for specific NSE stocks ─────────────────────────────────
// /api/px?s=TCS,INFY  →  { quotes: { TCS: { price, prev, pct, state, at } } }
// Up to 40 symbols, cached 12 seconds at the edge. A symbol that does not answer is simply absent: the page then shows
// the last close it already has, labelled as such, never a zero.
async function px(request, url, ctx) {
  const syms = Array.from(new Set((url.searchParams.get('s') || '').toUpperCase().split(',').map((x) => x.trim()).filter((x) => /^[A-Z0-9&-]{1,20}$/.test(x)))).slice(0, 40).sort();
  if (!syms.length) return json({ ok: false, error: 'no valid symbols', quotes: {} }, 400);
  const cache = caches.default;
  const key = new Request(`https://alpha.askakshay.com/__px_v2/${syms.join(',')}`);
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit);
  // A miss fans out to up to 40 upstream calls, and any new symbol combination is a miss, so misses are counted per client.
  { const wait = await overLimit(request, 'quote'); if (wait) return slowDown(wait); }
  const quotes = {};
  await Promise.all(syms.map(async (sym) => {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym + '.NS')}?range=1d&interval=1d`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) return;
      const meta = (await r.json())?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice);
      const prev = Number(meta?.chartPreviousClose ?? meta?.previousClose);
      if (!(price > 0) || !(prev > 0)) return;
      quotes[sym] = { price, prev, pct: Math.round(((price - prev) / prev) * 10000) / 100, state: meta?.marketState || null, at: meta?.regularMarketTime || null };
    } catch { /* absent, not zero */ }
  }));
  const res = json({ ok: Object.keys(quotes).length > 0, fetched_at: new Date().toISOString(), requested: syms.length, live: Object.keys(quotes).length, quotes }, 200, Object.keys(quotes).length ? 'public, max-age=0, s-maxage=12' : 'no-store');
  if (Object.keys(quotes).length) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// ── one session, five-minute closes, for the stocks the engines hold ────
// /api/intraday?s=TCS,INFY  →  { ok, fetched_at, quotes: { TCS: { session_t0, prev, t:[epoch s], c:[close] } } }
// The latest session only (range=1d, interval=1m), up to 40 symbols, cached at the edge for 12 seconds. `prev` is the previous session's close,
// so a page can draw a trade's P&L through the whole day, not only from the moment it was opened. A missing bar is dropped,
// never filled; a symbol that does not answer is absent.
async function intraday(request, url, ctx) {
  const syms = Array.from(new Set((url.searchParams.get('s') || '').toUpperCase().split(',').map((x) => x.trim()).filter((x) => /^[A-Z0-9&-]{1,20}$/.test(x)))).slice(0, 40).sort();
  if (!syms.length) return json({ ok: false, error: 'no valid symbols', quotes: {} }, 400);
  const cache = caches.default;
  const key = new Request(`https://alpha.askakshay.com/__intraday_v3/${syms.join(',')}`);
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit);
  { const wait = await overLimit(request, 'quote'); if (wait) return slowDown(wait); }
  const quotes = {};
  await Promise.all(syms.map(async (sym) => {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym + '.NS')}?range=1d&interval=1m`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) return;
      const res = (await r.json())?.chart?.result?.[0];
      const prev = Number(res?.meta?.chartPreviousClose ?? res?.meta?.previousClose);
      const cl = res?.indicators?.quote?.[0]?.close || [];
      const t = [], c = [];
      (res?.timestamp || []).forEach((x, i) => { if (cl[i] > 0) { t.push(x); c.push(Math.round(cl[i] * 100) / 100); } });
      if (!(prev > 0) || !t.length) return;
      quotes[sym] = { prev, t, c };
    } catch { /* absent, not zero */ }
  }));
  const res = json({ ok: Object.keys(quotes).length > 0, fetched_at: new Date().toISOString(), requested: syms.length, count: Object.keys(quotes).length, quotes }, 200, Object.keys(quotes).length ? 'public, max-age=0, s-maxage=12' : 'no-store');
  if (Object.keys(quotes).length) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// ── daily candles for one stock, and the Nifty beside it ───────────────
// /api/chart?s=TCS&r=1y  →  { sym, range, interval, t:[epoch s], o,h,l,c,v:[…], nifty:[close aligned to t] }
// Ranges 3mo 6mo 1y 2y 5y (weekly bars for 5y). Cached 15 minutes. A bar missing any of open/high/low/close is dropped,
// never filled; an unknown symbol answers 404, never an empty chart that looks like a flat line.
/* i1mo (5 Dec 2026, chart second pass): one month of Yahoo's own 60-minute bars — the only intraday
   series this Worker serves. The chart page's 1-hour view draws these bars as published; its 4-hour
   view aggregates four consecutive same-day 60-minute bars client-side (chart-series.aggregateHours)
   and says so. No other intraday interval exists here: Yahoo serves nothing finer for these symbols
   that this route could honestly pass on. */
const RANGES = { '3mo': ['3mo', '1d'], '6mo': ['6mo', '1d'], '1y': ['1y', '1d'], '2y': ['2y', '1d'], '5y': ['5y', '1wk'], 'i1mo': ['1mo', '60m'] };
async function yahooBars(symbol, range, interval) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  const res = (await r.json())?.chart?.result?.[0];
  const q = res?.indicators?.quote?.[0];
  if (!res?.timestamp || !q) return null;
  return { t: res.timestamp, o: q.open, h: q.high, l: q.low, c: q.close, v: q.volume };
}
async function chart(request, url, ctx) {
  const sym = (url.searchParams.get('s') || '').toUpperCase().trim();
  const [range, interval] = RANGES[url.searchParams.get('r') || '1y'] || RANGES['1y'];
  if (!/^[A-Z0-9&-]{1,20}$/.test(sym)) return json({ ok: false, error: 'bad symbol' }, 400);
  const cache = caches.default;
  const key = new Request(`https://alpha.askakshay.com/__chart_v2/${sym}/${interval}/${range}`);
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit);
  { const wait = await overLimit(request, 'history'); if (wait) return slowDown(wait); }
  // Record when this upstream observation began; a cache hit retains the original time.
  const fetched_at = new Date().toISOString();
  const [stock, nifty] = await Promise.all([yahooBars(`${sym}.NS`, range, interval).catch(() => null), yahooBars('^NSEI', range, interval).catch(() => null)]);
  if (!stock) return json({ ok: false, error: 'no price history for this symbol' }, 404);
  // Daily and weekly bars pair with the Nifty by date. Hourly bars pair by the hour's own start: by date, every hour of a day
  // would carry that day's last Nifty value. The newest bar is stamped with the last trade, so it falls back to its hour slot.
  const slot = interval === '60m' ? (t) => Math.floor((t - 900) / 3600) : (t) => Math.floor(t / 86400);      // sessions open at 03:45 UTC
  const nmap = new Map();
  if (nifty) nifty.t.forEach((t, i) => { if (nifty.c[i] > 0) nmap.set(slot(t), nifty.c[i]); });
  const out = { ok: true, sym, range, interval, fetched_at, t: [], o: [], h: [], l: [], c: [], v: [], nifty: [] };
  const r2 = (x) => Math.round(x * 100) / 100;
  stock.t.forEach((t, i) => {
    if (!(stock.o[i] > 0 && stock.h[i] > 0 && stock.l[i] > 0 && stock.c[i] > 0)) return;
    out.t.push(t); out.o.push(r2(stock.o[i])); out.h.push(r2(stock.h[i])); out.l.push(r2(stock.l[i])); out.c.push(r2(stock.c[i])); out.v.push(Number.isFinite(stock.v?.[i]) && stock.v[i] >= 0 ? Math.round(stock.v[i]) : null);   // missing stays missing, never 0
    out.nifty.push(nmap.has(slot(t)) ? r2(nmap.get(slot(t))) : null);
  });
  if (out.t.length < 10) return json({ ok: false, error: 'too little history' }, 404);
  const res = json(out, 200, 'public, max-age=300, s-maxage=900');
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// ── /api/explain: a grounded explanation of one company's figures ─────────
// GET  → { configured }.   POST { sym, question } → { answer, facts, unverifiedNumbers }.
// Off until the ANTHROPIC_API_KEY secret exists (503, nothing is called). The model never sees anything but facts the Worker
// builds from that company's own screen row; the browser sends only a symbol and a question.
// Cost controls, in order of strength: (1) the spend limit on the Anthropic workspace holding the key, which nothing here can
// replace; (2) the EXPLAIN_LIMIT rate-limit binding when it exists; (3) the in-memory limiter below, which is PER ISOLATE only and
// is a speed bump, not a global cap; (4) same-origin and JSON-only checks, which stop other sites driving visitors' browsers at it.
const EXPLAIN_MODEL = 'claude-haiku-5-5';
const MAX_BODY = 2048;
const seen = new Map();            // address -> recent request times (one isolate)
let day = { d: '', n: 0 };

function tooMany(key) {
  const now = Date.now();
  const recent = (seen.get(key) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 6) { seen.set(key, recent); return true; }
  recent.push(now); seen.delete(key); seen.set(key, recent);      // re-insert: Map order is age order
  if (seen.size > 5000) for (const k of seen.keys()) { seen.delete(k); if (seen.size <= 4000) break; }   // drop the oldest, never everyone
  return false;
}
const DAILY_CEILING = 800;
/** The day's model calls, counted ONCE for the whole deployment by the Quota Durable Object (A13): an isolate-local counter
 *  resets per isolate, so it never capped the day. Falls back to the per-isolate count only when the binding is missing. */
async function overDailyCeiling(env) {
  const d = new Date().toISOString().slice(0, 10);
  if (env.QUOTA) {
    try {
      const stub = env.QUOTA.get(env.QUOTA.idFromName('explain'));
      const r = await stub.fetch(`https://quota/take?day=${d}&max=${Number(env.EXPLAIN_DAILY_MAX) || DAILY_CEILING}`);
      return !(await r.json()).ok;
    } catch { return true; }      // the quota cannot be read: fail closed, never spend blind
  }
  if (day.d !== d) day = { d, n: 0 };
  return ++day.n > DAILY_CEILING;
}

/** One atomic counter per day. A Durable Object runs one request at a time, so take() cannot be raced past the ceiling. */
export class Quota {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const u = new URL(request.url);
    const d = u.searchParams.get('day') || '';
    const max = Number(u.searchParams.get('max')) || DAILY_CEILING;
    const n = (await this.state.storage.get(d)) || 0;
    if (u.pathname === '/peek') return new Response(JSON.stringify({ ok: n < max, used: n, max }));
    if (n >= max) return new Response(JSON.stringify({ ok: false, used: n, max }));
    await this.state.storage.put(d, n + 1);
    const keys = await this.state.storage.list({ limit: 20 });
    for (const k of keys.keys()) if (k < d) await this.state.storage.delete(k);      // keep only today
    return new Response(JSON.stringify({ ok: true, used: n + 1, max }));
  }
}

/** Whether the configured model really answers, checked against the provider's model list (a key alone is not health).
 *  Cached for 10 minutes per location. */
async function modelReady(env) {
  const model = env.EXPLAIN_MODEL || EXPLAIN_MODEL;
  const key = new Request(`https://alpha.askakshay.com/__model_v1/${encodeURIComponent(model)}`);
  const hit = await caches.default.match(key);
  if (hit) return (await hit.json()).ready === true;
  let ready = false;
  try {
    const r = await fetch(`https://api.anthropic.com/v1/models/${encodeURIComponent(model)}`, { headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(5000) });
    ready = r.ok;
  } catch { ready = false; }
  await caches.default.put(key, new Response(JSON.stringify({ ready }), { headers: { 'cache-control': 'max-age=600' } }));
  return ready;
}
const switchedOff = (env) => !env.ANTHROPIC_API_KEY || env.EXPLAIN_OFF === '1';
/** Body as text, stopping at `max` bytes even when the request is chunked and has no Content-Length. null = too large. */
async function readCapped(request, max) {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  return new Blob(chunks).text();
}
/** Browsers declare where a request came from. Another site's page must not be able to make visitors spend this budget. */
function sameSiteOnly(request, url) {
  const sfs = request.headers.get('sec-fetch-site');
  const origin = request.headers.get('origin');
  if (sfs && sfs !== 'same-origin') return false;
  if (origin && origin !== url.origin) return false;
  return true;
}
async function explain(request, env, url) {
  // EXPLAIN_OFF=1 is the kill switch: set it as a Worker variable and the explainer is off everywhere within a minute.
  if (request.method === 'GET') return json({ ok: true, configured: !switchedOff(env) && (await modelReady(env)) }, 200, 'public, max-age=60');
  if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
  if (!sameSiteOnly(request, url)) return json({ ok: false, error: 'not allowed from this origin' }, 403);
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return json({ ok: false, error: 'send application/json' }, 415);   // also forces a CORS preflight, which is refused
  const text = await readCapped(request, MAX_BODY);
  if (text === null) return json({ ok: false, error: 'request too large' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ ok: false, error: 'invalid JSON' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'invalid JSON' }, 400);
  // subject: 'company' (sym), 'market' (the day), or 'signal' (id). The browser names the subject; the Worker builds the facts.
  // Pro §27.2: company (1), screen (2), move (3), compare (4), watchlist (5), filing (6), thesis (7); market and signal
  const SUBJECTS = ['company', 'market', 'signal', 'screen', 'move', 'compare', 'watchlist', 'filing', 'thesis'];
  const subject = SUBJECTS.includes(body.subject) ? body.subject : 'company';
  const sym = String(body.sym || '').toUpperCase().trim();
  const sid = String(body.id || '').trim();
  const SYM_RE = /^[A-Z0-9&-]{1,20}$/;
  const syms = Array.isArray(body.syms) ? [...new Set(body.syms.map((x) => String(x).toUpperCase().trim()))] : [];
  if (['company', 'move', 'filing', 'thesis'].includes(subject) && !SYM_RE.test(sym)) return json({ ok: false, error: 'bad symbol' }, 400);
  if (subject === 'compare' && (syms.length < 2 || syms.length > 4 || !syms.every((x) => SYM_RE.test(x)))) return json({ ok: false, error: 'compare needs two to four symbols' }, 400);
  if (subject === 'watchlist' && (syms.length < 1 || syms.length > 12 || !syms.every((x) => SYM_RE.test(x)))) return json({ ok: false, error: 'a brief covers one to twelve symbols' }, 400);
  // the kill switch and a missing key stop every model call; the one answer that needs no model ("no identified cause"
  // for a move no story explains) is still given
  const off = switchedOff(env);
  if (off && subject !== 'move') return json({ ok: false, reason: 'not_configured', error: 'the explainer is switched off' }, 503);
  const thesis = subject === 'thesis' ? cleanThesis(body.thesis) : null;
  if (subject === 'thesis' && !thesis) return json({ ok: false, error: 'a thesis of ten to six hundred characters is needed' }, 400);
  if (subject === 'signal' && !/^swing:[A-Z0-9&-]{1,20}:\d{4}-\d{2}-\d{2}$/.test(sid)) return json({ ok: false, error: 'bad signal id' }, 400);
  const q = validateQuestion(body.question);
  if (!q.ok) return json({ ok: false, error: q.error }, 400);
  const key = limitKey(request.headers.get('cf-connecting-ip'));
  if (env.EXPLAIN_LIMIT ? !(await env.EXPLAIN_LIMIT.limit({ key })).success : tooMany(key)) return json({ ok: false, error: 'too many requests, try again in a minute' }, 429);
  let facts = [], asOf = null;
  const signalsFeed = async () => { try { const a = await env.ASSETS.fetch(new Request('https://alpha.askakshay.com/signals.json')); return a.ok ? await a.json() : null; } catch { return null; } };
  if (subject === 'company') {
    const res = await shard(sym, env);
    const data = res ? await res.json().catch(() => null) : null;
    facts = factsFor(data);
    asOf = data?.row?.last_date ?? null;
  } else if (subject === 'market') {
    const [text, barText, sig] = await Promise.all([feedText('screen').catch(() => null), feedText('barometer').catch(() => null), signalsFeed()]);
    const summary = (await publishedSummary(env)) ?? (text ? summarise(text) : null);
    const barometer = barText ? parseLoose(barText) : null;
    facts = factsForMarket({ summary, barometer, gate: sig?.gate });
    asOf = summary?.as_of ?? barometer?.today?.nifty_date ?? null;
  } else if (subject === 'move') {
    const res = await shard(sym, env);
    const data = res ? await res.json().catch(() => null) : null;
    const stories = await feedText('news').then(parseLoose).catch(() => []);
    const m = factsForMove(data?.row, Array.isArray(stories) ? stories : [], Date.now());
    if (!data?.row) return json({ ok: false, error: 'not enough figures on file to answer' }, 404);
    // "No identified cause" is a valid answer (§27.2): when no story names the company, say so without a model call
    if (m.named === 0) return json({ ok: true, ...noIdentifiedCause(data.row), facts: m.facts, model: null, deterministic: true, as_of: data.row.last_date ?? null });
    // AI off: the dated stories that name the company are still facts the reader can read, with no model in between
    if (off) return json({ ok: false, reason: 'not_configured', error: 'The AI summary is switched off; the dated stories that name the company are listed below as published.', facts: m.facts, deterministic: true, as_of: data.row.last_date ?? null }, 200);
    facts = m.facts;
    asOf = data.row.last_date ?? null;
  } else if (subject === 'compare' || subject === 'watchlist') {
    const datas = await Promise.all(syms.map(async (x) => { const res = await shard(x, env); return res ? res.json().catch(() => null) : null; }));
    facts = subject === 'compare' ? factsForCompare(datas) : factsForWatchlist(datas.map((d) => d?.row));
    asOf = datas.find((d) => d?.row?.last_date)?.row.last_date ?? null;
  } else if (subject === 'filing') {
    let ann = [];
    try {
      const r = await fetch(`https://www.nseindia.com/api/corporate-announcements?index=equities&symbol=${encodeURIComponent(sym)}`, { headers: NSE_HEADERS, signal: AbortSignal.timeout(9000) });
      ann = r.ok ? await r.json() : [];
    } catch { ann = []; }
    facts = factsForFiling(sym, ann);
    // the source text must be retrieved, never recalled (§27.2): no text, no summary
    if (!facts.length) return json({ ok: false, error: 'The exchange announcements for this company could not be retrieved just now, so nothing is summarised. The filings are on nseindia.com.' }, 200);
    asOf = String(ann?.[0]?.an_dt ?? '').slice(0, 11) || null;
  } else if (subject === 'thesis') {
    const res = await shard(sym, env);
    const data = res ? await res.json().catch(() => null) : null;
    facts = factsFor(data);
    asOf = data?.row?.last_date ?? null;
  } else if (subject === 'screen') {
    facts = [];
  } else {
    const sig = await signalsFeed();
    const one = (sig?.signals || []).find((x) => x.id === sid);
    facts = factsForSignal(one, sig?.gate);
    asOf = one?.last_close_date ?? sig?.data_through ?? null;
  }
  if (subject !== 'screen' && facts.length < (subject === 'filing' ? 2 : 5)) return json({ ok: false, error: 'not enough figures on file to answer' }, 404);
  if (await overDailyCeiling(env)) return json({ ok: false, error: 'the explainer has reached its limit for today' }, 429);   // counted only for requests that would really call the model
  // The upstream is fixed. Only a local mock (used in tests) may replace it, so the key can never be sent to another host.
  const base = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(env.ANTHROPIC_BASE || '') ? env.ANTHROPIC_BASE : 'https://api.anthropic.com';
  try {
    const r = await fetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env.EXPLAIN_MODEL || EXPLAIN_MODEL, max_tokens: 700, system: subject === 'screen' ? PROMPTS.screen : `${SYSTEM_PROMPT}${PROMPTS[subject] ? ` ${PROMPTS[subject]}` : ''}`, messages: [{ role: 'user', content: subject === 'screen' ? `<screen>\n${String(body.text || '').replace(/[<>]/g, ' ').slice(0, 300)}\n</screen>\n<not_understood>\n${(Array.isArray(body.words) ? body.words : []).map((w) => String(w).replace(/[^a-z0-9 -]/gi, '')).slice(0, 12).join(', ')}\n</not_understood>` : buildUserMessage(facts, subject === 'thesis' ? `My thesis: ${thesis}. ${q.value}` : q.value) }] }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) return json({ ok: false, error: 'the explainer could not answer right now' }, 502);
    const answer = answerText(await r.json());
    // 2: suggestions only, in the query language; the browser parses each again and the reader must accept it
    if (subject === 'screen') { const suggestions = parseSuggestions(answer); return json({ ok: true, suggestions, model: env.EXPLAIN_MODEL || EXPLAIN_MODEL }); }
    const raw = parseClaims(answer);
    if (!raw) return json({ ok: false, error: 'The explainer did not return an answer that could be checked, so nothing is shown. Try again.' }, 200);
    const { claims, withheld, unknowns } = (subject === 'thesis' ? validateThesis : subject === 'filing' ? validateFiling : subject === 'compare' || subject === 'watchlist' ? validateEntities : validateClaims)(raw, facts);
    if (!claims.length) return json({ ok: false, error: withheld.length ? 'Every statement in the answer was withheld because it could not be checked against Alpha\'s figures.' : 'Alpha\'s data does not cover this.', withheld: withheld.map((w) => w.reason), unknowns }, 200);
    // Question text is never logged or stored (Pro §27.5).
    return json({ ok: true, claims, withheld: withheld.map((w) => w.reason), unknowns, facts, model: env.EXPLAIN_MODEL || EXPLAIN_MODEL, as_of: asOf });
  } catch {
    return json({ ok: false, error: 'the explainer could not answer right now' }, 502);
  }
}

// /api/family: the four products and the market day each one's own data describes (worker/family.js). Cached 5 minutes.
async function family(ctx) {
  const key = new Request('https://alpha.askakshay.com/__family_v1');
  const hit = await caches.default.match(key);
  if (hit) return withHeaders(hit);
  const text = await feedText('screen').catch(() => null);
  const body = await readFamily(text ? summarise(text).as_of : null);
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=120, s-maxage=300' } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return withHeaders(res);
}

// /api/hub: what Rulebook and Tripwire published at their last run (worker/family.js, docs/family/PLAN.md). Cached 5 minutes.
async function hub(ctx) {
  const key = new Request('https://alpha.askakshay.com/__hub_v1');
  const hit = await caches.default.match(key);
  if (hit) return withHeaders(hit);
  const res = new Response(JSON.stringify(await readHub()), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=120, s-maxage=300' } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return withHeaders(res);
}

// /api/pnl: each paper book's own smart P&L summary (worker/pnl.js). Cached 5 minutes; a read with a missing book is cached 1 minute.
async function pnl(ctx) {
  const key = new Request('https://alpha.askakshay.com/__pnl_v1');
  const hit = await caches.default.match(key);
  if (hit) return withHeaders(hit);
  const body = await readPnl();
  const age = body.missing.length ? 60 : 300;
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${Math.min(age, 120)}, s-maxage=${age}` } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return withHeaders(res);
}

// /api/rum: POST one sampled speed beacon (see rum.js; no identifiers), GET the 7-day 75th percentiles per route.
async function rum(request, env, url, ctx) {
  if (!env.RUM) return json({ ok: false, error: 'speed measurements are not configured' }, 503);
  const stub = env.RUM.get(env.RUM.idFromName('rum'));
  if (request.method === 'GET') {
    const key = new Request('https://alpha.askakshay.com/__rum_v1');
    const hit = await caches.default.match(key);
    if (hit) return withHeaders(hit);
    const body = await (await stub.fetch('https://rum/report')).text();
    const res = new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' } });
    ctx.waitUntil(caches.default.put(key, res.clone()));
    return withHeaders(res);
  }
  if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
  if (!sameSiteOnly(request, url)) return json({ ok: false, error: 'not allowed from this origin' }, 403);
  // per-address ceiling; the address is the rate limiter's key only and is never stored
  if (env.RUM_LIMIT && !(await env.RUM_LIMIT.limit({ key: limitKey(request.headers.get('cf-connecting-ip')) })).success) return new Response(null, { status: 204 });
  const text = await readCapped(request, 1024);
  if (text === null) return json({ ok: false, error: 'request too large' }, 413);
  let beacon = null;
  try { beacon = validateBeacon(JSON.parse(text)); } catch { beacon = null; }
  if (!beacon) return json({ ok: false, error: 'not a speed beacon' }, 400);
  ctx.waitUntil(stub.fetch('https://rum/add', { method: 'POST', body: JSON.stringify(beacon) }).catch(() => undefined));
  return new Response(null, { status: 204 });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === RESEARCH_PATH) return researchBrief(request);
    const host = (request.headers.get('host') || url.hostname).toLowerCase();
    if (env.FAMILY_MIRROR) useMirror(env.FAMILY_MIRROR);   // local previews only (worker/family.js)

    // The three old sites are one site now.
    if (/^(signal|vision|gems)\./.test(host)) {
      return Response.redirect('https://alpha.askakshay.com/', 301);
    }

    // Pages that left Alpha on 30 Nov 2026 (the owner's call: the hub keeps research and points to the tools that own the rest).
    // IPOs fold into Markets; signals are Tripwire's rule triggers; the paper book is Rulebook's paper ledger.
    const GONE = { '/ipo/': '/markets/', '/engines/': 'https://tripwire.askakshay.com/', '/trades/': 'https://lockedfree.askakshay.com/' };
    const gone = GONE[url.pathname.replace(/\/?$/, '/')];
    if (gone) return withHeaders(Response.redirect(gone.startsWith('/') ? `${url.origin}${gone}` : gone, 301));

    // Market data for the product sites (19 Nov 2026): Tripwire's price routes, ported verbatim (worker/market.js).
    if (url.pathname.startsWith('/v1/market/')) { const m = await marketRoute(request, url, ctx); if (m) return m; }

    // Old company address: /company/?s=INFY is permanently /company/INFY/ ("&" becomes "_", see src/lib/slug.ts).
    if (url.pathname === '/company/' && url.searchParams.get('s')) {
      const sym = url.searchParams.get('s').trim().toUpperCase();
      if (/^[A-Z0-9&-]{1,20}$/.test(sym)) return withHeaders(Response.redirect(`${url.origin}/company/${sym.replace(/&/g, '_')}/`, 301));
    }
    if (url.pathname.startsWith('/data/') && url.pathname.endsWith('.json')) {
      const name = url.pathname.slice('/data/'.length, -'.json'.length);
      if (name === 'news-events' && request.method !== 'GET') return json({ ok: false, error: 'GET only' }, 405);
      // The new Alpha (1 Dec 2026) builds a few compact files of its own under /data/ (summary, screen-lite, compare). An upstream feed
      // keeps its live proxy; a name that is not a feed is served from the build when the build has it, and is a JSON 404 otherwise.
      if (!Object.hasOwn(FEEDS, name)) {
        const own = await env.ASSETS.fetch(request);
        if (own.status === 200) return withHeaders(new Response(own.body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' } }));
      }
      if (name === 'fiidii' && request.method !== 'GET') return json({ ok: false, error: 'GET only' }, 405);
      return name === 'regime' ? regime() : feed(name);
    }
    const cm = url.pathname.match(/^\/c\/([A-Za-z0-9&-]{1,20})\.json$/);
    if (cm) {
      const sym = decodeURIComponent(cm[1]).toUpperCase();
      const cache = caches.default;
      const key = new Request(`https://alpha.askakshay.com/__shard_v1/${encodeURIComponent(sym)}`);
      const hit = await cache.match(key);
      if (hit) return withHeaders(hit);
      const live = await shard(sym, env);
      if (live) { ctx.waitUntil(cache.put(key, live.clone())); return live; }
      const snap = await env.ASSETS.fetch(request);
      // a company with neither a live slice nor a snapshot answers JSON, never the site's HTML 404 page under a .json name
      return snap.status === 200 ? withHeaders(new Response(snap.body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-shard': 'snapshot' } })) : json({ ok: false, error: 'unknown company' }, 404, 'public, max-age=60');
    }
    if (url.pathname.startsWith('/api/nse/')) {
      return nseRoute(request, url, ctx);
    }
    if (url.pathname === '/api/px' || url.pathname === '/api/px/') {
      return px(request, url, ctx);
    }
    if (url.pathname === '/api/intraday' || url.pathname === '/api/intraday/') {
      return intraday(request, url, ctx);
    }
    if (url.pathname === '/api/chart' || url.pathname === '/api/chart/') {
      const full = await priceHistory(request, ctx, { limit: async () => { const wait = await overLimit(request, 'history'); return wait ? slowDown(wait) : null; } });
      if (full) return withHeaders(full);
      return chart(request, url, ctx);
    }
    if (url.pathname === '/api/ipo-live' || url.pathname === '/api/ipo-live/') {
      return ipoLive(ctx);
    }
    if (url.pathname === '/api/explain' || url.pathname === '/api/explain/') {
      return explain(request, env, url);
    }
    if (url.pathname === '/api/stream' || url.pathname === '/api/stream/') {
      return tickStream(request, env, (r) => limitKey(r.headers.get('cf-connecting-ip')));                        // a WebSocket: the 101 goes back untouched
    }
    if (url.pathname === '/api/live' || url.pathname === '/api/live/') {
      return live(url, env, ctx);
    }
    if (url.pathname === '/api/summary' || url.pathname === '/api/summary/') {
      return summary(ctx, env);
    }
    if (url.pathname === '/api/feed-date' || url.pathname === '/api/feed-date/') {
      return feedDate(url);
    }
    if (url.pathname === '/api/instrument' || url.pathname === '/api/instrument/') {
      return instrument(url, ctx);
    }
    if (url.pathname === '/api/family' || url.pathname === '/api/family/') {
      return family(ctx);
    }
    if (url.pathname === '/api/position' || url.pathname === '/api/position/') {
      return withHeaders(await familyPosition(request, ctx));
    }
    if (url.pathname === '/api/pnl-live' || url.pathname === '/api/pnl-live/') {
      return withHeaders(await pnlLive(ctx));
    }
    if (url.pathname === '/api/pnl' || url.pathname === '/api/pnl/') {
      return pnl(ctx);
    }
    if (url.pathname === '/api/hub' || url.pathname === '/api/hub/') {
      return hub(ctx);
    }
    if (url.pathname === '/api/rum' || url.pathname === '/api/rum/') {
      return rum(request, env, url, ctx);
    }
    if (url.pathname === '/api/waitlist' || url.pathname.startsWith('/api/waitlist/')) {
      return withHeaders(await waitlist(request, env, url, { json, limitKey }));
    }
    if (url.pathname === '/api/ticker' || url.pathname === '/api/ticker/') {
      return withHeaders(await ticker(request, ctx));
    }
    if (url.pathname === '/api/market-ticker' || url.pathname === '/api/market-ticker/') {
      return withHeaders(await makeMarketTicker(request, env, ctx, { indices: async () => (await quotes(ctx)).json() }));
    }
    if (url.pathname === '/api/quotes' || url.pathname === '/api/quotes/') {
      return quotes(ctx);
    }
    return withHeaders(await env.ASSETS.fetch(request));
  },
};
