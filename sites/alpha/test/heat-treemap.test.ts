import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headerHeight, layoutTreemap, mapLabel } from '../src/lib/heat-treemap.ts';

const groups = [
  { label: 'Big', items: [{ key: 'A1', value: 500 }, { key: 'A2', value: 300 }, { key: 'A3', value: 100 }] },
  { label: 'Small', items: [{ key: 'B1', value: 60 }, { key: 'B2', value: 40 }] },
];

test('frames and tiles fill the canvas: areas are proportional and nothing overlaps', () => {
  const W = 1200, H = 720;
  const { groups: out, total } = layoutTreemap(groups, W, H);
  assert.equal(total, 1000);
  const big = out.find(g => g.label === 'Big')!, small = out.find(g => g.label === 'Small')!;
  // Frame areas follow sector totals (900 vs 100 of 1000), within the layout's rounding.
  const ratio = (big.rect.w * big.rect.h) / (small.rect.w * small.rect.h);
  assert.ok(Math.abs(ratio - 9) < 0.9, `frame area ratio ${ratio} should sit near 9`);
  // Tiles tile their frame's inner box: summed tile area (pre-inset ≈ +gap) ≈ frame − header.
  for (const g of out) {
    const inner = g.rect.w * (g.rect.h - g.headerH);
    const tiled = g.tiles.reduce((s, t) => s + (t.w + 1) * (t.h + 1), 0);
    assert.ok(Math.abs(tiled - inner) / inner < 0.03, `${g.label}: tiles cover the frame's inner box`);
    for (let i = 0; i < g.tiles.length; i++) for (let j = i + 1; j < g.tiles.length; j++) {
      const a = g.tiles[i], b = g.tiles[j];
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      assert.ok(!overlap, `${a.key} and ${b.key} must not overlap`);
    }
    // Tile areas follow company values: A1 (500) is the largest tile on the map.
    const a1 = big.tiles.find(t => t.key === 'A1')!;
    assert.ok(big.tiles.every(t => t.w * t.h <= a1.w * a1.h + 1));
  }
});

test('the layout is deterministic and headers reserve only when the frame can carry one', () => {
  assert.deepEqual(layoutTreemap(groups, 1200, 720), layoutTreemap(groups, 1200, 720));
  assert.equal(headerHeight(80), 21);
  assert.equal(headerHeight(40), 16);
  assert.equal(headerHeight(20), 0);
});

test('a tiny sector keeps a visible frame and a tiny company a sliver, not a void', () => {
  const many = [
    { label: 'Huge', items: [{ key: 'H1', value: 100000 }] },
    { label: 'Tiny', items: [{ key: 'T1', value: 10 }, { key: 'T2', value: 1 }] },
  ];
  const { groups: out } = layoutTreemap(many, 1200, 720);
  const tiny = out.find(g => g.label === 'Tiny')!;
  assert.ok(tiny.rect.w * tiny.rect.h >= 0.004 * 1200 * 720, 'the floor keeps the small sector visible');
  assert.ok(tiny.tiles.every(t => t.w >= 0.5 && t.h >= 0.5), 'every tile keeps a drawable sliver');
});

test('label tiers degrade symbol + name + move → symbol + move → symbol → initial → none', () => {
  assert.equal(mapLabel(200, 90), 'full');
  assert.equal(mapLabel(80, 40), 'mid');
  assert.equal(mapLabel(50, 26), 'sym');
  assert.equal(mapLabel(20, 16), 'init');
  assert.equal(mapLabel(10, 10), 'none');
});
