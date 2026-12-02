// The old Alpha registered an offline shell here. The new Alpha has none: this worker deletes the old caches, unregisters itself and
// reloads open tabs once, so nobody is left on a cached copy of the old site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
  })());
});
