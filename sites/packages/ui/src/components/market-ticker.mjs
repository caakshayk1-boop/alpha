/* The tape's lean core (AK's directive, 6 Dec 2026 — the tape carried too much): the three
 *  indices, the one FX line the market pulse needs, and the commodity line ending at Brent —
 *  the same seven Tripwire's strip and Rulebook's tape already carry. The five cross rates
 *  (MYR/INR, USD/IDR, AED/INR, INR/IDR, MYR/IDR) left the tape: they are daily ECB reference
 *  rates, not intraday prints, and they retold the USD/INR story five more times. The worker
 *  still publishes them in the payload; the tape no longer takes them up. After Brent the
 *  line continues with the movers segment (tape-movers.mjs). */
export const GROUPS = Object.freeze({
  indices: Object.freeze([['nifty', 'Nifty 50'], ['banknifty', 'Nifty Bank'], ['vix', 'India VIX']]),
  fx: Object.freeze([['usdinr', 'USD/INR']]),
  commodities: Object.freeze([['gold', 'Gold'], ['silver', 'Silver'], ['brent', 'Brent oil']]),
});
const SOURCE_URLS = new Set([
  'https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices',
  'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RBRTE&f=D',
]);
export const admittedSourceLink = v => {
  if (typeof v !== 'string' || v.length > 320) return null;
  try {
    const url = new URL(v);
    return SOURCE_URLS.has(url.href) ? url.href : null;
  } catch { return null; }
};
const SCHEMA = 'askakshay-market-ticker/1';
const calendarFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortFmt = new Intl.DateTimeFormat('en-IN', { day:'numeric', month:'short', timeZone:'Asia/Kolkata' });
const quoteFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' });
const finite = v => typeof v === 'number' && Number.isFinite(v);
const clean = (v, lim) => typeof v === 'string' ? v.trim().slice(0, lim) : '';
const dateValue = v => {
  if (typeof v !== 'string') return null;
  const calendar = /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (!calendar && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(v)) return null;
  const d = new Date(v);
  const p = new Date(v.slice(0, 10) + 'T00:00:00Z');
  return Number.isFinite(+d) && Number.isFinite(+p) && p.toISOString().slice(0, 10) === v.slice(0, 10) ? { date: d, calendar } : null;
};
export const tickerDate = (v) => {
  const t = dateValue(v);
  return t ? (t.calendar ? calendarFmt.format(t.date) : quoteFmt.format(t.date) + ' IST') : '';
};
export const quoteIsStale = (q, now = Date.now()) => {
  const t = dateValue(q?.asOf);
  return !!t && now - +t.date >= 96 * 3_600_000;
};
export const quickDate = (q, now = Date.now()) => {
  const t = dateValue(q?.asOf);
  return q?.value != null && t ? (quoteIsStale(q, now) ? 'Stale · ' : '') + shortFmt.format(t.date) : '';
};
export const direction = n => n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
export const changeText = n => finite(n) ? (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2) + '%' : '';
export const quoteText = q => q?.value == null ? '—' : q.value.toLocaleString('en-IN', {minimumFractionDigits:q.decimals,maximumFractionDigits:q.decimals});
export function quoteMeta(q, now = Date.now()) {
  if (q?.value == null) return 'Unavailable';
  return [quoteIsStale(q, now) ? 'Stale quote' : null, q.basis, q.source, tickerDate(q.asOf)].filter(Boolean).join(' · ');
}
import { sessionPhase } from '../tape-state.mjs';

const stock = /^[A-Z0-9&.-]{1,30}$/;
const canonicalMovers = (rows, sign) => {
  if (!Array.isArray(rows)) return [];
  const seen = new Set();
  return rows
    .filter(r => stock.test(r?.symbol ?? '') && finite(r.change) && r.change * sign > 0)
    .sort((a,b) => sign * (b.change - a.change) || a.symbol.localeCompare(b.symbol))
    .filter(r => !seen.has(r.symbol) && !!seen.add(r.symbol)).slice(0, 5)
    .map(({ symbol, change }) => ({ symbol, change }));
};
export function normaliseTicker(raw, now = Date.now()) {
  if (raw?.schema !== SCHEMA || !Array.isArray(raw.quotes)) return null;
  const known = new Set(Object.values(GROUPS).flat().map(([id]) => id));
  const quotes = new Map();
  for (const q of raw.quotes) {
    if (!known.has(q?.id) || quotes.has(q.id)) continue;
    const timestamp = dateValue(q.asOf);
    const basis = clean(q.basis, 50), source = clean(q.source, 55);
    // This is a user-clicked transparent source reference, never an embedded feed request.
    const sourceUrl = admittedSourceLink(q.sourceUrl);
    if (q.value == null && sourceUrl && source) {
      quotes.set(q.id, { value:null, change:null, asOf:null, basis, source, sourceUrl, unit:'', decimals:2 });
      continue;
    }
    // Never display an undated/future price or present a vendor's generic 'live' claim as exchange-live.
    if (!finite(q.value) || q.value <= 0 || !timestamp || +timestamp.date > now + 600_000 || !basis || !source) continue;
    // A vendor's 'live' is rewritten by the session calendar (tape-state.mjs): in-session it is
    // the family's delayed quote; out of session the same number is the published close, and is
    // called that — a shut market's close is never labelled a delayed quote.
    const phase = sessionPhase(now);
    quotes.set(q.id, {
      value: q.value, change: finite(q.change) ? q.change : null, asOf: q.asOf,
      basis: /^live$/i.test(basis) ? (phase === 'open' || phase === 'closing-auction' ? 'Delayed quote' : 'Published close') : basis, source, unit: clean(q.unit, 30),
      decimals: Number.isInteger(q.decimals) ? Math.min(6, Math.max(0, q.decimals)) : 2,
    });
  }
  const m = raw.movers;
  const date = dateValue(m?.asOf);
  const movers = date?.calendar && +date.date <= now && Number.isInteger(m.coverage) && Number.isInteger(m.total)
    && m.coverage > 0 && m.total >= m.coverage
    ? { asOf: m.asOf, coverage: m.coverage, total: m.total, up: canonicalMovers(m.up, 1), down: canonicalMovers(m.down, -1) }
    : null;
  return { quotes, movers };
}
