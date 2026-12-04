const CACHE_NAME = 'kash-cache-v1';
const urlsToCache = [
  'dashboard.html',
  'extrato.html',
  'cartoes.html',
  'metas.html',
  'dashboard.css',
  'cartoes.css',
  'extrato.css',
  'metas.css',
  'login.css',
  'dashboard.js',
  'cartoes.js',
  'extrato.js',
  'metas.js',
  'login.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(urlsToCache);
    })
  );
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(response => {
      return response || fetch(event.request);
    })
  );
});