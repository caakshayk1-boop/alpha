// Rulebook app shell.
const VERSION = 'rulebook-shell-2026-12-04-1';
const CORE = ['/', '/offline/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
// The app-shell worker (renewed 3 Dec 2026, offline page added 4 Dec 2026; it replaces the old kill-switch worker
// at this same URL, which is how browsers pick it up). The last published state opens offline — and says so: the
// page's offline strip appears and every freshness pill reads stale. The network always wins when it answers; the
// cache is only ever a fallback for a failed connection, never a source. Data files are network-first for the same
// reason, and /api/ responses are never intercepted or stored at all — filed figures are never served from a cache.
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
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // API responses: network only, never stored
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await networkFirst(request, PAGES); }
      catch { return (await caches.match('/offline/')) ?? Response.error(); }
    })());
    return;
  }
  if (url.pathname.startsWith('/data/') || url.pathname.endsWith('.json')) {
    event.respondWith(networkFirst(request, DATA).catch(() => Response.error()));
    return;
  }
  if (url.pathname.startsWith('/_astro/') || /\.(?:css|js|mjs|woff2?|png|svg|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC);
      const hit = await cache.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone());
      return res;
    })());
  }
});
