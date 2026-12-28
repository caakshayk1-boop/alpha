/** 28 Dec 2026: Magic Formula paused and closed (owner's decision after the two-month review). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregate, buildNext, emptyLedger, validate, withoutPaused, type Bars, type Ledger, type RunIn } from '../src/lib/ledger.ts';
import { PAUSED, ACTIVE_SCREENS, SCREENS } from '../src/lib/screens.ts';
import { shadowResults } from '../src/lib/shadow.ts';

const bar = (c: number) => ({ o: c, h: c + 1, l: c - 1, c });
const SC = [{ id: 'magic-formula', name: 'MF', version: 2, started_on: '2026-12-18' }, { id: 'piotroski', name: 'PF', version: 2, started_on: '2026-12-18' }];
const run = (screen: string, date: string, passed: string[]): RunIn => ({ screen_id: screen, run_date: date, passed, universe_n: 900, not_scorable_n: 0 });
const bars: Bars = { A: { '2026-12-18': bar(100), '2026-12-21': bar(102), '2026-12-28': bar(97) }, B: { '2026-12-18': bar(200), '2026-12-21': bar(204), '2026-12-28': bar(210) }, C: { '2026-12-28': bar(50) } };
function book(): Ledger {
  let L = emptyLedger('signal-close', 100000);
  L = buildNext(L, { as_of: '2026-12-18', built_on: 'x', runs: [run('magic-formula', '2026-12-18', ['A']), run('piotroski', '2026-12-18', ['B'])], bars, benchmark_close: 1000, screens: SC });
  L = buildNext(L, { as_of: '2026-12-21', built_on: 'x', runs: [], bars, benchmark_close: 1001 });
  return buildNext(L, { as_of: '2026-12-28', built_on: 'x', runs: [run('magic-formula', '2026-12-28', ['A', 'C'])], bars, benchmark_close: 1002 });
}
test('Magic Formula is paused from 28 Dec 2026, and the other three screens are active', () => {
  assert.equal(PAUSED['magic-formula']?.on, '2026-12-28');
  assert.deepEqual(ACTIVE_SCREENS.map((s) => s.id), SCREENS.map((s) => s.id).filter((id) => id !== 'magic-formula'));
});
test('a paused screen opens nothing new, and its open call closes at the first close on or after the pause', () => {
  const L = book(); assert.deepEqual(validate(L), []);
  const a = L.picks.find((p) => p.screen_id === 'magic-formula' && p.symbol === 'A')!;
  assert.equal(a.status, 'closed'); assert.equal(a.exit_reason, 'paused'); assert.equal(a.fills.at(-1)!.date, '2026-12-28'); assert.equal(a.fills.at(-1)!.price, 97);
  assert.ok(!L.picks.some((p) => p.symbol === 'C'), 'the paused run opens no call');
  assert.equal(L.picks.find((p) => p.symbol === 'B')!.status, 'open', 'other screens carry on');
});
test('withoutPaused: the paused screen is out of view and the book rows are the sum of the screens that remain', () => {
  const L = book(), V = withoutPaused(L);
  assert.ok(!V.picks.some((p) => p.screen_id === 'magic-formula') && !V.runs.some((r) => r.screen_id === 'magic-formula') && !V.book_days.some((b) => b.screen_id === 'magic-formula'));
  for (const a of V.book_days.filter((b) => b.screen_id === 'all')) {
    const pf = V.book_days.find((b) => b.date === a.date && b.screen_id === 'piotroski')!;
    assert.deepEqual([a.equity, a.committed, a.realised, a.unrealised, a.open_n], [pf.equity, pf.committed, pf.realised, pf.unrealised, pf.open_n]);
  }
  assert.deepEqual(V.aggregates.find((x) => x.screen_id === 'all'), aggregate(V, 'all', { bars: {}, as_of: L.as_of! }));
  assert.equal(withoutPaused(V), V, 'idempotent');
  assert.ok(L.picks.some((p) => p.screen_id === 'magic-formula'), 'the stored ledger keeps every row');
});
test('the real ledger: the view keeps three screens, and its book rows add up', () => {
  const L = JSON.parse(readFileSync(new URL('../ledger/ledger.json', import.meta.url), 'utf8')) as Ledger, V = withoutPaused(L);
  assert.deepEqual(validate(V), []);
  for (const a of V.book_days.filter((b) => b.screen_id === 'all')) {
    const same = V.book_days.filter((b) => b.date === a.date && b.screen_id !== 'all');
    assert.ok(Math.abs(same.reduce((x, b) => x + b.equity, 0) - a.equity) < 0.02, a.date);
  }
});
test('shadow exits start with entries from 28 Dec 2026 and replay on closes', () => {
  const L = book();
  const r = shadowResults(L, (s) => Object.entries(bars[s] ?? {}).map(([date, b]) => ({ date, c: b.c })), () => 0);
  assert.deepEqual(r.map((x) => x.id), ['target-10', 'trail-12', 'no-drop', 'target-10-trail-12']);
  assert.ok(r.every((x) => x.entries === 0), 'no active entry has opened since the shadows began');
});
