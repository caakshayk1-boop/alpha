import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanPoints, clampIndex, forecastReadout, crossingIndex } from '../src/forecast-path.mjs';
import { donutArcs, shareText, DONUT_GAP } from '../src/alloc-donut.mjs';
import { cleanSeries, barWindow, barHeights } from '../src/delta-bars.mjs';

/* The Construct patterns' pure halves (DESIGN.md §8.5): the slider reads a path, it never
   recomputes one; the donut's shares are the segments' own amounts; the bars' delta is the
   window's last point against its first. These tests pin those three contracts. */

const path = [
  { label: 'Today', value: 100, valueText: '₹100' },
  { label: 'Jan 2027', value: 150, valueText: '₹150' },
  { label: 'Jan 2028', value: 260, valueText: '₹260' },
];

test('forecast: a readout is a point of the path, read — the same object back', () => {
  const r = forecastReadout(path, 1);
  assert.equal(r.point, path[1]);
  assert.equal(r.isFirst, false);
  assert.equal(forecastReadout(path, 0).isFirst, true);
  assert.equal(forecastReadout(path, 2).isLast, true);
});

test('forecast: the index is clamped to the path, and a one-point path has no readout', () => {
  assert.equal(clampIndex(path, -4), 0);
  assert.equal(clampIndex(path, 99), 2);
  assert.equal(forecastReadout([path[0]], 0), null);
  assert.equal(forecastReadout([], 0), null);
  assert.deepEqual(cleanPoints([path[0], { label: 'x' }, null, { label: 'y', value: 'z', valueText: '?' }]), [path[0]]);
});

test('forecast: the crossing is the first point at or past the target, or absent', () => {
  assert.equal(crossingIndex(path, 100), 0);
  assert.equal(crossingIndex(path, 200), 2);
  assert.equal(crossingIndex(path, 999), -1);
  assert.equal(crossingIndex(path, NaN), -1);
});

const segs = [
  { id: 'spend', label: 'Spending', amount: 80000, amountText: '₹80,000' },
  { id: 'save', label: 'Saving', amount: 70000, amountText: '₹70,000' },
];

test('donut: shares are the amounts over their own total, and the arcs tile the circle', () => {
  const { total, circumference: C, arcs } = donutArcs(segs, 10);
  assert.equal(total, 150000);
  assert.ok(Math.abs(arcs[0].share - 80000 / 150000) < 1e-12);
  assert.ok(Math.abs(arcs[1].share - 70000 / 150000) < 1e-12);
  assert.equal(arcs[0].offset, 0);
  assert.ok(Math.abs(arcs[1].offset - arcs[0].share * C) < 1e-9);
  assert.ok(Math.abs(arcs[0].len + DONUT_GAP - arcs[0].share * C) < 1e-9, 'each arc leaves exactly the gap');
});

test('donut: a single segment takes the whole circle with no gap; empty amounts are excluded, not drawn', () => {
  const one = donutArcs([segs[0]], 10);
  assert.equal(one.arcs.length, 1);
  assert.ok(Math.abs(one.arcs[0].len - one.circumference) < 1e-9);
  const withZero = donutArcs([...segs, { id: 'none', label: 'Nothing', amount: 0, amountText: '₹0' }], 10);
  assert.deepEqual(withZero.arcs.map((a) => a.id), ['spend', 'save']);
  assert.deepEqual(withZero.excluded.map((s) => s.id), ['none']);
  assert.equal(donutArcs([{ id: 'z', label: 'Zero', amount: 0 }]).arcs.length, 0);
  assert.equal(shareText(0.466), '47%');
  assert.equal(shareText(0.004), 'less than 1%');
  assert.equal(shareText(0), '0%');
});

const series = [
  { date: '2026-11-27', value: 100 },
  { date: '2026-11-30', value: 102 },
  { date: '2026-12-01', value: 101 },
  { date: '2026-12-02', value: 105 },
  { date: '2026-12-03', value: 104 },
  { date: '2026-12-04', value: 110 },
];

test('bars: the window is the last N points and the delta is last against first', () => {
  const w = barWindow(series, 5);
  assert.equal(w.points.length, 5);
  assert.equal(w.first.value, 102);
  assert.equal(w.last.value, 110);
  assert.ok(Math.abs(w.deltaPct - (110 / 102 - 1) * 100) < 1e-12);
  const down = barWindow([{ date: '2026-12-03', value: 110 }, { date: '2026-12-04', value: 99 }], 5);
  assert.ok(Math.abs(down.deltaPct - -10) < 1e-9);
});

test('bars: too little series is no window, and dirty points never enter it', () => {
  assert.equal(barWindow([series[0]], 5), null);
  assert.equal(barWindow([], 5), null);
  assert.equal(barWindow(series, 1), null);
  const dirty = cleanSeries([...series, { date: '2026-12-05', value: NaN }, { date: '2026-12-06', value: -3 }, { value: 5 }]);
  assert.equal(dirty.length, 6);
  const dup = cleanSeries([{ date: '2026-12-04', value: 1 }, { date: '2026-12-04', value: 2 }]);
  assert.equal(dup[0].value, 2, 'a corrected print supersedes');
});

test('bars: heights stay inside the plot, the low bar keeps the floor, the high bar is full', () => {
  const h = barHeights(series);
  assert.equal(h.length, 6);
  assert.ok(h.every((x) => x >= 14 && x <= 100));
  assert.equal(Math.min(...h), 14);
  assert.equal(Math.max(...h), 100);
  assert.deepEqual(barHeights([{ value: 7 }, { value: 7 }]), [100, 100], 'a flat window is full-height, not a row of stubs');
});
