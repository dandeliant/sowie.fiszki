'use strict';
// ═══════════════════════════════════════════════════════
//  SOWIE FISZKI — Service Worker (PWA, offline support)
//  Strategia: network-first dla kodu aplikacji (HTML/JS/JSON),
//  cache-first dla fontow i CDN. Nowy SW czeka na zgode klienta
//  (postMessage SKIP_WAITING) — pokaz banera "Nowa wersja dostepna".
// ═══════════════════════════════════════════════════════
const CACHE_NAME = 'sowie-fiszki-v1.342';
// 📶 Dane do nauki offline (zdania z luką contexts/*.json) — osobna pamięć, która zostaje po aktualizacji
// wersji (activate kasuje tylko stare „sowie-fiszki-…”). Zawsze najpierw sieć, kopia tylko bez internetu.
const DATA_CACHE = 'sf-data-v1';

const PRECACHE_ASSETS = [
  './',
  './home.html',
  './index.html',
  './faq.html',
  './filmy.html',
  './filmy-data.js',
  './aktualnosci.html',
  './sklep.html',
  './regulamin.html',
  './polityka.html',
  './app.html',
  './teacher.html',
  './words.html',
  './egzaminy.html',
  './egzaminy-data.js',
  './1000-slowek.html',
  './slownik.html',
  './slownik.js',
  './slownik-worker.js',
  './slownik-core.js',
  './slownik-emoji.js',
  './slownik-obrazkowy.html',
  './kreator-kart-pracy.html',
  './car-racer.html',
  './space-racer.html',
  './underwater-racer.html',
  './mine-racer.html',
  './snowboard-racer.html',
  './wingsuit-racer.html',
  './glitch-runner.html',
  './dragon-rider.html',
  './fire-drone.html',
  './halloween-quiz.html',
  './niepodlegla-quiz.html',
  './swieta-quiz.html',
  './nowy-rok-quiz.html',
  './swieto-quiz.html',
  './present-simple-continuous.html',
  './how-often.html',
  './be-have-got.html',
  './there-is-food.html',
  './object-pronouns.html',
  './whose-this-that.html',
  './how-much-price.html',
  './modals.html',
  './do-you-like-food.html',
  './countries_nationalities.html',
  './introduce_yourself.html',
  './at_in_on.html',
  './world-of-bugs/index.html',
  './world-of-bugs/game.js',
  './world-of-bugs/wob-world.js',
  './world-of-bugs/wob-animals.js',
  './penpal/index.html',
  './penpal/admin.html',
  './penpal/assets/style.css',
  './penpal/assets/common.js',
  './penpal/assets/matcher.js',
  './penpal/assets/editor.js',
  './penpal/assets/form.js',
  './penpal/assets/admin.js',
  './notesownik/',
  './notesownik/index.html',
  './notesownik/styles.css',
  './notesownik/script.js',
  './notesownik/notesownik-cloud.js',
  './notesownik/icon.svg',
  './sowiemysli/',
  './sowiemysli/index.html',
  './sowiemysli/sowiemysli-cloud.js',
  './data.js',
  './book-access.js',   // 🔒 podręczniki tej osoby na stronach poza aplikacją
  './db.js',
  './distractors.js',
  './supabase-config.js',
  './consent.js',
  './game-stats.js',
  './trace-pad.js',   // ✍️ Po śladzie — tryb nauki w app.html (v1.282); zapas dla alfabetów bez wzorców pióra
  './pen-trace.js',   // ✍️ Po śladzie — litery z MyTracingFont i wzorzec pióra (v1.327)
  './presence.js',
  './sw-update.js',
  './ai-chat.js',
  './manifest.json',
  './icon.svg',
  './icon-maskable.svg',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './badge-96.png',
  './og-image.svg',
  './MyTracingFont.ttf',
  'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Playfair+Display:wght@700&display=swap',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'
];

// Instalacja — pre-cache zasobow. NIE robimy skipWaiting:
// chcemy, zeby klient zobaczyl banner i kliknal OK.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(PRECACHE_ASSETS).catch(err =>
        console.warn('[SW] Nie mozna zakeszowac wszystkich zasobow:', err)
      )
    )
  );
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
    event.respondWith(
      fetch(req).then(res => {
        // /slownik/<hasło> to zawsze ta sama strona — bez osobnej kopii dla każdego słowa
        if (res && res.status === 200 && res.type !== 'opaque' && !/\/\/[^/]+\/slownik(\/|\?)/.test(req.url)) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone));
        }
        return res;
      }).catch(() => offlineMatch(req))
    );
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
