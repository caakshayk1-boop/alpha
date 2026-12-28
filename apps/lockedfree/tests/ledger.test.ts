import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNext, emptyLedger, validate, assertAppendOnly, honesty, type Bars, type RunIn, type Ledger } from '../src/lib/ledger.ts';
import { evaluate } from '../src/lib/accounting.ts';

const bar = (o: number, h: number, l: number, c: number) => ({ o, h, l, c });
const run = (date: string, passed: string[], extra: Partial<RunIn> = {}): RunIn => ({ screen_id: 'pio', run_date: date, passed, universe_n: 900, not_scorable_n: 40, ...extra });
const SC = [{ id: 'pio', name: 'Piotroski', version: 1, started_on: '2026-11-20' }];
const step = (L: Ledger, as_of: string, runs: RunIn[], bars: Bars) => { const n = buildNext(L, { as_of, built_on: as_of + 'T02:00:00Z', runs, bars, benchmark_close: 1000, screens: SC }); assert.deepEqual(validate(n), []); assert.deepEqual(assertAppendOnly(L, n), []); return n; };

test('entry fills at the NEXT session open, not the signal close; stop is 20% below entry; qty = 100000/open', () => {
  const bars: Bars = { AAA: { '2026-11-20': bar(99, 101, 98, 100), '2026-11-23': bar(102, 105, 101, 104) } };
  let L = step(emptyLedger('next-open', 100000), '2026-11-20', [run('2026-11-20', ['AAA'])], bars);
  assert.equal(L.picks[0].status, 'pending'); assert.equal(L.book_days.at(-1)!.equity, 0);
  L = step(L, '2026-11-23', [], bars);
  const p = L.picks[0]; assert.equal(p.status, 'open'); assert.equal(p.fills[0].price, 102); assert.equal(p.fills[0].qty, 980); assert.equal(p.stop, 81.6);
  assert.equal(L.book_days.filter((b) => b.date === '2026-11-23' && b.screen_id === 'pio').length, 1);
});
test('dropped from the list: exits at the next open after that run; R uses the original risk', () => {
  const bars: Bars = { AAA: { '2026-11-20': bar(99, 101, 98, 100), '2026-11-23': bar(100, 105, 99, 104), '2026-11-27': bar(110, 112, 109, 111), '2026-11-30': bar(112, 113, 108, 109) } };
  let L = step(emptyLedger('next-open', 100000), '2026-11-23', [run('2026-11-20', ['AAA'])], bars);
  L = step(L, '2026-11-27', [run('2026-11-27', [])], bars);              // run on the 27th without AAA: exit at the next open
  assert.equal(L.picks[0].status, 'open');
  L = step(L, '2026-11-30', [], bars);
  const p = L.picks[0]; assert.equal(p.status, 'closed'); assert.equal(p.exit_reason, 'dropped'); assert.equal(p.fills[1].price, 112);
  const r = evaluate(p.fills, p.stop!, null); assert.ok(r.r! > 0.5 && r.r! < 0.7, String(r.r));   // (112-100)*1000 = 12000 less charges / (20 x 1000 = 20000)
});
test('stop hit intraday exits at the stop; a gap through the stop exits at the open', () => {
  let bars: Bars = { A: { '2026-11-20': bar(1, 1, 1, 100), '2026-11-23': bar(100, 100, 100, 100), '2026-11-24': bar(95, 96, 79, 85) } };
  let L = step(emptyLedger('next-open', 100000), '2026-11-24', [run('2026-11-20', ['A'])], bars);
  assert.equal(L.picks[0].exit_reason, 'stop'); assert.equal(L.picks[0].fills[1].price, 80);
  bars = { B: { '2026-11-20': bar(1, 1, 1, 100), '2026-11-23': bar(100, 100, 100, 100), '2026-11-24': bar(70, 75, 68, 72) } };
  L = step(emptyLedger('next-open', 100000), '2026-11-24', [run('2026-11-20', ['B'])], bars);
  assert.equal(L.picks[0].exit_reason, 'gap-stop'); assert.equal(L.picks[0].fills[1].price, 70);
});
test('a name dropped before its entry fill is voided with a reason, and stays listed', () => {
  const bars: Bars = { A: { '2026-11-20': bar(1, 1, 1, 100) } };
  let L = step(emptyLedger('next-open', 100000), '2026-11-20', [run('2026-11-20', ['A'])], bars);
  L = step(L, '2026-11-21', [run('2026-11-21', [])], bars);
  assert.equal(L.picks[0].status, 'voided'); assert.equal(L.voids.length, 1); assert.match(L.voids[0].reason, /before the entry fill/);
});
test('a repeated run is a no-op; a missing bar leaves the pick pending, never invented', () => {
  const bars: Bars = { A: { '2026-11-20': bar(1, 1, 1, 100) } };
  let L = step(emptyLedger('next-open', 100000), '2026-11-20', [run('2026-11-20', ['A'])], bars);
  const again = step(L, '2026-11-20', [run('2026-11-20', ['A'])], bars);
  assert.equal(again.runs.length, 1); assert.equal(again.picks.length, 1); assert.equal(again.picks[0].status, 'pending');
  assert.equal(again.book_days.length, L.book_days.length, 'one book day per (date, screen)');
});
test('SIT-OUT: a run with nothing passing is recorded as a run, with its near misses', () => {
  const L = step(emptyLedger('next-open', 100000), '2026-11-20', [run('2026-11-20', [], { near_miss: [{ symbol: 'X', failed_rule: 'F4 cash > profit', gap: 'one criterion' }] })], {});
  assert.equal(L.runs[0].passed.length, 0); assert.equal(L.runs[0].near_miss![0].symbol, 'X'); assert.equal(L.transitions[0].entered.length, 0);
  assert.equal(L.book_days.some((b) => b.screen_id === 'all' && b.equity === 0), true);
});
test('transitions: entered / exited / still-in against the previous run', () => {
  const L = step(step(emptyLedger('next-open', 100000), '2026-11-20', [run('2026-11-20', ['A', 'B'])], {}), '2026-11-27', [run('2026-11-27', ['B', 'C'])], {});
  assert.deepEqual(L.transitions[1], { screen_id: 'pio', run_date: '2026-11-27', entered: ['C'], exited: ['A'], still_in: ['B'] });
});
test('append-only guard catches rewritten history, deleted picks, changed voids', () => {
  const bars: Bars = { A: { '2026-11-20': bar(1, 1, 1, 100), '2026-11-23': bar(100, 100, 100, 100) } };
  const L = step(emptyLedger('next-open', 100000), '2026-11-23', [run('2026-11-20', ['A'])], bars);
  const bad = JSON.parse(JSON.stringify(L)) as Ledger; bad.book_days[0].equity = 999; bad.picks[0].fills[0].price = 1; bad.runs.pop();
  const v = assertAppendOnly(L, bad); assert.ok(v.some((x) => /book_days\[0\]/.test(x))); assert.ok(v.some((x) => /fill 0/.test(x))); assert.ok(v.some((x) => /runs shrank/.test(x)));
  const del = JSON.parse(JSON.stringify(L)) as Ledger; del.picks = []; assert.ok(assertAppendOnly(L, del).some((x) => /deleted/.test(x)));
});
test('aggregates: n beside every statistic, honesty label under 30, drawdown and losing streak', () => {
  assert.equal(honesty(13), 'n = 13 — too few to conclude anything'); assert.equal(honesty(30), null);
  const mk = (s: string, win: boolean) => ({ [s]: { '2026-11-20': bar(1, 1, 1, 100), '2026-11-23': bar(100, 100, 100, 100), '2026-11-30': bar(win ? 120 : 99, win ? 125 : 100, win ? 118 : 97, win ? 120 : 99) } });
  const bars: Bars = { ...mk('W', true), ...mk('L1', false), ...mk('L2', false) };
  let L = step(emptyLedger('next-open', 100000), '2026-11-23', [run('2026-11-20', ['W', 'L1', 'L2'])], bars);
  L = step(L, '2026-11-27', [run('2026-11-27', [])], bars); L = step(L, '2026-11-30', [], bars);
  const a = L.aggregates.find((x) => x.screen_id === 'pio')!;
  assert.equal(a.n_closed, 3); assert.equal(a.win_rate, 0.33); assert.equal(a.honesty, 'n = 3 — too few to conclude anything'); assert.ok(a.longest_losing_streak >= 2); assert.ok(a.max_drawdown <= 0);
});
test('validate refuses a void with no reason and a closed pick with no exit', () => {
  const L = emptyLedger('next-open', 100000); L.picks.push({ id: 'x', screen_id: 's', symbol: 'A', first_listed_run: 'd', status: 'voided', fills: [], stop: null, exit_after: null, exit_reason: null, voided: null });
  assert.ok(validate(L).some((x) => /without a reason/.test(x)));
});
test('book day carries committed notional so a return can be shown against what was put to work', () => {
  const bars: Bars = { A: { '2026-11-20': bar(1, 1, 1, 100), '2026-11-23': bar(100, 100, 100, 110) } };
  const L = step(emptyLedger('next-open', 100000), '2026-11-23', [run('2026-11-20', ['A'])], bars); const d = L.book_days.find((b) => b.date === '2026-11-23' && b.screen_id === 'all')!;
  assert.equal(d.committed, 100000); assert.ok(d.equity > 9000 && d.equity < 10000, String(d.equity));
});

