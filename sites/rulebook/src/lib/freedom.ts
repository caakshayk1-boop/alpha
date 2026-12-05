/**
 * The Freedom Planner prototype's arithmetic (blueprint §10, Concept A — a hypothesis test,
 * not a product). Pure functions, no DOM, no storage, no network: the plan page's script and
 * the test suite both call these, so what the visitor sees is exactly what is tested.
 *
 * The method, in the same plain words the result page prints:
 *  - Everything is in today's rupees. The return you expect is combined with the inflation
 *    you expect into a real (after-inflation) return, so the target never silently shrinks.
 *  - The freedom number is a multiple of one year of spending (25× unless changed): the pile
 *    whose real return, at that multiple, roughly replaces the spending year after year.
 *  - Savings are added at the end of each month; money already saved is invested from today.
 *  - Growth compounds monthly at the monthly real rate.
 *  - The solver walks month by month (at most 100 years) and reports the first whole month
 *    in which the pile reaches the target — never a fraction dressed up as a date.
 */

export interface FreedomInputs {
  /** Monthly take-home income, ₹. */
  income: number;
  /** Monthly spending, ₹. */
  spend: number;
  /** Savings and investments already held, ₹. */
  current: number;
  /** Expected nominal return, % per year. */
  returnPct: number;
  /** Expected inflation, % per year. */
  inflationPct: number;
  /** The freedom multiple of one year's spending (25, 30, 33…). */
  multiple: number;
}

export interface LeverResult {
  /** Whole months to the target under this lever alone; null when not reached in 100 years. */
  months: number | null;
  /** Months sooner than the base plan (negative when later); null when either side never arrives. */
  soonerBy: number | null;
}

export interface FreedomPlan {
  freedomNumber: number;
  /** income − spend; may be zero or negative. */
  monthlySaving: number;
  /** Whole months at the current rate; null when not reached in 100 years. */
  months: number | null;
  /** The first day of the month in which the target is crossed; null when months is null. */
  freedomDate: Date | null;
  levers: { saveMore: LeverResult; earnMore: LeverResult; spendLess: LeverResult };
}

const MAX_MONTHS = 1200; // 100 years: beyond this the honest answer is "not on these numbers".

const clean = (v: number): number => (Number.isFinite(v) ? Math.max(0, v) : 0);

/** The real (after-inflation) annual rate: (1 + nominal) / (1 + inflation) − 1. */
export function realAnnualRate(returnPct: number, inflationPct: number): number {
  const n = clean(returnPct) / 100, i = clean(inflationPct) / 100;
  return (1 + n) / (1 + i) - 1;
}

/** The monthly rate equivalent to an annual rate, compounding monthly. */
export function monthlyRate(annualRate: number): number {
  return Math.pow(1 + annualRate, 1 / 12) - 1;
}

/** The freedom number: a multiple of one year of spending. */
export function freedomNumber(monthlySpend: number, multiple: number): number {
  return clean(monthlySpend) * 12 * clean(multiple);
}

/**
 * The pile after `months` months: today's savings grown monthly, plus a fixed monthly
 * saving added at each month's end, grown from the month after it lands.
 */
export function futureValue(current: number, monthly: number, mRate: number, months: number): number {
  const p = clean(current);
  if (months <= 0) return p;
  if (mRate === 0) return p + monthly * months;
  const g = Math.pow(1 + mRate, months);
  return p * g + monthly * ((g - 1) / mRate);
}

/**
 * The first whole month in which the pile reaches `target`, walking month by month.
 * Returns 0 when the target is already held, null when it is not reached within 100 years.
 * The walk (not a closed form) is deliberate: it stays truthful for negative savings and
 * negative real rates, where the pile can fall as well as rise.
 */
export function monthsToTarget(current: number, monthly: number, mRate: number, target: number): number | null {
  let balance = clean(current);
  if (balance >= target) return 0;
  for (let m = 1; m <= MAX_MONTHS; m++) {
    balance = balance * (1 + mRate) + monthly;
    if (balance >= target) return m;
  }
  return null;
}

/**
 * The monthly saving that reaches `target` in exactly `months` months (used for the
 * optional target-age line). Inverts futureValue analytically; null when months ≤ 0.
 */
export function requiredMonthly(current: number, mRate: number, target: number, months: number): number | null {
  if (months <= 0) return null;
  const p = clean(current);
  if (mRate === 0) return (target - p) / months;
  const g = Math.pow(1 + mRate, months);
  return ((target - p * g) * mRate) / (g - 1);
}

/** The first day of the month `months` after `from`'s month. */
export function dateAfterMonths(from: Date, months: number): Date {
  return new Date(from.getFullYear(), from.getMonth() + months, 1);
}

const lever = (base: number | null, months: number | null): LeverResult => ({
  months,
  soonerBy: base === null || months === null ? null : base - months,
});

/**
 * The whole plan from one set of inputs, plus the three levers — each lever applied alone:
 * save more (the extra goes into the monthly saving), earn more (income up, spending held,
 * so the whole rise is saved), spend less (the saving rises AND the freedom number falls,
 * because the target is a multiple of spending — the double effect is the honest one).
 * Lever amounts below zero are treated as zero.
 */
export function freedomPlan(
  inputs: FreedomInputs,
  levers: { saveMore: number; earnMore: number; spendLess: number },
  from: Date = new Date(),
): FreedomPlan {
  const income = clean(inputs.income), spend = clean(inputs.spend), current = clean(inputs.current);
  const multiple = clean(inputs.multiple) || 25;
  const mRate = monthlyRate(realAnnualRate(inputs.returnPct, inputs.inflationPct));
  const target = freedomNumber(spend, multiple);
  const monthlySaving = income - spend;
  const months = monthsToTarget(current, monthlySaving, mRate, target);
  const run = (monthly: number, tgt: number) => monthsToTarget(current, monthly, mRate, tgt);
  return {
    freedomNumber: target,
    monthlySaving,
    months,
    freedomDate: months === null ? null : dateAfterMonths(from, months),
    levers: {
      saveMore: lever(months, run(monthlySaving + clean(levers.saveMore), target)),
      earnMore: lever(months, run(monthlySaving + clean(levers.earnMore), target)),
      spendLess: lever(months, run(monthlySaving + clean(levers.spendLess), freedomNumber(spend - clean(levers.spendLess), multiple))),
    },
  };
}
