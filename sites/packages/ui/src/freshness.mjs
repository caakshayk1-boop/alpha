/** Freshness, judged from the date a figure itself carries (master document §3.3: LIVE / FRESH / STALE / DEGRADED).
 *  The rule is calendar-based and deliberately forgiving around market weekends: a close up to three days old is the
 *  normal state of a dated figure (Friday's close read on Monday), four to seven days is stale, older — or no date at
 *  all — is degraded. Nothing here estimates a date the data did not publish: a missing date is DEGRADED, never guessed. */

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

/** Age of a dated figure in whole days, against `now` (defaults to the moment of the call). Null when undated. */
export function freshnessAgeDays(iso, now = new Date()) {
  const start = dayStartUTC(iso);
  if (start == null) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - start) / DAY_MS);
}

/** The pill state for a dated figure. `live: true` is only ever passed for a figure the page itself updates in-session. */
export function freshnessOf(iso, { now = new Date(), live = false } = {}) {
  if (live) return { state: 'live', label: 'Live', ageDays: freshnessAgeDays(iso, now) };
  const age = freshnessAgeDays(iso, now);
  if (age == null) return { state: 'degraded', label: 'Date not published', ageDays: null };
  if (age < 0) return { state: 'degraded', label: 'Date in the future', ageDays: age };
  if (age <= 3) return { state: 'fresh', label: 'Fresh', ageDays: age };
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
