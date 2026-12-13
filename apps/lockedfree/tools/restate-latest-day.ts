// One-off repair (13 Dec 2026): rebuild the ledger's latest book day when a weekly run dated that session was applied after the day's row was written.
// buildNext now does this itself on a same-session build; this tool repairs a ledger written before that fix (the 11 Dec rows: 22 open in the book, 24 in the list).
// Marks come from the committed prices/<symbol>.json closes, the same closes the nightly build filed. Writes nothing when the rows already agree.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { aggregate, assertAppendOnly, bookRow, restate, validate, type Ledger } from '../src/lib/ledger.ts';

export function restateLatestDay(prev: Ledger, closeOn: (symbol: string, asOf: string) => number | null, on: string): Ledger | null {
  const asOf = prev.as_of; if (!asOf) return null;
  const L: Ledger = JSON.parse(JSON.stringify(prev));
  const sameDayRun = L.runs.some((r) => r.run_date === asOf);
  if (!sameDayRun) return null;                       // only a session that a weekly run is dated on can have been written before its run landed
  let changed = false;
  L.book_days = L.book_days.map((b) => {
    if (b.date !== asOf) return b;
    const next = restate(b, bookRow(L, b.screen_id, asOf, (s) => closeOn(s, asOf), b.benchmark_close), on);
    if (next !== b) changed = true; return next;
  });
  if (!changed) return null;
  L.aggregates = L.aggregates.map((a) => aggregate(L, a.screen_id, { bars: {}, as_of: asOf }));
  const bad = [...validate(L), ...assertAppendOnly(prev, L)];
  if (bad.length) throw new Error(bad.join('; '));
  return L;
}

function main() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'ledger');
  const prev = JSON.parse(readFileSync(join(dir, 'ledger.json'), 'utf8')) as Ledger;
  const closeOn = (symbol: string, asOf: string) => {
    const f = join(dir, 'prices', `${symbol}.json`); if (!/^[A-Z0-9&_.-]{1,30}$/.test(symbol) || !existsSync(f)) return null;
    const row = (JSON.parse(readFileSync(f, 'utf8')) as { date: string; c: number }[]).filter((x) => x.date <= asOf).at(-1);
    return row && row.c > 0 ? row.c : null;
  };
  const next = restateLatestDay(prev, closeOn, new Date().toISOString());
  if (!next) { console.log(`book rows for ${prev.as_of} already count every fill: nothing written`); return; }
  for (const b of next.book_days.filter((x) => x.restated)) console.log(`${b.date} ${b.screen_id}: open ${b.restated!.was.open_n} -> ${b.open_n}, P&L ${b.restated!.was.equity} -> ${b.equity}`);
  writeFileSync(join(dir, 'ledger.json'), JSON.stringify(next, null, 1) + '\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
