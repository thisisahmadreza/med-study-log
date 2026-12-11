const CACHE_NAME = 'medolog-v5';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(
        PRECACHE_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'no-cache' }))
            .then((res) => (res && res.ok ? cache.put(asset, res) : null))
            .catch(() => null)
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHtml = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  const isManifest = url.pathname.endsWith('/manifest.json') || url.pathname.endsWith('manifest.json');

  // Network-first با no-cache برای HTML و manifest تا کش HTTP گیت‌هاب مانع دریافت نسخه جدید نشود
  if (isHtml || isManifest) {
    event.respondWith(
      fetch(new Request(req.url, { cache: 'no-cache' }))
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            const cacheKey = isHtml ? './index.html' : './manifest.json';
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || (isHtml ? (caches.match('./index.html') || caches.match('./')) : caches.match('./manifest.json'))))
    );
    return;
  }

  // Stale-while-revalidate برای آیکون‌ها و فایل‌های ثابت
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(new Request(req.url, { cache: 'no-cache' }))
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || netFetch;
    })
  );
});
