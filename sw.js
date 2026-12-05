/* Service Worker: офлайн-кэш медицинского калькулятора */
const CACHE = 'sepsiscalc-v1';
const ASSETS = [
  'abc.html',
  'apache2.html',
  'bmi.html',
  'bsa.html',
  'ci.html',
  'dsi.html',
  'index.html',
  'lmr.html',
  'map.html',
  'mtp.html',
  'murray.html',
  'nee.html',
  'news2.html',
  'nlr.html',
  'ob-bleed.html',
  'plasmic.html',
  'plr.html',
  'preserve.html',
  'qsofa.html',
  'resp.html',
  'save.html',
  'sirs.html',
  'sofa.html',
  'sofa2.html',
  'svr.html',
  'vdi.html',
  'vis.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        // сеть недоступна: для переходов отдаём главную из кэша
        if (req.mode === 'navigate') return caches.match('index.html');
      });
    })
  );
});
