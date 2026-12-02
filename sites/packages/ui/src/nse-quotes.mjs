import { istClock, isTradingDay } from '../../../../apps/tripwire/src/calendar.ts';

// NSE cash equities: continuous trading ends at 15:30. The Dec 7 schedule includes
// matching through 15:45 for eligible names only; without an eligibility or official
// closing-price flag, never describe a last trade as the auction or official close.
// NSE CMTR/77355, 6 Nov 2026.
export function quoteClock(now = Date.now()) {
  const {day: session, mins} = istClock(now);
  const phase = !isTradingDay(session) || mins < 555 ? 'closed'
    : mins < 930 ? 'continuous' : session >= '2026-12-07' && mins < 945 ? 'auction' : 'closed';
  return {session, phase};
}
export function selectQuotes(raw, now = Date.now()) {
  const {session, phase} = quoteClock(now);
  const quotes = new Map();
  if (phase === 'closed') return quotes;
  for (const [sym, row] of raw) {
    if (!Array.isArray(row) || typeof sym !== 'string') continue;
    const [px, prev, t] = row;
    if (![px, t].every(Number.isFinite) || px <= 0 || t <= 0 || t * 1000 > now) continue;
    const {day, mins} = istClock(t * 1000);
    if (day !== session || mins < 555 || mins >= 945) continue;
    const prior = Number.isFinite(prev) && prev > 0 ? prev : null;
    quotes.set(sym, {px, prev: prior, t, pct: prior === null ? null : (px / prior - 1) * 100});
  }
  return quotes;
}
export function istTime(sec) {
  return new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(sec * 1000) + ' IST';
}
export function quoteStamp(t) {
  return new Intl.DateTimeFormat('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'}).format(t * 1000) + ', ' + istTime(t);
}
export const QUOTE_EVENT = 'askakshay:quotes';
export const phaseNote = phase => phase === 'auction' ? 'Closing auction window; not the official close.' : 'Delayed and unofficial.';
const effects = new WeakMap();
export const EQUITY_REFRESH_MS = 30_000;
export const PAPER_QUOTE_REFRESH_MS = 20_000;
export const PRICE_PULSE_MS = 1850;
export function clearPriceGlow(el) {
  window.clearTimeout(effects.get(el));
  effects.delete(el);
  delete el.dataset.dir;
}
export function glowPrice(el, prior, next) {
  if (![prior, next].every(Number.isFinite) || prior === next
    || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  window.clearTimeout(effects.get(el));
  el.classList.add('glow');
  delete el.dataset.dir;
  void el.offsetWidth; // restart the same-direction halo on a new print
  el.dataset.dir = next > prior ? 'up' : 'down';
  effects.set(el, window.setTimeout(() => { delete el.dataset.dir; effects.delete(el); }, PRICE_PULSE_MS));
}
export async function jsonQuote(url) {
  try {
    const res = await fetch(url, {headers: {accept: 'application/json'}, signal: AbortSignal.timeout(12000)});
    return res.ok ? await res.json() : null;
  } catch { return null; }
}
export async function siteQuotes(site, symbols) {
  // The Rulebook Worker makes one upstream connection per name. Smaller requests
  // avoid a whole book competing for the same Worker connections and timeout.
  const size = site === 'tripwire' ? 30 : 8;
  const field = site === 'tripwire' ? '/api/intraday' : '/api/quotes';
  const valid = [...new Set(symbols)].filter(s => typeof s === 'string' && /^[A-Z0-9&-]{1,20}$/.test(s)).sort();
  const promises = [];
  for (let i = 0; i < valid.length; i += size) promises.push(jsonQuote(field + '?s=' + encodeURIComponent(valid.slice(i, i + size).join(','))));
  const parts = await Promise.all(promises);
  return parts.flatMap(body => Object.entries(body?.quotes ?? {}).map(([sym, q]) => [sym, [q.px, q.prev, q.pt ?? q.t]]));
}
// Re-evaluate on the clock even if the last request failed, the market just closed,
// or the device returned to the tab. Only a fresh request can populate a new session.
export function quoteChannel(fetchQuotes, interval) {
  const listeners = new Set();
  let raw = [], attempt = -Infinity, pending = false, timer, stamp = '', state;
  function publish(force = false) {
    const now = Date.now(), clock = quoteClock(now), key = clock.session + ':' + clock.phase;
    if (!force && key === stamp) return;
    if (key !== stamp && clock.session !== state?.session) raw = [];
    stamp = key;
    const quotes = selectQuotes(raw, now);
    const at = [...quotes.values()].reduce((n, q) => Math.max(n, q.t), 0) || null;
    state = {...clock, quotes, at, fresh: quotes.size > 0, open: clock.phase === 'continuous'};
    for (const listener of listeners) listener(state);
  }
  async function tick() {
    publish();
    if (document.visibilityState === 'hidden' || state.phase === 'closed'
      || pending || Date.now() - attempt < interval) return;
    pending = true;
    attempt = Date.now();
    const session = state.session;
    try { const result = await fetchQuotes(); raw = quoteClock().session === session ? result : []; }
    catch { raw = []; }
    finally { pending = false; publish(true); }
  }
  return function subscribe(listener) {
    listeners.add(listener);
    if (listeners.size === 1) {
      attempt = -Infinity; stamp = ''; raw = [];
      timer = window.setInterval(tick, 3000);
      document.addEventListener('visibilitychange', tick);
      tick();
    } else listener(state);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); }
    };
  };
}
