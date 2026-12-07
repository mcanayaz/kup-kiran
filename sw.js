// Küp Kıran service worker: oyunu ve sesleri önbelleğe alır, çevrimdışı çalıştırır.
// Dosyalarda değişiklik yaptığında VERSION'u artır; telefonlar yeni sürümü indirir.
const VERSION = "v7";
const CACHE = "kupkiran-" + VERSION;

const KENNEY = [
  "select_001", "select_002", "back_002", "drop_002", "drop_003", "error_008",
  "confirmation_001", "confirmation_004", "glass_003", "maximize_005",
  "pluck_001", "error_005", "minimize_008", "confirmation_003", "maximize_006", "tick_002",
].map(n => `sounds/kenney/${n}.ogg`);

const CORE = [
  "./", "index.html", "manifest.webmanifest", "css/style.css",
  ...["main", "core", "util", "theme", "audio", "progress", "fxlayer", "game", "ui", "tutorial", "menu", "adventure"].map(m => `js/${m}.js`),
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    // Ses dosyaları eksikse kurulum bozulmasın: tek tek ve hata yutarak ekle
    await Promise.all(KENNEY.map(u => c.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // Sayfa: önce ağ (güncel sürüm), çevrimdışıysa önbellek
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put("index.html", copy));
      return r;
    }).catch(() => caches.match("index.html")));
    return;
  }
  // Diğer dosyalar: önce önbellek, yoksa ağdan al ve sakla
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
    if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  })));
});
