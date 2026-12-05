import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STORAGE_PROBE_KEY, STORAGE_UNAVAILABLE_MESSAGE, readStored, saveVerified, storageAvailable, verifyStored } from '../src/storage.mjs';

/* The shared storage helper (playbook P1-04 / P0-5): no surface may claim a save the browser did not keep.
   Tested against the storage behaviours a browser can actually have: working, throwing (private mode,
   blocked site data), and silently dropping writes. */

const memory = () => {
  const map = new Map();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { map.set(k, String(v)); }, removeItem: (k) => { map.delete(k); } };
};
const throwing = () => ({
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
  removeItem: () => { throw new Error('blocked'); },
});
const dropping = () => ({ getItem: () => null, setItem: () => {}, removeItem: () => {} });

test('the probe passes working storage and leaves nothing behind', () => {
  const s = memory();
  assert.equal(storageAvailable(s), true);
  assert.equal(s.map.size, 0, 'the probe key is removed again');
});

test('the probe fails storage that throws, drops writes, or is absent', () => {
  assert.equal(storageAvailable(throwing()), false);
  assert.equal(storageAvailable(dropping()), false);
  assert.equal(storageAvailable(null), false); // null means "the default store"; node has none, a browser always resolves one
});

test('the probe honours a caller-named probe key and still cleans up', () => {
  const s = memory();
  assert.equal(storageAvailable(s, 'alpha-storage-probe'), true);
  assert.equal(s.map.has('alpha-storage-probe'), false);
  assert.equal(s.map.has(STORAGE_PROBE_KEY), false);
});

test('a verified save is true only when the value reads back exactly', () => {
  const s = memory();
  assert.equal(saveVerified('k', 'v1', s), true);
  assert.equal(s.getItem('k'), 'v1');
  assert.equal(saveVerified('k', 'v2', s), true);
  assert.equal(verifyStored('k', 'v2', s), true);
  assert.equal(verifyStored('k', 'v1', s), false);
});

test('a verified save answers false when the write throws or is silently dropped', () => {
  assert.equal(saveVerified('k', 'v', throwing()), false);
  assert.equal(saveVerified('k', 'v', dropping()), false);
  assert.equal(saveVerified('k', 'v', null), false);
});

test('a verified save answers false when another writer changed the value first', () => {
  const s = memory();
  const racing = { ...s, setItem: (k, v) => { s.setItem(k, v); s.setItem(k, 'someone else'); } };
  assert.equal(saveVerified('k', 'mine', racing), false);
  assert.equal(verifyStored('k', 'mine', racing), false);
});

test('reads answer null instead of throwing', () => {
  const s = memory();
  assert.equal(readStored('absent', s), null);
  s.setItem('k', 'v');
  assert.equal(readStored('k', s), 'v');
  assert.equal(readStored('k', throwing()), null);
  assert.equal(readStored('k', null), null);
});

test('the default store is the global localStorage, read at call time', () => {
  const g = globalThis;
  const restore = g.localStorage;
  try {
    const s = memory();
    g.localStorage = s;
    assert.equal(storageAvailable(), true);
    assert.equal(saveVerified('k', 'v'), true);
    assert.equal(readStored('k'), 'v');
    g.localStorage = throwing();
    assert.equal(storageAvailable(), false);
    assert.equal(saveVerified('k', 'v'), false);
    assert.equal(readStored('k'), null);
  } finally { g.localStorage = restore; }
});

test('the unavailable sentence is the playbook plain wording', () => {
  assert.equal(STORAGE_UNAVAILABLE_MESSAGE, 'This device cannot save changes');
});
