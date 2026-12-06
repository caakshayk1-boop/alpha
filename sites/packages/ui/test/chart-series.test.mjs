import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { smaAt, rsiAt, valueDomain, lineSegments, areaSegments, validCandle, istDayKey, rollupBars, aggregateHours, parseLayerPrefs, layerOn } from '../src/chart-series.ts';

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

test('validCandle: the four prices must exist, be positive, and bracket open and close', () => {
  assert.equal(validCandle(10, 12, 9, 11), true);
  assert.equal(validCandle(10, 12, 9, null), false);
  assert.equal(validCandle(10, 12, 0, 11), false);
  assert.equal(validCandle(10, 10.5, 9, 11), false, 'a close above the high is not a candle');
  assert.equal(validCandle(10, 12, 10.5, 11), false, 'a low above the open is not a candle');
});

test('istDayKey reads the IST calendar, not UTC', () => {
  // 2026-12-04T19:00:00Z is 2026-12-05 00:30 in India.
  assert.equal(istDayKey(Date.parse('2026-12-04T19:00:00Z') / 1000), '2026-12-05');
  assert.equal(istDayKey(Date.parse('2026-12-04T03:45:00Z') / 1000), '2026-12-04');
});

const dayBar = (day, o, h, l, c) => ({ t: Date.parse(`${day}T03:45:00Z`) / 1000, o, h, l, c });

test('rollupBars: a week is first open, highest high, lowest low, last close; the partial first period is dropped', () => {
  const bars = [
    dayBar('2026-11-25', 10, 12, 9, 11),   // Wednesday of week 1 (history begins mid-week)
    dayBar('2026-11-27', 11, 13, 10, 12),  // Friday of week 1
    dayBar('2026-11-30', 12, 14, 11, 13),  // Monday of week 2
    dayBar('2026-12-02', 13, 15, 12, 12),  // Wednesday of week 2
  ];
  const w = rollupBars(bars, 'weekly');
  assert.equal(w.length, 1, 'week 1 is dropped as partial; week 2 remains');
  assert.deepEqual([w[0].o, w[0].h, w[0].l, w[0].c], [12, 15, 11, 12]);
  assert.equal(w[0].t, bars[3].t, 'the rolled bar is stamped with its last day');
  const m = rollupBars(bars, 'monthly');
  assert.equal(m.length, 1, 'November is dropped as partial; December remains');
  assert.deepEqual([m[0].o, m[0].h, m[0].l, m[0].c], [13, 15, 12, 12]);
  assert.deepEqual(rollupBars(bars, 'daily'), bars, 'daily is the bars themselves');
});

test('aggregateHours: buckets of N consecutive bars inside one IST day, never across days', () => {
  const at = (day, hh, mm, o, h, l, c) => ({ t: Date.parse(`${day}T${hh}:${mm}:00Z`) / 1000, o, h, l, c });
  // IST 09:15 = 03:45Z; hourly stamps 03:45, 04:45, ... A day of 5 hourly bars at 4h -> buckets of 4 + 1.
  const bars = [
    at('2026-12-04', '03', '45', 10, 12, 9, 11), at('2026-12-04', '04', '45', 11, 13, 10, 12),
    at('2026-12-04', '05', '45', 12, 12, 8, 9), at('2026-12-04', '06', '45', 9, 11, 9, 10),
    at('2026-12-04', '07', '45', 10, 14, 10, 13),
    at('2026-12-05', '03', '45', 20, 21, 19, 20),
  ];
  const b4 = aggregateHours(bars, 4);
  assert.equal(b4.length, 3, 'day 1 gives 4+1, day 2 starts a fresh bucket');
  assert.deepEqual([b4[0].o, b4[0].h, b4[0].l, b4[0].c], [10, 13, 8, 10]);
  assert.equal(b4[0].t, bars[0].t, 'a bucket is stamped with its first bar');
  assert.deepEqual([b4[1].o, b4[1].h, b4[1].l, b4[1].c], [10, 14, 10, 13], 'the tail bucket is the real remainder, unpadded');
  assert.deepEqual([b4[2].o, b4[2].c], [20, 20]);
  assert.deepEqual(aggregateHours(bars, 1), bars, 'a bucket of one is the bar itself');
});

test('parseLayerPrefs: only version-1 boolean choices for known ids survive', () => {
  const raw = JSON.stringify({ version: 1, layers: { rsi: true, levels: false, bogus: true, compare: 'yes' } });
  assert.deepEqual(parseLayerPrefs(raw, ['rsi', 'levels', 'compare']), { rsi: true, levels: false });
  assert.deepEqual(parseLayerPrefs(null, ['rsi']), {});
  assert.deepEqual(parseLayerPrefs('not json', ['rsi']), {});
  assert.deepEqual(parseLayerPrefs(JSON.stringify({ version: 2, layers: { rsi: true } }), ['rsi']), {}, 'a future version reads as no choices kept');
  assert.deepEqual(parseLayerPrefs(JSON.stringify({ version: 1, layers: [true] }), ['rsi']), {}, 'an array is not a layers record');
});

test('layerOn: a kept choice wins; otherwise the surface defaults decide; all-off is clean', () => {
  assert.equal(layerOn(null, [], 'rsi'), false, 'indicators default off');
  assert.equal(layerOn(null, ['levels', 'markers'], 'levels'), true, 'a surface subject defaults on');
  assert.equal(layerOn({ levels: false }, ['levels'], 'levels'), false, 'the reader can take the subject out');
  assert.equal(layerOn({ rsi: true }, [], 'rsi'), true, 'the reader can put an indicator in');
  const allOff = { rsi: false, compare: false, levels: false, markers: false, prevclose: false, 'ma:X': false };
  for (const id of Object.keys(allOff)) assert.equal(layerOn(allOff, ['levels', 'markers', 'compare', 'prevclose'], id), false, 'every layer off returns the clean default');
});

test('the shared component carries the family contract', () => {
  const tsx = readFileSync(new URL('../src/components/SeriesChart.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/components/series-chart.css', import.meta.url), 'utf8');
  assert.match(tsx, /from '\.\.\/chart-series\.ts'/, 'the component draws with the shared mathematics, not a copy');
  assert.match(tsx, /onPointerMove/, 'the crosshair scrubs by pointer');
  assert.match(tsx, /ArrowLeft/, 'the crosshair answers the keyboard');
  assert.match(tsx, /aria-live="polite"/, 'the readout is announced');
  assert.match(tsx, /sc-opts-btn/, 'the chart carries its one Options control (§8.7)');
  assert.match(tsx, /aria-expanded={optsOpen}/, 'the Options control states its panel');
  assert.match(tsx, /type="checkbox"/, 'each layer is a native switch: keyboard and touch alike');
  assert.match(css, /\.sc-opt \{[^}]*min-height: 44px/, 'each Options switch is a full touch target');
  assert.match(css, /touch-action: pan-y/, 'vertical page scroll survives a touch over the chart');
  assert.doesNotMatch(css, /transition\s*:|animation\s*:|@keyframes/, 'scrubbing is not motion: nothing in the chart animates');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}/, 'chart colours come from the family tokens only');
});
