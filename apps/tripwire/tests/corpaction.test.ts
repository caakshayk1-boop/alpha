import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectBreaks, levelBasis, type DayBar } from '../src/corpaction.ts';

const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 1000 - 19800 + 9.25 * 3600;
const b = (iso: string, o: number, c: number): DayBar => ({ t: day(iso), o, c });

test('a 1:1 bonus (the price halves overnight) is found and named; ordinary days, even at the 20% band, are not', () => {
  const bars = [b('2026-11-26', 1790, 1800), b('2026-11-27', 1800, 1801), b('2026-11-30', 900, 950), b('2026-12-01', 951, 960)];
  const f = detectBreaks(bars); assert.equal(f.length, 1); assert.equal(f[0].day, '2026-11-30'); assert.equal(f[0].ratio, 0.5); assert.match(f[0].label, /bonus/);
  assert.equal(detectBreaks([b('2026-11-26', 100, 100), b('2026-11-27', 80, 81), b('2026-11-30', 97, 99)]).length, 0, 'a 20% gap is trading, not an action');
});
test('other ratios: a 1:2 bonus (two thirds) and a 1-for-10 consolidation; a 45% crash that matches no ratio is left alone', () => {
  assert.equal(detectBreaks([b('2026-11-26', 300, 300), b('2026-11-27', 200, 205)])[0].ratio, 2 / 3);
  assert.equal(detectBreaks([b('2026-11-26', 4, 4), b('2026-11-27', 40, 41)])[0].ratio, 10);
  assert.equal(detectBreaks([b('2026-11-26', 100, 100), b('2026-11-27', 55, 56)]).length, 0);
});
test('levelBasis: the TECHM case (not re-quoted, then halved) is broken; a re-quoted history gives its factor; no action is same', () => {
  const raw = [b('2026-11-03', 1780, 1789.1), b('2026-11-04', 1790, 1795), b('2026-11-30', 898, 950)];
  const x = levelBasis(raw, '2026-11-03', 1789.1); assert.equal(x.state, 'broken'); assert.equal(x.breaks[0].day, '2026-11-30');
  const adj = [b('2026-11-03', 890, 894.55), b('2026-11-04', 895, 897.5), b('2026-11-30', 898, 950)];
  const y = levelBasis(adj, '2026-11-03', 1789.1); assert.equal(y.state, 'requoted'); assert.ok(Math.abs(y.factor - 0.5) < 0.001);
  assert.equal(levelBasis(raw.slice(0, 2), '2026-11-03', 1789.1).state, 'same');
  assert.equal(levelBasis(raw, '2026-10-01', 1789.1).state, 'unknown');
});