test('SIGNAL-CLOSE (owner request): a pick fills at the close of the day it is listed, stop 20% below that close, and the entry day cannot stop it out', () => {
  const bars: Bars = { A: { '2026-11-17': bar(99, 101, 70, 100) } };       // the listing day's low is far below the stop, but the fill is at the close
  let L = step(emptyLedger('signal-close', 100000), '2026-11-17', [run('2026-11-17', ['A'])], bars);
  const p = L.picks[0]; assert.equal(p.status, 'open'); assert.equal(p.fills[0].date, '2026-11-17'); assert.equal(p.fills[0].price, 100); assert.equal(p.fills[0].qty, 1000); assert.equal(p.stop, 80);
  assert.equal(L.book_days.at(-1)!.equity < 0, true, 'equity is minus the buy charges on day one, not a gain'); assert.equal(L.book_days.at(-1)!.committed, 100000);
});
test('SIGNAL-CLOSE: dropped from the list -> exits at the CLOSE of the run that drops it; a missing bar leaves it open, never invented', () => {
  const bars: Bars = { A: { '2026-11-17': bar(99, 101, 98, 100), '2026-11-24': bar(110, 112, 108, 111) } };
  let L = step(emptyLedger('signal-close', 100000), '2026-11-17', [run('2026-11-17', ['A'])], bars);
  L = step(L, '2026-11-20', [run('2026-11-20', [])], bars); assert.equal(L.picks[0].status, 'open', 'no 20 Nov bar: it cannot be exited at a price that does not exist');
  L = step(L, '2026-11-24', [], bars); assert.equal(L.picks[0].status, 'closed'); assert.equal(L.picks[0].fills[1].price, 111); assert.equal(L.picks[0].exit_reason, 'dropped');
});
test('SIGNAL-CLOSE: a stop through a later day exits at the stop or the gap open; a pick with no bar on its listing day stays pending and is voided if dropped', () => {
  let L = step(emptyLedger('signal-close', 100000), '2026-11-18', [run('2026-11-17', ['A', 'B'])], { A: { '2026-11-17': bar(1, 1, 1, 100), '2026-11-18': bar(95, 96, 79, 85) } });
  assert.equal(L.picks.find((x) => x.symbol === 'A')!.exit_reason, 'stop'); assert.equal(L.picks.find((x) => x.symbol === 'A')!.fills[1].price, 80); assert.equal(L.picks.find((x) => x.symbol === 'B')!.status, 'pending');
  L = step(L, '2026-11-24', [run('2026-11-24', [])], { A: { '2026-11-17': bar(1, 1, 1, 100) } }); assert.equal(L.picks.find((x) => x.symbol === 'B')!.status, 'voided'); assert.equal(L.voids.length, 1);
});

