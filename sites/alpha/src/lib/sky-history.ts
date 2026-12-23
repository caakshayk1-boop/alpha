import { covered, isTradingDay, prevSession, SPECIAL } from '../../../../apps/tripwire/src/calendar.ts';
import { averageAt, chartBars, rsiAt, type ChartFeed } from './chart-periods.ts';

export interface SkyHistory {
  dates: readonly string[];
  close: readonly number[];
  rsi: readonly (number | null)[];
  sma: readonly (number | null)[];
}
const positive = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0;
const day = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const specialDays = [...Object.keys(SPECIAL),
  // NSE/CMTR/72349: the Budget session traded on Sunday Feb 1. The shared ordinary clock does not model it.
  // https://nsearchives.nseindia.com/content/circulars/CMTR72349.pdf
  '2026-02-01',
];
// November 8 is listed in the shared calendar but does not run on ordinary hours (NSE/CMTR/76941):
// https://archives.nseindia.com/content/circulars/CMTR76941.pdf

/** Use only the calendar's covered ordinary dates. Never bridge a special session or guess a weekday in another year. */
export function confirmedSkyPrior(selected: string): string | null {
  if (!day(selected) || !covered(selected) || !isTradingDay(selected)) return null;
  const prior = prevSession(selected);
  return covered(prior) && !specialDays.some((d) => d > prior && d <= selected) ? prior : null;
}

export function loadSkyHistory(data: ChartFeed, now = Date.now()): SkyHistory | null {
  // This parser honors the chart response's actual fetch/close cutoff, not the browser's later clock.
  const bars = chartBars(data, null, 'daily', now);
  return bars.length ? { dates: bars.map((b) => b.key), close: bars.map((b) => b.close), rsi: rsiAt(bars), sma: averageAt(bars, 200) } : null;
}

function exact(dates: readonly string[], selected: string): number {
  let lo = 0, hi = dates.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, current = dates[mid];
    if (current === selected) return mid;
    if (current < selected) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}

export function skyObservation(series: SkyHistory | undefined, selected: string, prior: string | null) {
  if (!series) return null;
  const at = exact(series.dates, selected), close = series.close[at];
  if (!positive(close)) return null;
  const before = prior && prior < selected ? series.close[exact(series.dates, prior)] : null;
  const ratio = (base: unknown) => {
    if (!positive(base)) return null;
    const value = (close / base - 1) * 100;
    return Number.isFinite(value) ? value : null;
  };
  return { close, change: ratio(before), rsi: series.rsi[at] ?? null, fromAvg: ratio(series.sma[at]) };
}

export function skyHistoricalCoverage(cohort: readonly string[], series: ReadonlyMap<string, SkyHistory>, selected: string, prior: string | null) {
  let closes = 0, compared = 0, up = 0, down = 0, flat = 0;
  for (const sym of cohort) {
    const value = skyObservation(series.get(sym), selected, prior);
    if (!value) continue;
    closes++;
    if (value.change === null) continue;
    compared++;
    if (value.change > 0) up++; else if (value.change < 0) down++; else flat++;
  }
  return { cohort: cohort.length, closes, compared, up, down, flat };
}
