import assert from 'node:assert/strict';
import test from 'node:test';
import { smartPnl, brief, isBrief, drivers, curveStats, rupeesShort, readLine, sparkPath } from '../src/components/pnl-smart.mjs';

const positions = [
  { sym: 'AAA', group: 'One', state: 'open', value: -100.5 },
  { sym: 'BBB', group: 'One', state: 'open', value: 40.25 },
  { sym: 'CCC', group: 'Two', state: 'closed', value: 300 },
  { sym: 'DDD', group: 'Two', state: 'closed', value: -50 },
];
const input = {
  asOf: '2026-12-24', capital: 10000,
  open: { n: 2, value: -60.25 }, booked: { n: 2, value: 250 },
  positions,
  groups: [{ name: 'One', total: -60.25 }, { name: 'Two', total: 250 }],
  curve: { kind: 'total', unit: '₹', label: 'Filed', target: 189.75, filedMax: -210.25,
    points: [{ date: '2026-12-20', value: 100 }, { date: '2026-12-22', value: 400 }, { date: '2026-12-23', value: 189.75 - 0 + 0.0 }, { date: '2026-12-24', value: 189.75 }] },
  day: { value: 0, label: 'Against the close of 23 Dec' },
};

test('the total is open + booked and every arrangement ties back to its parts', () => {
  const v = smartPnl(input);
  assert.equal(v.total, 189.75);
  assert.equal(v.share, 1.9);
  assert.equal(v.ok, true);
  assert.deepEqual(v.checks.map((c) => c.ok), [true, true, true, true, true]);
});

test('a part that does not add up fails its check and is named, never smoothed', () => {
  const v = smartPnl({ ...input, open: { n: 2, value: -61 } });
  assert.equal(v.ok, false);
  const bad = v.checks.filter((c) => c.ok === false).map((c) => c.what);
  assert.ok(bad.includes('Open positions add to the open total'));
  const b = brief(v, { site: 'x', name: 'X' });
  assert.equal(b.reconciles, false);
  assert.match(b.mismatch, /Open positions add/);
});

test('a missing value withholds the check (null), it does not pass or fail it', () => {
  const v = smartPnl({ ...input, positions: [...positions.slice(0, 3), { ...positions[3], value: null }], booked: { n: 2, value: null } });
  assert.equal(v.total, null);
  assert.equal(v.checks.find((c) => c.what.startsWith('Closed')).ok, null);
  assert.match(v.read, /withheld/);
});

test('drivers rank by size, helpers and drags apart', () => {
  const d = drivers(positions, 1);
  assert.deepEqual(d.up.map((x) => x.sym), ['CCC']);
  assert.deepEqual(d.down.map((x) => x.sym), ['AAA']);
});

test('the curve finds its best close, the distance from it and the deepest fall', () => {
  const c = curveStats([{ date: '2026-01-01', value: 0 }, { date: '2026-01-02', value: 50 }, { date: '2026-01-03', value: -20 }, { date: '2026-01-04', value: 70 }, { date: '2026-01-05', value: 60 }]);
  assert.deepEqual(c.peak, { date: '2026-01-04', value: 70 });
  assert.equal(c.fromPeak, -10);
  assert.deepEqual(c.maxDrawdown, { depth: -70, from: '2026-01-02', to: '2026-01-03' });
});

test('rupees read aloud in lakh and crore', () => {
  assert.equal(rupeesShort(-116381.61), '₹1.16 lakh');
  assert.equal(rupeesShort(10000000), '₹1 crore');
  assert.equal(rupeesShort(6723.85), '₹6,724');
});

test('the read uses only figures the widget shows', () => {
  const v = smartPnl(input);
  assert.equal(readLine(v, true), 'Up ₹190 in all (+1.90% of the ₹10,000 account). Closed trades booked +₹250, but the 2 open ones are ₹60 under water.');
  assert.match(v.read, /below its best close \(\+₹400 on 22 Dec\)/);
});

test('the brief is a valid pnl-brief/1 and a sparkline draws from it', () => {
  const b = brief(smartPnl(input), { site: 'x', name: 'X', href: '/x/' });
  assert.equal(isBrief(b), true);
  assert.equal(isBrief({ ...b, total: 'a' }), false);
  assert.ok(sparkPath(b.curve).d.startsWith('M0 '));
  assert.equal(b.fromPeak.value, -210.25);
});
