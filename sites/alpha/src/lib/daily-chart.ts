import { covered, isSpecialDay, isTradingDay, istClock, lastFinishedSession, prevSession } from '../../../../apps/tripwire/src/calendar.ts';

export type DailyChart = { t: unknown[]; c: unknown[]; fetched_at?: unknown };
const stamp = (x: unknown) => typeof x === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(x) ? Date.parse(x) : NaN;
const knownDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;

/** The UI has a completed-daily view, not an intraday or official-close view. A cached response taken before the
 * NSE closing allowance never becomes a completed candle merely because the browser time advances. */
export function completedDailySeries(data: DailyChart | null, snapshotDay: string | null, now = Date.now()) {
  const t: number[] = [], c: number[] = [];
  if (!data || !Array.isArray(data.t) || !Array.isArray(data.c) || data.t.length !== data.c.length || !Number.isFinite(now)) return {t,c};
  const observed = stamp(data.fetched_at);
  const legacyCut = prevSession(istClock(now).day);
  // Old Worker responses lack provenance: do not bless a cached same-calendar-day bar even after the closing window.
  const through = Number.isFinite(observed) && observed <= now
    ? lastFinishedSession(observed)
    : knownDay(snapshotDay) && snapshotDay < legacyCut ? snapshotDay : legacyCut;
  const used = new Map<string, {t:number,c:number}>();
  for (let i=0; i<data.t.length; i++) {
    const time = data.t[i], close = data.c[i];
    if (typeof time !== 'number' || !Number.isFinite(time) || time <= 0 || time > now / 1000 ||
        typeof close !== 'number' || !Number.isFinite(close) || close <= 0) continue;
    const {day} = istClock(time * 1000);
    if (day > through || (covered(day) && !isTradingDay(day) && !isSpecialDay(day))) continue;
    const prior = used.get(day);
    if (!prior || prior.t < time) used.set(day,{t:time,c:close});
  }
  for (const p of [...used.values()].sort((a,b)=>a.t-b.t)) { t.push(p.t); c.push(p.c); }
  return {t,c};
}
