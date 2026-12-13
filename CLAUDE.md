# Sowie Fiszki — przewodnik dla Claude

> Ten plik jest automatycznie czytany na starcie każdej nowej sesji Claude Code.
> Zawiera najważniejsze informacje o projekcie — architekturę, konwencje, stan funkcji.

## 🦉 Projekt

**Sowie Fiszki** — PWA do nauki angielskiego (fiszki, gry, generatory mowy).
- **Właściciel / administrator:** Daniel Ostrowski
- **E-mail kontaktowy:** `sowie.fiszki@gmail.com`
- **Repo:** https://github.com/dandeliant/sowie.fiszki (branch `main`, **prywatne** od 29.04.2026)
- **Hosting:** Vercel → **https://sowiefiszki.com** (custom domain, od 29.04.2026; wcześniej GitHub Pages)
- **Backend:** Supabase (auth + Postgres + RLS), projekt `kofenaaeleyhwhbkytcz`
- **Charakter:** osoba fizyczna prowadząca Platformę; **model freemium** (30-dniowy trial Premium → Free / Premium po opłacie). Wcześniej projekt był non-commercial — od ~2026-04-29 przygotowywany do monetyzacji.
- **Service Worker:** aktualnie `v1.308` (`CACHE_NAME` w `sw.js`). Format `vMAJOR.NNN` (3-cyfrowy minor z zerami wiodącymi): `v1.263` → `v1.264` … `v1.999` → `v2.000`.
- **Promocja Premium:** **wszyscy zalogowani użytkownicy mają Premium za darmo do 31.01.2027** (override po stronie kodu w `db.js isPremium()` — `isPromoActive()` zwraca `true` gdy `Date.now() < 2027-02-01 00:00`; ta sama data w `notesownik/notesownik-cloud.js`, `sowiemysli/sowiemysli-cloud.js`, `korepetycje/korepetycje-cloud.js`, `actomind/actomind-cloud.js`, `test-skaner-gate.js`, Edge Function `supabase/functions/ai/index.ts` (AI w Kreatorze testów) i `teacher.html` (kafelki Premium) — `PROMO_END`, a dla ActoMind także w bazie: `_actomind_premium` w `actomind-data.sql`, #105; 💳 płatności: `platnosc.html` `PROMO_END` i w bazie `pay_settings.promo_end` / `open_from`, #116). Po 31.01.2027 promocja (przedłużona 25.10.2026 z 31.10, potem 17.11.2026 z 30.11.2026) samoczynnie wygasa — wraca normalna logika: nowi użytkownicy mają 30-dniowy trial gratis, reszta przechodzi na Free.

## 📚 Dokumentacja szczegółowa (`docs/`)

Ten plik to skrót. Szczegóły funkcji są w `docs/` — **przed zmianą danej funkcji znajdź jej opis Grepem** (np. nazwę funkcji JS, tabeli lub pliku) i przeczytaj tylko ten fragment:
- `docs/MIGRACJE.md` — migracje #1–#117: tabele, RPC, RLS, API db.js, UI.
- `docs/FUNKCJE.md` — Fiszki/FSRS i „Opanowane”, XP, Ignoruj, oceny, tryb skupienia, nakładki świąteczne (🎃 Halloween, 🇵🇱 11 listopada), AI (OpenAI, rozmowy, głos), pupil, rankingi, statystyki, SEO, koszty i terminy, status funkcji, skrypty (sync, kopia zapasowa).
- `docs/GRAMMAR-CITY.md` — Grammar City 3D (silnik, auta, mapy, sklep, policja, pory roku…).
- `docs/GRY-INNE.md` — gry i losowanki z INNE, Wyścig słówek 3D, blokada gier, gry z listy unitów, nazwa „Karty do gry”.
- `docs/ODZYSKIWANIE-HASLA.md` — 🔑 odzyskiwanie hasła e-mailem (#98): jak działa i wdrożenie krok po kroku (Brevo, Edge Function `account`, sekrety).
- `docs/PLATNOSCI.md` — 💳 płatności za Premium (#116): wdrożenie Stripe (BLIK + karta), Edge Function `payments`, webhook, test i start sprzedaży.

Po dodaniu funkcji dopisz jej opis do właściwego pliku w `docs/` (nie do CLAUDE.md); tutaj tylko zasady i pułapki, które trzeba znać przy każdej zmianie.

## 📂 Architektura

### Pliki główne
- `index.html` (~550 linii) — ekran logowania/rejestracji. 3 role rejestracji (Uczeń / Nauczyciel / Rodzic-Opiekun), regulamin + polityka prywatności, checkboxy zgody.
- `app.html` (~15 800 linii) — główna aplikacja SPA. Wszystkie ekrany (patrz niżej). Logika w IIFE + globalnych funkcjach. **Nie dziel na moduły — jeden plik pozostaje konwencją.**
- `teacher.html` (~150 linii) — osobna strona „Panel nauczyciela" (hub kafelków: Klasy / Dostęp / Zestawy / Prośby / Błędy / Wiadomości / Nieaktywni / Podręczniki nauczycieli / Raporty / Karty pracy / Premium). Każdy kafelek to `<a href="app.html?go=xxx">` — `app.html` ma handler `?go=` parameter, który wywołuje odpowiednią funkcję `openAdminClasses()` / `openTeacherSets()` itp. Statyczna strona, nie ładuje DB.
- `words.html` (~280 linii) — osobna strona „Słówka" (podgląd wszystkich słówek z wszystkich podręczników, ładuje `data.js`). Filtr podręcznika/unitu + wyszukiwarka. Tabela 5 kolumn: Podręcznik/Unit · Polski · Angielski · Zdanie PL · Zdanie EN. Limit 1000 wierszy. Kafelek „🔤 Słówka" w panelu admina kieruje tutaj.
- `data.js` — obiekt `BOOKS` z 17 podręcznikami (klasa1–8, brainy6/7, tiger1/2/3, together4/5/6, bugsteam2/3, stepsplus4, stepsplus5, englishA1, beHappy2, newpassword, czasowniki, francais). Każda ksiazka ma: `id`, `language`, `schoolType`, `grade`, `defaultAccess`/`adminOnly`, `units: { unitN: { name, icon, color, words: [[pl, en, zdaniePl, zdanieEn], …] } }`. Funkcja `getBookUnitsWithAll(bId)` dodaje virtualny unit `all` (ikona 🌍, nazwa „Wszystkie", zawiera wszystkie słowa z podręcznika) — używany przez gry z opcją „cały podręcznik".
- `db.js` — warstwa Supabase (sesja, auth, profile, postępy, klasy, user_books, RLS helpers). Funkcje eksportowane przez globalny obiekt `DB`.
- `supabase-config.js` — URL + anon key.
- `sw.js` — Service Worker (network-first dla HTML/JS + cache-first dla fontów/CDN). Bypass dla Supabase REST API.
- `manifest.json` — PWA manifest. `id: "/"`, `start_url: "/app"`, `scope: "/"`, `display: standalone`, 2 ikony SVG (regular + maskable), shortcuts (App / Nauczyciel / Home). Po `start_url` Chrome ląduje od razu w app.html (auth gate przekieruje na `/login` jeśli niezalogowany).
- `icon.svg` / `icon-maskable.svg` — wektorowe ikony PWA. `icon.svg` ma zaokrąglone rogi (`rx=96`) i napis „Sowie Fiszki" pod owlem, używany jako `purpose: any` + `apple-touch-icon` + `<link rel="icon">`. `icon-maskable.svg` jest pełnoekranowy (Android maskuje go do okręgu/squircle) z owlem w strefie bezpiecznej (inner 60%). Oba używają emoji 🦉 renderowanego przez Apple Color / Noto Color / Segoe UI Emoji w zależności od platformy.
- **PWA install** — `app.html` (sekcja `_initPwaInstall`) wyłapuje `beforeinstallprompt` (Android Chrome) i pokazuje banner z przyciskiem „Zainstaluj". Dla iOS Safari (które nie wspiera tego API) pokazuje osobny banner z instrukcją „⎙ → Dodaj do ekranu głównego". Dismiss zapamiętywany w `localStorage['fiszki_pwa_install_dismissed_at']` na 7 dni. Globalna funkcja `window.showInstallPromptNow()` dla wywołania z modala konta. Banner ukrywa się gdy `display-mode: standalone` (apka już zainstalowana).

### Kluczowe ekrany w `app.html`
`sLang`, `sSchool`, `sClass`, `sBooks` (panel staff), `sUnits`, `sWordList`, `sStudy`, `sCrossword`, `sWordsearch`, `sSnake`, `sMemory`, `sHangman`, `sScrGame`, `sSentScrGame`, `sBoardGame`, `sDobble`, `sImageCard`, `sCubes`, `sDuel` (Rywalizacja), `sSpeed`, `sStats`, `sApps`, `sDone`, `sAdminAccess`, `sAdminClasses`, `sClassDetail`, `sStudentProgress`, `sTeacherSets`, `sTeacherSetEdit`, `sAdminTeacherSets`, `sAccessRequests`, `sWordErrors`, `sMessages`, `sParentPanel`, `sAddChild`, `sChildBooks`, `sInactive`, `sBulkStudents`.

## 🗄️ Migracje SQL do Supabase

- Ostatnia: **#117** (`dictionary-scenes.sql`). Pełna lista z opisami: `docs/MIGRACJE.md`.
- Nowa migracja: sprawdź wolny numer na świeżym `origin/main`, plik idempotentny (`if not exists`, `create or replace`, `drop … if exists`), dopisz wiersz w `sprawdz-migracje.sql` i opis w `docs/MIGRACJE.md`, testuj na PGlite.
- Kod klienta działa bez nowej migracji (fail-soft: `null` = brak migracji → UI chowa funkcję).
- **Zawsze przypominaj użytkownikowi** o uruchomieniu nowej migracji w Supabase, kiedy tworzysz nową.

## 🎭 Role i uprawnienia

**Rola** (`is_admin` / `is_teacher` / `is_parent`) × **Plan** (`free` / `premium` + `plan_expires_at`). Admin automatycznie traktowany jak Premium (pełny dostęp). Trial Premium 30 dni nadawany automatycznie nowemu kontu przy pierwszym logowaniu (migracja #34 — wcześniej było 7 dni).

| Rola | Co widzi | Co może robić |
|---|---|---|
| **Gość** (`isGuest`) | tylko `defaultAccess: true`; **brak motywów, brak gier INNE** (🔒) | uczyć się podstawami; nic nie jest zapisywane |
| **Uczeń** (Free) | defaultAccess + user_books; gry INNE zablokowane (🔒 Premium) | uczyć się, prosić o dostęp, pisać do admina, usunąć konto |
| **Uczeń-Premium** | jw. + gry INNE odblokowane | pełny dostęp |
| **Nauczyciel** (`is_teacher`) | defaultAccess + user_books + panel | zarządzać klasami, tworzyć konta uczniów, resetować hasła, teacher_sets; **widzi tylko uczniów z `created_by = self`**; **prywatne notatki admina** (🔒) — tylko z Premium; **publiczne notatki admina** (📢) widoczne dla każdego; limity Free: **max 8 klas · 30 uczniów/klasa · 10 teacher_sets** |
| **Rodzic/Opiekun** (`is_parent`) | defaultAccess + gry INNE + panel opiekuna | dodawać dzieci jednorazowym kodem od dziecka lub nauczyciela (migracja #76); widzieć postępy dzieci; **Premium**: przydzielać podręczniki dzieciom, widzieć prywatne notatki admina, 10 teacher_sets (Free: 10, Premium: ∞) |
| **Admin** (`is_admin`) | wszystko (także `adminOnly`) | rozpatrywać prośby, zarządzać wszystkimi zestawami, zmieniać plany, moderować błędy, odpowiadać na wiadomości |

**Panel admina/nauczyciela** — od SW v59 zredukowany do **2 dużych kafelków** w `sBooks`: „👩‍🏫 Panel nauczyciela" (link do `teacher.html`) + „🔤 Słówka" (admin only, link do `words.html`). Pełny zestaw funkcji (Klasy · Dostęp · Zestawy · Prośby (admin) · Podręczniki nauczycieli (admin) · 🐛 Zgłoszone błędy (admin) · 💬 Wiadomości (admin) · 🔔 Nieaktywni · Raporty · Karty pracy · ⭐ Premium) jest dostępny w `teacher.html` i wraca do `app.html?go=xxx`.

**Panel opiekuna** (`sParentPanel`): Moje dzieci · 💬 Wiadomości · 🔔 Nieaktywni · 📊 Raporty (Premium) · ⭐ Premium.

## 🎨 Motywy

5 motywów: `owl` (domyślny), `forest`, `night`, `sunset`, `paper` (jasny). `localStorage['fiszki_theme']`. Gość — brak wyboru (kłódka).

## 📝 Konwencje

### Commity (WAŻNE)
- **Po polsku** w treści, ale **bez polskich znaków w tytule pierwszej linijki** — HEREDOC w bashu nie escape'uje `\u0119`. Używaj `ś → s`, `ż → z` itd. w tytule. W treści commit-message polskie znaki działają OK.
- Co-author: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- Używaj HEREDOC: `git commit -F - <<'COMMITMSG'\n...\nCOMMITMSG`
- **Nigdy nie używaj `--amend`** ani `git push --force` bez wyraźnej zgody.

### Deploy — bump Service Worker
- **Po każdej zauważalnej zmianie** w `app.html`, `data.js`, `db.js`, `index.html` zbumpuj `CACHE_NAME` w `sw.js`. Format: `vMAJOR.NNN` (3-cyfrowy minor z zerami wiodącymi), np. `v1.001` → `v1.002` → `v1.003` … `v1.999` → `v2.000`. (Numeracja zresetowana do `v1.001`; wcześniej 2-cyfrowy `vMAJOR.MINOR` doszedł do `v2.02`.)
- Bez bumpa: przeglądarka nie wykryje nowej wersji → baner nie pojawi się u użytkowników.
- Mechanizm (od SW v1.211 — wspólny **`sw-update.js`** w app.html i index.html): gdy czeka nowa wersja, użytkownik dostaje okno. Jeśli `whats-new.json` ma wpisy z `"show": true` dla wersji nowszych niż jego (`v` = `CACHE_NAME`; wersje SW odpytywane przez `GET_VERSION` / MessageChannel, zapas `localStorage['fiszki_app_ver']`) — okno „🦉 Nowa wersja Sowich Fiszek / Co nowego” z listą, inaczej dawny baner „Nowa wersja dostępna”. **OK działa jak Ctrl+Shift+R**: `SKIP_WAITING` → `controllerchange` → `fetch(…, {cache:'reload'})` głównych plików (`CORE` + bieżąca strona, max 4 s) → `location.reload()`. Gdy okno nie pokazało się przed przeładowaniem (aktualizacja ze starszej wersji bez `sw-update.js`, zamknięte karty), po wczytaniu nowej wersji „🦉 Nowości w Sowich Fiszkach” pokazuje się raz (`fiszki_notes_seen`); nowy użytkownik (strona bez SW przy wejściu) nie dostaje listy.
- **„Co nowego” tylko po akceptacji właściciela (decyzja z 30.10.2026):** przy każdym podbiciu `CACHE_NAME` zapytaj (AskUserQuestion z podglądem tekstu), czy pokazać okno i z jaką treścią; wpis w `whats-new.json` (`v`, `date`, `show`, `title`, `items` — krótkie punkty z emoji językiem ucznia) z `"show": true` dopiero po zgodzie. Zaznacz punkty wymagające nieuruchomionej migracji.

### Dodawanie nowej gry do INNE
1. Stwórz plik `.html` w głównym folderze.
2. Dodaj CSS `.back-link` + `@media print { .back-link, .htp-btn, .htp-modal { display: none !important; } }`.
3. **Dwa linki powrotu** (góra + dół):
   - Góra: `<a href="app.html" class="back-link">← Powrót do Sowie Fiszki</a>`
   - Dół: `<div style="text-align:center;margin:20px 0 10px"><a href="app.html" class="back-link">← Wróć do Sowie Fiszki</a></div>`
4. Dodaj modal „ℹ️ Jak grać?" (klasy `.htp-btn`, `.htp-modal`, `.htp-box`) z instrukcją krok-po-kroku.
5. W `app.html` znajdź ekran `id="sApps"` i dodaj kafelek (`<a href="nazwa.html" class="book-card">`).
6. Bump `CACHE_NAME` (jeśli edytowany app.html), commit + push.

### Edit istniejących plików
- `app.html` jest GIGANTYCZNY — używaj `Grep` zamiast Read na całość. Szukaj po unikalnych fragmentach.
- **Nie dziel** `app.html` na moduły — konwencja projektu: jeden duży plik.
- `escHtml` jest globalny (linia ~5532) — używać w kodzie głównego scriptu dla bezpiecznego HTML; `esc` to krótsza wersja bez escape `"`.

### Stopka w druku/PDF/generowanych plikach
- Główna stopka: dwa spany — `.site-footer-full` (widoczna na stronie) i `.site-footer-print` (widoczna tylko `@media print` = „© 2026 Sowie Fiszki")
- W custom generatorach (karta pracy, raport postępów, bulk credentials) — stopka „© 2026 Sowie Fiszki" (bez Daniel Ostrowski / Regulamin / Polityka)

## 🐛 Znane problemy / pułapki

- **Service Worker cache** — od v8 strategia network-first dla HTML/JS/JSON + cache-first dla fontów/CDN + bypass dla Supabase REST API. Nowy SW NIE robi `skipWaiting()` — czeka na baner. Po każdym deploy'u bumpuj `CACHE_NAME`.
- **RLS rekurencja** — nowe polityki odwołujące się do `profiles` z innej tabeli MUSZĄ używać helperów `_is_admin()`, `_is_teacher()`, `_is_parent_of(uuid)` z `SECURITY DEFINER` (patrz migracja #20). Bez tego PostgreSQL zwraca 500.
- **Uprawnienia do funkcji (WAŻNE)** — Supabase nadaje każdej nowej funkcji w `public` EXECUTE dla `anon` i `authenticated` (domyślne uprawnienia), a `revoke … from public` tego NIE zdejmuje — każdą taką funkcję da się wywołać przez `/rest/v1/rpc/…`, także bez logowania. Funkcja SECURITY DEFINER bez własnego sprawdzania uprawnień (pomocnik wołany tylko przez inne funkcje) → `revoke all on function … from public, anon, authenticated`. RPC tylko dla zalogowanych → `revoke execute … from public, anon; grant execute … to authenticated`. Dla gości (anon) zostają tylko: `check_username_exists`, `submit_admin_request`, `join_live_game`, `update_live_player_score`, `penpal_*`, `sowizwiad_get_form`, `sowizwiad_submit`, `notesownik_get_board`, `sowiemysli_get_map`, `booking_get`, `booking_request` (📅 rezerwacja przez link, #106), `student_share_get` (🔗 profil ucznia przez link, #114) + pomocnicze z polityk RLS (`_is_admin`, `_can_…` — anon musi je wykonywać, bo polityki są sprawdzane z jego uprawnieniami). Patrz migracja #84.
- **Supabase Free (Nano, 0,5 GB RAM) — limit operacji dysku (Disk IO budget)**: gdy pamięci brakuje, serwer używa swapu i zużywa budżet IO; po jego wyczerpaniu baza przestaje odpowiadać (awaria 28.10.2026: Database/Auth/PostgREST „Unhealthy”, błąd 522, pomógł Restart project). Dane aplikacji są małe — unikaj częstego odpytywania bazy: wyniki RPC na ekranie startowym trzymamy w pamięci (`sfCached` w module pupila — ranking `my_class_rankings` i wyzwania `list_my_active_challenges` 5 min), sygnały „Teraz online” co 90 s. Przy powtarzających się awariach: plan Pro + Micro (1 GB RAM).
- **XP zapisuje baza, nie zapis profilu (#85)** — nowe źródło XP: `addXP(x)` (albo `addBonusXP(n)` poza fiszkami) → `DB.gainXP` → RPC `add_my_xp`. Nie dopisuj `xp`/`level` do `_profilePayload` i nie zmieniaj XP przez `setXP` — stara karta albo drugie urządzenie cofały w ten sposób poziom uczniów. Od #93 `add_my_xp` ma limit tempa (400 XP/min, 15 000/dzień, weekend ×2 — nadwyżka do `xp_flags`), a zapis profilu z aplikacji w ogóle nie zmienia XP; nowe źródło XP musi zmieścić się w limicie. Ponowne uruchomienie #85 kasuje limity — po nim uruchom #93, a po #85 / #93 także #97 (ochrona celności w `_profiles_xp_guard`). Liczniki odpowiedzi (`total_answers` / `correct_answers`) zapisuje profil z aplikacji razem z `stats_epoch` (#97) — po korekcie nauczyciela stara karta ich nie nadpisze; nowe pole zmieniane przez korektę wymaga takiej samej „epoki”. Nowy tryb z wyborem odpowiedzi: dopisz go do `PACE_KIND` (🐢 strażnik zgadywania w `rate()` — od v1.266 bez przerw, nie liczą się tylko szybkie odpowiedzi po serii szybkich błędnych).
- **Dzień „Wpisz” zalicza baza (#94)** — `claim_typed_day()` liczy dzisiejsze `typed_answers` (≥ 5 trafień za 1. razem z ≥ 2 słówek). Nowy tryb, który ma liczyć się do zaliczenia dnia, musi zapisywać odpowiedzi przez `_logTypedAns(…, firstTry)`; nowe pole wpisywania odpowiedzi dopisz do `MODE` w `_initNoPaste` (blokada wklejania) i — jeśli pokazuje podpowiedź liter — sprawdzaj `_isJunkAttempt` przed `letterDiffHtml`. Ponowne uruchomienie #50/#85 przywraca `log_typed_day` bez sprawdzania — potem uruchom #94; ponowne #94 cofa alert 🃏 `self_easy` — potem uruchom #95. Zmiana warunku zaliczenia dnia w aplikacji (`_typedDayCheckCredit`) → zmień też `fxGateNeed` (pasek „🎮 Do odblokowania gier”, SW v1.276).
- **⌨️ Klawiatura ekranowa w trybach nauki (SW v1.303)** — `sfKbFit` w app.html: gdy pole w `#sStudy.sf-focus` ma kursor, ekran nauki zajmuje tylko część nad klawiaturą (`visualViewport`), `html.sf-kb` chowa sowę i liczniki, ćwiczenie przewija się tak, żeby było widać pytanie, pole i wynik. Nowe pole do wpisywania w trybie nauki: klasa `.type-input` (16 px na telefonie — inaczej iPhone powiększa ekran) w obszarze `.type-area` / `…Area`, wynik w `.type-result` / `…Res`. Test: `node .claude/sftest/phone-run.js "w=360&h=740&me=S1&js=kb-t.js" 200000` (ramka telefonu `phone.html`, atrapa klawiatury; `kb=`, `pan=`, `resize=1`, `check=1`, `shot=<tryb>`).
- **Każda karta w nauce kończy się przez `rate()` (SW v1.276)** — tam `seNote` zbiera wyniki do 📊 podsumowania sesji i 🔁 powtórki błędów. Nowy tryb nauki: oceniaj przez `rate()` (raz na kartę), nowy rodzaj sesji = nowy obiekt `ws`; tryb z wyborem odpowiedzi → także `fxRunNote(ok)` (seria 🔥). Automatyczne przejście po wymowie odpowiedzi → `afterSpeech(fn, ms)` / `fxLater` (czekają, aż lektor skończy — v1.289), nie gołe `setTimeout`. Opis: docs/FUNKCJE.md „📊 Podsumowanie sesji” i „✨ Informacja zwrotna”.
- **Blokada „najpierw ✏️ Wpisz” (SW v1.266)** — na początku dnia uczeń ma tylko ✏️ Wpisz albo 🦉 Sowa prowadzi (`'owl'`, v1.285 — `owlLead`, globalny `mode` = tryb bieżącej karty wg etapu słówka; opis: docs/FUNKCJE.md „🦉 Sowa prowadzi”); wszystkie inne tryby (także 🃏 Fiszki) i gry odblokowuje zaliczenie dzisiejszej nauki w Wpisz (`gateDayDone()` = `_typedDayStore().credited`; z innego urządzenia — `_gateSyncDay` / `daily_xp_log.typed`). Wyjątki od nauczyciela: „🎮 Wszystko od razu” (#101, `gamesGateFree()`) i wybrane tryby (#102, `myOpenModes()`, `'games'` = gry). `GAME_GATE_*`, `modeGateOk` w `setMode` i `generate()`; gry w osobnych plikach — `game-stats.js` (`v: 2`). Nowy tryb nauki poza Wpisz jest blokowany automatycznie (do okna „🔓 Tryby od razu” dopisz go w `OPEN_GROUPS` i w CHECK / RPC #102) — albo, jak 🧩 zabawy ze słówkami (v1.282), do `GAME_GATE_GAME_MODES` (blokada jak gry, bez migracji); nowa gra z listy unitów → dopisz kontener do `GAME_GATE_ROWS`; nowa gra w osobnym pliku → `game-stats.js` (`PAGES`).
- **📜 Przebieg nauki (#96, SW v1.253)** — każde kliknięcie ucznia w nauce trafia do dziennika dla nauczyciela (`_act` / `_actCard` / `_actRate` → kolejka `fiszki_actlog_<login>` → `log_study_actions` co ~45 s). Nowy tryb z wyborem odpowiedzi → `_actCard('pick', {v, ok})` w funkcji odpowiedzi; nowe pole wpisywania → dopisz je do `ACT_INPUT` (wpis widać przy ocenie). Opis zdarzenia w podglądzie: `_actLine`. Zbiera tylko konto ucznia (bez gościa i kont staff).
- **Kolejność słówek = postęp uczniów (WAŻNE, SW v1.262)** — stan słówka (`word_states`) jest zapisany pod NUMEREM słówka w rozdziale. W data.js nowe słówka dopisuj **na końcu rozdziału**; nie wstawiaj w środek, nie usuwaj, nie przestawiaj. Przed commitem zmian w data.js uruchom `node sprawdz-kolejnosc-slowek.js` (wynik 1 = przesunięcia → przenieś nowe na koniec albo `--dopisz`, które dopisze przesunięcie do `SF_SHIFTS` w app.html). Od v1.263 stary postęp jest podpisywany przy pierwszym wejściu ucznia, a usunięcia słówek przez admina w aplikacji wyrównują się same (`DB.getAdminShifts`) — `--dopisz` chroni uczniów, którzy jeszcze nie weszli po zmianie. Nowe miejsce zmieniające stan słówka → `_wsSign(st, słówko)` (podpis w / e / ut); zapis tylko przez `DB.saveUnitProgress` (scalanie w bazie, #100); stany czytaj przez `DB.getUnitProgress` (wyrównane — `sfAlignStates`). Opis: docs/FUNKCJE.md „🛟 Postęp słówek bez „resetów””.
- **🎭 ActoMind (`actomind.html` + `actomind/`, #105, SW v1.278) to osobna PWA z własnym SW `/actomind-sw.js`** — po każdej zmianie plików w `actomind/` uruchom `node actomind/tools/gen-sw-manifest.mjs` (inaczej użytkownicy nie dostaną nowej wersji; `node actomind/tests/run.mjs` to wychwyci). Nie dopisuj plików ActoMind do głównego `sw.js`. Dane idą na konto przez hak w `actomind/js/core/db.js` → `actomind-cloud.js` (kolejka + `actomind_push`); nowy magazyn IndexedDB zapisywany na koncie → dopisz go w `KEYPATH` (`actomind-cloud.js`) i na białej liście w `actomind_push` (SQL); nowe klucze localStorage przez `userKey()` (osobno dla każdego konta). Nagrania / audio / głosy celowo tylko na urządzeniu. Opis: docs/FUNKCJE.md „🎭 ActoMind”.
- **📒 Korepetycje: CSS jest w `sw.js` „cache-first”** — po zmianie `korepetycje/css/*.css` podbij `?v=` przy `<link>` w `korepetycje.html` (inaczej nowy JS dostanie stary CSS). Nowy status lekcji → sprawdzaj odwołania przez `C.isCancelled`. Godziny pracy w danym dniu → `C.workHoursOn(data)` (święta), nie `workHoursFor`. Rezerwacja przez link publikuje okna tylko po zmianie (hash) — nie dodawaj zapisów do bazy przy każdym renderze. Ferie: nowy rok szkolny dopisz w `korepetycje/js/core/holidays.js` (`SCHOOL_YEARS`). **📖 Tryb lekcji** (do 11.12.2026 „Przy uczniu”; domyślnie włączony przy otwarciu): działa tylko ekran `#/classroom` i akcje z `SAFE_ACTIONS` (`korepetycje/js/ui/privacy.js`) — nowa akcja na tym ekranie → dopisz ją tam; nic, co ten ekran albo jego okna pokazują, nie może zawierać kwot, płatności, danych innych uczniów (ich terminy — tylko 📅, bez słowa „zajęte”) ani historii lekcji (tylko pełna wersja). **🔗 📒 Dziennik nauki dla rodziców** (#114, `/nauka/uczen/<kod>` → `profil-ucznia.html`): do bazy idzie kopia z `snapshot()` w `korepetycje/js/core/share.js` (`v: 2`, publikacja sama po zmianie, gdy zmienił się skrót `h`) — nowe pole w dzienniku dopisz tam i w `profil-ucznia.html`; nigdy kwot, kontaktów ani notatek prywatnych, a z decyzji właściciela także nauczyciela, liczby lekcji, „Do zrobienia” i celów; strona używa tylko ścieżek bezwzględnych (`/…`). Opis: docs/FUNKCJE.md „📒 Korepetycje”.
- **💼 Studio (`studio.html` + `studio/`, #107) — prywatne narzędzie administratora** (przychody, koszty, rachunki, limity, podatki i ZUS). Czyta Korepetycje tylko przez `tutoring_load`; przycisk „🧾” w Korepetycjach → `studio.html#/receipts/new?kpPayment=<id>` (nie zmieniaj tego adresu bez zmiany po obu stronach). Parametry podatkowe/ZUS co roku do aktualizacji w Ustawieniach Studio. Po zmianie `studio/studio.css` podbij `?v=` w `studio.html`. Opis: docs/FUNKCJE.md „💼 Studio”.
- **🚀 Motywakcja (`motywakcja.html` + `motywakcja/`, #113, SW v1.301) — kod Plannera („Organizer”), tylko admin** (`ADMIN_ONLY` w `motywakcja/motywakcja-cloud.js` + `_is_admin()` w bazie). Skrypty planera wczytuje `motywakcja-cloud.js` dopiero po pobraniu danych z konta — nowy plik JS planera dopisz do listy `PLANNER` (nie do `motywakcja.html`), po zmianach JS podbij `VER`. Po zmianie `motywakcja/styles.css` / `motywakcja.css` podbij `?v=` w `motywakcja.html` (CSS jest w sw.js „cache-first”). Nie przywracaj rejestracji własnego `sw.js` Plannera (stronę obsługuje główny `sw.js`). Zdjęcia tablicy inspiracji tylko na urządzeniu. Testy: `node .claude/sftest/mk-run.js admin|student|teacher|nologin|nomig`, `motywakcja/tests/testy.html`. Opis: docs/FUNKCJE.md „🚀 Motywakcja”.
- **Edycja słówka nie może gubić elementów 2+** (emoji, zdania inline z data.js) — zawsze `[newPl, newTarget, ...stare.slice(2)]` (`adminEditWord`, `_applyAdminData`, `saveWordEdit`; SW v1.217). Dane zapisane pod polskim słowem (word_sentences, word_hints, word_contexts, word_audio, dictionary_words) przy zmianie polskiego słowa przenosi `moveWordData` (zdanie i wskazówka — kopia, reszta — UPDATE word_pl). Zdania do wyświetlania czytaj przez `wordSentences(w, bookId)` (najpierw poprawione w bazie, także spod `DB.getOriginalPl`, potem inline) — nie przez samo `getInlineSentences`, bo wtedy edycja z ✏️ się nie pokaże; edytor zdań wypełnia pola przez `wordSentences`.
- **✏️ Własne podręczniki ucznia (#109, SW v1.288)** — `BOOKS['my_…']` z `_isMyBook: true` (schoolType `mine`) wstawia `_mbApply` w app.html i `injectMyBooks` w `game-stats.js` (gry na osobnych stronach) z kopii `localStorage['fiszki_mybooks_<login>']`; oba konwertery muszą mieć ten sam format (`_mbToBook`). Nowe miejsce, które pokazuje słówka / nazwy jako HTML, dostaje tekst ucznia — konwertery usuwają `< >`, ikony i kolory tylko z list. Nowa lista podręczników do wyboru → zdecyduj, czy pokazywać `_isMyBook` (`bookAllowedForMe` przepuszcza). Opis: docs/FUNKCJE.md „✏️ Moje własne podręczniki”.
- **🎯 E8 English (`e8english.html` + `e8english/`, #110, SW v1.291)** — osobny plan **E8 Premium / Family, niezależny od Premium Sowich Fiszek i od promocji do 31.01.2027** (7 dni gratis od 1. wejścia, Free = 5 pytań dziennie + krótki test raz w miesiącu; admin włącza plan w E8 → „💳 Plany E8”). Ceny są w `e8english/js/data-content.js` (`PLANS`) **i** w `e8_request_plan` (SQL). Zapis na koncie: `e8english/js/e8-cloud.js` (`e8_save` z `rev`, scalanie `merge`) — nowe pole stanu obsłuż w `merge` / `summaryOf`. Po zmianie `e8english/css/app.css` podbij `?v=` w `e8english.html`. Testy: `node e8english/tools/test.mjs` i `node e8english/tools/test-cloud.mjs`. Opis: docs/FUNKCJE.md „🎯 E8 English”.
- **📝 Kreator testów (`test-skaner-kreator.html`, #111, SW v1.294)** — logika w `test-skaner-kreator-core.js` (bez DOM, test: `node .claude/sftest/tk-unit.js .`), karta odpowiedzi tylko przez wspólny `test-skaner-card.js` (generator i Kreator — układ karty z `test-skaner-core.js`, inaczej skaner jej nie przeczyta). Wersja B = te same pytania z inną kolejnością odpowiedzi; każda wersja ma własny klucz w QR. Nowe pole pytania → `normItem` (inaczej zniknie przy zapisie) i `cleanTest` w Edge Function `ai` (akcja `test`, admin + nauczyciel Premium). Testy w tabeli `ts_tests` widzi tylko właściciel (admin też nie). Opis: docs/GRY-INNE.md „📷 Test Skaner”.
- **🎯 Złe odpowiedzi w pytaniach zamkniętych (SW v1.295)** — zawsze przez wspólny `distractors.js`: w app.html `sfWrongs(ans, field, n, prompt)` (rozdział → cały podręcznik, bez synonimów), w osobnych plikach `generateDistractors(correct, słówkaRozdziału, n, field, { wide: sfBookPool(bookId), prompt })`. Nie losuj złych odpowiedzi z całej listy — uczniowie zgadywali po wyglądzie. Opis: docs/FUNKCJE.md „🎯 Podobne złe odpowiedzi”.
- **🛡️ Tylko admin (decyzja właściciela z 8.12.2026, „kiedyś rozważę Premium”)** — 📒 Korepetycje i 📅 Rezerwacja zajęć (`ADMIN_ONLY` w `korepetycje/korepetycje-cloud.js`; publiczna `rezerwacja.html` dla rodziców działa dalej), 🎭 ActoMind (`ADMIN_ONLY` w `actomind/actomind-cloud.js` — rola z profilu PRZED `actomind_status`, żeby nie uruchomić darmowego miesiąca; nie-admin ma „📥 Pobierz kopię moich danych”), 🟢 Teraz online (`ONLINE_ADMIN_ONLY` w app.html — podgląd; sygnały obecności wysyłają nadal wszyscy). Kafelki: `.tile.admin` w teacher.html, `data-admin-tile` w INNE (`applyAppsLock`), `#ppOnlineTile` w panelu opiekuna. Baza (#104/#105) nadal pozwala nauczycielom Premium — tylko bramki w aplikacji. Powrót do Premium = flagi `false` + klasy kafelków + opisy. Testy: harness Korepetycji domyślnie admin (`?role=teacher` — bramka, `kor-t-adminonly.js`), ActoMind `am-t-gate.js?case=adminonly&user=T|S|A`, testy funkcji ActoMind z `user=A`, app: `app-t-adminonly.js`.
- **🔒 Konto demonstracyjne `uczen` (#112, SW v1.297)** — login i hasło `uczen123` są publiczne na ekranie logowania. Konto się uczy, zbiera XP i jest w rankingach, ale nie zmienia ksywki / grafiki / tła / imienia pupila, nie usuwa się i nie pisze do admina. Nowa funkcja, w której uczeń zapisuje coś widocznego dla innych albo wysyłanego do admina → w db.js `_demoGuard()`, w app.html `if (sfDemoBlock(msgEl)) return;`, w bazie trigger `_demo_no_write` / warunek `_is_demo_account()`. Hasła baza nie blokuje (Supabase Auth) — nie dodawaj uczniom zmiany hasła bez wyjątku dla demo. Opis: docs/MIGRACJE.md #112.
- **💳 Płatności za Premium (#116, SW v1.306)** — Stripe Checkout przez Edge Function `payments` (Verify JWT **wyłączone**; klucze tylko w Supabase Secrets). Kwotę i nowe `plan_expires_at` liczy wyłącznie baza (`pay_order_create` z cennika `pay_plans`, `pay_fulfill` → `_premium_extend`) — nigdy nie przyjmuj kwoty ani daty z przeglądarki. Nowe źródło przedłużenia Premium → przez `_premium_extend` (wpis w `premium_grants`). Nowy rodzaj zakupu → `kind` w CHECK `pay_orders`, `pay_order_create`, `KIND_DESC` w funkcji, `payTabs` / `PAY_KIND` w app.html i `SF_KIND` w Studio. Klucz testowy → kupuje tylko admin; przed `pay_settings.open_from` zakup widzi tylko admin. Powrót na Free po końcu planu: `expire_my_plan()` (czas serwera). Wdrożenie: docs/PLATNOSCI.md. Opis: docs/FUNKCJE.md „💳 Płatności za Premium”.
- **CRLF/LF warnings przy commicie na Windows** — normalne, ignoruj.
- **RLS zwraca pustą listę** — brak polityki. Zawsze dodawaj `.select()` po UPDATE żeby wykryć ciche blokady.
- **Polskie znaki w tytule commita** — HEREDOC ich nie escape'uje. Używaj ASCII w tytule.
- **`escHtml` vs `esc`** — IIFE ma własne lokalne `escHtml`. Funkcje w głównym scripcie używają globalnego `escHtml` z linii ~5532.

## ⚖️ Compliance

- **Regulamin** (§1–§15) i **Polityka prywatności** (13 sekcji) — źródłem są `regulamin.html` i `polityka.html`; okna w `app.html` i `index.html` to ich **wierne kopie** (zsynchronizowane 8.12.2026, różnią się tylko stylami i linkami między oknami). Każdą zmianę wprowadzaj we wszystkich trzech miejscach i podbij „ostatnią aktualizację”.
- **RODO:** obowiązkowa zgoda przy rejestracji, wymóg zgody opiekuna <16 lat, prawo do bycia zapomnianym (funkcja „Usuń konto" w modalu „Moje konto" w nagłówku).
- **Wiek użytkownika:** bez ograniczeń, ale dzieci <16 lat wymagają zgody rodzica (checkbox przy rejestracji).
- **Dane:** login + hasło (bcrypt w Supabase Auth) + postępy nauki. Dobrowolnie: grafika profilowa (#62, publiczny bucket) i 🖼️ własne tło (#103, Premium, prywatny bucket `user-backgrounds`, max 2 obrazki — widzą je tylko właściciel, jego nauczyciel i admin; moderacja „🖼️ Tła uczniów”; obie rzeczy opisane w Polityce prywatności — nowe dane osobowe zawsze tam dopisuj). 📒 Korepetycje (#104, `korepetycje.html`, nauczyciel Premium / admin): dane uczniów nauczyciela na jego koncie — administratorem jest nauczyciel, Platforma przetwarza je w jego imieniu (art. 28 RODO); admin ich nie widzi. 🎭 ActoMind (#105, `actomind.html`, Premium + 30 dni gratis od pierwszego wejścia): scenariusze, postępy i ustawienia na koncie użytkownika (tylko on je widzi); nagrania z mikrofonu i pliki audio tylko na urządzeniu. 📝 Kreator testów (#111): testy nauczyciela na jego koncie (widzi je tylko on); przy 🤖 zamianie testu z pliku treść testu trafia do OpenAI wyłącznie do przetworzenia. Konta nauczyciela / opiekuna mogą dobrowolnie podać e-mail wyłącznie do odzyskania hasła (#98, Edge Function `account`, wysyłka Brevo — wdrożenie: `docs/ODZYSKIWANIE-HASLA.md`); uczniowie — bez e-maila. Przy prośbie o dostęp — dobrowolne imię i nazwisko (dla admina).
- **AI** — funkcje 🤖 (OpenAI przez Edge Function `ai`, migracja #73) opisane w Polityce prywatności (procesor OpenAI) i Regulaminie §8 ust. 3. Do AI tylko treść zadania — bez danych osobowych. W marketingu (home/faq) nie eksponować bez decyzji właściciela.

## 🔧 Typowe zadania

### Poprawa funkcji lub dodanie nowej
1. Przeczytaj tylko relevantne fragmenty (`Grep`, nie cały `app.html`).
2. Jeśli zadanie duże — zaproponuj etapy.
3. Wprowadź zmiany, pokaż co się zmieniło.
4. **Bump `CACHE_NAME`** gdy zmiany w app.html/data.js/db.js/index.html.
5. Commit + push **od razu po zakończeniu i sprawdzeniu zmiany — bez pytania** (decyzja właściciela z 9.10.2026). Nadal bez `--amend` / `push --force` / `reset --hard` bez wyraźnej zgody.
6. Wspomnij o potrzebie uruchomienia migracji SQL, jeśli ją dodałeś.

### Styl odpowiedzi
- Użytkownik preferuje **polski**.
- Konkretne kroki, nie długie elaboraty.
- Przy zmianach w `app.html` (widocznych w preview): informuj że „`app.html` jest widoczny w panelu Launch preview".
- Przy niejasnościach pytaj przez `AskUserQuestion` zamiast zgadywać.

## 🆘 Gdy coś się zepsuje

- `git log --oneline -10` — ostatnie commity.
- `git diff HEAD~1` — co ostatnio się zmieniło.
- `git revert <sha>` — bezpieczne cofnięcie commita.
- Jeśli migracja SQL wywraca bazę — napisz kolejną migrację z `IF NOT EXISTS` / `DROP IF EXISTS` zamiast edytować starą.
- Jeśli po zmianach RLS wywala HTTP 500 — sprawdź czy polityki odwołujące się do `profiles` używają helperów `_is_admin()/_is_parent_of()` (migracja #20).
