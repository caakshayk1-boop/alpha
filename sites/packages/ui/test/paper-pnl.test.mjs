import assert from 'node:assert/strict';
import test from 'node:test';
import { pnlSummary, ledgerNote, livePnl, pnlCoverage, money, tone } from '../src/components/paper-pnl.mjs';
const stamp = (s) => Date.parse(s + '+05:30') / 1000;
const rowA = { sym: 'A', entryDay: '2026-11-24', markDay: '2026-11-30' };
const rowB = { sym: 'B', entryDay: '2026-11-25', markDay: '2026-12-01' };
const open = [rowA, rowB];
const a = { px: 103.10, t: stamp('2026-12-02T10:45:00') };
const b = { px: 109.00, t: stamp('2026-12-02T10:52:00') };
const state = { phase: 'continuous', session: '2026-12-02', quotes: new Map([['A', a], ['B', b]]) };
const mark = (row, q) => q.px - (row.sym === 'A' ? 100 : 110);

test('dated paper totals preserve flat zero, exclude missing results and expose coverage', () => {
  const zero = pnlSummary([{ value: 12.75, day: '2026-11-30' }, { value: -12.75, day: '2026-12-01' }]);
  assert.equal(zero.value, 0);
  assert.equal(zero.dates, '30 Nov 2026 to 1 Dec 2026');
  assert.equal(money(zero.value), '₹0.00');
  assert.equal(tone(zero.value), 'flat');
  const partial = pnlSummary([{ value: 3, day: '2026-12-01' }, { value: 10, day: null }, { value: NaN, day: '2026-12-01' }]);
  assert.equal(partial.measured, 1);
  assert.equal(partial.value, null);
  assert.match(ledgerNote(partial, 'open'), /1 of 3 with dated ledger marks · 1 Dec 2026 · Total withheld/);
  assert.equal(pnlSummary([]).value, null);
  assert.equal(ledgerNote(pnlSummary([]), 'closed'), 'No closed trades yet.');
});

test('live revaluation is dated, paise-accurate, and only shown with full same-session coverage', () => {
  const res = livePnl(state, open, mark);
  assert.equal(res.value, 2.10);
  assert.match(res.note, /2 of 2 open · Delayed quotes · 2 Dec 2026, 10:45–10:52 IST/);
  assert.equal(livePnl({ ...state, phase: 'auction' }, open, mark), null);
  assert.equal(livePnl({ ...state, phase: 'closed' }, open, mark), null);
  assert.equal(livePnl({ ...state, quotes: new Map([['A', a]]) }, open, mark), null);
  assert.equal(livePnl({ ...state, quotes: new Map([['A', a], ['B', { ...b, t: stamp('2026-12-01T15:30:00') }]]) }, open, mark), null);
  assert.equal(livePnl(state, [{ ...rowA, markDay: state.session }, rowB], mark), null);
  assert.equal(livePnl(state, open, (row, q) => row.sym === 'A' ? mark(row, q) : null), null);
  assert.equal(livePnl(state, open, () => { throw new Error('invalid ledger fill'); }), null);
});

test('a covered subtotal is separate from the dated ledger and drops expired or unrepresentable marks', () => {
  const now = stamp('2026-12-02T10:54:00')*1000;
  const c = pnlCoverage(state, open, (r, q) => r.sym === 'A' ? mark(r,q) : null, now);
  assert.deepEqual(c, { count:2, covered:1, active:true, value:3.1, basis:'2026-12-02:0', range:'2 Dec 2026, 10:45 IST' });
  const later = pnlCoverage(state, open, mark, stamp('2026-12-02T11:20:00')*1000);
  assert.equal(later.covered,1);
  assert.equal(later.value,-1);
  assert.equal(later.basis,'2026-12-02:1');
  assert.equal(pnlCoverage({ ...state, phase:'auction' }, open, mark, now).value,null);
  assert.equal(pnlCoverage(state, open, mark, stamp('2026-12-02T10:44:00')*1000).value,null);
});
