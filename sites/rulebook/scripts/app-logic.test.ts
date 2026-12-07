import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveMove, track, flag, feed, rs, tone, marketOpen, daysTo, type Entry, type RbData } from '../src/app/logic.ts';

const ent = (o: Partial<Entry> = {}): Entry => ({ id: 'e1', sym: 'TCS', screen: 'piotroski', entry: '2026-11-20', entryPx: 100, qty: 10, invested: 1000, last: 110, stop: 90, target: 130, exitBy: '2026-12-20', pnl: 95, pct: 9.5, href: null, isNew: false, ...o });
const data = (o: Partial<RbData> = {}): RbData => ({ asOf: '2026-12-04', capital: 100000, account: { equity: null, exact: false, cash: null, shares: null, sinceStart: null, bench: null, bookedNet: null, openNet: null }, curve: [], screens: [], open: [], waiting: [], closed: [], stats: { n: 0, wins: 0, best: null, worst: null, avgHold: null }, ...o });

test('the live move is shares times the price change, and % on the entry', () => {
  assert.deepEqual(liveMove(ent(), 112), { rs: 120, pct: 12 });
  assert.deepEqual(liveMove(ent(), 95), { rs: -50, pct: -5 });
  assert.equal(liveMove(ent({ entryPx: null }), 112), null);
  assert.equal(liveMove(ent(), null), null);
  assert.equal(liveMove(ent(), NaN), null);
  assert.equal(liveMove(ent(), 0), null);
});

test('the bar runs from the stop to the target, clamped', () => {
  assert.equal(track(ent(), 90), 0);
  assert.equal(track(ent(), 110), 0.5);
  assert.equal(track(ent(), 200), 1);
  assert.equal(track(ent(), 50), 0);
  assert.equal(track(ent({ target: null }), 110), null);
  assert.equal(track(ent({ target: 80 }), 110), null);
});

test('flags: at or below the stop, within 5% above it, then the one-month limit within 7 days', () => {
  assert.equal(flag(ent(), 90, '2026-12-04'), 'below-stop');
  assert.equal(flag(ent(), 94, '2026-12-04'), 'near-stop'); // (94-90)/94 = 4.3%
  assert.equal(flag(ent(), 95, '2026-12-04'), null); // (95-90)/95 = 5.3%
  assert.equal(flag(ent({ last: 93 }), undefined, '2026-12-04'), 'near-stop'); // falls back to the ledger close
  assert.equal(flag(ent({ exitBy: '2026-12-10' }), 120, '2026-12-04'), 'due');
  assert.equal(flag(ent({ exitBy: '2026-12-12' }), 120, '2026-12-04'), null);
  assert.equal(flag(ent({ exitBy: '2026-12-01' }), 120, '2026-12-04'), null);
});

test('the feed ranks alerts first and words the clock honestly', () => {
  const d = data({ open: [ent({ id: 'a', sym: 'AAA', exitBy: '2026-12-05' }), ent({ id: 'b', sym: 'BBB' }), ent({ id: 'c', sym: 'CCC', isNew: true })], waiting: [{ sym: 'DDD', screen: 'magic-formula' }], closed: [{ sym: 'EEE', screen: 'piotroski', exit: '2026-12-04', pnl: -250, pct: -2.5, reason: 'Stop', href: null }, { sym: 'OLD', screen: 'piotroski', exit: '2026-11-01', pnl: 10, pct: 1, reason: 'Target', href: null }] });
  const f = feed(d, { BBB: { px: 92, prev: 91, t: null } }, true);
  assert.deepEqual(f.map((c) => c.sym), ['BBB', 'AAA', 'EEE', 'CCC', 'DDD']);
  assert.match(f[0].title, /2\.2% above its stop now/);
  assert.equal(f[1].title, 'AAA must be out in 1 day');
  assert.equal(f[2].title, 'EEE closed · −₹250');
  assert.ok(!f.some((c) => c.sym === 'OLD'));
  assert.match(feed(d, { BBB: { px: 92, prev: 91, t: null } }, false)[0].title, /at the last close$/);
});

test('rupees, tone, days and market hours', () => {
  assert.equal(rs(123456), '₹1,23,456');
  assert.equal(rs(-500, true), '−₹500');
  assert.equal(rs(500, true), '+₹500');
  assert.equal(rs(null), '—');
  assert.equal(tone(1), 'up'); assert.equal(tone(-1), 'down'); assert.equal(tone(0), 'flat'); assert.equal(tone(null), 'flat');
  assert.equal(daysTo('2026-12-04', '2026-12-11'), 7);
  assert.equal(daysTo(null, '2026-12-11'), null);
  assert.equal(marketOpen(Date.parse('2026-12-07T05:00:00Z')), true); // Mon 10:30 IST
  assert.equal(marketOpen(Date.parse('2026-12-07T11:00:00Z')), false); // Mon 16:30 IST
  assert.equal(marketOpen(Date.parse('2026-12-06T05:00:00Z')), false); // Sunday
});

test('ledger dates read as people say them', async () => {
  const { dmy } = await import('../src/app/logic.ts');
  assert.equal(dmy('2026-11-17'), '17 Nov 2026');
  assert.equal(dmy(null), '—');
});
