import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journalCsv, type JournalEntry } from '../src/lib/desk/journal.ts';

/* The decisions CSV (P0-2): a faithful, spreadsheet-safe rendering of the journal — the JSON backup
   stays the restore format, so the CSV's only job is to be read correctly by other tools. */
const entry = (extra: Partial<JournalEntry> = {}): JournalEntry => ({
  id: 'j-1', date: '2026-12-01', sym: 'TCS', action: 'took', why: 'Margins held, order book grew',
  price: 3100, stop: 2900, target: 3600, wrong: 'A "guidance" cut, twice', reviewBy: '2027-01-10', lesson: undefined, ...extra,
});

test('the CSV carries a header and one quoted row per decision', () => {
  const csv = journalCsv([entry()]);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^"date","company","action","why","price","stop","target"/);
  assert.equal(lines[1], '"2026-12-01","TCS","took","Margins held, order book grew","3100","2900","3600","A ""guidance"" cut, twice","2027-01-10",""');
});

test('missing figures stay empty cells, never zeros', () => {
  const csv = journalCsv([entry({ price: null, stop: null, target: null })]);
  assert.match(csv.trimEnd().split('\n')[1], /"took","[^"]*","","",""/);
});
