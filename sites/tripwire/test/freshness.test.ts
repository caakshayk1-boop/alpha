import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDay, positionTick, quoteBatches, recordCsv, recordsFor, sourceFreshness } from '../src/app/freshness.ts';
import { feed, marketOpen, type TwData, type OpenPos } from '../src/app/logic.ts';

const time = (s: string) => Date.parse(s);

test('freshness distinguishes the publish date, a newer edition, calendar gaps and holidays', () => {
  assert.equal(parseDay('2026-02-31'), null);
  assert.equal(sourceFreshness('2026-12-09', null), 'Published snapshot');
  assert.equal(sourceFreshness(null, time('2026-12-10T11:00:00Z')), 'Not available');
  assert.equal(sourceFreshness('2026-12-09', time('2026-12-10T08:00:00Z')), 'Latest finished session');
  assert.equal(sourceFreshness('2026-12-09', time('2026-12-10T11:00:00Z')), 'Older than the latest finished session');
  assert.equal(sourceFreshness('2026-12-09', time('2026-12-10T11:00:00Z'), '2026-12-10'), 'Newer edition published');
  assert.equal(sourceFreshness('2026-12-24', time('2026-12-25T12:00:00Z')), 'Latest finished session');
  assert.equal(sourceFreshness('2026-12-31', time('2027-01-01T08:00:00Z')), 'Latest finished session');
  assert.equal(sourceFreshness('2027-12-31', time('2028-01-03T12:00:00Z')), 'Calendar unverified');
  assert.equal(marketOpen(time('2026-12-25T06:00:00Z')), false);
});

test('positions do not admit a delayed print on or before the published mark date', () => {
  const row = { entryDay: '2026-12-03', markDay: '2026-12-09' };
  const tick = (day: string) => ({ px: 85, prev: 105, t: time(day + 'T09:59:00Z') / 1000 });
  assert.equal(positionTick(row, tick('2026-12-09')), undefined);
  assert.equal(positionTick(row, tick('2026-12-08')), undefined);
  assert.deepEqual(positionTick(row, tick('2026-12-10')), tick('2026-12-10'));
  assert.equal(positionTick(row, { px: 85, prev: null, t: null }), undefined);
  assert.equal(positionTick({ ...row, entryDay: null }, tick('2026-12-10')), undefined);
  const p = { ...row, id: 'paper', sym: 'TEST', name: 'Test', entry: 100, stop: 90, r: .5, t1Hit: false, t1R: 1.5 } as OpenPos;
  const d = { open: [p], queue: [] } as unknown as TwData;
  assert.match(feed(d, { TEST: { ...tick('2026-12-10'), px: 90.04 } })[0].title, /is near its stop/);
  assert.equal(feed(d, { TEST: tick('2026-12-09') }).length, 0);
  assert.match(feed(d, { TEST: tick('2026-12-10') })[0].title, /at or below its stop/);
});

test('each quote group fits the worker; an empty book can still request the index', () => {
  const symbols = [...Array.from({ length: 129 }, (_, i) => 'NAME' + i), 'NAME1', 'invalid value'];
  assert.deepEqual(quoteBatches(symbols).map((group) => group.length), [60, 60, 9]);
  assert.deepEqual(quoteBatches([]), [[]]);
});

test('paper record export matches filters and does not turn a text cell into a spreadsheet formula', () => {
  const rows = [{ sym: 'A', engine: 'ST', exitDay: '2026-12-03', r: 1 }, { sym: '-B', engine: 'ST', exitDay: '2026-12-04', r: -1 }, { sym: 'A', engine: 'QLT', exitDay: '2026-12-06', r: -1 }];
  const filtered = recordsFor(rows, { engine: 'ST', outcome: 'loss', from: '2026-12-04', to: '2026-12-05' });
  assert.deepEqual(filtered, [rows[1]]);
  assert.match(recordCsv(filtered), /"'-B","ST","2026-12-04",-1,paper/);
});
