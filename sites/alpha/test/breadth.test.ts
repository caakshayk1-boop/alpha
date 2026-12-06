import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breadthState } from '../src/lib/desk.ts';
import type { Screen } from '@askakshay/data';

const screen = (breadth: unknown): Screen => ({ built_on: null, breadth: breadth as Screen['breadth'], rows: [] });

test('breadth state passes the published block through untouched', () => {
  const b = breadthState(screen({ as_of: '2026-12-03', above200: 50.4, advancing: 563, declining: 420, counted: 994 }));
  assert.deepEqual(b, { asOf: '2026-12-03', above200: 50.4, advancing: 563, declining: 420, counted: 994, unchanged: 11, atHigh52: null, atLow52: null });
  /* The 52-week counts are the publisher's own figures, passed through — never a recount. */
  const withHighs = breadthState(screen({ as_of: '2026-12-03', at_52w_high: 6 }));
  assert.equal(withHighs.atHigh52, 6);
  /* The low count is the mirror figure: passed through when published — including a
     published zero, which is a fact about the close, not a missing figure. */
  const withLows = breadthState(screen({ as_of: '2026-12-03', at_52w_high: 6, at_52w_low: 0 }));
  assert.equal(withLows.atLow52, 0);
  const withLows2 = breadthState(screen({ as_of: '2026-12-03', at_52w_low: 3 }));
  assert.equal(withLows2.atLow52, 3);
});

test('breadth state: unpublished figures stay null and unchanged is not derived from partial counts', () => {
  const b = breadthState(screen({ as_of: '2026-12-03', advancing: 10 }));
  assert.equal(b.above200, null);
  assert.equal(b.declining, null);
  assert.equal(b.counted, null);
  assert.equal(b.unchanged, null);
  const none = breadthState(screen(undefined));
  assert.deepEqual(none, { asOf: null, above200: null, advancing: null, declining: null, counted: null, unchanged: null, atHigh52: null, atLow52: null });
});

test('breadth state: a non-date as_of is not claimed', () => {
  assert.equal(breadthState(screen({ as_of: 'yesterday', above200: 50 })).asOf, null);
});
