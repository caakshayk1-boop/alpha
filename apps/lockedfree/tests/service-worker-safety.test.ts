import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// The Rulebook app-shell service worker contract (restored 5 Dec 2026 on the owner's decision,
// superseding the 4 Dec network-only migration pinned by the previous version of this file).
// The worker is a plain static file with no build step, so the contract is pinned two ways:
// against its source (every clause must stay literally true of sites/rulebook/public/sw.js) and
// behaviourally, by executing the worker in a VM with mocked Cache Storage and fetch.
// The contract: the worker caches ONLY the app shell — data is network-only, never stored, never
// served from cache. Both failure directions are pinned: a network-only kill switch fails the
// shell clauses; a worker that caches data or pages fails the exclusion clauses.
const src = readFileSync(new URL('../../../sites/rulebook/public/sw.js', import.meta.url), 'utf8');
const fetchHandler = src.slice(src.indexOf("addEventListener('fetch'"));

test('sw: a fetch handler exists — the app shell is a real worker, not a kill switch', () => {
  assert.match(src, /addEventListener\('install'/);
  assert.match(src, /addEventListener\('activate'/);
  assert.match(src, /addEventListener\('fetch'/);
  assert.ok(fetchHandler.length > 0, 'fetch handler body is present');
  // The network-only worker had no fetch handling at all; that absence must never come back silently.
  assert.match(fetchHandler, /respondWith/);
});

test('sw: exactly one versioned cache — the shell — and no pages or data cache exists', () => {
  assert.match(src, /const VERSION = 'rulebook-shell-[^']+';/);
  assert.ok(src.includes('const SHELL = `${VERSION}-shell`;'), 'the shell cache derives from VERSION');
  assert.ok(!src.includes('${VERSION}-data'), 'no data cache is derived from VERSION');
  assert.ok(!src.includes('${VERSION}-pages'), 'no pages cache is derived from VERSION');
  const opens = [...src.matchAll(/caches\.open\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(opens.length > 0, 'the worker opens its cache');
  assert.ok(opens.every((arg) => arg === 'SHELL'), `every caches.open targets SHELL, got: ${opens.join(', ')}`);
});

test('sw: activation deletes every cache that is not the current version', () => {
  const activate = src.slice(src.indexOf("addEventListener('activate'"), src.indexOf('// Every path'));
  assert.match(activate, /caches\.keys\(\)/);
  assert.match(activate, /caches\.delete\(key\)/);
  assert.match(activate, /!key\.startsWith\(VERSION\)/);
  assert.match(activate, /clients\.claim\(\)/);
});

test('sw: install precaches the shell core, including the offline page', () => {
  const install = src.slice(src.indexOf("addEventListener('install'"), src.indexOf("addEventListener('activate'"));
  assert.match(install, /cache\.addAll\(CORE\)/);
  assert.match(install, /skipWaiting\(\)/);
  assert.match(src, /const CORE = \[[^\]]*'\/offline\/'[^\]]*\]/, 'CORE includes /offline/ so the fallback always exists');
  assert.match(src, /const CORE = \[[^\]]*'\/manifest\.webmanifest'[^\]]*\]/, 'CORE includes the manifest');
  assert.match(src, /const CORE = \[[^\]]*'\/icon-192\.png'[^\]]*\]/, 'CORE includes the fixed-name icons');
});

test('sw: data paths are enumerated and refused before any caching branch', () => {
  assert.match(src, /function isDataPath/);
  const dp = src.slice(src.indexOf('function isDataPath'), src.indexOf('function isImmutableStatic'));
  assert.match(dp, /startsWith\('\/api\/'\)/, '/api/ is data');
  assert.match(dp, /startsWith\('\/data\/'\)/, 'the /data/ JSON endpoints are data');
  assert.match(dp, /endsWith\('\.json'\)/, 'every .json file is data');
  assert.match(dp, /startsWith\('\/snapshots\/'\)/, 'the published screen snapshots are data');
  assert.match(dp, /startsWith\('\/archive\/'\)/, 'the archived editions are data');
  assert.match(dp, /endsWith\('ledger\.json'\)/, 'the ledger files are data');
  // The guard must run before the first respondWith in the fetch handler, and its branch must be a
  // bare return — the request falls through to the browser's own network fetch, untouched.
  const guard = fetchHandler.indexOf('isDataPath(url.pathname)');
  assert.ok(guard > -1, 'the fetch handler calls isDataPath');
  assert.ok(guard < fetchHandler.indexOf('respondWith'), 'the data guard runs before any respondWith');
  const guardLine = fetchHandler.slice(guard, fetchHandler.indexOf('\n', guard));
  assert.match(guardLine, /return;/, 'the guarded branch is a bare return — the request falls through to the network');
});