test('a stock whose single share costs more than the position size is voided with its reason, not bought oversized and not dropped', () => {
  const L = step(emptyLedger('signal-close', 100000), '2026-11-17', [run('2026-11-17', ['MRFLIKE', 'OK'])], { MRFLIKE: { '2026-11-17': bar(128840, 128840, 128840, 128840) }, OK: { '2026-11-17': bar(100, 100, 100, 100) } });
  const m = L.picks.find((p) => p.symbol === 'MRFLIKE')!; assert.equal(m.status, 'voided'); assert.match(m.voided!.reason, /more than the ₹1,00,000 position size/); assert.equal(L.voids.length, 1); assert.equal(L.picks.find((p) => p.symbol === 'OK')!.status, 'open');
});

test('BOOK SIZING (ADR-014): a call is sized to the Rs 3.3 lakh ticket, and only names in the run\'s taken list become picks', () => {
  const bars: Bars = { A: { '2026-11-17': bar(1, 1, 1, 100) }, B: { '2026-11-17': bar(1, 1, 1, 100) } };
  const L = step(emptyLedger(), '2026-11-17', [run('2026-11-17', ['A', 'B'], { taken: ['A'], skipped: [{ symbol: 'B', why: 'The book is full: 30 positions are running.' }] })], bars);
  assert.equal(L.config.ticket, 500000); assert.equal(L.config.ticket_before, 330000, 'a fill before 29 Dec 2026 keeps the old size'); assert.equal(L.config.capital, 10000000); assert.equal(L.config.max_open, 20); assert.equal(L.picks.length, 1); assert.equal(L.picks[0].symbol, 'A'); assert.equal(L.picks[0].fills[0].qty, 3300); assert.equal(L.runs[0].skipped![0].symbol, 'B');
  assert.equal(L.transitions[0].entered.length, 2, 'both still count as listed by the screen');
});

