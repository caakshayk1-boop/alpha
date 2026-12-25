import { istClock, isTradingDay, prevSession } from '../../../../apps/tripwire/src/calendar.ts';
import { STREAM_POLL_MS, tickStream } from './tick-stream.mjs';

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
export const EQUITY_REFRESH_MS = 12_000;
export const PAPER_QUOTE_REFRESH_MS = 12_000;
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
    const res = await fetch(url, {cache: 'no-store', headers: {accept: 'application/json'}, signal: AbortSignal.timeout(12000)});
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
  return parts.flatMap(body => Object.entries(body?.quotes ?? {}).map(([sym, q]) => [sym, [q?.px, q?.prev, q?.pt ?? q?.t]]));
}
// Re-evaluate on the clock even if the last request failed, the market just closed,
// or the device returned to the tab. Only a fresh request can populate a new session.
// `stream` names the shares on show. Their trades are then pushed (tick-stream.mjs), pass the same checks as a polled price,
// and the poll drops to a safety check once a minute. Without it, or with the stream down, nothing here changes.
/** @param {(...a: any[]) => Promise<any>} fetchQuotes @param {number} interval
 *  @param {{closePreview?: boolean, stream?: (() => string[]) | null, line?: any}} [options] */
export function quoteChannel(fetchQuotes, interval, {closePreview = false, stream = null, line = stream && tickStream()} = {}) {
  let unwatch;
  const pushed = () => !!line && line.healthy();
  const listeners = new Set();
  const raw = new Map();
  let attempt = -Infinity, pending = false, timer, stamp = '', state, lastSuccessfulClose = null;
  let checkedAt = 0, received = 0, generation = 0;
  // A check is not a trade. Report both clocks and keep a previous valid price through partial replies.
  const wake = (event) => {
    if (document.visibilityState !== 'hidden' && !pending && (Date.now() - attempt > 1800 || event?.type === 'askakshay:refresh-prices')) {
      attempt = -Infinity;
      void tick();
    }
  };
  function publish(force = false) {
    const now = Date.now(), clock = quoteClock(now), key = clock.session + ':' + clock.phase;
    const same = key === stamp;
    const markSession = closePreview ? paperQuoteSession(now) : clock.session;
    if (markSession !== state?.markSession) { raw.clear(); checkedAt = received = 0; lastSuccessfulClose = null; }
    if (key !== stamp) attempt = -Infinity;
    stamp = key;
    const quotes = selectQuotes(raw, now, {closePreview});
    if (!force && same && quotes.size === state?.quotes.size
      && [...quotes].every(([symbol, q]) => { const p = state.quotes.get(symbol); return p?.t === q.t && p.px === q.px && p.prev === q.prev; })) return;
    const at = [...quotes.values()].reduce((n, q) => Math.max(n, q.t), 0) || null;
    state = {...clock, markSession, quotes, at, checkedAt, received, fresh: quotes.size > 0, open: clock.phase === 'continuous', pushed: pushed()};
    for (const listener of listeners) {
      try { listener(state); } catch (error) { console.error('Quote view failed', error); }
    }
  }
  // Pushed trades: [name, price, previous close or null, trade time]. The polled previous close wins, so a day's move has one base.
  function take(rows) {
    const now = Date.now(), clock = quoteClock(now);
    if (clock.phase === 'closed' || !state || state.markSession !== clock.session) return;
    let changed = false;
    for (const [symbol, px, prev, t] of rows) {
      const prior = raw.get(symbol);
      if (symbol[0] === '^' || !(px > 0) || !(t > 0) || t * 1000 > now + 2000 || istClock(t * 1000).day !== clock.session) continue;
      if (prior && (t < prior[2] || (t === prior[2] && px === prior[0]))) continue;
      raw.set(symbol, [px, prior?.[1] ?? prev, Math.min(t, Math.floor(now / 1000))]); changed = true;
    }
    if (changed) { checkedAt = now; publish(); }
  }
  async function tick() {
    publish();
    const closed = state.phase === 'closed';
    if (document.visibilityState === 'hidden' || globalThis.navigator?.onLine === false || (closed && !closePreview)
      || pending || Date.now() - attempt < (closed ? 120000 : pushed() ? Math.max(interval, STREAM_POLL_MS) : interval)
      || (closed && lastSuccessfulClose === state.markSession && Date.now() - attempt < 600000)) return;
    pending = true;
    attempt = Date.now();
    const session = state.markSession, run = generation;
    const returned = new Set();
    try {
      const result = await fetchQuotes();
      if (generation === run && (closePreview ? paperQuoteSession() : quoteClock().session) === session) {
        // A partial/failed response is not a withdrawal of other names.
        // Keep the last accepted timestamp even after it ages out of the view,
        // so a late edge response cannot bring an earlier print back into view.
        for (const [symbol, q] of result) {
          const prior = raw.get(symbol);
          if (Array.isArray(q) && Number.isFinite(q[0]) && q[0] > 0 && Number.isFinite(q[2])
            && q[2] > 0 && q[2] * 1000 <= Date.now() && istClock(q[2]*1000).day === session
            && (!prior || q[2] >= prior[2])) {
            returned.add(symbol);
            if (!prior || q[2] > prior[2] || (closePreview && q[2] === prior[2])) raw.set(symbol, q);
          }
        }
      }
    } catch { /* Keep accepted same-session prints until each expires. */ }
    finally {
      if (generation === run) {
        pending = false;
        const now = Date.now();
        if ((closePreview ? paperQuoteSession(now) : quoteClock(now).session) === session) {
          checkedAt = now;
          const eligible = selectQuotes(raw, now, {closePreview});
          received = [...returned].filter(sym => eligible.has(sym)).length;
          if (closed) lastSuccessfulClose = received && received === eligible.size ? session : null;
        }
        publish(true);
      }
    }
  }
  return function subscribe(listener) {
    listeners.add(listener);
    if (listeners.size === 1) {
      generation++; pending = false; state = undefined;
      attempt = -Infinity; stamp = ''; raw.clear(); lastSuccessfulClose = null;
      timer = window.setInterval(tick, 3000);
      if (line) unwatch = line.watch(take, stream);
      document.addEventListener('visibilitychange', wake);
      for (const name of ['pageshow','online','focus','askakshay:refresh-prices']) window.addEventListener?.(name, wake);
      tick();
    } else listener(state);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        generation++;
        window.clearInterval(timer); unwatch?.(); unwatch = undefined;
        document.removeEventListener('visibilitychange', wake);
        for (const name of ['pageshow','online','focus','askakshay:refresh-prices']) window.removeEventListener?.(name, wake);
      }
    };
  };
}
