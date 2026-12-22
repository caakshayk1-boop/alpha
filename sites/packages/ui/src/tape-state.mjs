/** The market tape's ONE state judgement (AK's instruction, 6 Dec 2026): the tape tells the truth
 *  about the market's state, the same way on all three sites. Before this module each tape baked
 *  the feed's contract word — "Delayed" — into its label as static copy, so a shut market on a
 *  Sunday read "Delayed" next to Friday's close. The word now comes from the session calendar
 *  (apps/tripwire/src/calendar.ts — the family's one calendar; this module extends it, it does
 *  not fork it) judged against the tape's own data stamp at view time:
 *
 *    closed          — weekend, holiday, before the pre-open or after the session's last window.
 *                      The tape shows the last published close and says so, with its session date.
 *    pre-open        — a trading day, 09:00–09:15 IST: the pre-open session. The values are
 *                      still the previous close and the label says when the market opens.
 *    open            — the continuous session (09:15–15:30 IST) with a current feed.
 *    closing-auction — the session's final window (15:30–15:45 IST, from 7 Dec 2026 — the
 *                      quote clock includes matching; before that date this phase never occurs).
 *    Delayed         — NOT a phase: the state word only when the market is open (or in its
 *                      closing auction) and the feed itself is genuinely stale — its newest
 *                      stamp belongs to an earlier session, or it has been silent for over
 *                      TAPE_STALE_MS mid-session. "Delayed" appears nowhere else: a closed
 *                      market is Closed, however old its close is.
 *
 *  The stamp is the newest data time the tape holds (Alpha: the newest quote asOf; the strips:
 *  the newest quote ts, else the feed's fetched_at) — the tape judges its own data, never a
 *  second source. A missing or future stamp makes no freshness claim (the family's rule): the
 *  state is then the phase word alone. */
import { quoteClock } from './nse-quotes.mjs';
import { istClock, isTradingDay, lastFinishedSession, OPEN_MIN, CLOSE_MIN } from '../../../../apps/tripwire/src/calendar.ts';

/** The NSE pre-open session runs 09:00–09:15 IST, before the continuous open (calendar's OPEN_MIN). */
export const PRE_OPEN_MIN = 9 * 60;
/** Mid-session silence longer than this is a dead feed, not a delay: the family's feed stamps
 *  track the session within minutes while it is healthy. */
export const TAPE_STALE_MS = 30 * 60_000;

const timeFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const stampFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dayFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const longDayFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

/** Accepts the family's datings: an ISO string, epoch milliseconds, or a Date. A stamp in the
 *  future is not a stamp (the family's 10-minute tolerance, as in freshness-badge.mjs). */
function parseStamp(v, nowMs) {
  let ms = null;
  if (v instanceof Date) ms = +v;
  else if (typeof v === 'number') ms = v;
  else if (typeof v === 'string' && v.trim()) ms = Date.parse(v);
  return Number.isFinite(ms) && ms > 0 && ms <= nowMs + 600_000 ? ms : null;
}

/** The session phase at an instant, from the one calendar: 'pre-open' | 'open' |
 *  'closing-auction' | 'closed'. The closing auction exists only on days the calendar gives
 *  one. Quote checks continue through matching, as in the equity price panels. */
export function sessionPhase(now = new Date()) {
  const { day, mins } = istClock(+now);
  if (!isTradingDay(day)) return 'closed';
  if (mins >= OPEN_MIN && mins < CLOSE_MIN) return 'open';
  if (mins >= CLOSE_MIN && quoteClock(+now).phase === 'auction') return 'closing-auction';
  if (mins >= PRE_OPEN_MIN && mins < OPEN_MIN) return 'pre-open';
  return 'closed';
}

/** 'Fri 4 Dec' for an ISO session day. */
const shortDay = day => dayFmt.format(new Date(day + 'T00:00:00Z')).replace(',', '');
/** '4 Dec 2026' for an ISO session day. */
const longDay = day => longDayFmt.format(new Date(day + 'T00:00:00Z'));

/** The tape's state for a data stamp at a view time. Returns { phase, stale, word, label,
 *  sentence, sessionDay, stampMs }: `label` is the strip form (state word + its detail),
 *  `sentence` the panel form for Alpha's status line. */
export function tapeState(input = {}, now = new Date()) {
  const nowMs = +now;
  const stampMs = parseStamp(input?.stamp, nowMs);
  const phase = sessionPhase(nowMs);
  const { day: today } = istClock(nowMs);
  const stampDay = stampMs != null ? istClock(stampMs).day : null;
  // The session the values belong to. The tape mixes calendars — the FX and commodity legs print
  // on days the NSE does not — so the stamp's own day names the session only when it IS one;
  // a weekend-dated stamp belongs to the last session finished by then. On a stamp-less tape,
  // the calendar's last finished session is what a closed tape is showing.
  const sessionDay = stampMs == null
    ? lastFinishedSession(nowMs)
    : isTradingDay(stampDay) ? stampDay : lastFinishedSession(stampMs);
  const inSession = phase === 'open' || phase === 'closing-auction';
  const stale = inSession && stampMs != null && (stampDay !== today || nowMs - stampMs > TAPE_STALE_MS);
  const word = stale ? 'Delayed' : { 'pre-open': 'Pre-open', open: 'Open', 'closing-auction': 'Closing auction', closed: 'Closed' }[phase];

  let label, sentence;
  if (stale) {
    label = stampDay === today ? `Delayed · ${timeFmt.format(stampMs)} IST` : `Delayed · ${shortDay(stampDay)} close`;
    sentence = `The market is open, but this feed has not updated since ${stampFmt.format(stampMs)} IST. Showing its last dated snapshot — each value shows its own source and time below.`;
  } else if (phase === 'closed') {
    label = `Closed · ${shortDay(sessionDay)} close`;
    sentence = `Market closed. Showing the published close of ${longDay(sessionDay)} — each value shows its own source and time below.`;
  } else if (phase === 'pre-open') {
    label = 'Pre-open · opens 09:15 IST';
    sentence = `Pre-open — the market opens at 09:15 IST. Until then these are the published close of ${longDay(sessionDay)}, each with its own source and time below.`;
  } else if (phase === 'closing-auction') {
    label = stampMs != null ? `Closing auction · ${timeFmt.format(stampMs)} IST` : 'Closing auction';
    sentence = 'Closing auction — the session\u2019s final window. Each value shows its own source and time below.';
  } else {
    label = stampMs != null ? `Open · ${timeFmt.format(stampMs)} IST` : 'Open';
    sentence = 'Market open. Each value shows its own source and time below.';
  }
  return { phase, stale, word, label, sentence, sessionDay, stampMs };
}
