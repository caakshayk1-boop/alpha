// The Freedom Planner prototype's maths (src/lib/freedom.ts). Anchors are independent of the
// implementation: the textbook future value of a monthly series, a lump sum grown at 1% a
// month, and round trips (solve, then grow the answer and land on the target).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realAnnualRate, monthlyRate, freedomNumber, futureValue, monthsToTarget, requiredMonthly, dateAfterMonths, freedomPlan } from '../src/lib/freedom.ts';

const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

test('real return combines return and inflation, it does not subtract them', () => {
  // (1.12 / 1.06) − 1 = 5.6604…%, not 6%.
  assert.ok(near(realAnnualRate(12, 6), 0.0566038, 0.0000001));
  assert.equal(realAnnualRate(6, 6), 0);
  assert.ok(realAnnualRate(5, 6) < 0, 'a return below inflation is a negative real return');
});

test('monthly rate compounds back to the annual rate', () => {
  const annual = realAnnualRate(12, 6);
  assert.ok(near(Math.pow(1 + monthlyRate(annual), 12) - 1, annual, 1e-12));
  assert.equal(monthlyRate(0), 0);
});

test('freedom number is the multiple of one year of spending', () => {
  assert.equal(freedomNumber(80000, 25), 24000000);
  assert.equal(freedomNumber(80000, 30), 28800000);
  assert.equal(freedomNumber(0, 25), 0);
});

test('future value of a monthly series matches the textbook figure', () => {
  // ₹10,000 at each month's end, 1% a month, 12 months → ₹1,26,825.03.
  assert.ok(near(futureValue(0, 10000, 0.01, 12), 126825.03, 0.01));
  // ₹1,00,000 invested today, no additions → ₹1,12,682.50.
  assert.ok(near(futureValue(100000, 0, 0.01, 12), 112682.50, 0.01));
  // Both together.
  assert.ok(near(futureValue(100000, 10000, 0.01, 12), 239507.53, 0.01));
});

test('future value at a zero rate is simple addition, and month zero is today', () => {
  assert.equal(futureValue(50000, 5000, 0, 10), 100000);
  assert.equal(futureValue(50000, 5000, 0.01, 0), 50000);
});

test('the solver reports the first whole month the target is crossed', () => {
  const i = monthlyRate(realAnnualRate(12, 6));
  const n = monthsToTarget(1000000, 50000, i, 24000000);
  assert.equal(n, 235);
  assert.ok(futureValue(1000000, 50000, i, n!) >= 24000000);
  assert.ok(futureValue(1000000, 50000, i, n! - 1) < 24000000);
});

test('the solver is honest about already-there and never', () => {
  assert.equal(monthsToTarget(24000000, 0, 0.004, 24000000), 0, 'already at the target is month zero');
  assert.equal(monthsToTarget(100, 0, 0, 1000), null, 'no saving and no growth never arrives');
  assert.equal(monthsToTarget(100, -50, 0, 1000), null, 'spending the pile down never arrives');
  assert.equal(monthsToTarget(0, 0, 0.01, 1000), null, 'growth on nothing is nothing');
});

test('growth alone can carry an invested pile with no monthly saving', () => {
  const i = monthlyRate(realAnnualRate(12, 6));
  const n = monthsToTarget(1000000, 0, i, 2000000);
  assert.ok(n !== null && n > 0);
  assert.ok(futureValue(1000000, 0, i, n!) >= 2000000);
});

test('required monthly saving inverts the future value exactly', () => {
  const i = monthlyRate(realAnnualRate(12, 6));
  const s = requiredMonthly(1000000, i, 24000000, 240)!;
  assert.ok(near(futureValue(1000000, s, i, 240), 24000000, 0.01));
  assert.equal(requiredMonthly(0, 0, 120000, 12), 10000, 'at a zero rate it is the target over the months');
  assert.equal(requiredMonthly(0, 0.01, 1000, 0), null, 'no months, no answer');
});

test('the freedom date is the first of the crossing month', () => {
  const d = dateAfterMonths(new Date(2026, 11, 6), 193);
  assert.equal(d.getFullYear(), 2043);
  assert.equal(d.getMonth(), 0);
  assert.equal(d.getDate(), 1);
});

test('the plan assembles number, months and date from one set of inputs', () => {
  const plan = freedomPlan(
    { income: 150000, spend: 80000, current: 1000000, returnPct: 12, inflationPct: 6, multiple: 25 },
    { saveMore: 5000, earnMore: 10000, spendLess: 5000 },
    new Date(2026, 11, 6),
  );
  assert.equal(plan.freedomNumber, 24000000);
  assert.equal(plan.monthlySaving, 70000);
  assert.equal(plan.months, 193);
  assert.equal(plan.freedomDate?.getFullYear(), 2043);
});

test('each lever alone brings the date closer, and cutting spend moves the target too', () => {
  const inputs = { income: 150000, spend: 80000, current: 1000000, returnPct: 12, inflationPct: 6, multiple: 25 };
  const plan = freedomPlan(inputs, { saveMore: 5000, earnMore: 10000, spendLess: 5000 }, new Date(2026, 11, 6));
  for (const l of [plan.levers.saveMore, plan.levers.earnMore, plan.levers.spendLess]) {
    assert.ok(l.months !== null && l.months < plan.months!, 'a lever improves on the base plan');
    assert.equal(l.soonerBy, plan.months! - l.months);
  }
  // ₹5,000 less spending beats ₹5,000 more saving: the target falls by 25 × 12 × ₹5,000 as well.
  assert.ok(plan.levers.spendLess.months! < plan.levers.saveMore.months!);
  // A bigger multiple is a bigger target and a later date.
  const plan30 = freedomPlan({ ...inputs, multiple: 30 }, { saveMore: 0, earnMore: 0, spendLess: 0 }, new Date(2026, 11, 6));
  assert.equal(plan30.freedomNumber, 28800000);
  assert.ok(plan30.months! > plan.months!);
});

test('a plan that never arrives says so, levers included', () => {
  const plan = freedomPlan(
    { income: 50000, spend: 50000, current: 0, returnPct: 6, inflationPct: 6, multiple: 25 },
    { saveMore: 0, earnMore: 0, spendLess: 0 },
    new Date(2026, 11, 6),
  );
  assert.equal(plan.months, null);
  assert.equal(plan.freedomDate, null);
  assert.equal(plan.levers.saveMore.months, null);
});
