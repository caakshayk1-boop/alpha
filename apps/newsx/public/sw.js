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
  e.notification.close();
  e.waitUntil(
    clients.openWindow("/?story=" + encodeURIComponent(e.notification.tag)),
  );
});
