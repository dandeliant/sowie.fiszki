# 💳 Płatności za Premium — wdrożenie (Stripe, BLIK i karta)

Jak działa: docs/FUNKCJE.md „💳 Płatności za Premium”. Baza: migracja **#116** (`premium-payments.sql`, docs/MIGRACJE.md).
Kod: `supabase/functions/payments/index.ts` (Edge Function), `db.js` (`payConfig`, `payCheckout`…), app.html (okno „⭐ Premium”), `platnosc.html`.

> Klucze Stripe (testowe i produkcyjne) oraz sekret webhooka wpisujesz **tylko w Supabase → Edge Functions → Secrets**.
> Nigdy w repozytorium, w plikach strony ani w czacie.

## Plan na start sprzedaży (1.02.2027)

| Kiedy | Co |
|---|---|
| teraz – styczeń 2027 | Stripe w **trybie testowym** — próbne zakupy robi tylko admin (inni widzą „Płatności ruszą 1 lutego 2027”). |
| przed 18.01.2027 | nowy Regulamin i Polityka prywatności z danymi firmy i operatorem płatności (Stripe) — ogłoszone 14 dni przed zmianą. |
| po rejestracji JDG | konto Stripe przełączone na firmę (dane, NIP, konto bankowe), weryfikacja, **klucze produkcyjne**. |
| 1.02.2027 | `pay_settings.open_from` = 1.02.2027 (domyślnie) — okno zakupu widzą wszyscy. |

## 1. Baza

1. Supabase → SQL Editor → uruchom `premium-payments.sql` (#116). Można uruchomić ponownie — nic się nie zdubluje.
2. Sprawdź: `sprawdz-migracje.sql` → wiersz 116 = ✅.
3. Ceny startowe: 24 zł / 114 zł / 180 zł (1 / 6 / 12 miesięcy). Zmienisz je w aplikacji: **👤 Moje konto → ⭐ Premium i płatności → 🛠️ Ustawienia** (admin).

## 2. Konto Stripe (tryb testowy)

1. Załóż konto na stripe.com (kraj: Polska, waluta: PLN). Na razie wystarczy tryb testowy — bez danych firmy.
2. **Settings → Payment methods:** włącz **BLIK** i **Cards**. Bez BLIK-a płatność też zadziała, ale tylko z metodami włączonymi w Stripe.
3. **Settings → Business → Customer emails:** włącz „Successful payments” (potwierdzenie płatności na e-mail kupującego).
4. **Developers → API keys:** skopiuj klucz **Secret key** (`sk_test_…`). Bezpieczniej: utwórz **Restricted key** (`rk_test_…`) z uprawnieniem *Write* tylko do **Checkout Sessions**.

## 3. Sekrety w Supabase

Supabase → **Edge Functions → Secrets** → dodaj:

| Nazwa | Wartość |
|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_…` / `rk_test_…` (później `sk_live_…` / `rk_live_…`) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` (z kroku 5) |
| `SITE_URL` | `https://sowiefiszki.com` |

`SUPABASE_URL` i `SUPABASE_SERVICE_ROLE_KEY` Supabase podaje funkcji sam.

## 4. Wdrożenie funkcji `payments`

```powershell
supabase functions deploy payments --no-verify-jwt
```

albo w panelu: Edge Functions → Deploy new function → nazwa `payments` → wklej `supabase/functions/payments/index.ts`.
**Verify JWT musi być wyłączone.** Z funkcji korzysta Stripe (webhook) i rodzic bez konta, a zalogowanego użytkownika funkcja sprawdza sama.

## 5. Webhook w Stripe

Stripe → **Developers → Webhooks → Add endpoint**:
- URL: `https://kofenaaeleyhwhbkytcz.supabase.co/functions/v1/payments`
- Zdarzenia (5): `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`.
- Skopiuj **Signing secret** (`whsec_…`) → sekret `STRIPE_WEBHOOK_SECRET` (krok 3).

## 6. Test (tryb testowy — kupuje tylko admin)

1. Zaloguj się jako admin → 👤 Moje konto → ⭐ Premium i płatności. Na górze powinna być żółta ramka „🧪 Tryb testowy Stripe”.
2. „⭐ Za siebie” albo „👩‍🏫 Za uczniów” → okres → zgoda → **Zapłać**.
3. Karta testowa: `4242 4242 4242 4242`, dowolna przyszła data, dowolny CVC. BLIK testowy: kod podany na stronie płatności Stripe (tryb testowy).
4. Po płatności `platnosc.html` → „✅ Dziękujemy! Płatność przyjęta” z datą końca Premium.
5. Sprawdź: 📜 Wpłaty i kody, 🛠️ Ustawienia (zamówienie z metodą i prowizją), 💼 Studio → Przychody (zamówienia testowe **nie** są liczone — to celowe).
6. Link rodzica: zaloguj się na konto ucznia → 🔗 Rodzic płaci → otwórz link w oknie incognito → w trybie testowym strona odmówi zapłaty (płaci tylko admin). To też jest poprawne zachowanie.
7. Stripe → Webhooks → endpoint → zdarzenia powinny mieć status 200.

## 7. Start sprzedaży (live)

1. Stripe: dane firmy (JDG), NIP, konto bankowe, weryfikacja → **włącz tryb live**, ponownie włącz BLIK i karty, utwórz webhook live (te same zdarzenia).
2. Supabase Secrets: `STRIPE_SECRET_KEY` = klucz live, `STRIPE_WEBHOOK_SECRET` = `whsec_…` z webhooka live.
3. Sprawdź datę startu (🛠️ Ustawienia → „Start sprzedaży”) i ceny.
4. Pierwszy prawdziwy zakup (np. 1 miesiąc dla siebie z innego konta) → sprawdź Studio (źródło A) i e-mail z potwierdzeniem.

## Zwroty i reklamacje

- Zwrot robisz w Stripe (Payments → płatność → Refund). Pełny zwrot oznacza zamówienie jako `refunded` (w Studio „nie liczy się”).
- **Premium nie jest cofane automatycznie.** Jeśli trzeba, zmień plan ręcznie w panelu admina.
- Zamówienia, które wiszą jako „⏳ w toku”: sesja Stripe wygasa po 1 godzinie i zamówienie staje się „przerwane”.

## Bezpieczeństwo — co sprawdza system

- Kwotę liczy baza z cennika (`pay_plans`), nie przeglądarka. Przy zaksięgowaniu `pay_fulfill` porównuje kwotę i sesję Stripe; ponowne zdarzenie nic nie dubluje.
- Nauczyciel płaci tylko za swoich uczniów, opiekun tylko za swoje dzieci. Konto demonstracyjne nie kupuje.
- Klucz testowy → kupuje tylko admin. Przed `open_from` zakup widzi tylko admin.
- Do Stripe nie wysyłamy loginów ani danych uczniów. Kupujący podaje e-mail i dane płatności bezpośrednio Stripe'owi.
