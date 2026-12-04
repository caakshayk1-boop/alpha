import test from 'node:test';
import assert from 'node:assert/strict';
import { screenCoverage, type Screen, type ScreenRow } from '../src/index.ts';

const row = (sym: string, last_date: string | null): ScreenRow => ({ sym, last_date }) as ScreenRow;
const screen = (rows: ScreenRow[]): Screen => ({ breadth: { as_of: '2026-12-03' }, rows }) as Screen;

test('coverage always sums to the edition total: current + older + newer + undated + stale = total (A7)', () => {
  const c = screenCoverage(screen([
    row('A', '2026-12-03'), row('B', '2026-12-03'), row('C', '2026-12-02'),
    row('D', '2026-12-01'), row('E', null), row('F', 'not-a-date'),
  ]));
  assert.deepEqual(c, { asOf: '2026-12-03', total: 6, current: 2, older: 2, newer: 0, undated: 2, stale: 0, behindDay: '2026-12-02' });
  assert.equal(c.current + c.older + c.newer + c.undated + c.stale, c.total);
});

test('the 3 Dec 2026 shape: 935 at the close, 59 at the previous close, none undated', () => {
  const rows = [...Array(935)].map((_, i) => row('S' + i, '2026-12-03'));
  rows.push(...[...Array(59)].map((_, i) => row('B' + i, '2026-12-02')));
  const c = screenCoverage(screen(rows));
  assert.equal(c.total, 994); assert.equal(c.current, 935); assert.equal(c.older, 59);
  assert.equal(c.behindDay, '2026-12-02'); assert.equal(c.undated, 0);
});

test('a price dated after the edition day is never counted as current', () => {
  const c = screenCoverage(screen([row('A', '2026-12-04'), row('B', '2026-12-03')]));
  assert.equal(c.current, 1); assert.equal(c.older, 0); assert.equal(c.newer, 1);
});
