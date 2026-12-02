import assert from 'node:assert/strict';
import test from 'node:test';
import { timestampIst } from '../src/lib/fmt.ts';
import { markedPriceChange } from '../src/lib/book-provenance.ts';
import { eligibleLabel, entryGapRule, openResultCounts } from '../src/lib/review-display.ts';

test('final price and modelled net can differ after a booked partial', () => {
  assert.equal(markedPriceChange(2047.04, 2047.04), 0);
  assert.equal(markedPriceChange(1647.45, 1647.45), 0);
  assert.equal(markedPriceChange(0, 2047.04), null);
});
test('flat stored net is distinct from missing; all counts reconcile', () => {
  assert.deepEqual(openResultCounts([0.42, 0, -0, -0.1, undefined, NaN, null]), { ahead: 1, behind: 1, flat: 2, unknown: 3 });
});
test('eligible uses only a same-session valid screen denominator', () => {
  const screen = { asOf: '2026-12-01', total: 992 };
  assert.equal(eligibleLabel(454, '2026-12-01', screen), '454 of 992');
  assert.equal(eligibleLabel(459, '2026-11-30', screen), '459');
  assert.equal(eligibleLabel(993, '2026-12-01', screen), '993');
  assert.equal(eligibleLabel(undefined, '2026-12-01', screen), '—');
});
test('human timestamp and exact paper entry boundary', () => {
  assert.equal(timestampIst('2026-12-02T04:59:28.795Z'), '2 Dec 2026, 10:29 IST');
  assert.equal(timestampIst('2026-12-02T20:00:00Z'), '3 Dec 2026, 01:30 IST');
  assert.equal(timestampIst('2026-12-02'), null);
  assert.match(entryGapRule, /Exactly \+2% is allowed/);
});
