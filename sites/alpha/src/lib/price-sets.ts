import { dayNo, fetchHistory, fetchSession, hourSet, type PriceSet, type SetId } from '@askakshay/ui/power-chart';

/** Yahoo often lists the newest session with its close still empty, while the screen has already published that close. When the
 *  screen's dated close is newer than the last row, it is added as a close alone: the screen publishes no open, high or low for
 *  it, so it draws no candle. A day the feed already carries is never replaced. (The rule of chart-periods.withScreenClose.) */
export function withScreen(s: PriceSet | null, price: unknown, day: string | null | undefined): PriceSet | null {
  if (!s || typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return s;
  const d = Date.parse(`${day}T00:00:00Z`) / 864e5, last = dayNo(s.t[s.t.length - 1]); if (!Number.isFinite(d) || d <= last) return s;
  const more = (a?: (number | null)[] | null) => (a ? [...a, null] : a);
  return { ...s, t: [...s.t, d * 86400 + 36000], c: [...s.c, price], o: more(s.o), h: more(s.h), l: more(s.l), v: more(s.v), forming: false };
}
/** Alpha's price sets: daily history from the family feed, and the one hourly feed the source serves (a month of 60-minute bars). */
export const priceSets = (sym: string, price?: number | null, day?: string | null) => async (set: SetId, signal: AbortSignal): Promise<PriceSet | null> => {
  if (set === 'day') return fetchSession(sym, signal);
  if (set !== 'hour') return withScreen(await fetchHistory(sym, set, signal), price, day);
  const r = await fetch(`/api/chart?s=${encodeURIComponent(sym)}&r=i1mo`, { signal }); if (!r.ok) return null;
  const j = await r.json(); return j?.interval === '60m' ? hourSet(j) : null;
};
