import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutSky, starRadius, pastRadius, heatColor, seededRandom, twinkleProfile, twinkleAt, exceptionalMovers, type SkyStarInput } from '../src/lib/sky.ts';

const row = (sym: string, sector: string | null, comp: number | null, extra: Partial<SkyStarInput> = {}): SkyStarInput => ({
  sym, name: sym, sector, comp, rsi: 50, r1d: 0.5, dComp: 1, price: 100, mcap: 1000, lastDate: '2026-12-02', stale: false, ...extra,
});
const universe = (): SkyStarInput[] => {
  const out: SkyStarInput[] = [];
  for (let s = 0; s < 6; s++) for (let i = 0; i < 40; i++)
    out.push(row(`S${s}N${i}`, `Sector ${s}`, i === 0 ? null : (i * 7 + s) % 101));
  out.push(row('NOSECTOR', null, 55));
  return out;
};

test('the layout is deterministic: the same screen draws the same sky', () => {
  const a = layoutSky(universe()), b = layoutSky(universe());
  assert.deepEqual(a.stars.map((s) => [s.x, s.y]), b.stars.map((s) => [s.x, s.y]));
  assert.deepEqual(a.links, b.links);
});

test('every star is placed, finite, and inside the world', () => {
  const l = layoutSky(universe());
  assert.equal(l.stars.length, 241);
  for (const s of l.stars) {
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y));
    assert.ok(s.x >= 0 && s.x <= l.width && s.y >= 0 && s.y <= l.height);
  }
});

test('constellation links join stars of one sector only, and every endpoint exists', () => {
  const l = layoutSky(universe());
  for (const [a, b] of l.links) {
    assert.ok(l.stars[a] && l.stars[b]);
    assert.equal(l.stars[a].sectorIndex, l.stars[b].sectorIndex);
  }
  assert.ok(l.links.length > 0);
});

test('constellations do not overlap: centres stay at least the sum of radii apart (within tolerance)', () => {
  const l = layoutSky(universe());
  for (let i = 0; i < l.sectors.length; i++) for (let j = i + 1; j < l.sectors.length; j++) {
    const a = l.sectors[i], b = l.sectors[j];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    assert.ok(d >= (a.radius + b.radius) * 0.92, `${a.name} / ${b.name}: ${d}`);
  }
});

test('brightness grows with the score; a missing score is the faintest star, not zero-size', () => {
  assert.ok(starRadius(90) > starRadius(50));
  assert.ok(starRadius(50) > starRadius(10));
  assert.ok(starRadius(null) > 0 && starRadius(null) < starRadius(5));
});

test('past brightness follows distance from the average and clamps', () => {
  assert.ok(pastRadius(30) > pastRadius(0));
  assert.ok(pastRadius(0) > pastRadius(-30));
  assert.equal(pastRadius(400), pastRadius(40));
  assert.ok(pastRadius(null) > 0);
});

test('heat: cold RSI burns blue, neutral burns white, hot RSI burns ember; missing heat is null', () => {
  const cold = heatColor('rsi', { rsi: 5, r1d: null, dComp: null })!;
  const mid = heatColor('rsi', { rsi: 50, r1d: null, dComp: null })!;
  const hot = heatColor('rsi', { rsi: 95, r1d: null, dComp: null })!;
  assert.ok(cold[2] > cold[0], 'cold is blue-dominant');
  assert.ok(Math.abs(mid[0] - mid[2]) < 20 && mid[2] > 200, 'neutral is warm star-white');
  assert.ok(hot[0] > hot[2] + 60, 'hot is red-dominant');
  assert.equal(heatColor('rsi', { rsi: null, r1d: 1, dComp: 1 }), null);
  assert.equal(heatColor('day', { rsi: 40, r1d: null, dComp: 1 }), null);
  assert.equal(heatColor('score', { rsi: 40, r1d: 1, dComp: null }), null);
});

test('the seeded random is stable and bounded', () => {
  const a = seededRandom('RELIANCE'), b = seededRandom('RELIANCE');
  for (let i = 0; i < 5; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});

test('every link knows its constellation, so the reveal can draw sector by sector', () => {
  const l = layoutSky(universe());
  assert.equal(l.linkSector.length, l.links.length);
  l.links.forEach(([a], i) => assert.equal(l.linkSector[i], l.stars[a].sectorIndex));
});

test('twinkle is the star’s own: stable per symbol, slow, and never deeper than a fifth', () => {
  const a = twinkleProfile('TCS'), b = twinkleProfile('TCS'), c = twinkleProfile('INFY');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(a.periodMs >= 1900 && a.periodMs <= 4300);
  assert.ok(a.depth >= 0.10 && a.depth <= 0.22);
  let min = 1, max = 0;
  for (let t = 0; t < 20000; t += 137) { const m = twinkleAt(a, t); min = Math.min(min, m); max = Math.max(max, m); }
  assert.ok(max <= 1.0001 && min >= 1 - a.depth - 0.001, `twinkle stays within [1−depth, 1]: ${min}..${max}`);
});

test('a shooting star is earned: only a dated, unstale move past the 99th percentile and the 5% floor streaks', () => {
  const rows: SkyStarInput[] = [];
  for (let i = 0; i < 200; i++) rows.push(row(`N${i}`, 'S', 50, { r1d: (i % 9 - 4) * 0.4, lastDate: '2026-12-02' }));
  rows.push(row('BIGUP', 'S', 80, { r1d: 12.5, lastDate: '2026-12-02' }));
  rows.push(row('BIGDOWN', 'S', 30, { r1d: -9.4, lastDate: '2026-12-02' }));
  rows.push(row('STALEUP', 'S', 90, { r1d: 21, lastDate: '2026-12-02', stale: true }));
  rows.push(row('OLDUP', 'S', 90, { r1d: 21, lastDate: '2026-11-27' }));
  const m = exceptionalMovers(rows, '2026-12-02');
  assert.equal(m.dated, 202);
  assert.ok(m.threshold >= 5);
  assert.equal(m.up?.sym, 'BIGUP');
  assert.equal(m.down?.sym, 'BIGDOWN');
});

test('a flat night draws no shooting stars, and neither does a thin one', () => {
  const flat: SkyStarInput[] = [];
  for (let i = 0; i < 300; i++) flat.push(row(`F${i}`, 'S', 50, { r1d: (i % 5 - 2) * 0.3, lastDate: '2026-12-02' }));
  const m = exceptionalMovers(flat, '2026-12-02');
  assert.equal(m.up, null); assert.equal(m.down, null);
  const thin = exceptionalMovers(flat.slice(0, 20), '2026-12-02');
  assert.equal(thin.up, null); assert.equal(thin.dated, 20);
  assert.equal(exceptionalMovers(flat, null).dated, 0);
});
