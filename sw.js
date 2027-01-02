'use strict';
// ═══════════════════════════════════════════════════════
//  SOWIE FISZKI — Service Worker (PWA, offline support)
//  Strategia: network-first dla kodu aplikacji (HTML/JS/JSON),
//  cache-first dla fontow i CDN. Nowy SW czeka na zgode klienta
//  (postMessage SKIP_WAITING) — pokaz banera "Nowa wersja dostepna".
// ═══════════════════════════════════════════════════════
const CACHE_NAME = 'sowie-fiszki-v1.351';
// 📶 Dane do nauki offline (zdania z luką contexts/*.json) — osobna pamięć, która zostaje po aktualizacji
// wersji (activate kasuje tylko stare „sowie-fiszki-…”). Zawsze najpierw sieć, kopia tylko bez internetu.
const DATA_CACHE = 'sf-data-v1';

// Na start tylko to, co potrzebne do nauki bez internetu (v1.344; wcześniej 100 plików z grami i stronami).
// Gra albo strona otwarta choć raz zapisuje się sama, a przy instalacji nowej wersji pobiera się na nowo (KEEP_MAX).
const PRECACHE_ASSETS = [
  './index.html',
  './app.html',
  './data.js',
  './book-access.js',   // 🔒 podręczniki tej osoby na stronach poza aplikacją
  './db.js',
  './supabase-config.js',
  './lib/supabase.js',
  './distractors.js',
  './consent.js',
  './game-stats.js',
  './trace-pad.js',   // ✍️ Po śladzie — tryb nauki w app.html (v1.282); zapas dla alfabetów bez wzorców pióra
  './pen-trace.js',   // ✍️ Po śladzie — litery z MyTracingFont i wzorzec pióra (v1.327)
  './MyTracingFont.ttf',
  './potrafie.js',    // ✅ „Potrafię…” po rozdziale
  './presence.js',
  './sw-update.js',
  './ai-chat.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './badge-96.png',
  './fonts/nunito_playfair-display.css',
  './fonts/caveat_courier-prime_kalam_nunito_pangolin_playfair-display_shantell-sans.css',
  './fonts/nunito-latin-ff573f56.woff2',
  './fonts/nunito-latin-ext-9abf3bd2.woff2',
  './fonts/playfair-display-latin-9322c4ff.woff2',
  './fonts/playfair-display-latin-ext-5a79e119.woff2'
];
// 📦 Słówka do podręczników wydawnictw (v1.345): w kopii tylko u osób, które ich potrzebują — app.html zostawia znak WYD_MARK
// w DATA_CACHE (_sfWydMark). Do v1.344 były w data.js, więc przy przejściu z tamtych wersji dostaje je każdy.
const WYD_FILE = './data-wyd.js', WYD_MARK = '/_wyd';
const KEEP_MAX = 60;   // tyle otwieranych wcześniej stron i plików przechodzi do nowej wersji

// Instalacja — pre-cache zasobow. NIE robimy skipWaiting:
// chcemy, zeby klient zobaczyl banner i kliknal OK.
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const put = u => cache.add(u).catch(err => console.warn('[SW] Nie mozna zakeszowac:', u, err));
    // Każdy plik osobno — brak jednego (np. usunięta strona) nie kasuje całej kopii offline
    await Promise.all(PRECACHE_ASSETS.map(put));
    const olds = (await caches.keys()).filter(k => k.startsWith('sowie-fiszki-') && k !== CACHE_NAME), num = k => { const m = /-v(\d+)\.(\d+)$/.exec(k); return m ? +m[1] * 1000 + +m[2] : 0; };
    if ((olds.length && olds.every(k => num(k) < 1345)) || (await (await caches.open(DATA_CACHE)).match(WYD_MARK))) await put(WYD_FILE);
    // Gry i strony, z których ta osoba już korzystała: świeża kopia także w nowej wersji
    const have = new Set(PRECACHE_ASSETS.concat(WYD_FILE).map(u => new URL(u, self.location).href)), more = new Set();
    // Do v1.343 każdy miał w kopii wszystkie 100 plików, więc nie widać, z czego naprawdę korzystał — tamtych nie przenosimy
    const old = k => { const m = /-v(\d+)\.(\d+)$/.exec(k); return !!m && +m[1] === 1 && +m[2] < 344; };
    for (const n of (await caches.keys()).filter(k => k.startsWith('sowie-fiszki-') && k !== CACHE_NAME && !old(k)))
      for (const r of await (await caches.open(n)).keys()) {
        const u = new URL(r.url); if (u.origin !== self.location.origin || /\.(png|jpe?g|webp|svg)$/i.test(u.pathname)) continue;
        if (/\.html$|\/$/.test(u.pathname)) u.search = '';   // jedna kopia strony, bez ?book=…&unit=…
        if (!have.has(u.href)) more.add(u.href);
      }
    const l = [...more].slice(-KEEP_MAX);
    for (let i = 0; i < l.length; i += 6) await Promise.all(l.slice(i, i + 6).map(put));
  })());
});

