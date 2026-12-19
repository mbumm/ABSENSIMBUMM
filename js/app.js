/**
 * ==============================================================================
 * MARCH FOR VICTORY - SERVICE WORKER (OFFLINE ENGINE)
 * File : sw.js
 * ==============================================================================
 */

const CACHE_NAME = 'mbumm-cache-v4.2';
const urlsToCache = [
  '/',
  '/index.html',
  '/scanner.html',
  '/portal.html',
  '/js/app.js',
  '/js/scanner.js',
  '/1.png',
  '/2.png',
  '/3.png',
  '/manifest.json'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => Promise.all(
      cacheNames.map(name => (name !== CACHE_NAME ? caches.delete(name) : null))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const req = event.request;
  const isCodeOrDoc = req.mode === 'navigate' || /\.(html|js)$/i.test(new URL(req.url).pathname);

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(req)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(caches.match(req).then(res => res || fetch(req)));
});
