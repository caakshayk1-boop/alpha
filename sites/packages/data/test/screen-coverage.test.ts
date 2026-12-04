import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenCoverage } from '../src/derive.ts';

/* The family coverage counter: one partition of the published screen, consumed by every site that reports
   coverage, so the buckets must always add back to the total and "current" must mean the same thing as the
   freshness test the figures themselves use (last-trade date is the close date, not flagged stale). */
test('coverage buckets partition the rows and reconcile to the total', () => {
  const c = screenCoverage({ as_of: '2026-12-03', rows: [
    { last_date: '2026-12-03' }, { last_date: '2026-12-03' }, { last_date: '2026-12-02' },
    { last_date: '2026-12-04' }, { last_date: null }, { last_date: '2026-02-30' },
    { last_date: '2026-12-03', stale: true }, { last_date: '2026-12-01', stale: true },
  ] });
  assert.deepEqual(c, { asOf: '2026-12-03', total: 8, current: 2, older: 1, newer: 1, undated: 2, stale: 2, behindDay: '2026-12-02' });
  assert.equal(c!.current + c!.older + c!.newer + c!.undated + c!.stale, c!.total);
});

test('the close date falls back to the breadth block; a missing screen counts nothing', () => {
  assert.equal(screenCoverage({ breadth: { as_of: '2026-12-01' }, rows: [{ last_date: '2026-12-01' }] })?.current, 1);
  assert.equal(screenCoverage(null), null);
  assert.equal(screenCoverage({ as_of: '2026-12-01', rows: [] }), null);
  assert.equal(screenCoverage({ as_of: '2026-02-30', rows: [{ last_date: '2026-12-01' }] }), null);
  assert.equal(screenCoverage({ rows: [{ last_date: '2026-12-01' }] }), null);
});
