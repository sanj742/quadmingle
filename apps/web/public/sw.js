self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// A gateway can fail before the page has loaded any JavaScript. Only retry
// top-level visits to the public home page. Never store or replay campus data.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/") return;
  event.respondWith(
    (async () => {
      let response = await fetch(request);
      for (const delay of [2000, 5000]) {
        if (![502, 503, 504].includes(response.status) || response.redirected)
          break;
        const after = response.headers.get("Retry-After");
        if (after && (!/^\d+$/.test(after) || Number(after) * 1000 > delay))
          break;
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (request.signal.aborted) break;
        try {
          response = await fetch(request, { cache: "no-store" });
        } catch {
          break;
        }
      }
      return response;
    })(),
  );
});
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
