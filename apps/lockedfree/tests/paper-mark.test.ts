import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, openMark, type Fill } from '../src/lib/accounting.ts';
import { delayedOpenMark, ledgerOpenMark } from '../src/lib/paper-mark.ts';

const buy: Fill = { date: '2026-11-26', side: 'buy', qty: 100, price: 100, charges: [{ kind: 'brokerage', amount: 100 }] };
const partial: Fill = { date: '2026-11-27', side: 'sell', qty: 40, price: 112, charges: [{ kind: 'brokerage', amount: 8 }] };
const row = { fills: [buy, partial], mark: 104, markDay: '2026-11-30', stop: 90 };
const q = (time: string, px = 110) => ({ px, t: Date.parse(time + '+05:30') / 1000 });
const delayed = q('2026-12-01T10:30:00');

test('dated ledger and delayed marks use exact recorded fees and mark only remaining shares', () => {
  assert.deepEqual(ledgerOpenMark(row), { gross: 240, grossPct: 4, net: 180, qty: 60, avgEntry: 100 });
  assert.deepEqual(delayedOpenMark(row, delayed, '2026-12-01'), { gross: 600, grossPct: 10, net: 540, qty: 60, avgEntry: 100 });
  const original = evaluate(row.fills, 90, 110);
  assert.equal(original.realised, 432);
  assert.equal(original.total, 972);
  assert.notEqual(original.total, delayedOpenMark(row, delayed)?.net, 'already booked part is kept out of the open widget');
});
test('gross percentages respect average-cost remaining shares and do not multiply a prematurely rounded price', () => {
  const fills: Fill[] = [
    { date: buy.date, side: 'buy', qty: 300, price: 105.75 },
    { date: partial.date, side: 'buy', qty: 200, price: 110.01 },
    { date: partial.date, side: 'sell', qty: 120, price: 108 },
  ];
  const marked = openMark(fills, 95, 126);
  assert.equal(marked?.gross, 7047.48);
  assert.equal(marked?.net, 7047.48);
  assert.equal(marked?.qty, 380);
  assert.equal(marked?.avgEntry, 107.45);
});
test('dated ledger survives absent, same-day, old, wrong-session and split-like quotes without becoming zero', () => {
  assert.equal(delayedOpenMark(row, q('2026-12-01T10:30:00', 150)), null);
  assert.equal(delayedOpenMark(row, q('2026-12-01T10:30:00', 130))?.qty, 60, '25% ceiling is inclusive');
  assert.equal(delayedOpenMark(row, q('2026-11-30T15:30:00')), null);
  assert.equal(delayedOpenMark(row, q('2026-11-28T10:30:00')), null);
  assert.equal(delayedOpenMark(row, delayed, '2026-12-02'), null);
  assert.equal(delayedOpenMark({ ...row, fills: [buy, {...partial,date:'2026-12-01'}] }, delayed), null);
  assert.equal(delayedOpenMark(row, {px:0,t:0}), null);
  assert.equal(ledgerOpenMark(row)?.net, 180);
});
test('undated old marks, corrupt/empty input and already-closed shares are not repriced', () => {
  const undated = { ...row, markDay: null };
  assert.equal(ledgerOpenMark(undated), null);
  assert.equal(delayedOpenMark(undated, delayed), null);
  assert.equal(delayedOpenMark({ ...row, fills: [] }, delayed), null);
  assert.equal(delayedOpenMark({ ...row, fills: [buy, { ...partial, qty: 101 }] }, delayed), null);
  assert.equal(delayedOpenMark({ ...row, fills: [buy, { ...partial, qty: 100 }] }, delayed), null);
});
