/** Freshness, judged from the date a figure itself carries (master document §3.3: LIVE / FRESH / STALE / DEGRADED).
 *  The rule is calendar-based and deliberately forgiving around market weekends: a close up to three days old is the
 *  normal state of a dated figure (Friday's close read on Monday), four to seven days is stale, older — or no date at
 *  all — is degraded. Nothing here estimates a date the data did not publish: a missing date is DEGRADED, never guessed.
 *  "Today" is read on the calendar every dated figure in the family lives on — Asia/Kolkata, the session calendar —
 *  never on UTC: a UTC today lags the session date by up to a day in the early IST hours and would call a four-day-old
 *  close "Fresh" until 05:30 IST.
 *  25 Dec 2026: a close dated to the last finished session is fresh however many days that took. Thursday's close was called
 *  stale all through the Monday after a Friday holiday, when no later close existed. */

import { prevSession } from '../../../../apps/tripwire/src/calendar.ts';

export const FRESHNESS_STATES = ['live', 'fresh', 'stale', 'degraded'];

const DAY_MS = 86_400_000;

function dayStartUTC(iso) {
  if (typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return null;
  return t;
}

const istDayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The current calendar day on the session calendar (Asia/Kolkata), as a UTC-midnight timestamp for day arithmetic. */
function todayStartIST(now) {
  const parts = istDayFmt.formatToParts(now);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'));
}

/** Age of a dated figure in whole days, against `now` (defaults to the moment of the call). Null when undated. */
export function freshnessAgeDays(iso, now = new Date()) {
  const start = dayStartUTC(iso);
  if (start == null) return null;
  return Math.round((todayStartIST(now) - start) / DAY_MS);
}

/** The pill state for a dated figure. `live: true` is only ever passed for a figure the page itself updates in-session. */
export function freshnessOf(iso, { now = new Date(), live = false } = {}) {
  if (live) return { state: 'live', label: 'Live', ageDays: freshnessAgeDays(iso, now) };
  const age = freshnessAgeDays(iso, now);
  if (age == null) return { state: 'degraded', label: 'Date not published', ageDays: null };
  if (age < 0) return { state: 'degraded', label: 'Date in the future', ageDays: age };
  if (age <= 3 || iso.trim().slice(0, 10) >= prevSession(new Date(todayStartIST(now)).toISOString().slice(0, 10))) return { state: 'fresh', label: 'Fresh', ageDays: age };
  if (age <= 7) return { state: 'stale', label: 'Stale', ageDays: age };
  return { state: 'degraded', label: 'Degraded', ageDays: age };
}

/** The footer status (widget revival item 23): a dot and ONE word for the whole site's data, judged from the
 *  same dated figure the pills read — the shell passes the one date every page on the site depends on, and
 *  this maps the pill's own state vocabulary onto the footer's: fresh reads "Current", stale "Delayed", and
 *  a degraded edition is "Held" — published, but not current enough to present as the latest. A date the data
 *  never published is the designed unknown state, never a guessed word. */
export function statusWord(iso, { now = new Date(), live = false } = {}) {
  const f = freshnessOf(iso, { now, live });
  if (f.state === 'live') return { state: 'live', word: 'Live' };
  if (f.ageDays == null) return { state: 'unknown', word: 'Unknown' };
  if (f.state === 'fresh') return { state: 'fresh', word: 'Current' };
  if (f.state === 'stale') return { state: 'stale', word: 'Delayed' };
  return { state: 'degraded', word: 'Held' };
}
