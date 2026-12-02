import assert from 'node:assert/strict';
import test from 'node:test';
import { markedPriceChange, openMarkCoverage } from '../src/lib/book-provenance.ts';

function row(pickId, extra = {}) { return { pickId, state: 'open', owner: 'engine', ...extra }; }
test('uses the oldest and newest valid actually stored paper marks, ignoring writer time and private rows', () => {
  const outcomes = {
    latest: { status: 'open', markDay: '2026-12-01', mark: 100, entryDay: '2026-11-30' },
    oldest: { status: 'open', markDay: '2026-11-30', mark: 100 },
    missing: { status: 'open', mark: 100 },
    invalid: { status: 'open', markDay: '2026-11-31', mark: 100 },
    wrongOrder: { status: 'open', markDay: '2026-11-20', mark: 99, entryDay: '2026-11-30' },
    nonpositive: { status: 'open', markDay: '2026-12-01', mark: 0 },
    desk: { status: 'open', markDay: '2026-10-30', mark: 100 },
  };
  const v = { lifecycles: [...Object.keys(outcomes).filter((id) => id !== 'desk').map((id) => row(id)), row('desk', { owner: 'you' }), row('closed', { state: 'closed' })] };
  assert.deepEqual(openMarkCoverage({ outcomes, updated: '2026-12-02T04:59:28Z' }, v), { open: 6, measured: 2, oldest: '2026-11-30', newest: '2026-12-01' });
  assert.deepEqual(openMarkCoverage({ outcomes }, {lifecycles: []}), { open: 0, measured: 0, oldest: null, newest: null });
});

test('price-only return is not stored modelled net; missing or nonpositive quote/fill never displays zero', () => {
  assert.equal(markedPriceChange(283.08, 332.4).toFixed(1), '17.4');
  assert.equal(markedPriceChange(100, 100), 0);
  assert.equal(markedPriceChange(0, 100), null);
  assert.equal(markedPriceChange(100, undefined), null);
});
