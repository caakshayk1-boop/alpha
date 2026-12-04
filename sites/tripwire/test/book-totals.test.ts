import test from 'node:test';
import assert from 'node:assert/strict';
import { openBookTotals } from '../src/lib/book-totals.ts';

/* The open book's one total: a position's R counts only when its rupee value is on file (the Book's own gate),
   and the summed R is published only when it covers every open position — otherwise withheld, with coverage. */
const lc = (pickId: string, state = 'open', owner = 'engine') => ({ pickId, owner, state });
const rows = (m: Record<string, number | null>) => new Map(Object.entries(m).map(([k, v]) => [k, { value: v }]));
const rupees = { count: 3, measured: 3, value: 1234.5 };

test('a complete book publishes its summed R and keeps the rupee summary alongside', () => {
  const t = openBookTotals({
    outcomes: { a: { r: 1.5 }, b: { r: -0.5 }, c: { r: 2 } },
    lifecycles: [lc('a'), lc('b'), lc('c'), lc('z', 'closed'), lc('d', 'open', 'desk')],
    openRows: rows({ a: 100, b: -20, c: 50 }),
    rupees,
  });
  assert.equal(t.positions, 3);
  assert.equal(t.measuredR, 3);
  assert.equal(t.netR, 3);
  assert.equal(t.rupees.value, 1234.5);
});

test('a position with no rupee value on file withholds the R total but keeps its coverage', () => {
  const t = openBookTotals({
    outcomes: { a: { r: 1.5 }, b: { r: -0.5 }, c: { r: 2 } },
    lifecycles: [lc('a'), lc('b'), lc('c')],
    openRows: rows({ a: 100, b: null, c: 50 }),
    rupees: { count: 3, measured: 2, value: null },
  });
  assert.equal(t.netR, null);
  assert.equal(t.measuredR, 2);
  assert.deepEqual(t.rValues, [1.5, null, 2]);
});

test('an empty book has no total to publish', () => {
  const t = openBookTotals({ outcomes: {}, lifecycles: [], openRows: new Map(), rupees: { count: 0, measured: 0, value: null } });
  assert.equal(t.netR, null);
  assert.equal(t.positions, 0);
});
