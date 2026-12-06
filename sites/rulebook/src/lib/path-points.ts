/**
 * The Freedom Planner's path, point by point (DESIGN.md §8.5, the ForecastSlider's data):
 * the same month-by-month walk freedom.ts's solver reports on, read out loud. Every value
 * here is freedom.ts's own futureValue at that month — the slider explores the plan's path,
 * it does not run a second set of sums, so a figure the slider shows is the plan's figure
 * by construction. Pure: the plan page's script and the test suite both call this.
 */
import { futureValue, monthlyRate, realAnnualRate, dateAfterMonths, type FreedomInputs } from './freedom.ts';

export interface PathPoint {
  /** Whole months from today. */
  month: number;
  /** The first day of that month. */
  date: Date;
  /** The pile at that month, from freedom.ts's futureValue. */
  value: number;
}

/** The path from today (month 0) to `horizon` months, one point a month. The horizon is the
 *  caller's: the plan's own freedom month when there is one, a stated cap when there is not. */
const clean = (v: number): number => (Number.isFinite(v) ? Math.max(0, v) : 0);

export function planPath(inputs: FreedomInputs, from: Date, horizon: number): PathPoint[] {
  const mRate = monthlyRate(realAnnualRate(inputs.returnPct, inputs.inflationPct));
  /* The monthly saving exactly as freedomPlan states it: each side cleaned first. */
  const monthly = clean(inputs.income) - clean(inputs.spend);
  const n = Math.max(0, Math.floor(horizon));
  const out: PathPoint[] = [];
  for (let m = 0; m <= n; m++) {
    out.push({ month: m, date: dateAfterMonths(from, m), value: futureValue(inputs.current, monthly, mRate, m) });
  }
  return out;
}
