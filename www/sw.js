/* Keeps the app working offline and makes sure a new website version is picked up as soon as the phone is online.
   Pages are always fetched fresh from the website first; the saved copy is only used when there is no internet.
   Tournament data is never stored here, only the app's own page files. */
var VERSION = '2.0.0';
var CACHE = 'clp-' + VERSION;
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE && k !== 'clp-fonts'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, copy); }); }
      return res;
    }).catch(function () { return caches.match(r, { ignoreSearch: r.mode !== 'navigate' ? false : true }).then(function (m) { return m || caches.match('./index.html') || caches.match('./'); }); }));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open('clp-fonts').then(function (c) { return c.match(r).then(function (m) { return m || fetch(r).then(function (res) { c.put(r, res.clone()); return res; }); }); }));
  }
});