// Aktywacja — usun stare cache, przejmij kontrole nad otwartymi kartami.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      // Kasuj tylko STARE cache tego SW — nie ruszaj cache pod-aplikacji o własnym
      // scope (np. /grammar-city/ ma swój SW i własny cache).
      .then(keys => Promise.all(keys.filter(k => k.startsWith('sowie-fiszki-') && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Wiadomosc od klienta: "kliknalem OK w banerze, aktywuj sie natychmiast"
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  // sw-update.js pyta o wersję (wybór wpisów „Co nowego” z whats-new.json)
  if (event.data && event.data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage(CACHE_NAME);
  }
  // app.html pyta, czy aktywny SW obsługuje powiadomienia push (#91). Starsza wersja SW
  // nie odpowie — wtedy aplikacja nie zapisuje subskrypcji (push bez obsługi = „cichy” push,
  // za który iOS cofa zgodę) i czeka na aktualizację.
  if (event.data && event.data.type === 'PUSH_CAPS' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ push: true });
  }
});

// Powiadomienia push — codzienne przypomnienia z Edge Function „push-reminders”
// (migracja #91). Treść: JSON {title, body, url, tag, action}. Powiadomienie
// pokazujemy ZAWSZE (także przy pustej / zepsutej treści) — iOS cofa zgodę
// na powiadomienia po „cichych” pushach.
self.addEventListener('push', event => {
  let d = null;
  try { d = event.data ? event.data.json() : null; } catch (e) {
    try { d = { body: event.data ? event.data.text() : '' }; } catch (e2) { d = null; }
  }
  if (!d || typeof d !== 'object') d = {};
  const title = String(d.title || '🦉 Sowie Fiszki').slice(0, 120);
  const url = (typeof d.url === 'string' && /^\/(?!\/)/.test(d.url)) ? d.url : '/app.html';
  event.waitUntil(self.registration.showNotification(title, {
    body: String(d.body || '📚 Czas na krótką powtórkę angielskiego!').slice(0, 400),
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    tag: String(d.tag || 'sowie-daily').slice(0, 64),
    data: { url, action: d.action === 'review' ? 'review' : 'open' }
  }));
});

// Przeglądarka wymieniła subskrypcję (np. wygasła) — zapisz nową z tym samym kluczem
// VAPID i daj znać otwartym kartom; aplikacja przy następnym wejściu zapisze ją w bazie.
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil((async () => {
    try {
      const old = event.oldSubscription;
      const key = old && old.options && old.options.applicationServerKey;
      if (!event.newSubscription && key) {
        await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      }
      const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      cs.forEach(c => c.postMessage({ type: 'PUSH_SUBSCRIPTION_CHANGED' }));
    } catch (e) { /* aplikacja odnowi subskrypcję przy następnym wejściu */ }
  })());
});

// Notification click — otwiera aplikacje (jezeli juz otwarta -> focus,
// jezeli nie -> nowa karta z adresem z powiadomienia, np. /app.html?push=review).
// Uzywane przez „Codzienne przypomnienia" (lokalne i push) — uczen klika
// powiadomienie i trafia na ekran „Powtorki na dzis".
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = (typeof data.url === 'string' && /^\/(?!\/)/.test(data.url)) ? data.url : '/app.html';
  event.waitUntil((async () => {
    const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Jezeli karta aplikacji juz otwarta (/app.html albo /app z manifestu) -> focus
    for (const c of allClients) {
      let path = '';
      try { path = new URL(c.url).pathname; } catch (e) {}
      if ((path === '/app' || /\/app\.html$/.test(path)) && 'focus' in c) {
        if (data.action === 'review') c.postMessage({ type: 'OPEN_REVIEW_QUEUE' });
        return c.focus();
      }
    }
    // W przeciwnym razie otworz nowa karte
    if (self.clients.openWindow) {
      return self.clients.openWindow(targetUrl);
    }
  })());
});

// Czy to zasob kodu aplikacji (musi byc zawsze swiezy gdy online)?
function isAppResource(url) {
  try {
    const u = new URL(url);
    if (u.pathname.endsWith('/')) return true;
    return /\.(html|js|json)$/i.test(u.pathname);
  } catch { return false; }
}

// Czy to zewnetrzny statyczny zasob (fonty, CDN — rzadko sie zmienia)?
function isStaticExternal(url) {
  return url.startsWith('https://fonts.googleapis.com/') ||
         url.startsWith('https://fonts.gstatic.com/') ||
         url.startsWith('https://cdn.jsdelivr.net/');
}

// Dane z plików statycznych potrzebne w nauce (zdania z luką) — patrz DATA_CACHE
function isDataFile(url) {
  try { return /\/contexts\/[^/]+\.json$/i.test(new URL(url).pathname); } catch { return false; }
}

