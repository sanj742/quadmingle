self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification("QuadMingle", {
      body: d.body || "New campus activity",
      icon: "/icon-small.png",
      tag: "campus",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((tabs) =>
        tabs.length ? tabs[0].focus() : self.clients.openWindow("/"),
      ),
  );
});
