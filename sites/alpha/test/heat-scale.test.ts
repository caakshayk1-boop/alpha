import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heatColour, heatScaleGradient, MAP_WINDOWS, windowMeta } from '../src/lib/heat-scale.ts';

const rgb = (s: string) => s.match(/\d+/g)!.map(Number);
const distFromNeutral = (s: string) => {
  const [r, g, b] = rgb(s), [nr, ng, nb] = rgb(heatColour(0, 5).bg);
  return Math.hypot(r - nr, g - ng, b - nb);
};

test('zero is exactly the neutral, and the windows carry fixed printed caps', () => {
  assert.equal(heatColour(0, 5).bg, 'rgb(236, 233, 225)');
  assert.deepEqual(MAP_WINDOWS.map(w => [w.key, w.cap]), [['day', 5], ['week', 10], ['month', 20]]);
  assert.equal(windowMeta('month').cap, 20);
});

test('saturation grows monotonically with the move and clamps at the cap', () => {
  for (const sign of [1, -1]) {
    let last = -1;
    for (const m of [0.2, 1, 2, 3.5, 5]) {
      const d = distFromNeutral(heatColour(sign * m, 5).bg);
      assert.ok(d > last, `${sign * m}% should be further from neutral than the previous step`);
      last = d;
    }
    assert.equal(heatColour(sign * 42, 5).bg, heatColour(sign * 5, 5).bg);
  }
});

test('up and down reach the family print inks at full strength', () => {
  assert.equal(heatColour(5, 5).bg, 'rgb(11, 107, 67)');   // #0B6B43, the printed gain green
  assert.equal(heatColour(-5, 5).bg, 'rgb(163, 34, 27)');  // #A3221B, the printed loss red
});

test('text colour follows the tile luminance: ink on pale tiles, white on saturated ones', () => {
  assert.equal(heatColour(0, 5).fg, '#131A33');
  assert.equal(heatColour(0.5, 5).fg, '#131A33');
  assert.equal(heatColour(5, 5).fg, '#FFFFFF');
  assert.equal(heatColour(-5, 5).fg, '#FFFFFF');
  assert.equal(heatColour(-20, 20).fg, '#FFFFFF');
});

test('the legend gradient is built from the same scale the tiles wear', () => {
  const g = heatScaleGradient(5);
  assert.ok(g.startsWith(`linear-gradient(90deg, ${heatColour(-5, 5).bg} 0%`));
  assert.ok(g.includes(`${heatColour(0, 5).bg} 50%`));
  assert.ok(g.endsWith(`${heatColour(5, 5).bg} 100%)`));
});
