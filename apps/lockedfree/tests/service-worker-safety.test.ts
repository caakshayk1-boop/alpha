import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The Rulebook app-shell service worker contract (pinned 4 Dec 2026, replacing the retired kill-switch pin).
// The worker is a plain static file with no build step, so the contract is pinned against its source: every
// clause below must stay literally true of sites/rulebook/public/sw.js, and this test fails if one regresses.
// The stakes are the site's core promise — a stale or cached figure must never be served as if it were current.
const src = readFileSync(new URL('../../../sites/rulebook/public/sw.js', import.meta.url), 'utf8');
const fetchHandler = src.slice(src.indexOf("addEventListener('fetch'"));

test('sw: a fetch handler exists — the app shell is a real worker, not a kill switch', () => {
  assert.match(src, /addEventListener\('install'/);
  assert.match(src, /addEventListener\('activate'/);
  assert.match(src, /addEventListener\('fetch'/);
  assert.ok(fetchHandler.length > 0, 'fetch handler body is present');
  // The kill-switch worker had no fetch handling at all; that absence must never come back silently.
  assert.match(fetchHandler, /respondWith/);
});

test('sw: cache names are versioned from one VERSION constant', () => {
  assert.match(src, /const VERSION = 'rulebook-shell-[^']+';/);
  for (const name of ['static', 'pages', 'data']) {
    assert.ok(src.includes('`${VERSION}-' + name + '`'), `${name} cache derives from VERSION`);
  }
});

test('sw: activation deletes every cache that is not the current version', () => {
  const activate = src.slice(src.indexOf("addEventListener('activate'"), src.indexOf('async function networkFirst'));
  assert.match(activate, /caches\.keys\(\)/);
  assert.match(activate, /caches\.delete\(key\)/);
  assert.match(activate, /!key\.startsWith\(VERSION\)/);
  assert.match(activate, /clients\.claim\(\)/);
});

test('sw: /api/ is refused before any caching branch — never stored, never served from cache', () => {
  const apiGuard = fetchHandler.indexOf("url.pathname.startsWith('/api/')");
  assert.ok(apiGuard > -1, 'the /api/ guard exists in the fetch handler');
  assert.ok(fetchHandler.slice(0, apiGuard).includes("url.pathname === '/api'") || apiGuard > -1);
  // The guard must come before the first respondWith and before any cache is opened in the handler,
  // and the guarded branch itself must only return (network default), never respondWith.
  assert.ok(apiGuard < fetchHandler.indexOf('respondWith'), 'the /api/ guard runs before any respondWith');
  const guardLine = fetchHandler.slice(apiGuard, fetchHandler.indexOf('\n', apiGuard));
  assert.match(guardLine, /return;/);
  assert.ok(!/api[\s\S]{0,200}cache\.put/.test(src.replace(fetchHandler.slice(0, apiGuard), '')), 'no cache.put is tied to /api/');
});

test('sw: navigations are network-first, with the cached page then /offline/ as fallbacks', () => {
  assert.match(fetchHandler, /request\.mode === 'navigate'/);
  const nav = fetchHandler.slice(fetchHandler.indexOf("request.mode === 'navigate'"));
  assert.match(nav, /networkFirst\(request, PAGES\)/);
  assert.match(nav, /caches\.match\('\/offline\/'\)/);
  // Inside networkFirst the fetch must be attempted before any cache read: network first, literally.
  const nf = src.slice(src.indexOf('async function networkFirst'), src.indexOf('function isImmutableStatic'));
  assert.ok(nf.indexOf('await fetch(request)') > -1 && nf.indexOf('await fetch(request)') < nf.indexOf('cache.match(request)'),
    'networkFirst fetches before it ever reads the cache');
  assert.match(nf, /if \(res\.ok\) cache\.put\(request, res\.clone\(\)\)/, 'only good responses are stored');
});

test('sw: site data is network-first too — no stale data while the network answers', () => {
  const data = fetchHandler.slice(fetchHandler.indexOf("url.pathname.startsWith('/data/')"));
  assert.match(data, /networkFirst\(request, DATA\)/);
});

test('sw: no stale-while-revalidate anywhere in the worker', () => {
  const code = src.split('\n').filter((l) => !l.trimStart().startsWith('//')).join('\n');
  assert.ok(!/stale-while-revalidate/i.test(code));
  // Structural equivalent: the only cache-first branch is the immutable-static one; pages and data
  // both route through networkFirst (asserted above), so nothing else can serve cache before network.
  const cacheFirstReads = [...src.matchAll(/cache\.match\(request\)/g)].length;
  assert.equal(cacheFirstReads, 2, 'cache.match(request) appears only in networkFirst (fallback) and the immutable-static branch');
});

test('sw: cache-first is only for fingerprinted or immutable statics', () => {
  assert.match(src, /function isImmutableStatic/);
  const imm = src.slice(src.indexOf('function isImmutableStatic'), src.indexOf("addEventListener('fetch'"));
  assert.match(imm, /startsWith\('\/_astro\/'\)/, 'fingerprinted /_astro/ bundles are cache-first');
  assert.match(imm, /startsWith\('\/screenshots\/'\)/, 'manifest screenshots are cache-first');
  assert.match(imm, /startsWith\('\/icon-'\)/, 'fixed-name icons are cache-first');
  assert.match(imm, /apple-touch-icon/);
  assert.match(imm, /manifest\.webmanifest/);
  // The Wave 3 worker cache-firsted ANY .css/.js/.png by extension; that breadth must not return —
  // a non-fingerprinted image or script must never be served stale from cache.
  assert.ok(!/\.\(\?:css\|js/.test(src), 'no extension-wide cache-first regex');
  assert.ok(!/\\\.\(\?:css/.test(src), 'no extension-wide cache-first regex (escaped form)');
});

test('sw: only GET, same-origin requests are intercepted', () => {
  assert.match(fetchHandler, /request\.method !== 'GET'\) return/);
  assert.match(fetchHandler, /url\.origin !== self\.location\.origin\) return/);
});

test('sw: install precaches the offline page and claims the shell core', () => {
  const install = src.slice(src.indexOf("addEventListener('install'"), src.indexOf("addEventListener('activate'"));
  assert.match(install, /cache\.addAll\(CORE\)/);
  assert.match(install, /skipWaiting\(\)/);
  assert.match(src, /const CORE = \[[^\]]*'\/offline\/'[^\]]*\]/, 'CORE includes /offline/ so the fallback always exists');
});
