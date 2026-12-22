// Alpha app shell.
const VERSION = 'alpha-shell-2026-12-22-quotes2';
const CORE = ['/', '/offline/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];
// The app-shell worker (renewed 3 Dec 2026; it replaces the old kill-switch worker at this same URL, which is how
// browsers pick it up). The last published state opens offline — and says so: the page's offline strip appears and
// every freshness pill reads stale. The network always wins when it answers; the cache is only ever a fallback for
// a failed connection, never a source. Data files are network-first for the same reason.
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const DATA = `${VERSION}-data`;
self.addEventListener('install', (event) => {
  // Each core file is cached on its own: cache.addAll rejects if any single request fails, which would
  // cancel the whole update and strand every installed app on the old worker. A file that fails here is
  // fetched on first use by the fetch handler below instead. (Same fix as apps/tripwire, 18 Nov 2026.)
  event.waitUntil(caches.open(STATIC).then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('alpha-shell-') && !key.startsWith(VERSION + '-')) await caches.delete(key);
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
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await networkFirst(request, PAGES); }
      catch { return (await caches.match('/offline/')) ?? (await caches.match('/')) ?? Response.error(); }
    })());
    return;
  }
  // Live quote and ticker endpoints are never stored: a cached price presented as current is a
  // false figure. They pass straight through to the network (and fail offline, by design).
  if (url.pathname.startsWith('/api/')) return;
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
