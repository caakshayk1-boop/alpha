import { aggregateHours, istDayKey, validCandle, type OhlcBar } from '@askakshay/ui/chart-series';
import type { ChartFeed } from './chart-periods.ts';

/* The intraday series behind the chart page's 1-hour and 4-hour intervals (5 Dec 2026). The Alpha
 * Worker serves exactly one intraday feed — /api/chart?r=i1mo, one month of Yahoo's own 60-minute
 * bars — and this module is the only reader. A bar enters only if its four prices form a valid
 * candle (chart-series' rule, the same rule the daily pipeline uses); anything else is dropped,
 * never repaired. The 4-hour series is a stated derivation, not a feed: four consecutive 60-minute
 * bars of the same IST session day combined as first-open / highest-high / lowest-low / last-close
 * (chart-series.aggregateHours); a day's final bucket keeps the day's remaining bars. No finer or
 * longer intraday interval is offered anywhere, because the source serves none. */

export interface IntradaySeries {
  /** The published 60-minute bars, oldest first. */
  hour: OhlcBar[];
  /** The derived 4-hour buckets, oldest first. */
  fourHour: OhlcBar[];
}

export function intradaySeries(feed: ChartFeed | null | undefined): IntradaySeries | null {
  if (!feed || feed.interval !== '60m' || !Array.isArray(feed.t)) return null;
  const bars: OhlcBar[] = [];
  for (let i = 0; i < feed.t.length; i++) {
    const o = feed.o?.[i], h = feed.h?.[i], l = feed.l?.[i], c = feed.c?.[i], t = feed.t[i];
    if (typeof t === 'number' && validCandle(o, h, l, c)) bars.push({ t, o: o as number, h: h as number, l: l as number, c: c as number });
  }
  if (bars.length < 2) return null;
  bars.sort((a, b) => a.t - b.t);
  return { hour: bars, fourHour: aggregateHours(bars, 4) };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '4 Dec' for an IST day key — the day label intraday readouts carry. */
export const istDayLabel = (dayKey: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}` : dayKey;
};
/** '10:15' IST for an epoch-seconds stamp. */
export const istTimeLabel = (t: number): string => new Date((t + 19800) * 1000).toISOString().slice(11, 16);
/** The full readout label for one intraday bar: '4 Dec · 10:15 IST'. */
export const intradayLabel = (t: number): string => `${istDayLabel(istDayKey(t))} · ${istTimeLabel(t)} IST`;
