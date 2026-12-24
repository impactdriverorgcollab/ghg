// Service worker for the compliance platform.
//
// What it does: keeps the app's own scripts and styles so the app opens quickly, and shows a plain "you are offline" page when a page
// cannot be reached. What it deliberately does NOT do: keep any page or answer from the server. Compliance records are confidential and
// may be read on shared devices, so nothing signed-in is stored here. Working with records offline needs a separate decision.
const VERSION = "v1";
const SHELL = `uecs-shell-${VERSION}`;
const ASSETS = `uecs-assets-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(["/offline.html", "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // The app's own built files never change under the same address, so they can be kept.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // A page: always from the server. Only if the server cannot be reached is the offline notice shown.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
  }
});
