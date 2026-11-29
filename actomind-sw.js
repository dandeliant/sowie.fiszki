/* 🎭 ActoMind w Sowich Fiszkach – service worker o zakresie /actomind (/actomind.html, /actomind/…).
   Dłuższy zakres niż główny sw.js (/), więc ActoMind ma własną pamięć podręczną i działa offline
   jako osobna aplikacja (PWA). Lista plików i wersja: /actomind/sw-manifest.js – generuje ją
   `node actomind/tools/gen-sw-manifest.mjs` (uruchom po każdej zmianie plików ActoMind).
   Cache tylko 'actomind-<wersja>'; przy aktywacji kasujemy wyłącznie stare 'actomind-*'
   (nigdy 'sowie-fiszki-*' ani 'piper-models-v1' z pobranymi głosami). Supabase – zawsze sieć. */
/* global ACTOMIND_FILES, ACTOMIND_SITE_FILES, ACTOMIND_VERSION */
importScripts('/actomind/sw-manifest.js');

const CACHE = 'actomind-' + ACTOMIND_VERSION;
const ORIGIN = self.location.origin;
const abs = (p) => new URL(p, ORIGIN).href;
const PAGE = abs('/actomind.html');
const PAGES = ['/actomind', '/actomind/', '/actomind.html'];
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
const LAZY = ['/actomind/vendor/ort/', '/actomind/vendor/piper/'];
const DEV = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);
const PRECACHE = [...ACTOMIND_FILES.map((f) => abs('/actomind/' + f)), ...ACTOMIND_SITE_FILES.map(abs)];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // cache individually so one failure does not break installation
    await Promise.all(PRECACHE.map(async (u) => {
      try {
        const res = await fetch(u, { cache: 'no-cache' });
        if (res.ok) await cache.put(u, res);
      } catch (e) { /* offline during install – will be cached at runtime */ }
    }));
    try {
      const res = await fetch(SUPABASE_JS, { mode: 'cors' });
      if (res.ok) await cache.put(SUPABASE_JS, res);
    } catch (e) { /* ignore */ }
    // Piper runtime (~30 MB) downloaded earlier: carry it over from the previous version's cache
    try {
      for (const name of await caches.keys()) {
        if (!name.startsWith('actomind-') || name === CACHE) continue;
        const old = await caches.open(name);
        for (const req of await old.keys()) {
          if (!LAZY.some((p) => new URL(req.url).pathname.startsWith(p)) || (await cache.match(req))) continue;
          const res = await old.match(req);
          if (res) await cache.put(req, res);
        }
      }
    } catch (e) { /* ignore */ }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('actomind-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

async function fromNetwork(req, cache, key) {
  const res = await fetch(req, { cache: 'no-cache' });
  if (res.ok && (res.type === 'basic' || res.type === 'cors')) await cache.put(key || req, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/\.supabase\.(co|in)$/.test(url.hostname)) return;   // baza i logowanie – zawsze sieć

  // supabase-js z CDN – z pamięci (start offline), w tle odświeżany
  if (url.origin === 'https://cdn.jsdelivr.net' && url.pathname.startsWith('/npm/@supabase/supabase-js@2')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(SUPABASE_JS);
      const net = fetch(SUPABASE_JS, { mode: 'cors' }).then((res) => { if (res.ok) cache.put(SUPABASE_JS, res.clone()); return res; });
      if (hit) { event.waitUntil(net.catch(() => {})); return hit; }
      return net.catch(() => fetch(req));
    })());
    return;
  }
  if (url.origin !== ORIGIN) return;                       // np. głosy Piper z huggingface.co (aplikacja zapisuje je sama)
  if (url.pathname.includes('/api/')) return;

  // strona ActoMind: z pamięci, w tle pobierana nowa wersja (stale-while-revalidate)
  if (req.mode === 'navigate') {
    if (!PAGES.includes(url.pathname)) return;             // np. /actomind-data.sql – zwykła sieć
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(PAGE);
      const fresh = fetch(PAGE, { cache: 'no-cache' }).then((res) => {
        if (res.ok && !res.redirected) cache.put(PAGE, res.clone());
        return res;
      });
      if (DEV) { try { return await fresh; } catch (e) { if (cached) return cached; throw e; } }
      if (cached) { event.waitUntil(fresh.catch(() => {})); return cached; }
      return fresh;
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // pliki ActoMind (/actomind/…): z pamięci – nowa wersja przychodzi z nowym sw-manifest.js
    if (url.pathname.startsWith('/actomind/') && !DEV) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try { return await fromNetwork(req, cache); } catch (e) { return new Response('Offline', { status: 503, statusText: 'Offline' }); }
    }
    // pozostałe pliki Sowich Fiszek (supabase-config.js, consent.js) i tryb deweloperski: najpierw sieć
    try {
      return await fromNetwork(req, cache);
    } catch (e) {
      return (await cache.match(req, { ignoreSearch: true })) || new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
