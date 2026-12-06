import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const assets = new Map([
  ['/', ['<html><script>window.example=1</script></html>', 'text/html']],
  ['/app/', ['<html>Notebook</html>', 'text/html']],
  ['/app/_expo/main.js', ['console.log(1)', 'application/javascript']],
]);
const env = { ASSETS: { fetch: async request => {
  const asset = assets.get(new URL(request.url).pathname);
  return asset ? new Response(asset[0], { headers: { 'Content-Type': asset[1] } }) : new Response('Missing', { status: 404 });
} } };
const fetch = (path, method = 'GET') => worker.fetch(new Request(`https://renewly.askakshay.com${path}`, { method }), env);
test('landing hashes inline scripts and denies framing', async () => {
  const res = await fetch('/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Content-Security-Policy'), /script-src 'self' 'sha256-/);
  assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
});
test('app deep links fall back, missing assets and public pages remain 404', async () => {
  assert.equal(await (await fetch('/app/item/example')).text(), '<html>Notebook</html>');
  assert.equal((await fetch('/app/_expo/missing.js')).status, 404);
  assert.equal((await fetch('/missing')).status, 404);
  assert.equal((await fetch('/api/private')).status, 404);
});
test('canonical app route, read-only boundary and HEAD', async () => {
  assert.equal((await fetch('/app')).headers.get('Location'), 'https://renewly.askakshay.com/app/');
  assert.equal((await fetch('/', 'POST')).status, 405);
  assert.equal(await (await fetch('/', 'HEAD')).text(), '');
  assert.deepEqual(await (await fetch('/healthz')).json(), { status: 'ok', release: 'review', cloud: false });
});
