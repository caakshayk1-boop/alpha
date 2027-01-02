import assert from 'node:assert/strict';
import test from 'node:test';
import { samePageHash } from '../src/components/hash-links.mjs';
test('only a link to a place on this very page counts', () => {
  const at = 'https://x.test/gate/?s=TCS';
  assert.equal(samePageHash('#rules', at), '#rules'); assert.equal(samePageHash('https://x.test/gate/?s=TCS#rules', at), '#rules');
  for (const no of ['/gate/#rules', '/plan/#rules', 'https://y.test/gate/?s=TCS#rules', '#', 'http://[']) assert.equal(samePageHash(no, at), null, no);
});
