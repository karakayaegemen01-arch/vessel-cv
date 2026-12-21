// vesselcv.com service worker: uygulama dosyalarını ve ziyaret edilen sayfaları önbelleğe alır,
// böylece telefon uçak modundayken de portal açılır (veriler zaten cihazda saklanıyor).
const VERSION = "vcv-2";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(PAGES).then((c) => c.addAll([OFFLINE_URL])),
      // PDF'ler çevrimdışı da üretilebilsin: yazı tipi ve logo
      caches.open(STATIC).then((c) => c.addAll(["/brand/logo.png", "/brand/logo-dark.png", "/brand/icon-192.png", "/fonts/NotoSans-Regular.ttf", "/fonts/NotoSans-Bold.ttf"])),
    ]),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (p) => p.startsWith("/_next/static/") || /^\/(fonts|brand|avatars|vessels|samples)\//.test(p) || p === "/manifest.webmanifest";

// Sayfa verisi (RSC) isteklerini adrese göre tek anahtarla sakla
const rscKey = (url) => new Request(`${url.origin}${url.pathname}?__rsc`);

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (isStatic(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(STATIC).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  const isRsc = req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (isRsc) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(PAGES).then((c) => c.put(rscKey(url), res.clone()));
          return res;
        })
        .catch(() => caches.match(rscKey(url)).then((hit) => hit || Response.error())),
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(PAGES).then((c) => c.put(url.pathname, res.clone()));
          return res;
        })
        .catch(() => caches.match(url.pathname).then((hit) => hit || caches.match(OFFLINE_URL))),
    );
  }
});

// Uygulama, rolüne göre sayfa listesini gönderir: önceden indirilip önbelleğe alınır
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "warm" || !Array.isArray(data.urls)) return;
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      const statics = await caches.open(STATIC);
      const assets = new Set();
      await Promise.all(
        data.urls.map(async (u) => {
          try {
            const res = await fetch(u, { credentials: "same-origin" });
            if (!res.ok) return;
            const html = await res.clone().text();
            await pages.put(u, res);
            // Sayfanın JS/CSS dosyaları da indirilsin (sayfa hiç açılmamış olsa bile çevrimdışı çalışsın)
            for (const m of html.matchAll(/(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\s)\\]+/g)) assets.add(m[0].startsWith("/_next/") ? m[0] : `/_next/${m[0]}`);
          } catch {
            /* bağlantı yoksa atla */
          }
        }),
      );
      await Promise.all(
        [...assets].map(async (a) => {
          if (await statics.match(a)) return;
          try {
            const res = await fetch(a);
            if (res.ok) await statics.put(a, res);
          } catch {
            /* atla */
          }
        }),
      );
    })(),
  );
});
