import test from 'node:test';
import assert from 'node:assert/strict';
import { tabFromHash, tabOf } from '../src/components/page-tabs.mjs';

const inside = (id) => ({ closest: () => ({ dataset: { ptab: id } }) }), outside = { closest: () => null };
test('an address opens the tab it names or the tab its heading sits in', () => {
  const ids = ['open', 'money'], page = { 'op-h': inside('open'), cal: inside('money'), foot: outside }, find = (id) => page[id] ?? null;
  assert.equal(tabFromHash('#tab-money', ids, find), 'money');
  assert.equal(tabFromHash('#cal', ids, find), 'money');
  assert.equal(tabFromHash('#foot', ids, find), null);
  assert.equal(tabFromHash('#tab-gone', ids, find), null);
  assert.equal(tabFromHash('#nowhere', ids, find), null);
  assert.equal(tabFromHash('', ids, find), null);
  assert.equal(tabFromHash('#%E0%A4%A', ids, find), null);
  assert.equal(tabOf(null), null);
});
