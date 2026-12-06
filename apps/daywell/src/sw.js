/* The build injects a content-derived release and the complete offline shell. */
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
self.addEventListener('install', event => event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL))));
self.addEventListener('message', event => { if (event.data?.type === 'ACTIVATE') self.skipWaiting(); });
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('daywell-') && key !== VERSION).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(url.pathname === '/' ? '/index.html' : req, { ignoreSearch: true });
    if (hit) return hit.redirected ? new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: hit.headers }) : hit;
    try { return await fetch(req); }
    catch { if (req.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) return await cache.match('/index.html'); return Response.error(); }
  }));
});
self.addEventListener('notificationclick', event => { event.notification.close(); event.waitUntil(self.clients.matchAll({ type: 'window' }).then(windows => windows.length ? windows[0].focus() : self.clients.openWindow('/app.html#today'))); });
