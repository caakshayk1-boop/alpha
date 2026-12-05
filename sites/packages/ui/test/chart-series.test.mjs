import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { smaAt, rsiAt, valueDomain, lineSegments, areaSegments } from '../src/chart-series.ts';

/* The family's one chart mathematics (5 Dec 2026): the values are pinned here once, and every
   surface (Alpha company + Board, Tripwire day chart, Rulebook curve) reads them from this module,
   so an average or an RSI can never disagree between sites. */

test('smaAt: null until the span exists, then the simple mean of the last span values', () => {
  assert.deepEqual(smaAt([100, 110, 120], 2), [null, 105, 115]);
  assert.deepEqual(smaAt([5, 6], 3), [null, null]);
  assert.deepEqual(smaAt([7, 7, 7, 7], 4), [null, null, null, 7]);
  assert.deepEqual(smaAt([1, 2, 3], 0), [null, null, null]);
});

test('rsiAt: Wilder seeding and smoothing, the values Alpha already publishes', () => {
  assert.deepEqual(rsiAt([10, 10, 10, 11, 10], 2), [null, null, 50, 100, 100 - 100 / 1.5]);
  assert.deepEqual(rsiAt([4, 3, 2], 2), [null, null, 0]);
  assert.deepEqual(rsiAt([5, 6, 7, 8], 14), [null, null, null, null]);
  const flat = rsiAt(Array.from({ length: 20 }, () => 42));
  assert.equal(flat[14], 50);
  assert.equal(flat[19], 50);
});

test('rsiAt: a series shorter than span + 1 values is all null — the designed absence', () => {
  assert.ok(rsiAt(Array.from({ length: 14 }, (_, i) => i)).every((v) => v === null));
  assert.ok(rsiAt(Array.from({ length: 15 }, (_, i) => i)).at(-1) === 100);
});

test('valueDomain covers every series and reference, padded, and survives empties', () => {
  const d = valueDomain([[10, 20], [null, 15]], [5]);
  assert.ok(d.lo < 5 && d.hi > 20);
  assert.deepEqual(valueDomain([[]]), { lo: 0, hi: 1 });
  const flat = valueDomain([[50, 50]]);
  assert.ok(flat.lo < 50 && flat.hi > 50);
});

test('lineSegments: nulls break the line, never interpolated across', () => {
  const x = (i) => i * 10, y = (v) => 100 - v;
  assert.deepEqual(lineSegments([10, null, 30], x, y), ['0,90', '20,70']);
  assert.deepEqual(lineSegments([10, 20], x, y), ['0,90 10,80']);
  assert.deepEqual(lineSegments([null, null], x, y), []);
});

test('areaSegments: one polygon per unbroken run, closed on the baseline', () => {
  const x = (i) => i * 10, y = (v) => 100 - v;
  assert.deepEqual(areaSegments([10, 20], x, y, 100), ['0,100 0,90 10,80 10,100']);
  assert.equal(areaSegments([10, null, 30], x, y, 100).length, 2);
});

test('the shared component carries the family contract', () => {
  const tsx = readFileSync(new URL('../src/components/SeriesChart.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/components/series-chart.css', import.meta.url), 'utf8');
  assert.match(tsx, /from '\.\.\/chart-series\.ts'/, 'the component draws with the shared mathematics, not a copy');
  assert.match(tsx, /onPointerMove/, 'the crosshair scrubs by pointer');
  assert.match(tsx, /ArrowLeft/, 'the crosshair answers the keyboard');
  assert.match(tsx, /aria-live="polite"/, 'the readout is announced');
  assert.match(css, /touch-action: pan-y/, 'vertical page scroll survives a touch over the chart');
  assert.doesNotMatch(css, /transition\s*:|animation\s*:|@keyframes/, 'scrubbing is not motion: nothing in the chart animates');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}/, 'chart colours come from the family tokens only');
});
