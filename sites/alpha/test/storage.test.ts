import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storageWorks } from '../src/lib/desk/store.ts';

/* The Desk's storage probe (P0-1): a browser that cannot keep site data must be told so in plain
   words, not shown an empty desk that looks like lost work. The probe is the decision behind that
   sentence, tested against the three storage behaviours a browser can have. */
const g = globalThis as unknown as { localStorage?: unknown };
const restore = g.localStorage;
test.after(() => { g.localStorage = restore; });

test('working storage passes the probe and leaves nothing behind', () => {
  const kept = new Map<string, string>();
  g.localStorage = {
    setItem: (k: string, v: string) => { kept.set(k, v); },
    getItem: (k: string) => kept.get(k) ?? null,
    removeItem: (k: string) => { kept.delete(k); },
  };
  assert.equal(storageWorks(), true);
  assert.equal(kept.size, 0, 'the probe key is removed again');
});

test('throwing storage (private mode, blocked cookies) fails the probe', () => {
  g.localStorage = { setItem: () => { throw new Error('blocked'); }, getItem: () => null, removeItem: () => {} };
  assert.equal(storageWorks(), false);
});

test('storage that silently drops writes fails the probe', () => {
  g.localStorage = { setItem: () => {}, getItem: () => null, removeItem: () => {} };
  assert.equal(storageWorks(), false);
});
