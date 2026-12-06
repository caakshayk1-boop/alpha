// The Freedom Planner prototype's maths (src/lib/freedom.ts). Anchors are independent of the
// implementation: the textbook future value of a monthly series, a lump sum grown at 1% a
// month, and round trips (solve, then grow the answer and land on the target).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realAnnualRate, monthlyRate, freedomNumber, futureValue, monthsToTarget, requiredMonthly, dateAfterMonths, freedomPlan } from '../src/lib/freedom.ts';
import { compareScenarios, readScenarioB, withScenarioB } from '../src/lib/scenario.ts';
import { planPath } from '../src/lib/path-points.ts';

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

test('the scenario comparison is freedomPlan twice, unchanged — A is the plan itself', () => {
  // The fixture comparison: with no levers pulled, each side of the comparison must be
  // byte-for-byte the plan freedomPlan already returns for those inputs, so Scenario A on
  // the plan page can never drift from the result the page has always shown.
  const a = { income: 150000, spend: 80000, current: 1000000, returnPct: 12, inflationPct: 6, multiple: 25 };
  const b = { income: 150000, spend: 70000, current: 1000000, returnPct: 10, inflationPct: 6, multiple: 25 };
  const from = new Date(2026, 11, 6);
  const cmp = compareScenarios(a, b, from);
  assert.deepEqual(cmp.a, freedomPlan(a, { saveMore: 0, earnMore: 0, spendLess: 0 }, from));
  assert.deepEqual(cmp.b, freedomPlan(b, { saveMore: 0, earnMore: 0, spendLess: 0 }, from));
  assert.equal(cmp.a.freedomNumber, 24000000);
  assert.equal(cmp.a.months, 193);
});

test('the comparison reads both piles at the later freedom month, with futureValue itself', () => {
  const a = { income: 150000, spend: 80000, current: 1000000, returnPct: 12, inflationPct: 6, multiple: 25 };
  const b = { income: 150000, spend: 70000, current: 1000000, returnPct: 12, inflationPct: 6, multiple: 25 };
  const from = new Date(2026, 11, 6);
  const cmp = compareScenarios(a, b, from);
  assert.equal(cmp.horizonMonths, Math.max(cmp.a.months!, cmp.b.months!));
  // Each corpus is the last point of that plan's own slider path at the shared horizon.
  assert.equal(cmp.aCorpus, planPath(a, from, cmp.horizonMonths).at(-1)!.value);
  assert.equal(cmp.bCorpus, planPath(b, from, cmp.horizonMonths).at(-1)!.value);
  assert.equal(cmp.corpusDiff, cmp.bCorpus - cmp.aCorpus);
  assert.equal(cmp.monthsDiff, cmp.b.months! - cmp.a.months!);
  assert.equal(cmp.monthlyDiff, cmp.b.monthlySaving - cmp.a.monthlySaving);
  // B spends less: it saves more each month AND its freedom number is smaller, so it
  // arrives sooner — the comparison must say sooner, not just different.
  assert.ok(cmp.monthsDiff! < 0);
  assert.ok(cmp.monthlyDiff > 0);
});

test('a side that never arrives sets the 600-month horizon and a null month difference', () => {
  const a = { income: 150000, spend: 80000, current: 1000000, returnPct: 12, inflationPct: 6, multiple: 25 };
  const stuck = { income: 50000, spend: 50000, current: 0, returnPct: 6, inflationPct: 6, multiple: 25 };
  const from = new Date(2026, 11, 6);
  const cmp = compareScenarios(a, stuck, from);
  assert.equal(cmp.b.months, null);
  assert.equal(cmp.horizonMonths, 600);
  assert.equal(cmp.monthsDiff, null);
  assert.equal(cmp.bCorpus, 0, 'nothing saved and nothing growing stays nothing, even at 600 months');
  assert.ok(cmp.aCorpus > cmp.a.freedomNumber, 'A keeps growing past its own freedom month to the shared horizon');
});

test('scenario B storage: an object saved before B existed loads as no B — the migration default', () => {
  const before = JSON.stringify({ counts: { save: 2, nudge: 1, notforme: 0 }, mine: 'save' });
  assert.equal(readScenarioB(before), null, 'no scenarioB field, no Scenario B');
  assert.equal(readScenarioB(null), null);
  assert.equal(readScenarioB('{}'), null);
});

test('scenario B storage: B joins the one stored object without touching the tally, and leaves the same way', () => {
  const before = JSON.stringify({ counts: { save: 2, nudge: 1, notforme: 0 }, mine: 'save' });
  const b = { income: 150000, spend: 70000, current: 1000000, returnPct: 10, inflationPct: 6, multiple: 30 };
  const mergedRaw = withScenarioB(before, b);
  const merged = JSON.parse(mergedRaw) as Record<string, unknown>;
  assert.deepEqual(merged.counts, { save: 2, nudge: 1, notforme: 0 }, 'the tally survives gaining a Scenario B');
  assert.equal(merged.mine, 'save');
  assert.deepEqual(readScenarioB(mergedRaw), b, 'the B that was written is the B that is read back');
  const removed = JSON.parse(withScenarioB(mergedRaw, null)) as Record<string, unknown>;
  assert.equal('scenarioB' in removed, false);
  assert.deepEqual(removed.counts, { save: 2, nudge: 1, notforme: 0 }, 'the tally survives losing the Scenario B too');
  assert.equal(removed.mine, 'save');
});

test('scenario B storage: corrupt and half-shaped values read as no B, never as a changed plan', () => {
  assert.equal(readScenarioB('not json'), null);
  assert.equal(readScenarioB('[1,2]'), null);
  assert.equal(readScenarioB(JSON.stringify({ scenarioB: { income: 1 } })), null, 'a half-shaped B is no B');
  assert.equal(readScenarioB(JSON.stringify({ scenarioB: { income: 1, spend: 2, current: 3, returnPct: 4, inflationPct: 5, multiple: 0 } })), null, 'a zero multiple would silently become 25 in freedom.ts — refused here');
  assert.equal(readScenarioB(JSON.stringify({ scenarioB: { income: -1, spend: 2, current: 3, returnPct: 4, inflationPct: 5, multiple: 25 } })), null, 'a negative figure is not a stored plan');
  const b = { income: 1, spend: 2, current: 3, returnPct: 4, inflationPct: 5, multiple: 25 };
  assert.deepEqual(readScenarioB(withScenarioB('not json', b)), b, 'a corrupt store starts again, it does not stay broken');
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
