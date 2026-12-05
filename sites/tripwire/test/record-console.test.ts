import test from 'node:test';
import assert from 'node:assert/strict';
import { pnlCalendar, closeExtremes, type ConsoleClose } from '../src/lib/record-console.ts';

/* The Record's Console layer figures: the P&L calendar groups the published closes by exit day and
   sums them — the months must add up to the same total the closes add up to — and a day with no
   closes is an absence (null), never a flat zero. The extremes are selections of the same closes. */
const close = (sym: string, engineName: string, r: number, exitDay: string): ConsoleClose => ({ sym, engineName, r, exitDay });
const closes: ConsoleClose[] = [
  close('AAA', 'Momentum', 1.5, '2026-11-30'),
  close('BBB', 'Momentum', -0.5, '2026-11-30'),
  close('CCC', 'Short-Term', 2.25, '2026-12-01'),
  close('DDD', 'Quality at a fair price', -1.05, '2026-12-03'),
];
const span = { first: '2026-11-27', last: '2026-12-03' };

test('the calendar groups closes by exit day and sums each day in R', () => {
  const months = pnlCalendar(closes, span);
  const days = months.flatMap((m) => m.weeks.flat()).filter(Boolean);
  const nov30 = days.find((c) => c!.date === '2026-11-30')!;
  assert.equal(nov30.r, 1); // +1.50 and −0.50 on the same day
  assert.equal(nov30.closes.length, 2);
  assert.equal(nov30.closes[0].sym, 'AAA'); // same engine: symbol order
  const dec1 = days.find((c) => c!.date === '2026-12-01')!;
  assert.equal(dec1.r, 2.25);
});

test('the months add up to the closes: totals and counts reconcile', () => {
  const months = pnlCalendar(closes, span);
  const total = months.reduce((a, m) => a + m.totalR, 0);
  const count = months.reduce((a, m) => a + m.closes, 0);
  assert.equal(Math.round(total * 100) / 100, 2.2); // 1.5 − 0.5 + 2.25 − 1.05
  assert.equal(count, closes.length);
  assert.deepEqual(months.map((m) => m.label), ['November 2026', 'December 2026']);
  assert.equal(months[0].totalR, 1);
  assert.equal(months[1].totalR, 1.2);
});

test('the grid is Monday-first weeks of seven, padded outside the month', () => {
  const months = pnlCalendar(closes, span);
  const dec = months[1];
  for (const week of dec.weeks) assert.equal(week.length, 7);
  // 1 Dec 2026 is a Tuesday: one pad cell, then day 1.
  assert.equal(dec.weeks[0][0], null);
  assert.equal(dec.weeks[0][1]!.day, 1);
  const cells = dec.weeks.flat().filter(Boolean);
  assert.equal(cells.length, 31);
});

test('a day with no closes is an absence, never a flat zero; days outside the span are flagged', () => {
  const months = pnlCalendar(closes, span);
  const days = months.flatMap((m) => m.weeks.flat()).filter(Boolean);
  const dec2 = days.find((c) => c!.date === '2026-12-02')!;
  assert.equal(dec2.r, null);
  assert.deepEqual(dec2.closes, []);
  assert.equal(dec2.inSpan, true);
  const nov27 = days.find((c) => c!.date === '2026-11-27')!;
  assert.equal(nov27.inSpan, true); // the span's first day
  const nov26 = days.find((c) => c!.date === '2026-11-26')!;
  assert.equal(nov26.inSpan, false); // before the ledger's first day
  const dec4 = days.find((c) => c!.date === '2026-12-04')!;
  assert.equal(dec4.inSpan, false); // after the ledger's last day
});

test('no closes, no calendar', () => {
  assert.deepEqual(pnlCalendar([], span), []);
});

test('extremes pick the largest and smallest closes, ties to the earliest exit', () => {
  const ex = closeExtremes(closes)!;
  assert.equal(ex.best.sym, 'CCC');
  assert.equal(ex.worst.sym, 'DDD');
  const tied = closeExtremes([
    { sym: 'ZZZ', r: 1, exitDay: '2026-12-02' },
    { sym: 'AAA', r: 1, exitDay: '2026-12-01' },
    { sym: 'MMM', r: -1, exitDay: '2026-12-03' },
  ])!;
  assert.equal(tied.best.sym, 'AAA'); // same R, earlier exit day
  assert.equal(closeExtremes([]), null);
  const one = closeExtremes([{ sym: 'ONE', r: 0.5, exitDay: '2026-12-01' }])!;
  assert.equal(one.best.sym, 'ONE');
  assert.equal(one.worst.sym, 'ONE');
});