// 📶 Bez sieci: kopia z cache — także z innym ?parametrem (np. app.html?go=…) i pod adresem
// bez .html (rewrites w vercel.json: /app, /login, /faq…); strona bez kopii → index.html.
const CLEAN_PATHS = { '/app': './app.html', '/play': './app.html', '/login': './index.html', '/login.html': './index.html' };
async function offlineMatch(req) {
  const hit = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
  if (hit) return hit;
  try {
    const u = new URL(req.url);
    if (u.origin === self.location.origin) {
      const alt = CLEAN_PATHS[u.pathname] || (/^\/slownik\//.test(u.pathname) ? './slownik.html' : null) || ((u.pathname !== '/' && !/\.[a-z0-9]+$/i.test(u.pathname)) ? '.' + u.pathname + '.html' : null);
      const h2 = alt && (await caches.match(alt));
      if (h2) return h2;
    }
  } catch (e) {}
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) return caches.match('./index.html');
}

// 🐌 Słaby zasięg (v1.344): gdy mamy kopię, na sieć czekamy najwyżej SLOW_MS (na cały plik, nie tylko początek).
// Potem otwieramy kopię, a pobieranie trwa dalej w tle. Po takim wejściu przez minutę kolejne pliki idą od razu z kopii —
// wszystkie z tej samej wersji. Tylko pamięć bieżącej wersji (CACHE_NAME), nigdy czekającej nowej.
const SLOW_MS = 3000;
let slowUntil = 0;
async function copyOf(req) {
  const c = await caches.open(CACHE_NAME), hit = await c.match(req); if (hit) return hit;
  if (req.mode !== 'navigate') return null;   // plik z innym ?v= to inna wersja — nie podstawiamy
  const h2 = await c.match(req, { ignoreSearch: true }); if (h2) return h2;
  const u = new URL(req.url), alt = u.origin === self.location.origin && CLEAN_PATHS[u.pathname];
  return alt ? (await c.match(alt)) || null : null;
}
async function netFirst(event, req, keep) {
  const save = res => { if (keep && res && res.status === 200 && res.type !== 'opaque') { const cl = res.clone(); return caches.open(CACHE_NAME).then(c => c.put(req, cl)).catch(() => {}); } };
  const copy = /^(reload|no-store|no-cache)$/.test(req.cache || '') ? null : await copyOf(req).catch(() => null);
  if (!copy) return fetch(req).then(res => { save(res); return res; }).catch(() => offlineMatch(req));
  if (Date.now() < slowUntil) return copy;
  const net = fetch(req).then(async res => {
    if (!res || res.status !== 200 || res.type === 'opaque' || res.type === 'opaqueredirect' || res.redirected) return res;
    await res.clone().blob(); await save(res);   // cały plik już jest
    return res;
  });
  event.waitUntil(net.catch(() => {}));
  let t; const late = new Promise(r => { t = setTimeout(() => r(null), SLOW_MS); });
  try {
    const res = await Promise.race([net, late]); clearTimeout(t);
    if (res) return res;
    slowUntil = Date.now() + 60000;
    return copy;
  } catch (e) { clearTimeout(t); return copy; }
}

// Czy to zapytanie do API Supabase? (REST, Auth, Realtime, Storage)
// Te zapytania MUSZA isc zawsze bezposrednio przez siec — inaczej stare
// dane (np. user_books po zatwierdzeniu prosby przez admina) zostana
// zaserwowane z cache i uzytkownik nie zobaczy aktualizacji.
function isSupabaseApi(url) {
  return url.includes('.supabase.co/') || url.includes('.supabase.in/');
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (!req.url.startsWith('http')) return;

  // BYPASS: zapytania do Supabase — zawsze bezposrednio przez siec, bez cache.
  // SW nie wtraca sie w te zapytania (return pozwala przegladarce obsluzyc je normalnie).
  if (isSupabaseApi(req.url)) return;
  // 🎵 Muzyka w tle (Słuchaj w drodze): odtwarzacz pobiera ją kawałkami (Range) — prosto z sieci / pamięci przeglądarki
  if (/^https?:\/\/[^/]+\/muzyka\//.test(req.url)) return;

  // Cache-first dla fontow i CDN
  if (isStaticExternal(req.url)) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone));
        }
        return res;
      }))
    );
    return;
  }

  // 📶 Zdania z luką (contexts/*.json): network-first, kopia w DATA_CACHE (jedna wersja pliku)
  if (isDataFile(req.url)) {
    event.respondWith(
      fetch(req).then(res => {
        if (res && res.status === 200 && res.type !== 'opaque') {
          const clone = res.clone();
          event.waitUntil(caches.open(DATA_CACHE).then(async c => {
            await c.delete(req, { ignoreSearch: true });   // starsza wersja (?v=…)
            await c.put(req, clone);
          }).catch(() => {}));
        }
        return res;
      }).catch(() => offlineMatch(req))
    );
    return;
  }

  // Network-first dla kodu aplikacji i nawigacji
  if (isAppResource(req.url) || req.mode === 'navigate') {
    // /slownik/<hasło> to zawsze ta sama strona — bez osobnej kopii dla każdego słowa
    event.respondWith(netFirst(event, req, !/\/\/[^/]+\/slownik(\/|\?)/.test(req.url)));
    return;
  }

  // Reszta: cache-first, fallback network
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      if (res && res.status === 200 && res.type !== 'opaque') {
        const clone = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, clone));
      }
      return res;
    }))
  );
});
