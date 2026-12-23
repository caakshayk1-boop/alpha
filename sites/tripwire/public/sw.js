// Tripwire app shell.
const VERSION = 'tripwire-shell-2026-12-23-position1';
const CORE = ['/', '/offline/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
// The app-shell worker (freshness pass, 4 Dec 2026). The book's figures must never be served stale, so the
// network wins wherever it answers: documents and data files are network-first and the cache is only ever an
// offline fallback, never a source — and a document with no cached copy lands on the offline page, not on a
// guess. API responses are never stored at all. Cache-first is reserved for what cannot change under its URL:
// fingerprinted /_astro/ assets, fonts and images. The last published state opens offline — and says so: the
// page's offline strip appears and every freshness pill reads stale.
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const DATA = `${VERSION}-data`;
async function shellAssets() {
  try {
    const response = await fetch('/offline-assets.json', { cache: 'no-store' });
    if (!response.ok) return [];
    const files = await response.json();
    return Array.isArray(files) ? files.filter((path) => typeof path === 'string' && /^\/_astro\/[a-zA-Z0-9._-]+\.(?:css|js|woff2)$/.test(path)) : [];
  } catch { return []; }
}
self.addEventListener('install', (event) => {
  // Each core file is cached on its own: cache.addAll rejects if any single request fails, which would
  // cancel the whole update and strand every installed app on the old worker. A file that fails here is
  // fetched on first use by the fetch handler below instead. (Same fix as apps/tripwire, 18 Nov 2026.)
  event.waitUntil(Promise.all([caches.open(STATIC), shellAssets()]).then(([cache, assets]) => Promise.allSettled([...CORE, ...assets].map((url) => cache.add(url)))).then(() => self.skipWaiting()));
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
  if (url.pathname.startsWith('/api/')) {
    // Live figures only: straight to the network, and nothing is ever written to a cache.
    event.respondWith(fetch(request));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await networkFirst(request, PAGES); }
      catch {
        if (url.pathname === '/' && !url.search) {
          const home = await (await caches.open(STATIC)).match('/');
          if (home) return home;
        }
        return (await caches.match('/offline/')) ?? Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith('/data/') || url.pathname.endsWith('.json')) {
    event.respondWith(networkFirst(request, DATA).catch(() => Response.error()));
    return;
  }
  if (url.pathname.startsWith('/_astro/') || /\.(?:woff2?|ttf|otf|png|jpe?g|gif|webp|avif|svg|ico)$/.test(url.pathname)) {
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
