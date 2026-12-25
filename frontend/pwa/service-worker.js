const CACHE = "becca-shell-__VERSION__";
const ASSETS = ["/offline.html"]; // __PRECACHE__

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    // A tab on the previous build may still need its lazy-loaded chunks.
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => clients.length ? [] : caches.keys())
      .then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("becca-shell-") && key !== CACHE)
        .map((key) => caches.delete(key)),
    )).then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname === "/api" || url.pathname.startsWith("/api/") ||
      url.pathname.startsWith("/socket.io")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
  } else if (ASSETS.includes(url.pathname) || url.pathname.startsWith("/assets/")) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
  }
});
