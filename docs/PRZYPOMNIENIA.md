# 🔔 Przypomnienia o nauce (powiadomienia push) — wdrożenie

Jak działają: docs/FUNKCJE.md „🔔 Powiadomienia push”. Baza: migracja **#91** (uruchomiona). Kod: `supabase/functions/push-reminders/` (`webpush.ts` + `index.ts`).

> **Najłatwiej:** otwórz stronę `docs/wdrozenie.html` (dwuklik w folderze projektu) → „🔔 Przypomnienia o nauce”. Prowadzi po jednym kroku, ma przyciski kopiowania i sama sprawdza, czy krok się udał.

## To samo w skrócie

1. **Kod:** Supabase → Edge Functions → **Deploy a new function → Via Editor** → usuń przykładowy kod, wklej całą zawartość `push-reminders-JEDEN-PLIK.ts`, nazwa dokładnie `push-reminders` → **Deploy function**.
2. **Verify JWT:** funkcja `push-reminders` → **Details** → wyłącz → **Save changes**. Po każdej podmianie kodu sprawdź, czy nadal jest wyłączone.
3. **Klucze:** Edge Functions → **Secrets** → cztery pary z pliku `push-keys.local.txt` (jest tylko na dysku właściciela, nie w repozytorium): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` → **Save**. Nie generuj nowych kluczy VAPID — publiczny jest wpisany w `app.html` (`PUSH_VAPID_PUBLIC`).
4. **Zegar:** `node docs/zegar.mjs` — kopiuje gotowy SQL (z sekretem z `push-keys.local.txt`) do schowka i otwiera SQL Editor → **Ctrl+V** → **Run**; na dole ma się pokazać „Zegar włączony”. Ręcznie: `push-cron-setup.sql` z `<CRON_SECRET>` zamienionym na wartość z pliku. Nie zapisuj tego zapytania w Supabase, bo zawiera sekret.
5. **Próba:** aplikacja → 👤 Moje konto → Nauka → 🔔 Codzienne przypomnienia → włącz → **📨 Wyślij próbne powiadomienie**.

Do czasu wdrożenia przypomnienie pojawia się tylko, gdy aplikacja jest otwarta.

## Gdy coś nie działa

| Objaw | Co zrobić |
|---|---|
| strona wdrożenia: „Verify JWT jest jeszcze włączony” | krok 2 |
| „Klucze VAPID: wartość wygląda na złą” | wklej `VAPID_PUBLIC_KEY` i `VAPID_PRIVATE_KEY` jeszcze raz, bez spacji i cudzysłowów |
| „Zegar jeszcze ani razu nie obudził funkcji” | poczekaj minutę; potem Database → Extensions: włącz `pg_cron` i `pg_net`, uruchom SQL ponownie |
| iPhone: cisza | powiadomienia działają tylko w aplikacji dodanej do ekranu początkowego (iOS 16.4+) |
