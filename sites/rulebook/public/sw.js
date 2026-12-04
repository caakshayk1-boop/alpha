// Rulebook app shell.
const VERSION = 'rulebook-shell-2026-12-04-2';
const CORE = ['/', '/offline/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
// The app-shell worker (renewed 3 Dec 2026, offline page added 4 Dec 2026; contract re-pinned 4 Dec 2026 —
// apps/lockedfree/tests/service-worker-safety.test.ts fails the build if any clause below regresses).
// The last published state opens offline — and says so: the page's offline strip appears and every freshness
// pill reads stale. The contract, in full:
//   • Documents (navigations) and site data are NETWORK-FIRST: fetch first, cache only as the fallback for a
//     failed connection, and /offline/ as the navigation fallback when nothing is cached. A stale document
//     is never served while the network answers. No stale-while-revalidate anywhere.
//   • /api/ responses are never intercepted, never stored and never served from cache — filed figures are
//     never served from a cache.
//   • Cache-first is ONLY for fingerprinted or immutable statics: /_astro/ bundles (content-hashed by the
//     build), the fixed-name icons, and the manifest screenshots. Nothing else is cache-first.
//   • Cache names are versioned from VERSION; activation deletes every cache that is not this version's.
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const DATA = `${VERSION}-data`;
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (!key.startsWith(VERSION)) await caches.delete(key);
    await self.clients.claim();
  })());
});
async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw new Error('offline and uncached');
  }
}
function isImmutableStatic(url) {
  const p = url.pathname;
  return p.startsWith('/_astro/')
    || p.startsWith('/screenshots/')
    || p === '/favicon.ico'
    || p === '/icon.svg'
    || p === '/icon-maskable.svg'
    || p.startsWith('/icon-')
    || p.startsWith('/apple-touch-icon')
    || p === '/manifest.webmanifest';
}
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return; // API responses: network only, never stored, never cached
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await networkFirst(request, PAGES); }
      catch { return (await caches.match('/offline/')) ?? Response.error(); }
    })());
    return;
  }
  if (isImmutableStatic(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC);
      const hit = await cache.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone());
      return res;
    })());
    return;
  }
  if (url.pathname.startsWith('/data/') || url.pathname.endsWith('.json')) {
    event.respondWith(networkFirst(request, DATA).catch(() => Response.error()));
    return;
  }
});