test('SIZE (28 Dec 2026): a fill from 29 Dec 2026 takes the Rs 5 lakh ticket; one before keeps Rs 3.3 lakh', () => {
  const bars: Bars = { A: { '2026-12-24': bar(1, 1, 1, 100) }, C: { '2027-01-01': bar(1, 1, 1, 100) } };
  let L = step(emptyLedger(), '2026-12-24', [run('2026-12-24', ['A'], { taken: ['A'] })], bars);
  L = step(L, '2027-01-01', [run('2027-01-01', ['A', 'C'], { taken: ['C'] })], bars);
  assert.equal(L.picks.find((p) => p.symbol === 'A')!.fills[0].qty, 3300); assert.equal(L.picks.find((p) => p.symbol === 'C')!.fills[0].qty, 5000);
});

test('HOLD (28 Dec 2026): at the one-month limit a name the screen still lists is kept, its month counted from the latest listing run; earlier limits are unchanged', async () => {
  const { holdLimit, timeLimit, HOLD_FROM } = await import('../src/lib/exitrules.ts');
  assert.equal(HOLD_FROM, '2026-12-29');
  assert.equal(holdLimit('2026-12-04', ['2026-12-04', '2026-12-11', '2026-12-18', '2026-12-24']), timeLimit('2026-12-24'), 'still listed on 24 Dec: held to one month after that run');
  assert.equal(holdLimit('2026-12-04', ['2026-12-04']), timeLimit('2026-12-04'), 'not listed again: the plain one-month limit');
  assert.equal(holdLimit('2026-11-17', ['2026-11-17', '2026-11-23']), timeLimit('2026-11-17'), 'a limit before 29 Dec 2026 keeps the old rule, so no closed result changes');
});

test('HOLD reads the screen\'s listed names, not the ones taken: a held name is listed but not taken again (ENRIN, 4 Dec 2026)', async () => {
  const { listedRuns } = await import('../src/lib/ledger.ts');
  const L = { runs: [
    { screen_id: 'piotroski', run_date: '2026-12-04', listed: ['ENRIN'], taken: ['ENRIN'], passed: ['ENRIN'] },
    { screen_id: 'piotroski', run_date: '2026-12-11', listed: ['ENRIN'], taken: [], passed: ['ENRIN'] },
    { screen_id: 'piotroski', run_date: '2026-12-24', listed: ['ENRIN'], taken: [], passed: ['ENRIN'] },
  ] };
  assert.deepEqual(listedRuns(L, { screen_id: 'piotroski', symbol: 'ENRIN' }), ['2026-12-04', '2026-12-11', '2026-12-24']);
});
