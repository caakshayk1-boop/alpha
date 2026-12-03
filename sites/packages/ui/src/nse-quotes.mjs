import { istClock, isTradingDay, prevSession } from '../../../../apps/tripwire/src/calendar.ts';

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
// An opt-in paper-book view can retrieve the last delayed trade near the latest
// session's close. This is never an official or published closing price.
export function paperQuoteSession(now = Date.now()) {
  const {day, mins} = istClock(now);
  return isTradingDay(day) && mins >= 555 ? day : prevSession(day);
}
const MAX_ACTIVE_QUOTE_AGE_MS = 30 * 60_000;
export function selectQuotes(raw, now = Date.now(), {closePreview = false} = {}) {
  const {session, phase} = quoteClock(now);
  const quotes = new Map();
  if (phase === 'closed' && !closePreview) return quotes;
  const desired = phase === 'closed' ? paperQuoteSession(now) : session;
  for (const [sym, row] of raw) {
    if (!Array.isArray(row) || typeof sym !== 'string') continue;
    const [px, prev, t] = row;
    if (![px, t].every(Number.isFinite) || px <= 0 || t <= 0 || t * 1000 > now) continue;
    const {day, mins} = istClock(t * 1000);
    const closeLimit = desired >= '2026-12-07' ? 945 : 930;
    if (day !== desired || mins < (phase === 'closed' ? 900 : 555) || mins > closeLimit
      || (phase !== 'closed' && now - t * 1000 > MAX_ACTIVE_QUOTE_AGE_MS)) continue;
    if ((quotes.get(sym)?.t ?? -1) > t) continue;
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
// CSS fades to zero at one second. The small cleanup tail is invisible.
export const PRICE_PULSE_MS = 1040;
export function clearPriceGlow(el) {
  const active = effects.get(el);
  if (active) window.clearTimeout(active.timer);
  effects.delete(el);
  delete el.dataset.dir;
}
export function glowPrice(el, prior, next) {
  if (![prior, next].every(Number.isFinite)
    || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    clearPriceGlow(el);
    return;
  }
  if (prior === next) return;
  el.classList.add('glow');
  el.dataset.dir = next > prior ? 'up' : 'down';
  // A burst uses the latest direction but shares a single motion envelope:
  // don't reset opacity, force layout or extend a pulse on every tick.
  if (effects.has(el)) return;
  const active = {};
  effects.set(el, active);
  active.timer = window.setTimeout(() => {
    if (effects.get(el) !== active) return;
    effects.delete(el);
    delete el.dataset.dir;
  }, PRICE_PULSE_MS);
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
export function quoteChannel(fetchQuotes, interval, {closePreview = false} = {}) {
  const listeners = new Set();
  let raw = new Map(), attempt = -Infinity, pending = false, timer, stamp = '', state, lastSuccessfulClose = null;
  function publish(force = false) {
    const now = Date.now(), clock = quoteClock(now), key = clock.session + ':' + clock.phase;
    const same = key === stamp;
    const markSession = closePreview ? paperQuoteSession(now) : clock.session;
    if (markSession !== state?.markSession) raw.clear();
    if (key !== stamp) attempt = -Infinity;
    stamp = key;
    const quotes = selectQuotes(raw, now, {closePreview});
    if (!force && same && quotes.size === state?.quotes.size
      && [...quotes].every(([symbol, q]) => { const p = state.quotes.get(symbol); return p?.t === q.t && p.px === q.px && p.prev === q.prev; })) return;
    const at = [...quotes.values()].reduce((n, q) => Math.max(n, q.t), 0) || null;
    state = {...clock, markSession, quotes, at, fresh: quotes.size > 0, open: clock.phase === 'continuous'};
    for (const listener of listeners) listener(state);
  }
  async function tick() {
    publish();
    const closed = state.phase === 'closed';
    if (document.visibilityState === 'hidden' || (closed && !closePreview)
      || pending || Date.now() - attempt < (closed ? 120000 : interval)
      || (closed && lastSuccessfulClose === state.markSession && Date.now() - attempt < 600000)) return;
    pending = true;
    attempt = Date.now();
    const session = state.markSession;
    try {
      const result = await fetchQuotes();
      if ((closePreview ? paperQuoteSession() : quoteClock().session) === session) {
        // A partial/failed response is not a withdrawal of other names.
        // Keep the last accepted timestamp even after it ages out of the view,
        // so a late edge response cannot bring an earlier print back into view.
        for (const [symbol, q] of result) {
          const prior = raw.get(symbol);
          if (Array.isArray(q) && Number.isFinite(q[0]) && q[0] > 0 && Number.isFinite(q[2])
            && q[2] > 0 && q[2] * 1000 <= Date.now() && istClock(q[2]*1000).day === session
            // Same-second paper preview updates keep the pre-existing policy.
            && (!prior || q[2] > prior[2] || (closePreview && q[2] === prior[2]))) raw.set(symbol, q);
        }
        if (closed && result.length) lastSuccessfulClose = session;
      }
    } catch { /* Keep accepted same-session prints until each expires. */ }
    finally { pending = false; publish(true); }
  }
  return function subscribe(listener) {
    listeners.add(listener);
    if (listeners.size === 1) {
      attempt = -Infinity; stamp = ''; raw.clear(); lastSuccessfulClose = null;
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
