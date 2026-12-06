import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heatRows, type HeatRow } from '../src/lib/heat-map.ts';
import { divergences, extremes, sectorContext, sectorRollups } from '../src/lib/heat-insights.ts';
import type { ScreenRow } from '@askakshay/data';

const close = '2026-12-03';
const srow = (p: Partial<ScreenRow>): ScreenRow => ({ sym: 'AAA', sector: 'Finance', mcap_cr: 5000, last_date: close, ...p });
/* A HeatRow built by hand: [sym, name, sector, size, cap, r1d, r1w, price, fromHigh, rsi, sma200Dist, sma200, score, q, g, tech, v] */
const hrow = (sym: string, p: Partial<Record<number, number | null>> & { sector?: string; cap?: number } = {}): HeatRow => {
  const r: unknown[] = [sym, sym + ' Co', p.sector ?? 'Finance', 'mid', p.cap ?? 1000, null, null, null, null, null, null, null, null, null, null, null, null];
  for (const [k, v] of Object.entries(p)) if (!Number.isNaN(Number(k))) r[Number(k)] = v;
  return r as HeatRow;
};

test('heat rows carry the 200-day position and the score parts on the same dated gate', () => {
  const rows = heatRows([
    srow({ sym: 'FRESH', price: 110, sma200: 100, comp: 82.5, q: 90, g: 70, tech: 80, v: 60 }),
    srow({ sym: 'STALE', price: 110, sma200: 100, comp: 82.5, q: 90, stale: true }),
    srow({ sym: 'OLD', price: 110, sma200: 100, comp: 82.5, q: 90, last_date: '2026-12-02' }),
    srow({ sym: 'NOSMA', price: 110, comp: 50 }),
    srow({ sym: 'NOPRICE', sma200: 100, comp: 50 }),
  ], close);
  assert.equal(rows[0][10], 10);            // (110/100 − 1) × 100
  assert.equal(rows[0][11], 100);
  assert.equal(rows[0][12], 82.5);
  assert.deepEqual(rows[0].slice(13, 17), [90, 70, 80, 60]); // the score parts; index 17 is the month move
  assert.equal(rows[1][10], null);          // stale: nothing snapshot-dated is borrowed
  assert.equal(rows[1][12], null);
  assert.equal(rows[2][10], null);          // older close: same
  assert.equal(rows[2][12], null);
  assert.equal(rows[3][10], null);          // no published 200-day average → no position
  assert.equal(rows[3][12], 50);            // the score itself is still carried
  assert.equal(rows[4][10], null);          // no published price → no position
  assert.equal(rows[4][11], 100);
});

test('sector rollups: median move, breadth above the 200-day average, counts — missing stays missing', () => {
  const rows = [
    hrow('A', { 5: 2, 10: 5 }),
    hrow('B', { 5: -1, 10: -3 }),
    hrow('C', { 5: 4, 10: null }),
    hrow('D', { 5: null, 10: 1 }),
    hrow('E', { sector: 'Energy', 5: -2, 10: -8 }),
  ];
  const [fin, energy] = [sectorRollups(rows).find((s) => s.sector === 'Finance')!, sectorRollups(rows).find((s) => s.sector === 'Energy')!];
  assert.equal(fin.n, 4);
  assert.equal(fin.dated, 3);
  assert.equal(fin.medianMove, 2);          // median of −1, 2, 4
  assert.equal(fin.above200N, 3);           // A, B, D carry a position; C does not
  assert.equal(fin.above200Pct, 200 / 3);   // A and D above, B below
  assert.equal(fin.up, 2);
  assert.equal(fin.down, 1);
  assert.equal(energy.medianMove, -2);
  assert.equal(sectorRollups(rows)[0].sector, 'Finance');   // strongest median first
  const none = sectorRollups([hrow('X', {})])[0];
  assert.equal(none.medianMove, null);      // a sector with no dated moves states none
  assert.equal(none.above200Pct, null);
});

