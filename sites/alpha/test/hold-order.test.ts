import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLD_MS, holdOrder, inOrder } from '../src/lib/hold-order.ts';
test('the order holds for 15 seconds, then follows the prices; a new sort does not wait', () => {
  const a = holdOrder(null, 'pct', () => ['A', 'B'], 1000);
  assert.equal(holdOrder(a, 'pct', () => ['B', 'A'], 1000 + HOLD_MS - 1), a);
  assert.deepEqual(holdOrder(a, 'pct', () => ['B', 'A'], 1000 + HOLD_MS).ids, ['B', 'A']);
  assert.deepEqual(holdOrder(a, 'comp', () => ['B', 'A'], 1001).ids, ['B', 'A']);
});
test('rows that are arrays stay whole, carry their newest figures, and a missing one is dropped', () => {
  const rows: [string, number][] = [['B', 2], ['A', 9]];
  assert.deepEqual(inOrder(rows, (r) => r[0], ['A', 'GONE', 'B']), [['A', 9], ['B', 2]]);
});
