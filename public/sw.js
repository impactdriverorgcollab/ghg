// Service worker for the compliance platform.
//
// Always: keeps the app's own built scripts and styles so the app opens quickly, and shows a plain "you are offline" page when a page
// cannot be reached. It never keeps an answer from the server (no records, no API calls).
//
// Only when the person's package includes offline use (the page tells this worker so): it also keeps the page shells the person opens,
// so a page opened before can be opened again with no connection. A page shell is the app's frame; it holds no records, which are
// fetched after sign-in. When offline use is off, or the person signs out, every kept page shell is removed.
const VERSION = "v2";
const SHELL = `uecs-shell-${VERSION}`;
const ASSETS = `uecs-assets-${VERSION}`;
const PAGES = `uecs-pages-${VERSION}`;
const FLAG = new Request("/__offline-on");

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(["/offline.html", "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, ASSETS, PAGES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function offlineIsOn() {
  const pages = await caches.open(PAGES);
  return !!(await pages.match(FLAG));
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  event.waitUntil(
    (async () => {
      if (data.type === "offline" && data.on) {
        const pages = await caches.open(PAGES);
        await pages.put(FLAG, new Response("on"));
      } else if (data.type === "clear" || (data.type === "offline" && !data.on)) {
        await caches.delete(PAGES);
      }
    })(),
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

  // A page: always from the server first. If the server cannot be reached, a page opened before (when offline use is on), else the notice.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const key = new Request(url.origin + url.pathname);
        try {
          const res = await fetch(req);
          if (res.ok && url.pathname.startsWith("/uecs") && (await offlineIsOn())) {
            const pages = await caches.open(PAGES);
            await pages.put(key, res.clone());
          }
          return res;
        } catch {
          const pages = await caches.open(PAGES);
          return (await pages.match(key)) || (await caches.match("/offline.html"));
        }
      })(),
    );
  }
});