test('sw: responses are stored in exactly one place — the immutable-static branch', () => {
  const puts = [...src.matchAll(/cache\.put\(/g)].length;
  assert.equal(puts, 1, 'cache.put appears once in the whole worker');
  const putAt = src.indexOf('cache.put(');
  assert.ok(putAt > src.indexOf('isImmutableStatic(url)', src.indexOf("addEventListener('fetch'")),
    'the single cache.put sits inside the immutable-static branch');
  // No network-first helper that stores pages or data (the 4 Dec draft had one; it must not return).
  assert.ok(!/networkFirst\(request, (PAGES|DATA)\)/.test(src), 'no networkFirst pages/data caching');
  assert.ok(!src.includes('cacheName'), 'no parameterised cache-name helper that could store elsewhere');
});

test('sw: navigations are network-first and never stored — the cached shell is only the offline fallback', () => {
  assert.match(fetchHandler, /request\.mode === 'navigate'/);
  const navStart = fetchHandler.indexOf("request.mode === 'navigate'");
  const nav = fetchHandler.slice(navStart, fetchHandler.indexOf('isImmutableStatic(url)', navStart));
  assert.ok(nav.indexOf('await fetch(request)') > -1 && nav.indexOf('await fetch(request)') < nav.indexOf('caches.match'),
    'the navigation branch fetches before it ever reads the cache');
  assert.match(nav, /caches\.match\('\/offline\/'\)/, 'the offline page is the last-resort fallback');
  assert.ok(!nav.includes('cache.put'), 'navigation responses are never stored');
});

test('sw: no stale-while-revalidate anywhere in the worker', () => {
  const code = src.split('\n').filter((l) => !l.trimStart().startsWith('//')).join('\n');
  assert.ok(!/stale-while-revalidate/i.test(code));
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
  // a non-fingerprinted asset must never be served stale from cache.
  assert.ok(!/\.\(\?:css\|js/.test(src), 'no extension-wide cache-first regex');
  assert.ok(!/\\\.\(\?:css/.test(src), 'no extension-wide cache-first regex (escaped form)');
});

test('sw: only GET, same-origin requests are intercepted, in that order before the data guard', () => {
  assert.match(fetchHandler, /request\.method !== 'GET'\) return/);
  assert.match(fetchHandler, /url\.origin !== self\.location\.origin\) return/);
  const method = fetchHandler.indexOf("request.method !== 'GET'");
  const origin = fetchHandler.indexOf('url.origin !== self.location.origin');
  const data = fetchHandler.indexOf('isDataPath(url.pathname)');
  assert.ok(method < origin && origin < data, 'method, origin, then data — guards run in order');
});

// --- Behavioural fixture: the worker executed in a VM with mocked Cache Storage and fetch. ---

const ORIGIN = 'https://rulebook.example';

type FakeResponse = { url: string; ok: boolean; status: number; clone(): FakeResponse };

function fixture() {
  const stores = new Map<string, Map<string, FakeResponse>>();
  let online = true;
  const fetchCalls: string[] = [];
  const fetchMock = async (input: { url: string } | string): Promise<FakeResponse> => {
    const url = typeof input === 'string' ? new URL(input, ORIGIN).href : input.url;
    fetchCalls.push(url);
    if (!online) throw new Error('network down');
    const res: FakeResponse = { url, ok: true, status: 200, clone() { return this; } };
    return res;
  };
  const openCache = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const map = stores.get(name)!;
    return {
      addAll: async (urls: string[]) => {
        for (const u of urls) {
          const res = await fetchMock(u);
          map.set(new URL(u, ORIGIN).href, res);
        }
      },
      put: (req: { url: string } | string, res: FakeResponse) => {
        map.set(typeof req === 'string' ? new URL(req, ORIGIN).href : req.url, res);
      },
      match: (req: { url: string } | string) =>
        map.get(typeof req === 'string' ? new URL(req, ORIGIN).href : req.url),
    };
  };
  const cachesMock = {
    open: async (name: string) => openCache(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: (req: { url: string } | string) => {
      for (const name of stores.keys()) {
        const hit = openCache(name).match(req);
        if (hit) return hit;
      }
      return undefined;
    },
  };
  type Listener = (event: never) => void;
  const listeners = new Map<string, Listener>();
  runInNewContext(src, {
    self: {
      addEventListener: (type: string, fn: Listener) => listeners.set(type, fn),
      location: { origin: ORIGIN },
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
    caches: cachesMock,
    fetch: fetchMock,
    URL,
    Response,
  }, { filename: 'rulebook-sw.js' });
  const lifecycle = async (name: 'install' | 'activate') => {
    let work: Promise<unknown> | undefined;
    const listener = listeners.get(name);
    assert.ok(listener, `${name} listener registered`);
    (listener as (e: { waitUntil(p: Promise<unknown>): void }) => void)({ waitUntil: (p) => { work = p; } });
    assert.ok(work, `${name} must await its work`);
    await work;
  };
  const dispatchFetch = (url: string, mode = 'cors') => {
    const listener = listeners.get('fetch');
    assert.ok(listener, 'fetch listener registered');
    let responded: Promise<FakeResponse> | undefined;
    let called = false;
    const request = { method: 'GET', url, mode };
    (listener as (e: object) => void)({
      request,
      respondWith: (p: Promise<FakeResponse>) => { called = true; responded = p; },
    });
    return { called, response: () => responded };
  };
  return {
    stores, listeners, lifecycle, dispatchFetch, fetchCalls,
    setOnline: (v: boolean) => { online = v; },
    shellKeys: () => {
      const shell = [...stores.keys()].find((k) => k.endsWith('-shell'));
      assert.ok(shell, 'a shell cache exists');
      return [...stores.get(shell)!.keys()];
    },
  };
}

test('sw behaviour: install precaches the core and activation purges every older cache', async () => {
  const f = fixture();
  f.stores.set('rulebook-shell-2026-12-04-2-data', new Map([[`${ORIGIN}/data/freshness.json`, { url: `${ORIGIN}/data/freshness.json`, ok: true, status: 200, clone() { return this; } }]]));
  f.stores.set('rulebook-shell-2026-12-04-2-pages', new Map());
  f.stores.set('rulebook-shell-2026-12-03-1-static', new Map());
  await f.lifecycle('install');
  await f.lifecycle('activate');
  assert.deepEqual([...f.stores.keys()].filter((k) => !k.endsWith('-shell')), [], 'every pre-5-Dec cache is purged, including the old data cache');
  const keys = f.shellKeys();
  for (const path of ['/', '/offline/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png']) {
    assert.ok(keys.includes(ORIGIN + path), `shell precaches ${path}`);
  }
  assert.equal(keys.length, 6, 'the shell holds exactly the precached core — nothing else');
});

test('sw behaviour: data requests are never intercepted — no respondWith, no storage', async () => {
  const f = fixture();
  await f.lifecycle('install');
  await f.lifecycle('activate');
  const dataUrls = [
    `${ORIGIN}/data/freshness.json`,
    `${ORIGIN}/data/hub.json`,
    `${ORIGIN}/api/market-ticker`,
    `${ORIGIN}/snapshots/2026-11-17.json`,
    `${ORIGIN}/archive/v1-2026-11-17/ledger.json`,
    `${ORIGIN}/some/ledger.json`,
  ];
  for (const url of dataUrls) {
    const before = f.fetchCalls.length;
    const r = f.dispatchFetch(url);
    assert.equal(r.called, false, `${url} must fall through to the browser network fetch`);
    assert.equal(f.fetchCalls.length, before, `${url} never reaches the worker fetch path`);
  }
  assert.equal(f.shellKeys().length, 6, 'nothing was stored while data requests passed through');
});

test('sw behaviour: navigations come from the network and are not stored; offline falls back to the shell', async () => {
  const f = fixture();
  await f.lifecycle('install');
  await f.lifecycle('activate');
  const onlineNav = f.dispatchFetch(`${ORIGIN}/record/`, 'navigate');
  assert.equal(onlineNav.called, true, 'navigations are handled');
  const res = await onlineNav.response()!;
  assert.equal(res.url, `${ORIGIN}/record/`, 'the online navigation response is the network response');
  assert.equal(f.shellKeys().length, 6, 'the navigation response was not stored');
  f.setOnline(false);
  const offlineNav = f.dispatchFetch(`${ORIGIN}/record/`, 'navigate');
  const fallback = await offlineNav.response()!;
  assert.equal(fallback.url, `${ORIGIN}/offline/`, 'offline navigation serves the precached offline page');
  const homeNav = f.dispatchFetch(`${ORIGIN}/`, 'navigate');
  const home = await homeNav.response()!;
  assert.equal(home.url, `${ORIGIN}/`, 'offline home navigation serves the precached shell page');
});

test('sw behaviour: immutable statics are cache-first and survive offline', async () => {
  const f = fixture();
  await f.lifecycle('install');
  await f.lifecycle('activate');
  const asset = `${ORIGIN}/_astro/shell.abc123.js`;
  const first = f.dispatchFetch(asset);
  const res1 = await first.response()!;
  assert.equal(res1.url, asset);
  assert.ok(f.shellKeys().includes(asset), 'the fingerprinted asset was stored in the shell cache');
  const callsAfterFirst = f.fetchCalls.length;
  f.setOnline(false);
  const second = f.dispatchFetch(asset);
  const res2 = await second.response()!;
  assert.equal(res2.url, asset, 'the asset is served from cache while offline');
  assert.equal(f.fetchCalls.length, callsAfterFirst, 'a cache hit never touches the network');
});
