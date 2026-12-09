> **Motywakcja w Sowich Fiszkach** (`/motywakcja`, tylko admin): kod Plannera („Organizer — centrum dowodzenia”)
> przeniesiony do `motywakcja/`. Dane zapisują się na koncie (migracja #113, `motywakcja/motywakcja-cloud.js`);
> własny `sw.js` Plannera nie jest używany. Opis integracji: `docs/FUNKCJE.md` „🚀 Motywakcja”.

# Organizer — osobiste centrum dowodzenia

Lokalna aplikacja internetowa do planowania spraw szkolnych i prywatnych: zadania, kalendarz, plan lekcji, projekty, materiały, rzeczy pożyczone i statystyki.
Napisana w czystym HTML5, CSS3 i JavaScript. Nie ma frameworków, zewnętrznych bibliotek ani procesu budowania, a dane nie są wysyłane do internetu.

---

**Wersja online (PWA):** https://dandeliant.github.io/organizer-nauczyciela/

## 1. Uruchomienie

Są dwa sposoby.

**A. Aplikacja zainstalowana (PWA) — zalecane na telefonie i komputerze**

1. Otwórz https://dandeliant.github.io/organizer-nauczyciela/
2. Zainstaluj aplikację:
   - **Chrome / Edge (komputer, Android):** ikona instalacji w pasku adresu albo menu ⋮ → „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”. Można też użyć przycisku w *Ustawienia → Aplikacja na urządzeniu*.
   - **iPhone / iPad (Safari):** przycisk *Udostępnij* → *Do ekranu początkowego*.
3. Po pierwszym uruchomieniu aplikacja działa **bez internetu**. Gdy pojawi się nowa wersja, zobaczysz komunikat z przyciskiem „Odśwież”.

Strona jest serwowana z GitHub Pages, ale Twoje dane **nie są wysyłane na serwer**. Zostają w pamięci przeglądarki na danym urządzeniu.

**B. Plik z dysku**

1. Otwórz folder z projektem.
2. Kliknij dwukrotnie **`index.html`**. Plik otworzy się w przeglądarce (Chrome, Edge, Firefox lub Safari w aktualnej wersji).

Serwer ani internet nie są potrzebne, ale w tym trybie aplikacji nie da się zainstalować.

> **Ważne.** Wersja online, plik z dysku i każde urządzenie mają **osobne dane**. Aby przenieść zadania, użyj *Ustawienia → Pobierz kopię zapasową (JSON)*, a w drugim miejscu *Przywróć z kopii JSON*.

> **Wskazówka.** Zawsze otwieraj organizer z tego samego miejsca i w tej samej przeglądarce. Dane są przypisane do przeglądarki i lokalizacji pliku (szczegóły w punkcie 2).

---

## 2. Gdzie zapisywane są dane

- Dane trafiają do **`localStorage`** przeglądarki, pod kluczem `organizer.dane.v1`.
- Każda zmiana zapisuje się automatycznie, od razu. Nie ma przycisku „Zapisz”.
- Przy każdym uruchomieniu zapisywana jest też kopia poprzedniej sesji (`organizer.dane.v1.poprzednia`). Jeśli dane główne ulegną uszkodzeniu, organizer sam przywróci tę kopię i wyświetli komunikat.
- Dane **znikną**, jeśli wyczyścisz dane witryn w przeglądarce albo otworzysz organizer w innej przeglądarce lub w oknie prywatnym. Dlatego rób regularne kopie zapasowe.

---

## 3. Kopia zapasowa

**Ustawienia → Kopia zapasowa i eksport → „Pobierz kopię zapasową (JSON)”.**

Zostanie pobrany plik `organizer-kopia-RRRR-MM-DD.json` z kompletem danych: zadaniami, projektami, materiałami, planem lekcji, notatkami, koszem i ustawieniami. Przechowuj go np. na dysku Google lub pendrivie.

Dodatkowo **„Eksportuj wszystkie zadania (CSV)”** tworzy plik do otwarcia w Excelu (separator `;`, polskie znaki). Z menu „…” w dowolnej liście możesz też wyeksportować tylko widoczne zadania.

---

## 4. Przywracanie danych

**Ustawienia → „Przywróć z kopii JSON”** → wybierz plik kopii.

Zobaczysz porównanie zawartości pliku z obecnymi danymi i dwie możliwości:

- **Scal** — dodaje tylko elementy, których jeszcze nie ma. Istniejące dane zostają.
- **Zastąp dane** — nadpisuje wszystko zawartością pliku. Wymaga dodatkowego potwierdzenia.

Domyślnie przed zmianą pobierana jest kopia obecnych danych. Uszkodzony lub niewłaściwy plik nie zmienia danych, a organizer wyświetla czytelny komunikat.

---

## 5. Import zadań z Plannera (Excel)

1. **Ustawienia → Import zadań z Plannera → „Wybierz plik .xlsx lub .csv”.**
2. Wskaż plik `Kopia_Moje_-_To_do_Simple_Calendar_planner_-_do_zrobienia_to_do.xlsx`. Plik z Arkuszy Google najpierw pobierz jako *Microsoft Excel (.xlsx)*.
3. Organizer odczyta arkusz **`TO DO`**:
   - kolumnę **Date** (termin),
   - **Task/Bill** (treść),
   - pole wykonania (kolumna E),
   - pole **Usuń**.
4. W podglądzie:
   - wiersze bez treści są pomijane;
   - długie notatki trafiają w całości do opisu, a tytułem zostaje pierwsza linia (bez adresów URL);
   - linki są wykrywane i zapisywane jako klikalne;
   - wiersze oznaczone „Usuń” i **duplikaty** (ponowny import tego samego pliku lub istniejące zadanie o tej samej nazwie i dacie) są domyślnie odznaczone;
   - możesz ustawić domyślną kategorię, podkategorię, projekt i tag, a dla każdego wiersza osobno wybrać „Szkoła” lub „Prywatne”.
5. „Importuj zaznaczone” dodaje zadania i pokazuje raport: dodano, pominięto, duplikaty, błędy.

Import `.xlsx` działa bez bibliotek. Plik jest rozpakowywany wbudowanym w przeglądarkę mechanizmem `DecompressionStream`. Jeśli starsza przeglądarka go nie obsługuje, zapisz arkusz jako **CSV** i zaimportuj go tym samym przyciskiem.

### Import z „Motywacji bez granic”

1. W „Motywacji bez granic”: **Ustawienia → Eksport / Import danych → „Eksportuj wszystko (JSON)”** (plik `mbg-backup-RRRR-MM-DD.json`).
2. Tutaj: **Ustawienia → Import z „Motywacji bez granic” → „Wybierz plik kopii MBG (.json)”**. Okno potwierdzenia pokazuje, ile elementów jest w pliku i ile zostanie dodanych.
3. Dane są **dopisywane**: zadania (z punktami XP, podzadaniami i polem „dlaczego” w notatkach; obszar „Prywatne”, chyba że projekt ma odpowiednik), sesje skupienia, dziennik z nastrojem i tłumaczeniami, nawyki (ten sam nawyk jest scalany), woda, najważniejsze zadanie dnia, Start i Koniec dnia, przeglądy tygodnia, energia, pokusy, własne afirmacje, projekty, tablica inspiracji (do 6 zdjęć), wyzwania, osiągnięcia, żetony zamrożenia i punkty XP.
4. Każdy element dostaje stały identyfikator `mbg-…` — ponowny import (także nowszej kopii) nie tworzy duplikatów, a element usunięty do kosza nie wraca. Punkty: każda czynność dostaje zwykłe XP Motywakcji, a reszta punktów z MBG (nawyki, woda, pomodoro…) trafia do jednej pozycji `mbg:rest`.
5. Pomijane: ustawienia MBG, stan minutnika, poziom i seria (liczone na nowo z danych), osiągnięcia i wyzwania bez odpowiednika.

Logika: `js/mbg-import.js` (`Org.MbgImport.parse / preview / apply`).

**Format CSV:** nagłówki `Tytuł; Opis; Termin; Wykonane; Usunięte; Obszar; Kategoria; Priorytet; Tagi`, z czego wystarczy tytuł lub opis. Bez nagłówków kolumny to kolejno `data; opis; wykonane; usunięte`. Daty w formacie `DD.MM.RRRR`.

---

## 6. Najważniejsze funkcje

| Moduł | Co zawiera |
|---|---|
| **Pulpit** | data i powitanie, postęp dnia, 6 kafli (dziś, jutro, zaległe, 7 dni, bez terminu, ważne) prowadzących do przefiltrowanych list, najbliższe wydarzenie, agenda dnia (lekcje + zadania z godziną), plan dnia, podgląd tygodnia, szybkie notatki, ostatnio dodane i ukończone |
| **Dzisiaj / Jutro / Ten tydzień** | gotowe listy; „Dzisiaj” pokazuje też zaległe i przycisk „Zaplanuj mój dzień” |
| **Zadania** | widoki: lista, tabela, karty, Kanban (przeciąganie między statusami), agenda, kalendarz; filtry, sortowanie, wyszukiwanie, zapis „Mój widok”, eksport CSV |
| **Kalendarz** | miesiąc, tydzień z siatką godzin, dzień z pionową osią czasu; przeciąganie zadań między dniami i na godziny; kolory szkoła/prywatne; kliknięcie dnia dodaje zadanie |
| **Szkoła** | pulpit szkolny, plan tygodniowy (klasa, szkoła, sala, godziny), wpis lekcji dla konkretnej daty (temat, materiały, zadanie domowe, statusy: przygotowana / temat w dzienniku / praca sprawdzona), klasy i miejsca pracy |
| **Prywatne** | zadania prywatne i rejestr **rzeczy pożyczonych** z przypomnieniem o braku zwrotu |
| **Projekty** | kolor, ikona, status, termin, kamienie milowe, notatki, linki, materiały, archiwizacja; postęp liczony z zadań i podzadań |
| **Materiały i linki** | biblioteka linków (ulubione, tagi, powiązanie z zadaniem lub projektem), automatycznie wykryte linki z zadań, notatnik z automatycznym zapisem |
| **Archiwum** | zarchiwizowane zadania i projekty, wykonane zadania, **kosz** z przywracaniem |
| **Statystyki** | wykonane dziś i w tygodniu, realizacja planu tygodnia, zaległe, seria dni, średni czas realizacji, szkoła i prywatne, najaktywniejsze projekty, podział na kategorie |
| **Ustawienia** | imię, motyw (jasny, ciemny, systemowy), kategorie, tagi, kopie zapasowe, import, czas przechowywania w koszu, usunięcie danych demonstracyjnych, „Usuń wszystkie dane”, rytuały i punkty, karty pulpitu, afirmacje, tablica inspiracji |

### Rozwój i rytm dnia

| Moduł | Co zawiera |
|---|---|
| **Skupienie** | timer sesji z przypisaniem zadania, pomodoro 5 / 25 / 50 min z odliczaniem w górnym pasku i sygnałem ukończenia, tryb skupienia na pełnym ekranie, podsumowanie dnia, historia sesji, „Pokonaj siebie” (dziś kontra wczoraj). Czas liczy się także po odświeżeniu strony |
| **Nawyki** | nawyki poranne, dzienne i wieczorne oraz miesięczne; seria i historia z możliwością poprawienia dowolnego dnia; ogród dnia (drzewko w 5 etapach); nawodnienie — 8 szklanek z wykresem tygodnia; mapa aktywności z 13 tygodni. Zestaw startowy dodawany tylko na życzenie |
| **Dziennik** | wpis z nastrojem, wersje w innych językach (EN, DE, FR, RU, ES — wpisywane samodzielnie), odsłuch na głos z paskiem „Zatrzymaj”, edycja, zaznaczanie wielu wpisów, eksport TXT i wydruk HTML z wyborem języków |
| **Zegar i minutnik** | zegar mówiący w 5 językach (PL, EN, DE, FR, RU) z formatem 12/24 h i automatyczną zapowiedzią; minutnik na lekcję mówiący, ile zostało; alarmy z własną frazą i dniami tygodnia; **zapowiedzi z planu lekcji** (np. „za 5 minut koniec lekcji w klasie VII”); blokada wygaszania ekranu |
| **Rozwój** | punkty XP i poziomy, 20 osiągnięć, seria aktywnych dni z **żetonami zamrożenia** (2 na miesiąc), wyzwania 7 / 10 / 14 / 21 / 30 dni wymagające kolejnych dni |
| **Rytuały** | **Start dnia** (nastrój, najważniejsze zadanie, woda, pierwsza sesja), **Koniec dnia** (ocena, sukces, lekcja, najważniejsze na jutro), **Przegląd tygodnia** (niedziela wieczorem), **„Nic mi się nie chce”** (woda, oddech, 2 minuty porządku, 5 minut pracy), szybki pomiar energii, **Podsumowanie roku** (20 grudnia – 15 stycznia). Każdy rytuał można wyłączyć i uruchomić ręcznie w Ustawieniach |
| **Na pulpicie** | najważniejsze zadanie dnia, pomodoro, seria i ratunek, „Pokonaj siebie”, afirmacja dnia z tablicą inspiracji, lista pokus, cel dzienny i cytat dnia (stały w ciągu dnia, przycisk „Następny”) — każdą kartę można ukryć |
| **Statystyki (dodatkowo)** | **Trendy** (Chart.js z CDN, wczytywany dopiero w Statystykach; bez internetu — liczby tekstem): zadania i minuty skupienia, XP dzienne i łącznie, nastrój i ocena dnia za 30 / 90 dni lub rok; czas skupienia, analiza wzorców (reguły liczone lokalnie, bez AI), projekcja za rok, wykres energii z 14 dni, historia podsumowań, mapa aktywności |

**Punkty XP** są przyznawane za konkretną czynność tylko raz (zadanie: wg priorytetu albo własne punkty 10 / 25 / 50 / 100 z formularza): cofnięcie (np. odznaczenie nawyku albo zadania) odbiera punkty, więc nie da się ich „nabić”. Punkty i poziomy możesz całkowicie ukryć w Ustawieniach.

**Mowa i dźwięki** korzystają z syntezy mowy wbudowanej w system i przeglądarkę — bez internetu działają głosy zainstalowane lokalnie (organizer wybiera je automatycznie). Alarmy, minutnik i zapowiedzi działają, gdy organizer jest otwarty (także jako zainstalowana aplikacja); przeglądarka nie uruchomi ich po zamknięciu karty.

**Zdjęcia tablicy inspiracji** są zmniejszane i zapisywane w bazie IndexedDB przeglądarki; trafiają też do kopii zapasowej JSON.

**Zadania cykliczne.** Dostępne tryby: codziennie, w dni robocze, w wybrane dni tygodnia, co tydzień, co dwa tygodnie, co miesiąc (z zachowaniem np. 31. dnia miesiąca), co rok, własny interwał. Po oznaczeniu wystąpienia jako wykonane powstaje kolejne, a wykonane zostaje w historii. Cofnięcie ukończenia usuwa nietknięte następne wystąpienie.

**„Zaplanuj mój dzień”.** Podajesz dostępny czas, poziom energii i obszar (szkoła, prywatne, wszystko). Każde zadanie dostaje punkty:

- **termin:** zaległe +100 i więcej, dziś +70, jutro +40;
- **priorytet:** pilny +40, wysoki +25;
- **ważne:** +20;
- **krótkie zadanie:** +8;
- **kary:** gdy zadanie wymaga więcej energii, niż masz, oraz gdy jest dłuższe niż dostępny czas.

Zadania są dobierane od najwyżej punktowanych, aż zapełnią dostępny czas. Algorytm jest opisany także w oknie planowania. Nie korzysta z internetu ani AI.

**Naturalne daty.** W polu terminu możesz wpisać: `dziś`, `jutro`, `pojutrze`, `w piątek`, `przyszły wtorek`, `za tydzień`, `za 3 dni`, `za 2 tygodnie`, `koniec miesiąca`, `24.09`, `24.09.2026`.

**Bezpieczeństwo danych:**
- usunięcie przenosi element do kosza (z przyciskiem „Cofnij” w komunikacie);
- kosz czyści się automatycznie po ustawionej liczbie dni (domyślnie 30);
- trwałe usunięcie i „Usuń wszystkie dane” wymagają potwierdzenia (to drugie — podwójnego, z wpisaniem słowa USUŃ);
- cała treść wprowadzana przez użytkownika jest wyświetlana bezpiecznie, bez możliwości wstrzyknięcia HTML;
- linki `javascript:` i `data:` są blokowane.

---

## 7. Własne kategorie, projekty i tagi

- **Kategorie:** Ustawienia → Kategorie → wpisz nazwę pod listą „Szkoła” lub „Prywatne” → „Dodaj”. Możesz też wybrać „+ Nowa podkategoria…” w formularzu zadania. Zmiana nazwy kategorii aktualizuje wszystkie zadania.
- **Projekty:** Projekty → „Nowy projekt” albo „+ Nowy projekt…” w formularzu zadania.
- **Tagi:** wpisz tag w pełnym formularzu zadania i naciśnij Enter. Nowy tag zapisuje się automatycznie. Tagami zarządzasz w Ustawieniach.
- **Klasy i szkoły:** Szkoła → Klasy i miejsca pracy.

---

## 8. Skróty klawiaturowe

| Klawisz | Działanie |
|---|---|
| `N` | nowe zadanie |
| `/` | wyszukiwarka |
| `T` | widok „Dzisiaj” |
| `K` | kalendarz |
| `P` | pulpit |
| `F` | skupienie (timer) |
| `D` | dziennik |
| `H` | nawyki |
| `?` | lista skrótów |
| `Esc` | zamknięcie okna lub menu |
| `Ctrl + S` | zapis lub potwierdzenie formularza |

Skróty nie działają podczas pisania w polach tekstowych (poza `Esc` i `Ctrl + S`).

---

## 9. Struktura projektu

```
Planner/
├── index.html              szkielet strony, kolejność ładowania skryptów
├── styles.css              wygląd: motyw jasny i ciemny, responsywność, dostępność
├── app.js                  start, router, menu, górny pasek, wyszukiwarka, powiadomienia, skróty, rejestracja PWA
├── manifest.webmanifest    manifest PWA (nazwa, kolory, ikony, skróty)
├── sw.js                   service worker: działanie offline, aktualizacje
├── icons/                  ikony aplikacji (192, 512, maskable, Apple, favicon)
├── js/
│   ├── utils.js            daty (Europe/Warsaw), formatowanie, bezpieczny HTML, linki
│   ├── icons.js            ikony SVG
│   ├── store.js            model danych, zapis, kosz, zadania cykliczne, kopie zapasowe
│   ├── filters.js          terminy, filtry, wyszukiwanie, sortowanie
│   ├── stats.js            obliczenia statystyk
│   ├── planner.js          algorytm „Zaplanuj mój dzień”
│   ├── importers.js        import .xlsx (czytnik ZIP) i CSV, eksport CSV
│   ├── speech.js           mowa (dzielenie tekstu, dobór głosu), godzina słownie w 5 językach, dźwięki
│   ├── media.js            zdjęcia w IndexedDB
│   ├── focus.js            sesje skupienia i pomodoro
│   ├── habits.js           nawyki, nawodnienie, mapa aktywności
│   ├── journal.js          dziennik, eksport TXT/HTML
│   ├── rituals.js          MIT, rytuały dnia i tygodnia, energia, pokusy, afirmacje, projekcja, podsumowanie roku
│   ├── progress.js         XP, poziomy, osiągnięcia, seria, żetony, wyzwania
│   ├── alarms.js           dane zegara, alarmy, zapowiedzi lekcji
│   ├── mbg-import.js       import kopii z „Motywacji bez granic”
│   └── ui/
│       ├── components.js   toasty, okna, menu, wiersze i karty zadań, pole daty
│       ├── task-editor.js  formularz zadania (szybki i pełny), szczegóły, akcje
│       ├── view-tasks.js   uniwersalne listy: lista, tabela, karty, Kanban, agenda, kalendarz
│       ├── view-dashboard.js, view-calendar.js, view-school.js, view-projects.js,
│       ├── view-materials.js, view-private.js, view-archive.js, view-stats.js,
│       ├── view-settings.js
│       ├── view-focus.js, view-habits.js, view-journal.js, view-clock.js, view-growth.js
│       └── flows.js        rytuały krok po kroku i kolejka ich wyświetlania
├── tests/
│   ├── testy.html          testy automatyczne — otwórz w przeglądarce
│   └── testy.js
└── README.md
```

Skrypty są zwykłymi plikami `<script>`, bez modułów ES, bo przeglądarki blokują moduły otwierane z dysku (`file://`). Każdy plik dopisuje swoją część do wspólnego obiektu `window.Org`. Interfejs zmienia dane wyłącznie przez `Org.Store`, a każda zmiana wywołuje zapis i odświeżenie widoku.

**Publikacja zmian (PWA).** Po zmianie dowolnego pliku aplikacji zwiększ `CACHE_VERSION` w `sw.js` (np. `organizer-v2`) i wypchnij zmiany do gałęzi `main`. GitHub Pages opublikuje nową wersję, a zainstalowane aplikacje zaproponują „Odśwież”.

**Rozbudowa.**
- Nowy widok: dodaj funkcję renderującą w `js/ui/`, wpis w `routes` i `NAV` w `app.js`.
- Nowe pole zadania: dodaj je w `normalizeTask` (`store.js`) i w formularzu (`task-editor.js`).
- Nowa sekcja danych: `Org.Store.registerSection({ key, defaults, normalize, merge })` — sekcja automatycznie trafi do zapisu, kopii zapasowej i scalania.

---

## 10. Testy

Otwórz **`tests/testy.html`** w przeglądarce. Testy działają na osobnym kluczu pamięci i nie zmieniają Twoich danych.

Sprawdzają m.in.:
- daty: przejście grudzień → styczeń, rok przestępny, strefę Europe/Warsaw, naturalne skróty;
- liczniki terminów;
- dodawanie, edycję i usuwanie zadań, kosz, statusy, podzadania, postęp projektu;
- zadania cykliczne;
- wyszukiwanie, łączone filtry i sortowanie;
- plan dnia;
- zapis, eksport i import JSON oraz odporność na uszkodzone pliki;
- import arkusza TO DO i CSV;
- bezpieczeństwo HTML oraz bardzo długie opisy z wieloma linkami;
- godzinę słownie w 5 językach i komunikaty minutnika;
- XP bez możliwości „nabijania”, poziomy, osiągnięcia, serię z żetonem zamrożenia i wyzwania;
- nawyki dzienne i miesięczne, nawodnienie, mapę aktywności, sesje skupienia, dziennik, rytuały, projekcję;
- kopię zapasową nowych sekcji danych;
- własne punkty XP zadania i cytat dnia;
- import z „Motywacji bez granic” (syntetyczna kopia: mapowanie pól, daty, XP, brak duplikatów przy ponownym imporcie).

Na dole strony możesz też wskazać własny plik `.xlsx`, aby sprawdzić, co zostanie z niego odczytane.
