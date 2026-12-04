import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gaugeDots, gaugeBox, gaugeFraction, gaugeLit } from '../src/gauge.mjs';

test('gauge geometry: three rings on one semicircle box, t runs 0 to 1 on every ring', () => {
  const dots = gaugeDots(3, 13, 62, 15, 5);
  const box = gaugeBox(3, 62, 15, 5);
  assert.equal(box.w, 194);
  assert.equal(box.h, 102);
  assert.equal(dots.length, 13 + 16 + 19);
  for (const ring of [0, 1, 2]) {
    const rd = dots.filter((d) => d.ring === ring);
    assert.equal(rd[0].t, 0);
    assert.equal(rd.at(-1).t, 1);
    assert.ok(rd.every((d) => d.x >= 0 && d.x <= box.w && d.y >= 0 && d.y <= box.h));
  }
});

test('gauge fraction: missing stays missing, over-max lights the whole arc', () => {
  assert.equal(gaugeFraction(null, 100), null);
  assert.equal(gaugeFraction(undefined, 100), null);
  assert.equal(gaugeFraction(50, 100), 0.5);
  assert.equal(gaugeFraction(140, 100), 1);
  assert.equal(gaugeFraction(-3, 100), 0);
  assert.equal(gaugeFraction(10, 0), null);
});

test('gauge lighting: nothing at zero, the first dot for any measured value', () => {
  assert.equal(gaugeLit(0, 0), false);
  assert.equal(gaugeLit(0, null), false);
  assert.equal(gaugeLit(0, 0.01), true);
  assert.equal(gaugeLit(0.5, 0.5), true);
  assert.equal(gaugeLit(0.51, 0.5), false);
  assert.equal(gaugeLit(1, 1), true);
});
