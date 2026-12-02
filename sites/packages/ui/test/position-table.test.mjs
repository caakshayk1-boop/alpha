import test from 'node:test';
import assert from 'node:assert/strict';
import { comparePositionValues, openNetPercent, setPositionSort } from '../src/components/position-table.mjs';
test('numbers, negatives and zero sort numerically, with missing after every value', () => {
  const list=['7','-2','','0','101',undefined,'NaN'];
  assert.deepEqual([...list].sort((a,b)=>comparePositionValues(a,b,true,'ascending')), ['-2','0','7','101','','NaN',undefined]);
  assert.deepEqual([...list].sort((a,b)=>comparePositionValues(a,b,true,'descending')), ['101','7','0','-2','','NaN',undefined]);
});
test('text sorts naturally, with ISO dates staying chronological', () => {
  assert.ok(comparePositionValues('ABC2','abc10',false,'ascending') < 0);
  assert.ok(comparePositionValues('2026-02-01','2026-11-01',false,'ascending') < 0);
});
test('remaining cost basis is explicit; missing costs are not zeros', () => {
  assert.equal(openNetPercent(25, 50, 50), 1);
  assert.equal(openNetPercent(-25, 50, 50), -1);
  assert.equal(openNetPercent(0, 50, 50), 0);
  for (const args of [[undefined, 50, 50], [25, 0, 50], [25, 50, null], [25, 50, 0], [25, 1e180, 1e180]]) assert.equal(openNetPercent(...args), null);
});
test('sort keys follow the raw displayed value, including restoration to missing', () => {
  const cell = { dataset: {} };
  setPositionSort(cell, 0); assert.equal(cell.dataset.posSort, '0');
  setPositionSort(cell, -8.55); assert.equal(cell.dataset.posSort, '-8.55');
  setPositionSort(cell, NaN); assert.equal(cell.dataset.posSort, '');
  setPositionSort(cell, null); assert.equal(cell.dataset.posSort, '');
  setPositionSort(cell, '2026-12-02'); assert.equal(cell.dataset.posSort, '2026-12-02');
});
