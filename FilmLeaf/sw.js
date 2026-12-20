// FilmLeaf — Service Worker: działanie offline (network-first, kopia w cache jako zapas)
const CACHE = 'filmleaf-v2';
const SHELL = [
  './', './index.html', './css/style.css', './manifest.webmanifest', './icons/icon.svg',
  './js/app.js', './js/util.js', './js/model.js', './js/db.js', './js/store.js', './js/media.js',
  './js/effects.js', './js/render.js', './js/player.js', './js/timeline.js', './js/inspector.js',
  './js/library.js', './js/exporter.js', './js/audiofx.js', './js/captions.js', './js/whisper-worker.js',
  './vendor/mediabunny.min.mjs',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('filmleaf-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});
