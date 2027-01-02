import test from 'node:test';
import assert from 'node:assert/strict';
import { average, bounds, dateMarks, dayWords, path, runs, ticks } from '../src/app-kit/term-math.ts';
test('axis steps are round, inside the range, and never more than a phone can hold', () => {
  for (const [lo, hi] of [[22000, 26500], [-1.7, 3.1], [-0.004, 0.003], [99.9, 100.1], [0, 1]]) {
    const t = ticks(lo, hi); assert.ok(t.length >= 2 && t.length <= 6, `${lo} ${hi}: ${t}`); assert.ok(t.every((v) => v >= lo - 1e-9 && v <= hi + 1e-9));
  }
  assert.deepEqual(ticks(-1.7, 3.1), [-1, 0, 1, 2, 3]); assert.deepEqual(ticks(22000, 26500), [22000, 23000, 24000, 25000, 26000]);
  assert.ok(ticks(-1, 1).some((v) => Object.is(v, 0)));
});
test('a missing value breaks the line and is never joined across', () => {
  assert.equal(path([1, null, 3, 4], 0, 4), 'M0.000,75.000M66.667,25.000L100.000,0.000');
  assert.deepEqual(average([1, 2, 3, null, 5, 6], 2), [null, 1.5, 2.5, null, null, 5.5]);
  assert.deepEqual(bounds([[null, null]]), [0, 1]); const [lo, hi] = bounds([[5, 5]]); assert.ok(lo < 5 && hi > 5);
});
test('dates under the plot name the month, and January names the year', () => {
  const days = Array.from({ length: 250 }, (_, i) => new Date(Date.UTC(2026, 0, 1) + i * 1.46 * 864e5).toISOString().slice(0, 10)), m = dateMarks(days);
  assert.ok(m.length >= 2 && m.length <= 4); assert.ok(m.every((x) => x.i > 250 * 0.05 && x.i < 250 * 0.95));
  assert.equal(dateMarks([...days.slice(-40), '2027-01-01']).length, 4); assert.equal(dayWords('2027-01-01', true), '1 Jan 27'); assert.deepEqual(dateMarks(['2027-01-01']), []);
});
test('states fold into runs that cover every day once', () => {
  assert.deepEqual(runs(['a', 'a', null, 'b']), [{ key: 'a', from: 0, to: 2 }, { key: null, from: 2, to: 3 }, { key: 'b', from: 3, to: 4 }]);
});
