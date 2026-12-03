/** Dated reference crosses only. No order routing, streaming claim, or provider changes here. */
export const ECB_TICKER_XML = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml';
export const ECB_TICKER_SOURCE = 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html';
export const CBUAE_TICKER_POLICY = 'https://centralbank.ae/en/our-operations/monetary-policy-and-domestic-markets/domestic-market-operations/';

// Arithmetic midpoint of the CBUAE’s documented USD/AED FX intervention prices.
// Not an observed AED cross, not the Thomson Reuters VAT dataset, and not a conversion offer.
export const CBUAE_USD_AED_POLICY_MIDPOINT = (3.672 + 3.673) / 2;
const ECB_NS = 'http://www.ecb.int/vocabulary/2002-08-01/eurofxref';
const FX_CODES = new Set(['USD', 'INR', 'IDR', 'MYR']);
const PAIRS = [
  ['USD', 'INR'], ['MYR', 'INR'], ['USD', 'IDR'],
  ['AED', 'INR'], ['INR', 'IDR'], ['MYR', 'IDR'],
];

const date = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const positive = (x) => typeof x === 'number' && Number.isFinite(x) && x > 0;
const attributes = (s) => Object.fromEntries([...s.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*(["'])([^"'<>]*)\2/g)].map((m) => [m[1], m[3]]));

/** Read the exact Cube date/currency/rate structure. Does not interpret entities or fetch anything. */
export function parseEcbReferenceXml(xml) {
  if (typeof xml !== 'string' || xml.length > 1_000_000 || !xml.includes(ECB_NS) || /<!DOCTYPE|<!ENTITY/i.test(xml)) return [];
  const rows = [];
  for (const match of xml.matchAll(/<(?:[\w.-]+:)?Cube\b([^>]*\btime\s*=\s*["'][^"']+["'][^>]*?)>\s*([\s\S]*?)<\/(?:[\w.-]+:)?Cube\s*>/g)) {
    if (/\/\s*$/.test(match[1])) continue;
    const asOf = attributes(match[1]).time;
    if (!date(asOf)) continue;
    const rates = {};
    const rejected = new Set();
    for (const node of match[2].matchAll(/<(?:[\w.-]+:)?Cube\b([^<>]*)\/>/g)) {
      const row = attributes(node[1]);
      const c = row.currency;
      if (!FX_CODES.has(c) || rejected.has(c)) continue;
      if (Object.prototype.hasOwnProperty.call(rates, c)) {
        delete rates[c];
        rejected.add(c);
        continue;
      }
      const n = /^\d+(?:\.\d+)?$/.test(row.rate ?? '') ? Number(row.rate) : NaN;
      if (positive(n)) rates[c] = n;
      else rejected.add(c);
    }
    rows.push({ asOf, rates });
  }
  return rows;
}

const cross = (rates, base, quote) => {
  const q = rates?.[quote];
  const b = base === 'AED' ? (positive(rates?.USD) ? rates.USD * CBUAE_USD_AED_POLICY_MIDPOINT : null) : rates?.[base];
  const n = positive(q) && positive(b) ? q / b : null;
  return positive(n) ? n : null;
};

/**
 * All factors for a row are from one dated record. A previous reading is from the immediately preceding supplied
 * ECB publication, not 24 hours earlier and not a leg pulled from another day. Duplicate days fail closed.
 * Supply maxAsOf from the caller’s current clock when consuming a remote response. There is intentionally no wall clock here.
 */
export function ecbTickerRows(snapshots, { includeAed = true, maxAsOf } = {}) {
  if (!Array.isArray(snapshots) || (maxAsOf !== undefined && !date(maxAsOf))) return [];
  const selected = snapshots.filter((s) => date(s?.asOf) && (!maxAsOf || s.asOf <= maxAsOf))
    .sort((a, b) => b.asOf.localeCompare(a.asOf));
  if (!selected.length || (selected[1]?.asOf === selected[0].asOf)) return [];
  const current = selected[0];
  const prior = selected[2]?.asOf === selected[1]?.asOf ? null : selected[1] ?? null;
  const rows = [];
  for (const [base, quote] of PAIRS) {
    const peg = base === 'AED';
    if (peg && !includeAed) continue;
    const value = cross(current.rates, base, quote);
    if (value === null) continue;
    const previous = prior ? cross(prior.rates, base, quote) : null;
    const delta = previous === null ? null : (value / previous - 1) * 100;
    rows.push({
      key: base + quote, label: base + '/' + quote, base, quote,
      value, previous, changePct: Number.isFinite(delta) ? delta : null, asOf: current.asOf,
      previousAsOf: previous === null ? null : prior.asOf, unit: quote + ' per ' + base,
      basis: peg ? 'ecb-cbuae-policy-cross' : 'ecb-derived-reference',
      source: peg ? 'ECB reference rates + CBUAE USD peg midpoint' : 'ECB euro foreign exchange reference rates',
      sourceUrl: ECB_TICKER_SOURCE,
      ...(peg ? { policySourceUrl: CBUAE_TICKER_POLICY } : {}),
    });
  }
  return rows;
}

const FX_CACHE_KEY = 'https://alpha.askakshay.com/__askakshay_fx_reference_v1';
const FX_ORIGIN_TIMEOUT_MS = 8_000;
const FX_RECHECK_MS = 15 * 60 * 1000;
const FX_MAX_AGE_DAYS = 4;
const FX_MAX_BODY_BYTES = 128_000;
const DAY_MS = 86_400_000;
const isFreshDay = (s, today) => date(s) && date(today) && s <= today
  && Date.parse(today) - Date.parse(s) <= FX_MAX_AGE_DAYS * DAY_MS;

// Bootstraps a cold cache during a provider timeout, not a second data source.
// Captured official ECB 90-day XML at 2026-12-03 06:04 UTC, before that day's publication.
// Full body SHA-256: 62c315821d6abe3a2950a5d31fc4c12bdb71ebecef193313d11e8da7257ac12b.
// Expiry is enforced below by source date; the seed never extends with cache writes.
const ECB_SEED_CAPTURED_MS = Date.parse('2026-12-03T06:04:00Z');
const ECB_PUBLISHED_SEED = [
  { asOf: '2026-12-02', rates: { USD: 1.0856, INR: 100.949, IDR: 19988.12, MYR: 4.5194 } },
  { asOf: '2026-12-01', rates: { USD: 1.0907, INR: 100.8933, IDR: 20026.07, MYR: 4.5079 } },
];

function asGroup(snapshots, today) {
  const rows = ecbTickerRows(snapshots, { maxAsOf: today });
  return rows.length === PAIRS.length && isFreshDay(rows[0].asOf, today) ? rows : [];
}

async function boundedXml(r) {
  if (r.status !== 200 || r.redirected || Number(r.headers.get('content-length')) > FX_MAX_BODY_BYTES || !r.body) return null;
  const reader = r.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true });
  let seen = 0, xml = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return xml + decoder.decode();
      seen += value.byteLength;
      if (seen > FX_MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      xml += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Serve a dated, complete group independently of the ticker's other data.
 * Recheck the one official source off the request path when the Worker provides cache + waitUntil.
 * A provider failure never overwrites the last good reference or advances its publication day.
 */
export async function readMarketTickerFx({
  fetcher = fetch, now = new Date(), cache, waitUntil,
  deadline = () => AbortSignal.timeout(FX_ORIGIN_TIMEOUT_MS),
} = {}) {
  const nowMs = now.valueOf(), today = now.toISOString().slice(0, 10);
  const empty = { rows: [], state: 'unavailable' };
  // Allow for the short producer and relay edge caches (60s each), plus the browser (30s).
  const seedExpiry = Date.parse(ECB_PUBLISHED_SEED[0].asOf) + (FX_MAX_AGE_DAYS + 1) * DAY_MS;
  const seedRows = nowMs >= ECB_SEED_CAPTURED_MS && nowMs < seedExpiry - 180_000
    ? asGroup(ECB_PUBLISHED_SEED, today) : [];
  const seed = seedRows.length ? { rows: seedRows, state: 'published-fallback' } : empty;
  let previous = seed;
  if (cache) {
    try {
      const raw = await cache.match(FX_CACHE_KEY);
      const s = raw ? await raw.json() : null;
      if (s?.schema === 'askakshay-ecb-cache/1'
        && Array.isArray(s.snapshots) && s.snapshots.length <= 3
        && Number.isFinite(s.checkedAt) && s.checkedAt > 0 && s.checkedAt <= nowMs) {
        const rows = asGroup(s.snapshots, today);
        if (rows.length && (!seedRows.length || rows[0].asOf >= seedRows[0].asOf)) {
          if (nowMs - s.checkedAt < FX_RECHECK_MS) return { rows, state: 'reference' };
          previous = { rows, state: 'last-good' };
        }
      }
    } catch {
      // Cache outages don't affect the market data itself.
    }
  }
  const refresh = async () => {
    try {
      // workerd implements manual, not Fetch's error redirect mode. boundedXml rejects every 3xx.
      const res = await fetcher(ECB_TICKER_XML, {
        signal: deadline(), redirect: 'manual', headers: { accept: 'application/xml, text/xml' },
      });
      const xml = await boundedXml(res);
      const snapshots = parseEcbReferenceXml(xml).filter((s) => s.asOf <= today)
        .sort((a, b) => b.asOf.localeCompare(a.asOf)).slice(0, 3);
      const rows = asGroup(snapshots, today);
      if (!rows.length || (previous.rows.length && rows[0].asOf < previous.rows[0].asOf)) return previous;
      if (cache) {
        // Re-read the edge cache before storing to avoid rolling back a completed newer refresh.
        try {
          const raw = await cache.match(FX_CACHE_KEY);
          const current = raw ? await raw.json() : null;
          if (current?.schema === 'askakshay-ecb-cache/1') {
            const good = asGroup(current.snapshots, today);
            if (good.length && (good[0].asOf > rows[0].asOf
              || (good[0].asOf === rows[0].asOf && current.checkedAt > nowMs))) {
              return { rows: good, state: 'reference' };
            }
          }
          await cache.put(FX_CACHE_KEY, Response.json({ schema: 'askakshay-ecb-cache/1', checkedAt: nowMs, snapshots }, {
            headers: { 'cache-control': 'public, max-age=345600' },
          }));
        } catch {
          // A successful response is still valid if the edge cache write fails.
        }
      }
      return { rows, state: 'reference' };
    } catch {
      return previous;
    }
  };
  if (cache && typeof waitUntil === 'function') {
    waitUntil(refresh());
    return previous;
  }
  return refresh();
}
