// Rulebook app shell.
// Restored 5 Dec 2026 on the owner's decision (supersedes the 4 Dec network-only migration, PR #237).
// The contract, in full — apps/lockedfree/tests/service-worker-safety.test.ts pins every clause and
// fails the build if one regresses:
//   • The worker caches ONLY the app shell: the precached core documents ('/' and '/offline/'), the
//     manifest, the fixed-name icons, and fingerprinted or immutable statics (/_astro/ bundles, manifest
//     screenshots). One versioned cache; activation deletes every cache that is not this version's —
//     including the retired -pages and -data caches of the 4 Dec draft, so nothing they held survives.
//   • Data is NETWORK-ONLY, always fresh, never stored and never served from cache: /api/ responses,
//     every *.json file, everything under /data/, the published snapshots and the archived ledger files
//     (see isDataPath). A figure is never served from a cache.
//   • Documents (navigations) are NETWORK-FIRST and are never stored: fetch first; only when the
//     network fails does the cached shell answer — the precached page if there is one, else /offline/.
//   • Cache-first is ONLY for fingerprinted or immutable statics. No stale-while-revalidate anywhere.
const VERSION = 'rulebook-shell-2026-12-10-price-basis-1';
const SHELL = `${VERSION}-shell`;
const CORE = ['/', '/offline/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (!key.startsWith(VERSION)) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Every path that carries a figure or a feed. Requests for these are never intercepted: the browser
// talks to the network directly, the response is never stored, and no cached copy can ever be served.
function isDataPath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/')
    || pathname.startsWith('/data/')
    || pathname.endsWith('.json')
    || pathname.startsWith('/snapshots/')
    || pathname.startsWith('/archive/')
    || pathname.endsWith('ledger.json');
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
  if (isDataPath(url.pathname)) return; // Data: network only, never stored, never served from cache.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await fetch(request); }
      catch { return (await caches.match(request)) ?? (await caches.match('/offline/')) ?? Response.error(); }
    })());
    return;
  }
  if (isImmutableStatic(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone());
      return res;
    })());
    return;
  }
});
