import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveContext, sectorMedians } from '../src/lib/move-context.ts';

const hc = { name: 'Healthcare', median: -1.2, n: 80 };
test('a move is sized against the stock’s own daily range', () => {
  assert.deepEqual(moveContext(-4.7, 2.22, null, true), ['2.1× its usual daily range']);
  assert.deepEqual(moveContext(0.4, 2.22, null, true), ['a quiet day for this stock']);
  assert.deepEqual(moveContext(1.8, 2.22, null, true), ['a usual-sized move for this stock']);
});
test('the sector is compared only at the close, never against a live quote', () => {
  assert.deepEqual(moveContext(-4.7, 2.22, hc, false), ['2.1× its usual daily range', "Healthcare median −1.2%, so mostly the stock's own move"]);
  assert.deepEqual(moveContext(-1.5, 2.22, hc, false), ['a usual-sized move for this stock', 'in line with Healthcare (median −1.2%)']);
  assert.deepEqual(moveContext(-4.7, 2.22, hc, true), ['2.1× its usual daily range']);
});
test('missing inputs stay missing', () => {
  assert.deepEqual(moveContext(null, 2.2, hc, false), []);
  assert.deepEqual(moveContext(3, null, null, false), []);
  assert.deepEqual(moveContext(3, 0, { ...hc, n: 3 }, false), []);
});
test('sector medians need five priced names', () => {
  const rows = [1, 2, 3, 4, 5].map((r1d) => ({ sector: 'A', r1d })).concat([{ sector: 'B', r1d: 1 }, { sector: 'A', r1d: null as unknown as number }]);
  const m = sectorMedians(rows);
  assert.equal(m.get('A')?.median, 3); assert.equal(m.get('A')?.n, 5); assert.equal(m.has('B'), false);
});
