import assert from 'node:assert/strict';
import test from 'node:test';
import { reachable } from '../src/reachable.mjs';
test('a refused connection is offline; an error answer or a slow one is not', async () => {
  assert.equal(await reachable(async () => ({ status: 503 }), () => true), true);
  assert.equal(await reachable(async () => { throw new TypeError('Failed to fetch'); }, () => true), false);
  assert.equal(await reachable(async () => { throw new DOMException('slow', 'TimeoutError'); }, () => true), true);
  let asked = 0; assert.equal(await reachable(async () => { asked++; }, () => false), false); assert.equal(asked, 0);
});
