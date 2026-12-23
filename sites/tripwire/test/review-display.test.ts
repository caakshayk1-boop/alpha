import assert from 'node:assert/strict';
import test from 'node:test';
import { timestampIst } from '../src/lib/fmt.ts';
import { markedPriceChange, openLedgerBasis } from '../src/lib/book-provenance.ts';
import { bookSelectionLabel, coverageText, eligibleLabel, entryGapRule, nightCoverage, openResultCounts, unrecordedSessions } from '../src/lib/review-display.ts';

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
  assert.equal(eligibleLabel(undefined, '2026-12-01', screen), 'Not recorded');
});
test('human timestamp and exact paper entry boundary', () => {
  assert.equal(timestampIst('2026-12-02T04:59:28.795Z'), '2 Dec 2026, 10:29 IST');
  assert.equal(timestampIst('2026-12-02T20:00:00Z'), '3 Dec 2026, 01:30 IST');
  assert.equal(timestampIst('2026-12-02'), null);
  assert.match(entryGapRule, /Exactly \+2% is allowed/);
});

test('gate counts deduplicate, exclude conflicts and never borrow a later day', () => {
  const h = [
    { d: '2026-11-27', on: false }, { d: '2026-11-27', on: false }, { d: '2026-11-30', on: true },
    { d: '2026-11-30', on: false }, { d: '2026-12-01', on: true }, { d: '2026-12-02', on: true },
  ];
  assert.deepEqual(nightCoverage(['2026-12-01', '2026-12-01', '2026-11-31'], h, '2026-12-01'), {
    recorded: 1, first: '2026-12-01', latest: '2026-12-01', gateDays: 2, gateOn: 1,
    gateFirst: '2026-11-27', gateLatest: '2026-12-01',
  });
  assert.equal(nightCoverage([]).gateDays, 0);
});
test('session gaps skip known holidays and weekends; unknown years are not guessed', () => {
  assert.deepEqual(unrecordedSessions(['2026-11-23', '2026-11-26', '2026-11-26']), ['2026-11-25']);
  assert.deepEqual(unrecordedSessions(['2026-11-27', '2026-11-30']), []);
  assert.equal(unrecordedSessions(['2026-02-31', '2026-12-01']), null);
  assert.deepEqual(unrecordedSessions(['2026-12-31', '2027-01-04']), ['2027-01-01']);
  assert.equal(unrecordedSessions(['2027-12-31', '2028-01-04']), null);
});
test('unselected observations cannot be called open, and minimum is inclusive', () => {
  assert.equal(bookSelectionLabel(undefined, false), 'Not selected');
  assert.equal(bookSelectionLabel('open', true), 'Voided');
  assert.equal(bookSelectionLabel('awaiting', false), 'Awaiting entry');
  assert.match(coverageText(29, 30), /withheld/);
  assert.doesNotMatch(coverageText(30, 30), /withheld/);
});
test('dated ledger basis separates known price from measurable net P&L', () => {
  const prev = { entryDay: '2026-11-30', markDay: '2026-12-01', mark: 100 };
  assert.deepEqual(openLedgerBasis(prev), { day: '2026-12-01', price: 100, netReady: true });
  assert.deepEqual(openLedgerBasis({ ...prev, t1Hit: true }), { day: '2026-12-01', price: 100, netReady: false });
  assert.equal(openLedgerBasis({ ...prev, t1Hit: true, t1Px: 102 }).netReady, true);
  for (const o of [{ ...prev, markDay: '2026-11-31' }, { ...prev, entryDay: '2026-12-02' }, { ...prev, mark: 0 }])
    assert.deepEqual(openLedgerBasis(o), { day: null, price: null, netReady: false });
});
