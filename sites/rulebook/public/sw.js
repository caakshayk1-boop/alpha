// Safety migration: keep the installable app and return requests to the browser/network.
// Do not register a fetch handler or cache responses until a public-only offline shell is reviewed.
const RETIRED_SHELL_CACHES = [
  'rulebook-shell-2026-12-03-1-static',
  'rulebook-shell-2026-12-03-1-pages',
  'rulebook-shell-2026-12-03-1-data',
  'rulebook-shell-2026-12-04-2-static',
  'rulebook-shell-2026-12-04-2-pages',
  'rulebook-shell-2026-12-04-2-data',
];

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Never enumerate or clear unrelated Cache Storage. If storage is unavailable,
    // still replace the legacy fetch handler with this network-only worker.
    await Promise.allSettled(RETIRED_SHELL_CACHES.map(async (name) => caches.delete(name)));
    await self.clients.claim();
  })());
});
