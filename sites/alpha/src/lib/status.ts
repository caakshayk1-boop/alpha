/** Classify feed labels once for both the headline and each table row. Unknown is not healthy. */
export function dataStatus(raw: unknown): 'healthy' | 'warning' | 'unhealthy' | 'unknown' {
  if (typeof raw !== 'string' || !raw.trim()) return 'unknown';
  const s = raw.trim().toUpperCase();
  if (['LIVE', 'FRESH', 'OK', 'HEALTHY', 'CURRENT'].includes(s)) return 'healthy';
  if (['DEGRADED', 'DELAYED', 'PARTIAL'].includes(s)) return 'warning';
  if (['STALE', 'FAILED', 'DOWN', 'ERROR', 'MISSING', 'UNAVAILABLE', 'UNHEALTHY'].includes(s)) return 'unhealthy';
  return 'unknown';
}
export function statusCounts(rows: readonly { status?: unknown }[]) {
  const total = rows.length;
  const healthy = rows.filter(x => dataStatus(x.status) === 'healthy').length;
  const unknown = rows.filter(x => dataStatus(x.status) === 'unknown').length;
  return {total, healthy, unknown, issues: total - healthy - unknown};
}

/** The ONE state vocabulary a reader sees (review A11; §5's data-state rules): the health feed's words
 *  are pipeline vocabulary, not reader vocabulary — its "LIVE" says a feed ran, not that data is live.
 *  Nothing on Alpha is live; every price is delayed or dated. So a healthy delayed-quote feed reads
 *  "Delayed", a healthy dated dataset reads "Current", and degraded / stale / down keep their plain
 *  words. An unrecognised state is "Not reported", never silently healthy. This function only NAMES
 *  the state — the lamp tone still comes from dataStatus() and is never upgraded here. */
const DELAYED_FEEDS = new Set(['Markets']);
export function stateWord(dataset: string, raw: unknown): string {
  const tone = dataStatus(raw);
  if (tone === 'healthy') return DELAYED_FEEDS.has(dataset) ? 'Delayed' : 'Current';
  if (tone === 'warning') return 'Degraded';
  if (tone === 'unhealthy') return typeof raw === 'string' && raw.trim().toUpperCase() === 'STALE' ? 'Stale' : 'Down';
  return 'Not reported';
}
/** Reader-facing names where the feed's own name does not say what the dataset is. */
const DISPLAY_NAMES = new Map([['Markets', 'Delayed quotes']]);
export const datasetName = (dataset: string): string => DISPLAY_NAMES.get(dataset) ?? dataset;
