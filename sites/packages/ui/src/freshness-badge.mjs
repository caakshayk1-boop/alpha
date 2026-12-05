/** The FreshnessBadge derivation (blueprint §7 W-08, §12 FreshnessState, §14 P1-05): ONE judgement of
 *  where a figure stands on the session calendar, rendered everywhere as the same badge — a dot, a
 *  state word, and the figure's own time, state first, on Asia/Kolkata.
 *
 *  The five states are session positions, not calendar ages (that axis is freshness.mjs, unchanged):
 *    live            — the caller asserts the surface updates in-session, the market is active now,
 *                      and the figure is dated today. The badge never claims live on its own: exactly
 *                      the contract freshnessOf already keeps for its `live` flag.
 *    last-trade      — the figure is dated on the reference session: the newest session that can have
 *                      printed by now. Nothing newer exists, so this IS the last trade.
 *    previous-close  — the figure is dated one session behind the reference: a newer close exists
 *                      (or the current session is under way) and this figure is not it.
 *    stale           — two or more sessions behind the reference, or an expected update (expectedBy)
 *                      has not landed by its deadline.
 *    unavailable     — no date, an unparseable date, or a date in the future: no freshness claim can
 *                      be made, so none is. A missing date is never guessed (freshness.mjs's rule).
 *
 *  The reference session: once today's session has opened (09:15 IST on a trading day), today is the
 *  reference — yesterday's close under a running session is the previous close. Before the open, on
 *  weekends and on holidays, the reference is the last finished session (calendar.ts's 16:00 settle),
 *  so Friday's close read on Saturday is the last trade, not a stale one.
 *
 *  Words are the family's own (DESIGN.md §8.1 grammar: the state leads): "Live", "Last trade",
 *  "Previous close", "Stale", "Unavailable" — the terms the surfaces already use in prose
 *  ("Delayed last trade", "priced at the previous close", "Stale quote", "Unavailable"). The time is
 *  rendered by market-ticker.mjs's tickerDate, the family's one date format. This module extends the
 *  existing freshness/calendar modules; it forks none of them. */
import { istClock, isTradingDay, prevSession, lastFinishedSession, marketActiveNow, OPEN_MIN } from '../../../../apps/tripwire/src/calendar.ts';
import { tickerDate } from './components/market-ticker.mjs';

export const BADGE_KINDS = Object.freeze(['live', 'last-trade', 'previous-close', 'stale', 'unavailable']);

const LABELS = Object.freeze({
  live: 'Live',
  'last-trade': 'Last trade',
  'previous-close': 'Previous close',
  stale: 'Stale',
  unavailable: 'Unavailable',
});

/** Accepts the family's three datings: an ISO string (calendar date or timestamp), epoch milliseconds,
 *  or a Date. Anything else — including epoch seconds, which this family never passes to a stamp —
 *  is not a date. */
function parseAt(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return Number.isFinite(+v) ? +v : null;
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null;
  if (typeof v === 'string') {
    const s = v.trim();
    if (!/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(s)) return null;
    // Date.parse rolls an impossible date over (2026-02-30 becomes 2 Mar); validate the calendar
    // day round-trips, the same refusal freshness.mjs makes — an impossible date is not a date.
    const day = Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
    const back = new Date(day);
    if (back.getUTCFullYear() !== Number(s.slice(0, 4)) || back.getUTCMonth() !== Number(s.slice(5, 7)) - 1 || back.getUTCDate() !== Number(s.slice(8, 10))) return null;
    const t = Date.parse(s.replace(' ', 'T'));
    return Number.isFinite(t) ? t : null;
  }
  return null;
}

/** The badge for one dated figure. `input.at` is the figure's own date; `input.live` is the caller's
 *  in-session assertion (never inferred); `input.expectedBy` is the deadline an expected update was
 *  due by — a figure older than a passed deadline is stale whatever its session position.
 *  Returns { kind, label, text, at (ISO|null), day (IST session day|null), reason }. */
export function badgeOf(input = {}, now = new Date()) {
  const nowMs = +now;
  const atMs = parseAt(input?.at);
  if (atMs == null) return { kind: 'unavailable', label: LABELS.unavailable, text: LABELS.unavailable, at: null, day: null, reason: 'no date published' };
  if (atMs > nowMs + 600_000) return { kind: 'unavailable', label: LABELS.unavailable, text: LABELS.unavailable, at: null, day: null, reason: 'date in the future' };
  const at = new Date(atMs).toISOString();
  const day = istClock(atMs).day;
  const expectedMs = parseAt(input?.expectedBy);
  // A bare calendar date renders as a date; a timestamp renders with its time (tickerDate's rule).
  const when = tickerDate(typeof input?.at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.at.trim()) ? input.at.trim() : at);
  const judged = (kind, reason) => ({ kind, label: LABELS[kind], text: when ? `${LABELS[kind]} · ${when}` : LABELS[kind], at, day, ...(reason ? { reason } : {}) });
  if (expectedMs != null && nowMs > expectedMs && atMs < expectedMs) return judged('stale', 'an expected update has not landed');
  const { day: today, mins } = istClock(nowMs);
  const reference = isTradingDay(today) && mins >= OPEN_MIN ? today : lastFinishedSession(nowMs);
  if (input?.live && marketActiveNow(nowMs) && day === today) return judged('live');
  if (day === reference || day > reference) return judged('last-trade');
  if (day === prevSession(reference)) return judged('previous-close');
  return judged('stale');
}
