import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveR, track, near, bookLive, feed, fmtR, marketOpen, type OpenPos, type TwData } from '../src/app/logic.ts';

const pos = (o: Partial<OpenPos> = {}): OpenPos => ({ id: 'p1', sym: 'TCS', name: 'Tata Consultancy', engine: 'MOM', asOf: '2026-12-01', entry: 100, stop: 90, horizon: 20, left: 5, mark: 105, markDay: '2026-12-04', r: 0.5, t1Hit: false, t1R: 1.5, t2R: 3, ...o });

test('live R is the move over the risk, and follows the ladder after the first target', () => {
  assert.equal(liveR(pos(), 110), 1);
  assert.equal(liveR(pos(), 85), -1.5);
  assert.equal(liveR(pos({ t1Hit: true }), 100), 0.75); // half sold at +1.5R, the rest flat
  assert.equal(liveR(pos({ stop: 100 }), 110), null); // no risk, no R
  assert.equal(liveR(pos(), null), null);
  assert.equal(liveR(pos(), NaN), null);
});

test('the bar runs from the stop to the second target, clamped', () => {
  assert.equal(track(pos(), 90), 0);
  assert.equal(track(pos(), 130), 1);
  assert.equal(track(pos(), 200), 1);
  assert.equal(track(pos(), 50), 0);
  assert.equal(track(pos({ t2R: null }), 120), 1); // two R without a ladder
});

test('near the stop or the first target, never after the first target fills', () => {
  assert.equal(near(-0.8, pos()), 'stop');
  assert.equal(near(1.3, pos()), 'target');
  assert.equal(near(1.6, pos()), null);
  assert.equal(near(0.2, pos()), null);
  assert.equal(near(-0.9, pos({ t1Hit: true })), null);
  assert.equal(near(0.9, pos({ t1R: null })), null);
});

test('the open book sums live R where a price exists and the close mark otherwise', () => {
  const open = [pos({ id: 'a', sym: 'A' }), pos({ id: 'b', sym: 'B', r: -0.25 }), pos({ id: 'c', sym: 'C', r: null })];
  const b = bookLive(open, { A: { px: 110, prev: 100, t: 1 } });
  assert.deepEqual(b, { r: 0.75, live: 1, of: 3 });
  assert.deepEqual(bookLive([], {}), { r: null, live: 0, of: 0 });
});

test('the feed puts positions near a stop first, then the next session, then tonight', () => {
  const d = { open: [pos({ sym: 'NEAR', mark: 92, r: -0.8 })], queue: [
    { id: 'closed', title: '', items: [{ sym: 'X', engine: 'ST', detail: 'Stop', r: -1 }] },
    { id: 'due', title: '', items: [{ sym: 'Y', engine: 'QLT', detail: 'Enters' }] },
  ] } as unknown as TwData;
  const f = feed(d, {});
  assert.deepEqual(f.map((c) => c.kind), ['alert', 'due', 'closed']);
  assert.match(f[0].title, /NEAR is near its stop/);
});

test('formats and the market clock', () => {
  assert.equal(fmtR(1.234), '+1.23R');
  assert.equal(fmtR(-0.5), '−0.50R');
  assert.equal(fmtR(null), '—');
  assert.equal(marketOpen(Date.parse('2026-12-07T05:00:00Z')), true);   // Mon 10:30 IST
  assert.equal(marketOpen(Date.parse('2026-12-07T11:00:00Z')), false);  // Mon 16:30 IST
  assert.equal(marketOpen(Date.parse('2026-12-06T05:00:00Z')), false);  // Sunday
});
