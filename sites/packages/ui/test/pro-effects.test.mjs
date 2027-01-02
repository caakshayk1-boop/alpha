import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawLength, marketClass } from '../src/pro/effects.mjs';

test('only chart-length, thin lines are drawn in', () => {
  assert.equal(drawLength(20, 2), 0);
  assert.equal(drawLength(Number.NaN, 2), 0);
  assert.equal(drawLength(300.2, 2), 301);
  assert.equal(drawLength(300, 10), 0);
});

test('the market glow follows the NSE session, holidays and weekends closed', () => {
  assert.equal(marketClass(new Date('2027-01-04T05:00:00Z')), 'open'); // Mon 10:30 IST
  assert.equal(marketClass(new Date('2027-01-04T11:00:00Z')), 'closed'); // Mon 16:30 IST, after the close
  assert.equal(marketClass(new Date('2027-01-02T05:00:00Z')), 'closed'); // Saturday
});
