// 13 Dec 2026: the Friday nightly wrote the 11 Dec book row (22 open), then Friday's weekly run landed on Saturday, filled at Friday's close and
// left that row untouched (append-only), so the book said 22 open while the list held 24 and the Telegram weekly review could not verify equity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNext, emptyLedger, validate, assertAppendOnly, SAME_DAY_RUN, type Bars, type RunIn, type Ledger } from '../src/lib/ledger.ts';
import { restateLatestDay } from '../tools/restate-latest-day.ts';

const bar = (c: number) => ({ o: c, h: c, l: c, c });
const run = (date: string, passed: string[]): RunIn => ({ screen_id: 'pio', run_date: date, passed, universe_n: 900, not_scorable_n: 40 });
const SC = [{ id: 'pio', name: 'Piotroski', version: 1, started_on: '2026-12-04' }];
const BARS: Bars = { A: { '2026-12-04': bar(100), '2026-12-10': bar(104), '2026-12-11': bar(105) }, B: { '2026-12-04': bar(200), '2026-12-10': bar(190), '2026-12-11': bar(185) },
  C: { '2026-12-11': bar(50) } };
const night = (L: Ledger, d: string, runs: RunIn[] = []) => buildNext(L, { as_of: d, built_on: d + 'T11:45:00Z', runs, bars: BARS, benchmark_close: 24000, screens: SC });
const open = (L: Ledger) => L.picks.filter((p) => p.status === 'open').length;
const allRow = (L: Ledger, d: string) => L.book_days.find((b) => b.date === d && b.screen_id === 'all')!;

const friday = () => night(night(emptyLedger('signal-close', 100000), '2026-12-04', [run('2026-12-04', ['A', 'B'])]), '2026-12-11');

test('a weekly run dated the last book day restates that day so the book counts its fills', () => {
  const fri = friday(); assert.equal(allRow(fri, '2026-12-11').open_n, 2);
  const sat = buildNext(fri, { as_of: '2026-12-11', built_on: '2026-12-12T16:29:00Z', runs: [run('2026-12-11', ['A', 'C'])], bars: BARS, benchmark_close: 24000, screens: SC });
  assert.deepEqual(validate(sat), []); assert.deepEqual(assertAppendOnly(fri, sat), []);
  const row = allRow(sat, '2026-12-11');
  assert.equal(open(sat), 2); assert.equal(row.open_n, open(sat), 'book and list agree');    // B exits at the 11th close, C enters at it
  assert.equal(sat.picks.find((p) => p.symbol === 'B')!.fills[1].date, '2026-12-11');
  assert.ok(row.realised < 0, 'B left at a loss and the row says so');
  assert.equal(row.restated!.reason, SAME_DAY_RUN); assert.equal(row.restated!.was.open_n, 2); assert.equal(row.restated!.was.equity, allRow(fri, '2026-12-11').equity);
  assert.equal(sat.book_days.length, fri.book_days.length, 'restated in place, no duplicate day');
  assert.deepEqual(sat.book_days.filter((b) => b.date === '2026-12-04'), fri.book_days.filter((b) => b.date === '2026-12-04'), 'earlier days untouched');
});

test('a same-day rebuild with no new run changes no row, and the next night appends as before', () => {
  const fri = friday(), again = night(fri, '2026-12-11');
  assert.deepEqual(again.book_days, fri.book_days);
  const sat = night(fri, '2026-12-11', [run('2026-12-11', ['A', 'B'])]);                   // nothing changes: the row stays as written
  assert.ok(!allRow(sat, '2026-12-11').restated);
});

test('the guard accepts only a traced restatement of the latest day by a build on that day', () => {
  const fri = friday(), sat = night(fri, '2026-12-11', [run('2026-12-11', ['A', 'C'])]);
  const i = sat.book_days.findIndex((b) => b.date === '2026-12-11' && b.screen_id === 'all');
  const silent = structuredClone(sat); delete silent.book_days[i].restated;
  assert.ok(assertAppendOnly(fri, silent).some((x) => /book_days\[\d+\] was rewritten/.test(x)), 'no trace, no rewrite');
  const lied = structuredClone(sat); lied.book_days[i].restated!.was.equity += 1;
  assert.ok(assertAppendOnly(fri, lied).some((x) => /was rewritten/.test(x)), 'the trace must hold the replaced figures');
  const later = structuredClone(sat); later.as_of = '2026-12-14';
  assert.ok(assertAppendOnly(fri, later).some((x) => /was rewritten/.test(x)), 'a later night cannot restate an earlier day');
  const older = structuredClone(sat), j = older.book_days.findIndex((b) => b.date === '2026-12-04' && b.screen_id === 'all');
  older.book_days[j] = { ...older.book_days[j], open_n: 9, restated: { on: 'x', reason: SAME_DAY_RUN, was: { ...older.book_days[j] } } };
  assert.ok(assertAppendOnly(fri, older).some((x) => new RegExp(`book_days\\[${j}\\] was rewritten`).test(x)), 'only the latest day');
});

test('repair tool: restates a ledger written before the fix, and is a no-op once rows agree', () => {
  const fri = friday();
  // the old build: the run applied but the 11th rows kept as the nightly wrote them
  const stale = night(fri, '2026-12-11', [run('2026-12-11', ['A', 'B', 'C'])]); stale.book_days = structuredClone(fri.book_days);
  assert.equal(allRow(stale, '2026-12-11').open_n, 2); assert.equal(open(stale), 3, 'the 11 Dec shape: list ahead of book');
  const close = (s: string, d: string) => { const b = BARS[s]; const k = Object.keys(b ?? {}).filter((x) => x <= d).sort().pop(); return k ? b[k].c : null; };
  const fixed = restateLatestDay(stale, close, '2026-12-13T05:00:00Z')!;
  assert.equal(allRow(fixed, '2026-12-11').open_n, open(fixed));
  assert.deepEqual(allRow(fixed, '2026-12-11').restated!.was.open_n, allRow(stale, '2026-12-11').open_n);
  assert.equal(restateLatestDay(fixed, close, '2026-12-13T06:00:00Z'), null);
  assert.equal(restateLatestDay(fri, close, 'x'), null, 'a day no run is dated on is never touched');
});
