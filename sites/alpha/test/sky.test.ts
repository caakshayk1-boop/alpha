import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutSky, starRadius, pastRadius, heatColor, seededRandom, type SkyStarInput } from '../src/lib/sky.ts';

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
