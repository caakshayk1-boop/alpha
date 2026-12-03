import test from 'node:test';
import assert from 'node:assert/strict';
import { comparePositionValues, openNetPercent, setPositionSort, parsePositionView, positionSearchShortcut, parseWatchList, toggleWatch } from '../src/components/position-table.mjs';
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

test('saved view validates its version, result, method, and actual sortable column', () => {
  const valid = { version: 1, query: 'TCS', method: 'Momentum', result: 'flat', column: 'netAmount', direction: 'ascending' };
  const parse = (value) => parsePositionView(JSON.stringify(value), ['Momentum'], ['netAmount']);
  const { version, ...choice } = valid;
  assert.deepEqual(parse(valid), choice);
  assert.deepEqual(parse({...valid, query:'x'.repeat(250), method:'Old', result:'sold', column:'gone'}), {query:'x'.repeat(120), method:'', result:'', column:'', direction:''});
  assert.equal(parse({...valid, version:2}), null);
  assert.equal(parsePositionView('broken', [], []), null);
  assert.equal(parse({...valid, query:'x'.repeat(3000)}), null);
});
test('slash shortcut leaves native and custom editing, modifiers, and handled events alone', () => {
  assert.equal(positionSearchShortcut({key:'/'}), true);
  for (const field of ['ctrlKey','metaKey','altKey','shiftKey','repeat','isComposing','defaultPrevented'])
    assert.equal(positionSearchShortcut({key:'/', [field]:true}), false);
  assert.equal(positionSearchShortcut({key:'/', composedPath:()=>[{isContentEditable:true}]}), false);
  assert.equal(positionSearchShortcut({key:'/', target:{closest:()=>({})}}), false);
  assert.equal(positionSearchShortcut({key:'f'}), false);
});
test('the watch list parses defensively and toggles by id', () => {
  assert.deepEqual(parseWatchList('["TCS","INFY","TCS"]'), ['TCS', 'INFY']);
  assert.deepEqual(parseWatchList('broken'), []);
  assert.deepEqual(parseWatchList('{"a":1}'), []);
  assert.deepEqual(parseWatchList(null), []);
  assert.deepEqual(parseWatchList('["TCS", 4, ""]'), ['TCS']);
  assert.deepEqual(toggleWatch(['TCS'], 'INFY'), ['TCS', 'INFY']);
  assert.deepEqual(toggleWatch(['TCS', 'INFY'], 'TCS'), ['INFY']);
});
