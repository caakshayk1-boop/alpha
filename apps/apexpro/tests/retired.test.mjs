import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { target, KILL_SW } from '../worker.mjs';

test('every ApexPro address redirects permanently to Alpha; a company link lands on its Alpha page', async () => {
  for (const [path, want] of [['/', 'https://alpha.askakshay.com/'], ['/research', 'https://alpha.askakshay.com/'], ['/?s=TCS', 'https://alpha.askakshay.com/company/TCS/'], ['/c?s=M%26M', 'https://alpha.askakshay.com/company/M_M/'], ['/?s=%3Cscript%3E', 'https://alpha.askakshay.com/'], ['/api/screen', 'https://alpha.askakshay.com/']]) {
    const r = await worker.fetch(new Request(`https://apexpro.askakshay.com${path}`));
    assert.equal(r.status, 301, path); assert.equal(r.headers.get('location'), want, path);
  }
  assert.equal(target(new URL('https://apexpro.askakshay.com/?symbol=infy')), 'https://alpha.askakshay.com/company/INFY/');
});
test('the service worker served is the kill switch: it clears caches, unregisters and reloads, and is never cached', async () => {
  const r = await worker.fetch(new Request('https://apexpro.askakshay.com/sw.js'));
  assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'no-store');
  const body = await r.text(); assert.equal(body, KILL_SW);
  for (const s of ['caches.delete', 'registration.unregister', 'skipWaiting', 'navigate']) assert.ok(body.includes(s), s);
});