test('divergences: the four disagreement patterns, thresholds on their face, biggest first', () => {
  const rows = [
    hrow('BOUNCE', { 5: 2.5, 8: -34, cap: 900 }),
    hrow('BOUNCE2', { 5: 1, 8: -20, cap: 5000 }),
    hrow('NOTBOUNCE', { 5: 0.5, 8: -30 }),          // up too little
    hrow('NOTBOUNCE2', { 5: 3, 8: -19.9 }),         // not deep enough below the high
    hrow('HOLD', { 9: 28, 10: 1.5 }),
    hrow('NOTHOLD', { 9: 25, 10: -0.5 }),           // oversold but below the average
    hrow('HOT', { 9: 74, 8: -1 }),
    hrow('NOTHOT', { 9: 80, 8: -2.5 }),             // hot but not at the high
    hrow('WASH', { 5: -3, 9: 22 }),
    hrow('NOTWASH', { 5: -1.5, 9: 20 }),           // oversold but the fall is small
    hrow('PLAIN', { 5: 0.4, 8: -8, 9: 50, 10: 2 }), // matches nothing
  ];
  const found = divergences(rows);
  assert.deepEqual(found.map((d) => d.kind), ['bounce', 'oversold-holding', 'hot-at-high', 'washed-out']);
  const bounce = found[0];
  assert.equal(bounce.count, 2);
  assert.deepEqual(bounce.names.map((n) => n.row[0]), ['BOUNCE2', 'BOUNCE']);  // larger market value first
  assert.equal(found[1].count, 1);
  assert.equal(found[2].count, 1);
  assert.equal(found[3].count, 1);
  for (const d of found) assert.ok(d.label.length > 0 && d.rule.length > 0);
});

test('divergences: a kind with no matches is absent, and the name list is capped', () => {
  const rows = Array.from({ length: 9 }, (_, i) => hrow('B' + i, { 5: 2, 8: -25, cap: 100 * (i + 1) }));
  const [bounce] = divergences(rows);
  assert.equal(bounce.count, 9);
  assert.equal(bounce.names.length, 6);
  assert.equal(bounce.names[0].row[0], 'B8');
  assert.deepEqual(divergences([hrow('X', { 5: 0.2 })]), []);
});

test('extremes: five ranked lists from the published figures only', () => {
  const rows = [
    hrow('G1', { 5: 5, 9: 81, 8: -0.5, cap: 100 }),
    hrow('G2', { 5: 5, 9: 40, 8: -30, cap: 300 }),   // ties G1 on the day move; larger cap ranks first
    hrow('L1', { 5: -6, 9: 18, 8: -45 }),
    hrow('M1', { 5: 0.5, 9: 55, 8: -12 }),
    hrow('NONE', {}),
  ];
  assert.deepEqual(extremes(rows, 'gainers').map((e) => e.row[0]), ['G2', 'G1', 'M1', 'L1']);
  assert.deepEqual(extremes(rows, 'losers').map((e) => e.row[0]), ['L1', 'M1', 'G2', 'G1']);
  assert.deepEqual(extremes(rows, 'oversold').map((e) => e.row[0]), ['L1', 'G2', 'M1', 'G1']);
  assert.deepEqual(extremes(rows, 'overbought').map((e) => e.row[0]), ['G1', 'M1', 'G2', 'L1']);
  assert.deepEqual(extremes(rows, 'near-high').map((e) => e.row[0]), ['G1', 'M1', 'G2', 'L1']);
  assert.equal(extremes(rows, 'gainers')[0].value, 5);
  assert.equal(extremes(rows, 'gainers', 2).length, 2);
  assert.deepEqual(extremes([], 'gainers'), []);
});

test('sector context: rank inside the sector by the day move, ties share the better rank', () => {
  const rows = [
    hrow('TOP', { 5: 4 }),
    hrow('MID', { 5: 1 }),
    hrow('TIED', { 5: 1 }),
    hrow('LOW', { 5: -2 }),
    hrow('UNDATED', {}),
    hrow('OTHER', { sector: 'Energy', 5: 9 }),
  ];
  assert.deepEqual(sectorContext(rows, 'TOP'), { rank: 1, of: 4, sector: 'Finance', median: 1 });
  assert.deepEqual(sectorContext(rows, 'MID'), { rank: 2, of: 4, sector: 'Finance', median: 1 });
  assert.deepEqual(sectorContext(rows, 'TIED'), { rank: 2, of: 4, sector: 'Finance', median: 1 });
  assert.deepEqual(sectorContext(rows, 'LOW'), { rank: 4, of: 4, sector: 'Finance', median: 1 });
  assert.equal(sectorContext(rows, 'UNDATED'), null);   // no published move → no rank is invented
  assert.equal(sectorContext(rows, 'MISSING'), null);
});
