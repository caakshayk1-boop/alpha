// The app shell and the last edition stay readable offline. Nothing else is stored.
// The build fills in both values, so each release replaces the shell and keeps the edition.
const CACHE = "newsx-__BUILD__",
  EDITION = "newsx-edition";
const SHELL = ["__SHELL__"];
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((n) => n !== CACHE && n !== EDITION)
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
/** Network first. The stored copy answers when the network fails or is slow. */
async function fresh(request, key, store, wait) {
  const cache = await caches.open(store);
  const network = fetch(request).then(async (r) => {
    if (r.ok) await cache.put(key, r.clone());
    return r;
  });
  const old = await cache.match(key);
  if (!old) return network;
  const slow = new Promise((_, no) => setTimeout(no, wait));
  try {
    const r = await Promise.race([network, slow]);
    if (r.status < 500) return r;
  } catch {
    network.catch(() => {});
  }
  const headers = new Headers(old.headers);
  headers.set("X-NewsX-Offline", "1");
  return new Response(old.body, { status: 200, headers });
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const path = url.pathname + url.search;
  if (e.request.mode === "navigate" && url.pathname === "/")
    e.respondWith(fresh(e.request, "/", CACHE, 2500));
  else if (path === "/api")
    e.respondWith(fresh(e.request, "/api", EDITION, 12000));
  else if (SHELL.includes(path))
    e.respondWith(
      caches
        .open(CACHE)
        .then((c) => c.match(path))
        .then((r) => r || fetch(e.request)),
    );
});
self.addEventListener("push", (e) => {
  const s = e.data.json();
  e.waitUntil(
    self.registration.showNotification(s.topic, {
      body: s.title,
      tag: s.id,
      icon: "/192.png",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  const story = e.notification.tag;
  e.notification.close();
  e.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((open) => {
        if (!open.length)
          return self.clients.openWindow(
            "/?story=" + encodeURIComponent(story),
          );
        open[0].postMessage({ story });
        return open[0].focus();
      }),
  );
});
