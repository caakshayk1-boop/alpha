import assert from 'node:assert/strict';
import test from 'node:test';
import { sum, glanceTotal, splitBar, glanceRows, amount } from '../src/components/pnl-glance.mjs';

test('the total is open + booked to the paisa, and is withheld when a part is missing', () => {
  assert.equal(sum(246737.16, -136433.52), 110303.64);
  assert.equal(sum(0.1, 0.2), 0.3);
  assert.deepEqual(glanceTotal(46916.86, 89168.73), { open: 46916.86, booked: 89168.73, total: 136085.59 });
  assert.equal(glanceTotal(null, 5).total, null);
  assert.equal(glanceTotal(5, NaN).total, null);
  assert.equal(amount(null), 'Withheld');
  assert.equal(amount(-136433.52), '−₹1,36,433.52');
  assert.equal(amount(0), '₹0.00');
});

test('the split bar shares add to 100 and carry each part’s own sign', () => {
  const bar = splitBar(246737.16, -136433.52);
  assert.equal(bar.open + bar.booked, 100);
  assert.equal(bar.open, 64);
  assert.equal(bar.openTone, 'up');
  assert.equal(bar.bookedTone, 'down');
  assert.equal(splitBar(0, 0), null);
  assert.equal(splitBar(null, 3), null);
  assert.deepEqual(splitBar(0, -5), { open: 0, booked: 100, openTone: 'flat', bookedTone: 'down' });
});

test('engine rows total themselves and add a remainder row only when they miss the headline', () => {
  const rows = [
    { name: 'Momentum', open: { n: 14, value: 12814.58 }, booked: { n: 20, value: 96725.57 } },
    { name: 'Quality', open: { n: 9, value: 32578.7 }, booked: { n: 5, value: -10084.97 } },
    { name: 'Short-Term', open: { n: 5, value: 1523.58 }, booked: { n: 13, value: 2528.13 } },
  ];
  const exact = glanceRows(rows, { open: 46916.86, booked: 89168.73 });
  assert.equal(exact.length, 3);
  assert.equal(exact[0].total, 109540.15);
  assert.equal(exact[1].total, 22493.73);
  const off = glanceRows(rows, { open: 46916.86 + 10, booked: 89168.73 });
  assert.equal(off.length, 4);
  assert.equal(off[3].remainder, true);
  assert.equal(off[3].open.value, 10);
  assert.equal(off[3].booked.value, 0);
  assert.equal(off[3].total, 10);
  // A withheld headline or row never invents a remainder.
  assert.equal(glanceRows(rows, { open: null, booked: null }).length, 3);
  assert.equal(glanceRows([{ name: 'A', open: { n: 1, value: null }, booked: { n: 0, value: 0 } }], { open: 5, booked: 0 }).length, 1);
});
