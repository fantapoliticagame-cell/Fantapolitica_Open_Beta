/* FantaPolitica service worker — fast reopen + offline page. Game data (/api) is never cached: scores are always live. */
const VERSION = "fp-v3"; // bump on every icon/shell change: activation purges older caches
const SHELL = ["/offline.html", "/manifest.webmanifest", "/icons/icon-192.png?v=3", "/icons/icon-512.png?v=3", "/apple-touch-icon.png?v=3", "/favicon-32x32.png?v=3"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api") || url.pathname.startsWith("/@") || url.pathname.startsWith("/src/") || url.pathname.startsWith("/node_modules/")) return;

  if (req.mode === "navigate") {
    // network-first: always the latest app, offline page when there is no connection
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/") || /\.(png|ico|woff2?)$/.test(url.pathname)) {
    // stale-while-revalidate for hashed build assets, icons and fonts
    event.respondWith(
      caches.open(VERSION).then(async (cache) => {
        const hit = await cache.match(req);
        const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }),
    );
  }
});

/* Web Push: always show a visible notification (required by Safari/iOS). Payloads are generic: no bids or private data. */
self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch (_) { data = {}; }
    await self.registration.showNotification(data.title || "FantaPolitica", {
      body: data.body || "Hai un aggiornamento nel tuo Emiciclo.",
      icon: "/icons/icon-192.png?v=3",
      badge: "/icons/icon-192.png?v=3",
      tag: data.tag || "fantapolitica",
      renotify: true,
      lang: "it",
      data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/app" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/app", self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = wins.find((w) => w.url.startsWith(self.location.origin));
    if (existing) { await existing.focus(); return existing.navigate(target); }
    return self.clients.openWindow(target);
  })());
});
