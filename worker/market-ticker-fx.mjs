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
