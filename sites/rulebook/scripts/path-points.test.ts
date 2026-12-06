// The ForecastSlider's path (src/lib/path-points.ts): the slider explores the plan's own
// path, so every point must be freedom.ts's futureValue at that month — pinned here against
// the module itself, and the crossing month must be the solver's own freedom month.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planPath } from '../src/lib/path-points.ts';
import { futureValue, monthlyRate, realAnnualRate, freedomPlan, type FreedomInputs } from '../src/lib/freedom.ts';

const inputs: FreedomInputs = { income: 150000, spend: 80000, current: 1000000, returnPct: 12, inflationPct: 6, multiple: 25 };
const from = new Date(2026, 11, 6);
const mRate = monthlyRate(realAnnualRate(inputs.returnPct, inputs.inflationPct));

test('every point of the path is futureValue at that month — the slider reads, never recomputes', () => {
  const path = planPath(inputs, from, 240);
  assert.equal(path.length, 241);
  assert.equal(path[0].value, 1000000, 'month zero is today: what is already saved');
  for (const m of [1, 12, 100, 193, 240]) {
    assert.equal(path[m].value, futureValue(inputs.current, inputs.income - inputs.spend, mRate, m), `month ${m}`);
    assert.equal(path[m].month, m);
  }
});

test('the first point at or past the freedom number is the solver’s own freedom month', () => {
  const plan = freedomPlan(inputs, { saveMore: 0, earnMore: 0, spendLess: 0 }, from);
  const path = planPath(inputs, from, 400);
  const cross = path.findIndex((p) => p.value >= plan.freedomNumber);
  assert.equal(cross, plan.months);
  assert.ok(path[cross - 1].value < plan.freedomNumber);
});

test('a falling path falls: spending past the income walks the pile down, honestly', () => {
  const down: FreedomInputs = { income: 50000, spend: 80000, current: 100000, returnPct: 0, inflationPct: 0, multiple: 25 };
  const path = planPath(down, from, 4);
  assert.deepEqual(path.map((p) => p.value), [100000, 70000, 40000, 10000, -20000]);
});
