import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tapeItems, stampMsOf, type TapePayload } from '../src/lib/tape.ts';
import { tapeState } from '@askakshay/ui/tape-state';

const PAYLOAD: TapePayload = {
  fetched_at: '2026-12-04T04:00:00.000Z',
  quotes: {
    NIFTY: { price: 25648.5, prevClose: 25669.05, ts: 1796356800 },
    GOLD: { price: 2650.4, prevClose: 2641.0, ts: 1796356860 },
    BRENT: { price: 95.8, prevClose: 94.9 },
  },
};

test('the tape\u2019s stamp is the newest quote ts, in milliseconds', () => {
  assert.equal(stampMsOf(PAYLOAD), 1796356860_000);
  // No quote ts anywhere: fetched_at speaks, as epoch seconds or as an ISO string.
  assert.equal(stampMsOf({ fetched_at: 1796356800, quotes: {} }), 1796356800_000);
  assert.equal(stampMsOf({ fetched_at: '2026-12-04T04:00:00.000Z', quotes: {} }), Date.parse('2026-12-04T04:00:00.000Z'));
  // Nothing readable: no stamp, and no time is invented.
  assert.equal(stampMsOf(null), null);
  assert.equal(stampMsOf({ quotes: { NIFTY: { price: 1, prevClose: 1, ts: 'soon' } } }), null);
});

test('the tag the strip paints is the shared tape state of its own stamp', () => {
  const stamp = stampMsOf(PAYLOAD); // Fri 4 Dec 2026, 09:31 IST
  assert.equal(tapeState({ stamp }, new Date('2026-12-04T04:01:00Z')).label, 'Open · 09:31 IST');
  assert.equal(tapeState({ stamp }, new Date('2026-12-06T04:30:00Z')).label, 'Closed · Fri 4 Dec close');
  assert.equal(tapeItems(PAYLOAD).length, 3);
});
