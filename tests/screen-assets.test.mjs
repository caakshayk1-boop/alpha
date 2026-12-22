import test from 'node:test';
import assert from 'node:assert/strict';
import { checkScreenAssets } from '../scripts/screen-assets.mjs';

const page = new Map([['/screen/', '<link href="/_astro/price.b.css"><astro-island component-url="/_astro/Screener.a.js" renderer-url="/_astro/preact.c.js">']]);
const file = (text, type = 'text/javascript', status = 200) => ({ text, r: new Response(text, { status, headers: { 'content-type': type + '; charset=utf-8' } }) });
function get(path) {
  if (path.endsWith('Screener.a.js')) return file('import{a}from"./PriceBasis.d.js";import"./preact.c.js";import("https://example.com/not-local.js")');
  if (path.endsWith('PriceBasis.d.js')) return file('import"./preact.c.js";import"./compat.e.js";');
  if (path.endsWith('price.b.css')) return file('button{color:inherit}', 'text/css');
  return file('export const a=1');
}
test('price smoke follows shared imports once, including styles and nested scripts', async () => {
  const calls = [];
  assert.deepEqual(await checkScreenAssets(page, p => { calls.push(p); return get(p); }), { count:5, errors:[] });
  assert.equal(calls.filter(x=>x.includes('preact')).length, 1);
});
test('a 200 HTML shell with a missing runtime or HTML module fails the release check', async () => {
  for (const status of [200,404]) {
    const result = await checkScreenAssets(page, p => p.includes('compat.') ? file('<html>not found</html>', 'text/html', status) : get(p));
    assert.deepEqual(result.errors, ['/_astro/compat.e.js HTTP ' + status + ' text/html']);
  }
  assert.equal((await checkScreenAssets([['/screen/', '<title>Screener</title>']], get)).errors.length,1);
});
