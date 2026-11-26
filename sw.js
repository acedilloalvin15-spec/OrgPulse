// OrgPulse service worker: the app opens and works with no connection.
// Put this file next to index.html and serve both over HTTPS (or localhost).
const CACHE = "orgpulse-v94";
const SHELL = ["./", "./index.html", "./app.html", "./privacy.html", "./terms.html", "./manifest.json", "./icon.svg", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./hero-org.jpg"];
const FIREBASE = [
  "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js",
  "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js",
  "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js",
  "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Cache each shell file on its own: one missing file must not stop the service worker from installing,
    // because without a working service worker Chrome cannot offer a real "Install app".
    await Promise.all(SHELL.map((url) =>
      cache.add(url).catch((err) => console.warn("Precache skipped:", url, err))
    ));
    // Firebase libraries are cached when the app is first installed online.
    // A failure here should not block the install.
    await Promise.all(FIREBASE.map((url) =>
      cache.add(new Request(url, { mode: "cors" })).catch((err) => console.warn("Precache skipped:", url, err))
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Firebase sign-in pages (Google popup) must always go straight to the network.
  if (url.pathname.startsWith("/__/")) return;

  // Live Firebase data and auth calls go straight to the network.
  // Firestore's own offline cache and queued writes handle those.
  if (url.hostname.endsWith("googleapis.com") && url.hostname !== "fonts.googleapis.com") return;

  // Page loads: network first, then the cached app when offline.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("./app.html")))
    );
    return;
  }

  // Scripts, styles, Firebase modules: cached copy first, refreshed in the background.
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res.ok || res.type === "opaque") cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

// Tapping an alert brings the app forward (or opens it).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if (c.url.includes("app.html") && "focus" in c) return c.focus(); }
    return self.clients.openWindow("./app.html");
  })());
});
