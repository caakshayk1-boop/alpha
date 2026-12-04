import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basisFigure, basisMoves, basisTone, heatRows, type HeatRow } from '../src/lib/heat-map.ts';
import type { ScreenRow } from '@askakshay/data';

const close = '2026-12-03';
const row = (p: Partial<ScreenRow>): ScreenRow => ({ sym: 'AAA', sector: 'Finance', mcap_cr: 5000, last_date: close, ...p });

test('heat rows carry the 52-week-high distance and RSI on the same dated gate as the close move', () => {
  const rows = heatRows([
    row({ sym: 'FRESH', r1d: 1, from_high: -12.5, rsi: 62 }),
    row({ sym: 'STALE', r1d: 1, from_high: -3, rsi: 40, stale: true }),
    row({ sym: 'OLD', r1d: 1, from_high: -3, rsi: 40, last_date: '2026-12-02' }),
    row({ sym: 'NONE', r1d: 1 }),
  ], close);
  assert.equal(rows[0][8], -12.5);
  assert.equal(rows[0][9], 62);
  assert.equal(rows[1][8], null);
  assert.equal(rows[1][9], null);
  assert.equal(rows[2][8], null);
  assert.equal(rows[3][8], null);
  assert.equal(rows[3][9], null);
});

test('basis tones: fixed bands per basis, one meaning per colour', () => {
  assert.deepEqual([0, -1, -4, -8, -15, -30, -50].map((v) => basisTone('high', v)), ['u3', 'u2', 'u1', 'z', 'd1', 'd2', 'd3']);
  assert.deepEqual([85, 70, 60, 50, 40, 20].map((v) => basisTone('rsi', v)), ['u3', 'u3', 'u2', 'z', 'd1', 'd3']);
  assert.equal(basisTone('change', 3), 'u3');
});

test('basis figures: RSI is a plain number, never a percentage', () => {
  assert.equal(basisFigure('rsi', 62.4), '62');
  assert.equal(basisFigure('high', -12.34), '−12.3%');
  assert.equal(basisFigure('high', 0), '0.0%');
  assert.equal(basisFigure('change', 1.5), '+1.50%');
});

test('basis moves: only companies the screen published the figure for are coloured', () => {
  const rows = heatRows([
    row({ sym: 'A', from_high: -5, rsi: 55 }),
    row({ sym: 'B', from_high: null, rsi: 30 }),
    row({ sym: 'C', from_high: -20, rsi: null }),
  ], close);
  assert.deepEqual(basisMoves(rows, 'high').map((m) => [m.row[0], m.move, m.t]), [['A', -5, null], ['C', -20, null]]);
  assert.deepEqual(basisMoves(rows, 'rsi').map((m) => m.row[0]), ['A', 'B']);
  assert.deepEqual(basisMoves(rows, 'change'), []);
  const manual: HeatRow[] = [['X', 'X Co', 'Finance', 'mid', 100, null, null, null, -1, 44]];
  assert.equal(basisMoves(manual, 'rsi')[0].move, 44);
});
