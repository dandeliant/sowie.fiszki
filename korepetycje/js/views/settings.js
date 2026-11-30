/* ============================================================
   TutorFlow — views/settings.js
   Ustawienia korepetytora, grafiku, zasad i danych.
   ============================================================ */
(function () {
  'use strict';
  const U = window.TF.U;
  const M = window.TF.Models;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const UI = window.TF.UI;
  const icon = window.TF.icon;

  function field(label, inner, hint) {
    return '<div class="field"><label>' + U.esc(label) + '</label>' + inner +
      (hint ? '<span class="hint">' + U.esc(hint) + '</span>' : '') + '</div>';
  }

  function profileCard(st) {
    return UI.card('Dane korepetytora',
      '<form id="profileForm" class="form-grid">' +
        field('Imię i nazwisko', '<input class="input" name="tutorName" value="' + U.esc(st.tutorName) + '" placeholder="Jak Cię witać?">') +
        field('Główny przedmiot', '<input class="input" name="subject" value="' + U.esc(st.subject) + '">') +
        field('E-mail', '<input class="input" type="email" name="tutorEmail" value="' + U.esc(st.tutorEmail) + '">') +
        field('Telefon', '<input class="input" name="tutorPhone" value="' + U.esc(st.tutorPhone) + '">') +
        field('Nazwa aplikacji', '<input class="input" name="appName" value="' + U.esc(st.appName) + '">', 'Możesz zmienić na własną markę') +
        field('Podtytuł', '<input class="input" name="appTagline" value="' + U.esc(st.appTagline) + '">') +
      '</form>' +
      '<button class="btn btn--brand mt-4" data-action="saveProfile">Zapisz dane</button>');
  }

  function defaultsCard(st) {
    return UI.card('Domyślne wartości',
      '<form id="defaultsForm" class="form-grid">' +
        field('Waluta',
          '<select class="select" name="currency">' +
            ['PLN', 'EUR', 'USD', 'GBP'].map((c) => '<option value="' + c + '"' + (st.currency === c ? ' selected' : '') + '>' + c + '</option>').join('') +
          '</select>') +
        field('Domyślna cena lekcji', '<div class="input-suffix"><input class="input" type="number" name="defaultPrice" min="0" step="5" value="' +
          st.defaultPrice + '"><span>' + U.curSymbol() + '</span></div>') +
        field('Domyślny czas lekcji',
          '<select class="select" name="defaultDuration">' +
            M.DURATIONS.map((d) => '<option value="' + d + '"' + (st.defaultDuration === d ? ' selected' : '') + '>' + d + ' min</option>').join('') +
          '</select>') +
        field('Domyślny tryb',
          '<select class="select" name="defaultMode">' +
            '<option value="onsite"' + (st.defaultMode === 'onsite' ? ' selected' : '') + '>Stacjonarnie</option>' +
            '<option value="online"' + (st.defaultMode === 'online' ? ' selected' : '') + '>Online</option></select>') +
        field('Format daty',
          '<select class="select" name="dateFormat">' +
            '<option value="dd.mm.yyyy"' + (st.dateFormat === 'dd.mm.yyyy' ? ' selected' : '') + '>31.12.2026</option>' +
            '<option value="yyyy-mm-dd"' + (st.dateFormat === 'yyyy-mm-dd' ? ' selected' : '') + '>2026-12-31</option>' +
            '<option value="dd/mm/yyyy"' + (st.dateFormat === 'dd/mm/yyyy' ? ' selected' : '') + '>31/12/2026</option></select>') +
        field('Format godziny',
          '<select class="select" name="timeFormat">' +
            '<option value="24"' + (st.timeFormat === '24' ? ' selected' : '') + '>24-godzinny (17:00)</option>' +
            '<option value="12"' + (st.timeFormat === '12' ? ' selected' : '') + '>12-godzinny (5:00 PM)</option></select>') +
        field('Cel miesięczny', '<div class="input-suffix"><input class="input" type="number" name="monthlyGoal" min="0" step="500" value="' +
          st.monthlyGoal + '"><span>' + U.curSymbol() + '</span></div>', 'Używany na Dashboardzie i w prognozach') +
        field('Przypomnienie przed lekcją', '<div class="input-suffix"><input class="input" type="number" name="remindLessonMin" min="5" max="180" step="5" value="' +
          st.remindLessonMin + '"><span>min</span></div>') +
        '<div class="field span2"><label>🎥 Twój stały link do lekcji online (np. pokój Zoom)</label>' +
          '<input class="input" type="text" name="defaultMeetUrl" inputmode="url" autocomplete="off" spellcheck="false" value="' + U.esc(st.defaultMeetUrl || '') + '" placeholder="https://zoom.us/j/1234567890">' +
          '<span class="hint">Używany przy lekcjach online, gdy uczeń nie ma własnego linku.</span></div>' +
      '</form>' +
      '<button class="btn btn--brand mt-4" data-action="saveDefaults">Zapisz ustawienia</button>');
  }

  function workHoursCard(st) {
    const rows = U.DOW_LONG.map(function (name, i) {
      const on = (st.workDays || []).indexOf(i) !== -1;
      const wh = (st.workHoursByDay || {})[i] || st.workHours;
      return '<div class="row gap-3 mb-3 wrap" data-day-row="' + i + '">' +
        '<label class="switch" style="min-width:150px"><input type="checkbox" data-day-on="' + i + '"' + (on ? ' checked' : '') + '>' +
        '<span class="switch__track"></span><span>' + U.cap(name) + '</span></label>' +
        '<input class="input input--sm" type="time" step="900" data-day-start="' + i + '" value="' + wh.start + '" style="width:110px"' + (on ? '' : ' disabled') + '>' +
        '<span class="dim">–</span>' +
        '<input class="input input--sm" type="time" step="900" data-day-end="' + i + '" value="' + wh.end + '" style="width:110px"' + (on ? '' : ' disabled') + '>' +
        '<span class="tiny dim" data-day-sum="' + i + '">' + (on ? U.num((U.toMin(wh.end) - U.toMin(wh.start)) / 60, 1) + ' h' : 'wolne') + '</span>' +
        '</div>';
    }).join('');

    const cap = C().capacityBetween(U.startOfWeek(U.today()), U.endOfWeek(U.today())) / 60;
    return UI.card('Godziny pracy',
      '<div id="workHours">' + rows + '</div>' +
      '<div class="insight insight--info mt-4"><span class="insight__ico">' + icon('clock', 15) + '</span>' +
        '<div class="insight__body small">Tygodniowa dostępność: <b>' + U.num(cap, 1) + ' h</b>. ' +
        'Kalendarz zaznaczy godziny pracy, a statystyki policzą wykorzystanie grafiku.</div></div>' +
      '<button class="btn btn--brand mt-4" data-action="saveWorkHours">Zapisz grafik</button>',
      { subtitle: 'Wpływa na kalendarz, wolne terminy i wykorzystanie czasu' });
  }

  /* ---------- Święta i ferie (core/holidays.js) ---------- */
  function holidaysCard(st) {
    const H = window.TF.Holidays;
    const t = U.today();
    const next = H.publicHolidays(Number(t.slice(0, 4))).concat(H.publicHolidays(Number(t.slice(0, 4)) + 1))
      .filter((h) => h.date >= t).slice(0, 4);
    const breaks = H.schoolBreaks(st.voivodeship).filter((b) => b.to >= t);
    const dismissed = (st.dismissedWarn || []).length;
    return UI.card('Święta i ferie',
      '<form id="holForm">' +
        field('Województwo (terminy ferii zimowych)',
          '<select class="select" name="voivodeship"><option value="">— wybierz —</option>' +
            H.VOIVODESHIPS.map((w) => '<option value="' + w + '"' + (st.voivodeship === w ? ' selected' : '') + '>' + w + '</option>').join('') + '</select>') +
        '<div class="mt-3"><label class="switch"><input type="checkbox" name="holidaysOff"' + (st.holidaysOff !== false ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Święta państwowe to dni wolne (bez wolnych terminów)</span></label></div>' +
        '<div class="mt-3"><label class="switch"><input type="checkbox" name="showSchoolBreaks"' + (st.showSchoolBreaks !== false ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Pokazuj ferie i przerwy w szkołach w kalendarzu</span></label></div>' +
      '</form>' +
      '<div class="small mt-4"><b>Najbliższe święta:</b> ' + next.map((h) => h.icon + ' ' + U.esc(h.name) + ' — ' + U.fmtDate(h.date, 'medium')).join(' · ') + '</div>' +
      (breaks.length ? '<div class="small mt-2"><b>Przerwy w szkołach:</b> ' + breaks.map((b) => b.icon + ' ' + U.esc(b.name) + ' — ' +
          U.fmtDate(b.from, 'medium') + ' – ' + U.fmtDate(b.to, 'medium')).join(' · ') + '</div>' : '') +
      (!st.voivodeship ? '<p class="tiny dim mt-2">Wybierz województwo, żeby kalendarz pokazywał Twoje ferie zimowe.</p>' : '') +
      (!H.hasSchoolData(U.addDays(t, 300)) ? '<p class="tiny dim mt-2">Terminy ferii są na rok szkolny ' + Object.keys(H.SCHOOL_YEARS).join(', ') +
        ' (kalendarz MEN) — kolejny rok dopiszemy, gdy MEN go ogłosi.</p>' : '') +
      '<p class="tiny dim mt-2">Gdy w święto albo przerwę szkolną masz zaplanowane lekcje, zobaczysz ostrzeżenie z przyciskiem „Odwołaj…”.</p>' +
      '<div class="row gap-2 wrap mt-4"><button class="btn btn--brand" data-action="saveHolidays">Zapisz</button>' +
        (dismissed ? '<button class="btn" data-action="resetWarns">Przywróć schowane ostrzeżenia (' + dismissed + ')</button>' : '') + '</div>',
      { subtitle: 'Dni wolne liczone automatycznie, ferie wg województwa' });
  }

  /* ---------- 📅 Rezerwacja przez link (core/booking.js, migracja #106) ---------- */
  function bookingCard() {
    const B = window.TF.Booking;
    if (!B) return '';
    if (!B.state.checked) return UI.card('📅 Rezerwacja przez link', '<p class="dim small">Sprawdzam…</p>');
    if (!B.state.available) {
      return UI.card('📅 Rezerwacja przez link',
        '<p class="muted small">Wyślij rodzicom link — sami wybiorą wolną godzinę z Twojego kalendarza, a Ty zaakceptujesz propozycję.</p>' +
        '<div class="insight insight--warn mt-3"><span class="insight__ico">!</span><div class="insight__body small">Rezerwacja jest teraz niedostępna — ' +
        'sprawdź połączenie z internetem. (Administrator: wymaga migracji #106 w Supabase.)</div></div>');
    }
    const st = B.settings();
    const link = B.link();
    const p = B.payload();
    const DUR = [30, 45, 60, 90];
    const reqs = B.state.requests.slice(0, 8);
    return UI.card('📅 Rezerwacja przez link',
      '<p class="muted small">Rodzic otwiera link, widzi Twoje <b>wolne godziny</b> (bez lekcji i danych innych uczniów), wybiera termin — jednorazowo albo „co tydzień” — ' +
        'a propozycja pojawia się w Twoim kalendarzu. Ty ją akceptujesz i poprawiasz.</p>' +
      '<form id="bkForm" class="form-grid mt-4">' +
        '<div class="field span2"><label class="switch"><input type="checkbox" name="enabled"' + (st.enabled ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Rezerwacja włączona</span></label></div>' +
        '<div class="field span2"><label>Nagłówek strony</label><input class="input" name="title" maxlength="120" value="' + U.esc(st.title) + '" placeholder="np. Korepetycje z angielskiego — Anna Kowalska"></div>' +
        '<div class="field span2"><label>Kilka słów dla rodzica (opcjonalnie)</label><textarea class="textarea" name="intro" maxlength="600" placeholder="np. Zajęcia u mnie albo online. Po wysłaniu prośby oddzwonię, żeby potwierdzić termin.">' + U.esc(st.intro) + '</textarea></div>' +
        '<div class="field span2"><label>Czas zajęć do wyboru</label><div class="row gap-3 wrap">' + DUR.map((d) =>
          '<label class="check"><input type="checkbox" name="dur' + d + '"' + ((st.durations || []).indexOf(d) !== -1 ? ' checked' : '') + '><span class="check__box">' + window.TF.icon('check', 12) + '</span><span>' + d + ' min</span></label>').join('') + '</div></div>' +
        '<div class="field"><label>Na ile tygodni do przodu</label><select class="select" name="weeks">' + [1, 2, 3, 4, 6, 8].map((n) =>
          '<option value="' + n + '"' + (Number(st.weeks) === n ? ' selected' : '') + '>' + n + ' ' + U.plural(n, 'tydzień', 'tygodnie', 'tygodni') + '</option>').join('') + '</select></div>' +
        '<div class="field"><label>Najwcześniej (wyprzedzenie)</label><select class="select" name="minNotice">' + [[0, 'od razu'], [2, '2 godziny'], [12, '12 godzin'], [24, '1 dzień'], [48, '2 dni'], [72, '3 dni']].map((o) =>
          '<option value="' + o[0] + '"' + (Number(st.minNotice) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" name="allowWeekly"' + (st.allowWeekly !== false ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Rodzic może poprosić o stały termin „co tydzień”</span></label></div>' +
      '</form>' +
      '<p class="tiny dim mt-2">Wolne godziny = godziny pracy − lekcje − niedostępność − święta. Teraz: ' + p.slots.length + ' ' + U.plural(p.slots.length, 'dzień', 'dni', 'dni') +
        ' z wolnymi oknami. Aktualizują się same po każdej zmianie w kalendarzu.</p>' +
      '<div class="row gap-2 wrap mt-3"><button class="btn btn--brand" data-action="bookingSave">Zapisz i opublikuj</button></div>' +
      (link && st.enabled
        ? '<div class="field mt-4"><label>Link dla rodziców</label><div class="row gap-2 wrap"><input class="input bk-link" readonly value="' + U.esc(link) + '" id="bkLink">' +
            '<button class="btn btn--sm" data-action="bookingCopy">' + window.TF.icon('copy', 14) + ' Kopiuj</button>' +
            '<a class="btn btn--sm" href="' + U.esc(link) + '" target="_blank" rel="noopener">Otwórz</a>' +
            '<button class="btn btn--sm" data-action="bookingNewToken" title="Stary link przestanie działać">Nowy link</button></div>' +
            '<span class="hint">Wyślij go SMS-em, e-mailem albo w komunikatorze. „Nowy link” unieważnia poprzedni.</span></div>'
        : '') +
      (reqs.length ? '<div class="mt-4"><div class="label mb-2">Ostatnie prośby</div>' + reqs.map((x) =>
          '<div class="stat-row' + (x.status === 'pending' ? '' : ' is-dim') + '"><span class="stat-row__label"><span>📩 <b>' + U.esc(x.name) + '</b><br><span class="tiny dim">' +
            U.esc(U.fmtDate(x.date, 'dow') + ', ' + U.fmtTime(x.start) + (x.weekly ? ' · co tydzień' : '') + ' · ' +
              ({ pending: 'czeka', accepted: 'przyjęta', rejected: 'odrzucona', cancelled: 'anulowana' }[x.status] || x.status)) + '</span></span></span>' +
            '<button class="btn btn--xs" data-action="bookingOpen" data-id="' + x.id + '">Zobacz</button></div>').join('') + '</div>' : ''),
      { subtitle: 'Rodzic sam wybiera wolną godzinę, Ty akceptujesz' });
  }

  /* ---------- Godziny niedostępności (kolekcja blocks) ---------- */
  function blocksCard() {
    const F = window.TF.Forms;
    const t = U.today();
    const all = U.sortBy(S().repo('blocks').all(), (b) => (b.repeat === 'weekly' ? '0' : '1') + b.dateFrom + b.start);
    const ended = (b) => (b.repeat === 'weekly' ? (b.dateTo && b.dateTo < t) : (b.dateTo || b.dateFrom) < t);
    const active = all.filter((b) => !ended(b));
    const past = all.filter(ended);
    const row = (b, dim) =>
      '<div class="stat-row' + (dim ? ' is-dim' : '') + '"><span class="stat-row__label">' +
        '<span class="blk-swatch blk-swatch--' + U.esc(b.kind) + '"></span>' +
        '<span><b>' + U.esc(F.blockTitle(b)) + '</b><br><span class="tiny dim">' + U.esc(F.blockLabel(b)) + '</span></span></span>' +
        '<button class="btn btn--xs" data-action="editBlock" data-id="' + b.id + '">Zmień</button></div>';
    const from = U.startOfWeek(t), to = U.addDays(from, 6);
    const h = C().blockedMinutes(from, to) / 60;
    const body =
      (active.length
        ? active.map((b) => row(b, false)).join('')
        : '<p class="muted small">Zaznacz godziny, w których nie możesz prowadzić korepetycji — np. pracę w innej szkole, ' +
          'stałe zajęcia albo czas na odpoczynek. W kalendarzu będą na czerwono.</p>') +
      (past.length
        ? '<details class="mt-3"><summary class="small dim">Zakończone (' + past.length + ')</summary>' +
            past.slice(-10).reverse().map((b) => row(b, true)).join('') + '</details>'
        : '') +
      '<div class="insight insight--info mt-4"><span class="insight__ico">⛔</span>' +
        '<div class="insight__body small">Niedostępność nie pojawia się w wolnych terminach, a w wykorzystaniu grafiku liczy się jako czas zajęty.' +
        (h > 0 ? ' W tym tygodniu w godzinach pracy: <b>' + U.num(h, 1) + ' h</b>.' : '') + '</div></div>' +
      '<button class="btn btn--brand mt-4" data-action="addBlock">⛔ Dodaj niedostępność</button>';
    return UI.card('Godziny niedostępności', body,
      { subtitle: 'Praca w innej szkole, zajęty czas, odpoczynek' });
  }

  function policyCard(st) {
    const pol = st.cancellationPolicy || {};
    return UI.card('Zasady odwoływania zajęć',
      '<form id="policyForm">' +
        field('Płatne, jeśli odwołane później niż',
          '<div class="input-suffix"><input class="input" type="number" name="hours" min="0" max="168" step="1" value="' + (pol.hours || 24) + '"><span>godz. przed</span></div>') +
        '<div class="mt-4"><label class="switch"><input type="checkbox" name="chargeable"' + (pol.chargeable ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Naliczaj opłatę za późne odwołania</span></label></div>' +
        '<div class="mt-3"><label class="switch"><input type="checkbox" name="noShowChargeable"' + (pol.noShowChargeable !== false ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Nieobecność bez zgłoszenia jest płatna</span></label></div>' +
      '</form>' +
      '<p class="tiny dim mt-4">Przy odwoływaniu zajęć TutorFlow sam podpowie, czy naliczyć opłatę — decyzję zawsze możesz zmienić.</p>' +
      '<button class="btn btn--brand mt-4" data-action="savePolicy">Zapisz zasady</button>');
  }

  function appearanceCard(st) {
    const themes = [['light', 'Jasny', '☀'], ['system', 'Systemowy', '◐'], ['dark', 'Ciemny', '☾']];
    return UI.card('Wygląd',
      '<div class="label mb-2">Motyw</div>' +
      '<div class="segmented" style="width:100%">' + themes.map((t) =>
        '<button class="' + (st.theme === t[0] ? 'is-active' : '') + '" data-action="setTheme" data-theme-val="' + t[0] + '" style="flex:1">' +
        t[2] + ' ' + t[1] + '</button>').join('') + '</div>' +
      '<p class="tiny dim mt-3">Wybór zapisuje się automatycznie i zostaje po odświeżeniu strony.</p>');
  }

  const COLLECTION_LABELS = {
    students: 'Uczniowie', lessons: 'Zajęcia', payments: 'Płatności', packages: 'Pakiety',
    expenses: 'Wydatki', tasks: 'Zadania', notes: 'Notatki', materials: 'Materiały',
    goals: 'Cele', homework: 'Prace domowe', series: 'Serie lekcji cyklicznych', blocks: 'Godziny niedostępności'
  };

  /* formy odmiany: [1, 2–4, 5+] */
  const COLLECTION_PLURALS = {
    students: ['uczeń', 'uczniów', 'uczniów'],
    lessons: ['zajęcia', 'zajęć', 'zajęć'],
    payments: ['płatność', 'płatności', 'płatności'],
    packages: ['pakiet', 'pakiety', 'pakietów'],
    expenses: ['wydatek', 'wydatki', 'wydatków'],
    tasks: ['zadanie', 'zadania', 'zadań'],
    notes: ['notatka', 'notatki', 'notatek'],
    materials: ['materiał', 'materiały', 'materiałów'],
    goals: ['cel', 'cele', 'celów'],
    homework: ['praca domowa', 'prace domowe', 'prac domowych'],
    series: ['seria lekcji cyklicznych', 'serie lekcji cyklicznych', 'serii lekcji cyklicznych'],
    blocks: ['niedostępność', 'niedostępności', 'niedostępności']
  };
  function countPhrase(key, n) {
    const f = COLLECTION_PLURALS[key];
    return n + ' ' + (f ? U.plural(n, f[0], f[1], f[2]) : key);
  }

  /* ---------- Przeniesienie danych na inne urządzenie ---------- */
  function transferCard() {
    const counts = S().ops.countCollections(S().state);
    const sizeKb = S().adapter.info ? S().adapter.info().sizeKb : 0;

    return UI.card('Kopia zapasowa i przeniesienie danych',
      '<p class="muted small">Dane zapisują się automatycznie na Twoim koncie Sowie Fiszki — po zalogowaniu na innym ' +
      'komputerze czy telefonie od razu je zobaczysz. Kopia zapasowa (jeden plik) przyda się do archiwum albo do przeniesienia ' +
      'danych z wcześniejszej wersji TutorFlow, która trzymała je tylko w przeglądarce.</p>' +

      '<ol class="steps mt-4">' +
        '<li><span>Na <b>tym</b> urządzeniu pobierz kopię zapasową — jeden plik <code>.json</code> ' +
          'z wszystkimi uczniami, zajęciami, płatnościami, notatkami i ustawieniami.</span></li>' +
        '<li><span>Przenieś plik na drugie urządzenie: e-mailem, przez chmurę, komunikator albo pendrive.</span></li>' +
        '<li><span>Tutaj, w <b>Ustawieniach</b>, wczytaj plik. Zobaczysz podgląd zawartości, zanim cokolwiek ' +
          'zostanie nadpisane — po wczytaniu dane trafią na Twoje konto.</span></li>' +
      '</ol>' +

      '<div class="transfer-box mt-5">' +
        '<div class="transfer-box__label">' + icon('download', 15) + ' Krok 1 — pobierz z tego urządzenia</div>' +
        '<button class="btn btn--brand btn--block" data-action="exportData"' + (counts._total ? '' : ' disabled') + '>' +
          icon('download', 16) + ' Pobierz kopię zapasową' + (counts._total ? ' (' + counts._total + ' rekordów)' : '') + '</button>' +
        '<button class="btn btn--sm btn--block mt-2" data-action="copyBackup"' + (counts._total ? '' : ' disabled') + '>' +
          icon('copy', 14) + ' Kopiuj do schowka zamiast pliku</button>' +
        '<p class="tiny dim mt-2">' +
          (counts._total
            ? 'Plik zawiera ' + Object.keys(COLLECTION_LABELS)
                .filter((k) => counts[k] > 0)
                .map((k) => countPhrase(k, counts[k])).join(', ') +
              ' oraz Twoje ustawienia. Rozmiar około ' + U.num(Math.max(1, Math.round(sizeKb)), 0) + ' kB.'
            : 'Nie masz jeszcze żadnych danych do przeniesienia. Dodaj ucznia albo wczytaj kopię z drugiego urządzenia poniżej.') +
        '</p>' +
      '</div>' +

      '<div class="transfer-box mt-4">' +
        '<div class="transfer-box__label">' + icon('upload', 15) + ' Krok 3 — wczytaj na drugim urządzeniu</div>' +
        '<div class="dropzone" id="importDrop" tabindex="0" role="button">' +
          icon('upload', 22) +
          '<div class="bold mt-2">Przeciągnij tu plik kopii zapasowej</div>' +
          '<div class="tiny">albo kliknij, żeby wybrać z dysku</div>' +
        '</div>' +
        '<button class="btn btn--sm btn--block mt-2" data-action="pasteBackup">' +
          icon('note', 14) + ' Wklej kopię jako tekst</button>' +
      '</div>' +

      '<div class="insight insight--info mt-4"><span class="insight__ico">' + icon('info', 15) + '</span>' +
        '<div class="insight__body small">Import pokaże najpierw, co jest w pliku, i pozwoli wybrać: ' +
        '<b>zastąpić</b> obecne dane albo <b>scalić</b> je z tym, co już masz.</div></div>',
      { subtitle: 'Komplet danych w jednym pliku' });
  }

  function dataCard(st) {
    const info = S().adapter.info ? S().adapter.info() : { name: '—', sizeKb: 0 };
    const counts = S().COLLECTIONS.map((c) => ({ c: c, n: S().state[c].length }));
    const labels = COLLECTION_LABELS;
    return UI.card('Twoje dane',
      '<div class="dl">' + counts.map((x) =>
        '<dt>' + (labels[x.c] || x.c) + '</dt><dd>' + x.n + '</dd>').join('') +
        '<dt>Miejsce zapisu</dt><dd>' + U.esc(info.name) + '</dd>' +
        '<dt>Rozmiar danych</dt><dd>' + info.sizeKb + ' kB</dd>' +
      '</div>' +
      '<div class="mt-5"><div class="label mb-2">Eksport do arkusza (CSV)</div>' +
        '<div class="row gap-2 wrap">' +
          '<button class="btn btn--sm" data-action="exportCsv" data-kind="lessons">' + icon('file', 14) + ' Zajęcia</button>' +
          '<button class="btn btn--sm" data-action="exportCsv" data-kind="students">' + icon('file', 14) + ' Uczniowie</button>' +
          '<button class="btn btn--sm" data-action="exportCsv" data-kind="payments">' + icon('file', 14) + ' Płatności</button>' +
          '<button class="btn btn--sm" data-action="exportCsv" data-kind="expenses">' + icon('file', 14) + ' Wydatki</button>' +
        '</div>' +
        '<p class="tiny dim mt-2">CSV otwiera się w Excelu i Arkuszach Google. Do przeniesienia aplikacji ' +
        'na inne urządzenie użyj kopii zapasowej JSON — CSV nie zawiera wszystkich powiązań.</p>' +
      '</div>' +
      '<div class="mt-5"><div class="label mb-2">Dane demonstracyjne</div>' +
        (st.demoData
          ? '<div class="insight insight--info mb-3"><span class="insight__ico">' + icon('info', 15) + '</span>' +
            '<div class="insight__body small">Pracujesz na danych demonstracyjnych. Usuń je, zanim zaczniesz wprowadzać prawdziwych uczniów.</div></div>' +
            '<button class="btn btn--sm btn--danger-soft" data-action="clearDemo">' + icon('trash', 15) + ' Usuń dane demonstracyjne</button>'
          : '<button class="btn btn--sm" data-action="loadDemo">' + icon('sparkles', 15) + ' Wczytaj dane demonstracyjne</button>') +
      '</div>' +
      '<div class="mt-5" style="border-top:1px solid var(--border);padding-top:20px">' +
        '<div class="label mb-2" style="color:var(--bad-500)">Strefa niebezpieczna</div>' +
        '<button class="btn btn--sm btn--danger-soft" data-action="resetAll">' + icon('trash', 15) + ' Usuń wszystkie dane</button>' +
      '</div>',
      { subtitle: 'Zapisywane na Twoim koncie Sowie Fiszki' });
  }

  /* ---------- Aplikacja / PWA ---------- */
  function appCard() {
    const P = window.TF.PWA;
    if (!P) return '';
    const s = P.status();
    const fromFile = location.protocol === 'file:';

    const rows =
      '<div class="dl">' +
        '<dt>Tryb</dt><dd>' + (s.installed ? 'zainstalowana aplikacja' : 'karta przeglądarki') + '</dd>' +
        '<dt>Połączenie</dt><dd class="' + (s.online ? 'pos-up' : 'pos-down') + '">' + (s.online ? 'online' : 'offline') + '</dd>' +
        '<dt>Praca offline</dt><dd>' + (s.offlineReady ? '<span class="pos-up">gotowa</span>' : fromFile ? 'nie dotyczy' : 'przygotowywana…') + '</dd>' +
        (s.version ? '<dt>Wersja</dt><dd class="small">' + U.esc(s.version) + '</dd>' : '') +
      '</div>';

    let action;
    if (fromFile) {
      action = '<div class="insight insight--info mt-4"><span class="insight__ico">' + icon('info', 15) + '</span>' +
        '<div class="insight__body small">Aplikacja jest otwarta bezpośrednio z pliku, więc instalacja i tryb offline są niedostępne. ' +
        'Otwórz ją przez adres <code>https://…</code> albo lokalny serwer, aby zainstalować ją jak zwykłą aplikację.</div></div>';
    } else if (s.installed) {
      action = '<div class="insight insight--ok mt-4"><span class="insight__ico">' + icon('checkCircle', 15) + '</span>' +
        '<div class="insight__body small">TutorFlow działa jako zainstalowana aplikacja — bez paska przeglądarki i bez internetu.</div></div>';
    } else if (s.installable) {
      action = '<button class="btn btn--brand btn--block mt-4" data-action="installApp">' +
        icon('download', 16) + ' Zainstaluj jako aplikację</button>' +
        '<p class="tiny dim mt-2">Doda ikonę na pulpicie lub ekranie startowym i uruchomi się w osobnym oknie.</p>';
    } else {
      action = '<div class="insight insight--info mt-4"><span class="insight__ico">' + icon('info', 15) + '</span>' +
        '<div class="insight__body small">Instalacja zależy od przeglądarki. W Chrome i Edge szukaj ikony instalacji ' +
        'w pasku adresu, w Safari na iOS: <b>Udostępnij → Dodaj do ekranu początkowego</b>.</div></div>';
    }

    const updateBtn = s.updateReady
      ? '<button class="btn btn--brand btn--block mt-3" data-action="applyUpdate">' + icon('refresh', 15) + ' Załaduj nową wersję</button>'
      : (!fromFile ? '<button class="btn btn--sm btn--block mt-3" data-action="checkUpdate">' + icon('refresh', 14) + ' Sprawdź aktualizacje</button>' : '');

    return UI.card('Aplikacja', rows + action + updateBtn, {
      subtitle: 'Instalacja, tryb offline i aktualizacje'
    });
  }

  function integrationsCard() {
    const planned = [
      ['Logowanie korepetytora', 'user'], ['Konto ucznia i rodzica', 'users'],
      ['Rezerwacja terminów online', 'calendar'], ['Synchronizacja z Google Calendar', 'refresh'],
      ['Automatyczne e-maile i SMS', 'mail'], ['Płatności online (Stripe, Przelewy24)', 'card'],
      ['Faktury', 'file'], ['AI: notatki i analiza postępów', 'sparkles']
    ];
    return UI.card('Gotowe na rozbudowę',
      '<p class="muted small mb-4">Architektura aplikacji (modele danych po identyfikatorach + wymienny adapter zapisu) ' +
      'pozwala podłączyć backend bez przepisywania logiki.</p>' +
      '<div class="col gap-2">' + planned.map((p) =>
        '<div class="row gap-2 small dim">' + icon(p[1], 15) + '<span>' + U.esc(p[0]) + '</span>' +
        '<span class="badge badge--outline" style="margin-left:auto">w planach</span></div>').join('') + '</div>');
  }

  window.TF.Views.settings = {
    title: 'Ustawienia',
    subtitle: 'Dopasuj TutorFlow do swojego sposobu pracy',
    render: function () {
      const st = S().settings();
      return '<div class="grid grid-2">' +
        '<div class="col gap-4">' + profileCard(st) + workHoursCard(st) + holidaysCard(st) + blocksCard() + bookingCard() + policyCard(st) + '</div>' +
        '<div class="col gap-4">' + defaultsCard(st) + appearanceCard(st) + appCard() + transferCard() + dataCard(st) + integrationsCard() + '</div>' +
        '</div>';
    },
    mount: function (host) {
      /* --- pole upuszczania kopii zapasowej --- */
      const drop = host.querySelector('#importDrop');
      if (drop) {
        drop.addEventListener('click', function () { window.TF.App.importData(); });
        drop.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.TF.App.importData(); }
        });
        ['dragenter', 'dragover'].forEach(function (ev) {
          drop.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); drop.classList.add('is-over'); });
        });
        ['dragleave', 'dragend'].forEach(function (ev) {
          drop.addEventListener(ev, function () { drop.classList.remove('is-over'); });
        });
        drop.addEventListener('drop', function (e) {
          e.preventDefault(); e.stopPropagation();
          drop.classList.remove('is-over');
          const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (!file) return;
          if (!/\.json$/i.test(file.name) && file.type !== 'application/json') {
            window.TF.UI.toast('To nie jest kopia zapasowa', { type: 'warn', desc: 'Oczekiwany plik .json' });
            return;
          }
          window.TF.App.readBackupFile(file);
        });
      }

      const wh = host.querySelector('#workHours');
      if (!wh) return;
      wh.addEventListener('change', function (e) {
        const on = e.target.getAttribute('data-day-on');
        if (on !== null) {
          const i = Number(on);
          wh.querySelector('[data-day-start="' + i + '"]').disabled = !e.target.checked;
          wh.querySelector('[data-day-end="' + i + '"]').disabled = !e.target.checked;
        }
        recalc();
      });
      wh.addEventListener('input', recalc);
      function recalc() {
        U.DOW_LONG.forEach(function (n, i) {
          const on = wh.querySelector('[data-day-on="' + i + '"]').checked;
          const s = wh.querySelector('[data-day-start="' + i + '"]').value;
          const e = wh.querySelector('[data-day-end="' + i + '"]').value;
          const out = wh.querySelector('[data-day-sum="' + i + '"]');
          out.textContent = on ? U.num(Math.max(0, (U.toMin(e) - U.toMin(s)) / 60), 1) + ' h' : 'wolne';
        });
      }
    }
  };
})();
