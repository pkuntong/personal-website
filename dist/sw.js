self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        const oldCaches = cacheNames.filter((name) => name.startsWith("pau-kuntong-"));
        return Promise.all(oldCaches.map((name) => caches.delete(name)));
      })
      .then(() => self.clients.claim())
      .then(() => self.registration.unregister())
  );
});
