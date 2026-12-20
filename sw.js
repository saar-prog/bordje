/* Bewaart de app op de telefoon, zodat hij ook zonder internet werkt. */
var CACHE = 'bordje-1.11.0';
var FILES = ['./', 'index.html', 'style.css', 'app.js', 'foods.js', 'nevo.js', 'usda.js', 'lib/zxing.min.js', 'manifest.webmanifest', 'fonts/caprasimo.woff2', 'fonts/nunito-400.woff2', 'fonts/nunito-700.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', function (e) {
  /* cache:'reload' = altijd vers van het netwerk, nooit uit de HTTP-cache van de browser */
  e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(FILES.map(function (u) { return c.add(new Request(u, { cache: 'reload' })); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(e.request).catch(function () { return caches.match('index.html'); });
  }));
});
