/* =========================================================================
   testy.js — testy logiki organizera (bez bibliotek).
   Każdy test ustawia „dzisiaj” na stałą datę, aby wyniki były powtarzalne.
   ========================================================================= */
(function () {
  'use strict';
  const { U, Store: S, Filters: F, Stats, DayPlanner, Import, UI } = window.Org;
  const results = [];
  let currentGroup = null;

  function group(name, fn) {
    currentGroup = { name, items: [] };
    results.push(currentGroup);
    try { fn(); } catch (e) { currentGroup.items.push({ ok: false, name: 'Wyjątek w grupie', detail: e.stack || e.message }); }
  }
  function test(name, fn) {
    try { fn(); currentGroup.items.push({ ok: true, name }); } catch (e) { currentGroup.items.push({ ok: false, name, detail: e.message }); }
  }
  function eq(actual, expected, msg) {
    const a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) throw new Error(`${msg ? msg + ': ' : ''}oczekiwano ${b}, otrzymano ${a}`);
  }
  function ok(cond, msg) { if (!cond) throw new Error(msg || 'warunek niespełniony'); }
  function throws(fn, re, msg) {
    try { fn(); } catch (e) { if (re && !re.test(e.message)) throw new Error(`${msg || 'zły komunikat'}: ${e.message}`); return; }
    throw new Error(msg || 'oczekiwano wyjątku');
  }

  const TODAY = '2026-09-14'; // poniedziałek
  function fresh() {
    U.setTodayOverride(TODAY);
    const st = S.defaultState();
    st.tasks = [];
    S._setStateForTests(st);
    return st;
  }

  /* ---------------- Daty ---------------- */
  group('Daty i kalendarz', () => {
    fresh();
    test('Format DD.MM.RRRR', () => eq(U.fmtDate('2026-09-04'), '04.09.2026'));
    test('Dzień tygodnia (poniedziałek = 1)', () => { eq(U.weekday('2026-09-14'), 1); eq(U.weekday('2026-09-20'), 7); eq(U.dayName('2026-09-18'), 'piątek'); });
    test('Tydzień zaczyna się w poniedziałek', () => { eq(U.startOfWeek('2026-09-20'), '2026-09-14'); eq(U.startOfWeek('2026-09-14'), '2026-09-14'); });
    test('Przejście grudzień → styczeń', () => {
      eq(U.addDays('2026-12-31', 1), '2027-01-01');
      eq(U.addMonths('2026-12-15', 1), '2027-01-15');
      eq(U.addMonths('2027-01-15', -1), '2026-12-15');
      eq(U.startOfWeek('2027-01-01'), '2026-12-28');
    });
    test('Siatka miesiąca grudzień 2026 i styczeń 2027 (pełne tygodnie od poniedziałku)', () => {
      const range = (m) => { const first = U.startOfMonth(m); const start = U.startOfWeek(first); const end = U.addDays(U.startOfWeek(U.endOfMonth(first)), 6); return { start, end, days: U.diffDays(start, end) + 1 }; };
      const d = range('2026-12-01');
      eq(d.start, '2026-11-30'); eq(d.end, '2027-01-03'); ok(d.days % 7 === 0, 'liczba dni podzielna przez 7');
      const j = range('2027-01-01');
      eq(j.start, '2026-12-28'); ok(j.days % 7 === 0);
    });
    test('Luty w roku przestępnym', () => {
      eq(U.daysInMonth(2028, 2), 29); eq(U.daysInMonth(2026, 2), 28); eq(U.daysInMonth(2000, 2), 29); eq(U.daysInMonth(2100, 2), 28);
      eq(U.addDays('2028-02-28', 1), '2028-02-29'); eq(U.addDays('2028-02-29', 1), '2028-03-01');
      eq(U.endOfMonth('2028-02-10'), '2028-02-29');
      ok(!U.isISO('2026-02-29'), '29.02.2026 nie istnieje'); ok(U.isISO('2028-02-29'));
    });
    test('Miesiące o 30 i 31 dniach, dodawanie miesięcy z przycięciem', () => {
      eq(U.daysInMonth(2026, 4), 30); eq(U.daysInMonth(2026, 7), 31);
      eq(U.addMonths('2026-01-31', 1), '2026-02-28'); eq(U.addMonths('2028-01-31', 1), '2028-02-29');
      eq(U.addMonths('2026-02-28', 1, 31), '2026-03-31');
    });
    test('Naturalne skróty dat', () => {
      eq(U.parseNaturalDate('dzisiaj'), TODAY); eq(U.parseNaturalDate('dziś'), TODAY);
      eq(U.parseNaturalDate('jutro'), '2026-09-15'); eq(U.parseNaturalDate('pojutrze'), '2026-09-16');
      eq(U.parseNaturalDate('w piątek'), '2026-09-18'); eq(U.parseNaturalDate('piatek'), '2026-09-18');
      eq(U.parseNaturalDate('w poniedziałek'), '2026-09-21', 'dziś poniedziałek → następny');
      eq(U.parseNaturalDate('za tydzień'), '2026-09-21'); eq(U.parseNaturalDate('za 3 dni'), '2026-09-17');
      eq(U.parseNaturalDate('za 2 tygodnie'), '2026-09-28');
      eq(U.parseNaturalDate('24.12.2026'), '2026-12-24'); eq(U.parseNaturalDate('5.1'), '2026-01-05'); eq(U.parseNaturalDate('1.2.27'), '2027-02-01');
      eq(U.parseNaturalDate(''), ''); eq(U.parseNaturalDate('bez terminu'), '');
      eq(U.parseNaturalDate('31.02.2026'), null, 'nieistniejąca data'); eq(U.parseNaturalDate('kiedyś'), null);
    });
    test('Polska odmiana liczebników', () => { eq(U.plural(1, 'dzień', 'dni', 'dni'), 'dzień'); eq(U.plural(22, 'zadanie', 'zadania', 'zadań'), 'zadania'); eq(U.plural(12, 'zadanie', 'zadania', 'zadań'), 'zadań'); eq(U.plural(5, 'zadanie', 'zadania', 'zadań'), 'zadań'); });
    test('Strefa czasowa Europe/Warsaw (zmiana daty o północy UTC)', () => {
      eq(U.nowWarsaw(new Date('2026-09-13T22:30:00Z')).date, '2026-09-14', 'lato: UTC+2');
      eq(U.nowWarsaw(new Date('2026-12-31T23:30:00Z')).date, '2027-01-01', 'zima: UTC+1');
    });
  });

  /* ---------------- Terminy ---------------- */
  group('Licznik terminu i kolory', () => {
    fresh();
    const t = (dueDate, status) => S.normalizeTask({ title: 'x', dueDate, status });
    test('Zadanie bez terminu', () => eq(F.dueInfo(t(''), TODAY).label, 'Bez terminu'));
    test('Zadanie na dziś → „Dzisiaj” (bez „0 days”)', () => { const d = F.dueInfo(t(TODAY), TODAY); eq(d.label, 'Dzisiaj'); eq(d.key, 'today'); });
    test('Zadanie na jutro → „Jutro”', () => { const d = F.dueInfo(t('2026-09-15'), TODAY); eq(d.label, 'Jutro'); eq(d.key, 'tomorrow'); });
    test('„Za 3 dni” (niebieski)', () => { const d = F.dueInfo(t('2026-09-17'), TODAY); eq(d.label, 'Za 3 dni'); eq(d.key, 'soon'); });
    test('Zadanie zaległe: „Wczoraj” i „5 dni po terminie”', () => {
      eq(F.dueInfo(t('2026-09-13'), TODAY).label, 'Wczoraj');
      const d = F.dueInfo(t('2026-09-09'), TODAY); eq(d.label, '5 dni po terminie'); eq(d.key, 'overdue');
    });
    test('Dalszy termin neutralny, ukończone zielone', () => { eq(F.dueInfo(t('2026-10-30'), TODAY).key, 'later'); eq(F.dueInfo(t('2026-09-01', 'done'), TODAY).key, 'done'); });
  });

  /* ---------------- CRUD, kosz, statusy ---------------- */
  group('Dodawanie, edycja, usuwanie, kosz, statusy', () => {
    fresh();
    let task;
    test('Dodanie zadania', () => { task = S.addTask({ title: 'Sprawdzić kartkówki 7a', area: 'school', subcategory: 'Ocenianie', dueDate: TODAY, tags: ['kartkówki'] }); eq(S.get().tasks.length, 1); ok(task.id && task.createdAt); ok(S.get().tags.includes('kartkówki'), 'tag zarejestrowany'); });
    test('Walidacja: pusty tytuł otrzymuje „Bez tytułu”, zły priorytet → normalny', () => { const x = S.normalizeTask({ title: '   ', priority: 'mega' }); eq(x.title, 'Bez tytułu'); eq(x.priority, 'normal'); });
    test('Edycja zadania aktualizuje datę zmiany', () => { const before = task.updatedAt; S.updateTask(task.id, { title: 'Sprawdzić kartkówki 7b', priority: 'high' }); eq(S.getTask(task.id).title, 'Sprawdzić kartkówki 7b'); ok(S.getTask(task.id).updatedAt >= before); });
    test('Zmiana statusu → wykonane ustawia datę ukończenia', () => { S.setStatus(task.id, 'in_progress'); eq(S.getTask(task.id).status, 'in_progress'); S.setStatus(task.id, 'done'); ok(S.getTask(task.id).completedAt, 'completedAt'); });
    test('Cofnięcie ukończenia czyści datę ukończenia', () => { S.toggleDone(task.id); eq(S.getTask(task.id).status, 'todo'); eq(S.getTask(task.id).completedAt, null); });
    test('Duplikowanie zadania', () => { const c = S.duplicateTask(task.id); ok(c.id !== task.id); ok(c.title.endsWith('(kopia)')); eq(S.get().tasks.length, 2); });
    test('Archiwizacja ukrywa zadanie z list', () => { S.archiveTask(task.id, true); eq(F.apply(S.get().tasks, {}, S.get()).length, 1); S.archiveTask(task.id, false); eq(F.apply(S.get().tasks, {}, S.get()).length, 2); });
    let entry;
    test('Usunięcie przenosi do kosza', () => { entry = S.moveToTrash('task', task.id); eq(S.getTask(task.id), null); eq(S.get().trash.length, 1); });
    test('Przywrócenie z kosza', () => { S.restoreFromTrash(entry.id); ok(S.getTask(task.id), 'zadanie wróciło'); eq(S.get().trash.length, 0); });
    test('Trwałe usunięcie z kosza', () => { const e2 = S.moveToTrash('task', task.id); S.deleteFromTrash(e2.id); eq(S.get().trash.length, 0); eq(S.getTask(task.id), null); });
    test('Automatyczne czyszczenie kosza po ustawionym okresie', () => {
      const t2 = S.addTask({ title: 'stare' });
      const e3 = S.moveToTrash('task', t2.id);
      e3.deletedAt = Date.now() - 40 * 86400000;
      S.get().settings.trashRetentionDays = 30;
      eq(S.purgeTrash(), 1);
    });
  });

  /* ---------------- Podzadania i projekty ---------------- */
  group('Podzadania i postęp projektu', () => {
    fresh();
    const p = S.saveProject({ name: 'Konkurs kuratoryjny' });
    const a = S.addTask({ title: 'Lista uczestników', projectId: p.id });
    const b = S.addTask({ title: 'Materiały', projectId: p.id, subtasks: [{ title: 'Testy z lat ubiegłych' }, { title: 'Klucz odpowiedzi' }, { title: '   ' }] });
    test('Puste podzadania są pomijane', () => eq(S.getTask(b.id).subtasks.length, 2));
    test('Przełączenie podzadania', () => { S.toggleSubtask(b.id, S.getTask(b.id).subtasks[0].id); ok(S.getTask(b.id).subtasks[0].done); });
    test('Postęp: 1 ukończone + ½ podzadań z 2 zadań = 75%', () => { S.toggleDone(a.id); eq(S.projectProgress(p.id).percent, 75); });
    test('Anulowane zadania nie liczą się do postępu', () => { S.addTask({ title: 'Anulowane', projectId: p.id, status: 'cancelled' }); eq(S.projectProgress(p.id).percent, 75); });
    test('Pusty projekt = 0%', () => { const q = S.saveProject({ name: 'Pusty' }); eq(S.projectProgress(q.id).percent, 0); });
    test('Usunięcie projektu odpina zadania', () => { S.moveToTrash('project', p.id); eq(S.getTask(a.id).projectId, ''); });
  });

  /* ---------------- Zadania cykliczne ---------------- */
  group('Zadania cykliczne', () => {
    fresh();
    test('Codziennie: po wykonaniu powstaje następne wystąpienie, historia zostaje', () => {
      const t = S.addTask({ title: 'Sprawdzić dziennik', dueDate: TODAY, recurrence: { type: 'daily' }, subtasks: [{ title: 'frekwencja', done: true }] });
      const res = S.toggleDone(t.id);
      ok(res.spawned, 'utworzono następne');
      eq(res.spawned.dueDate, '2026-09-15');
      eq(S.getTask(t.id).status, 'done', 'oryginał pozostaje wykonany');
      eq(res.spawned.subtasks[0].done, false, 'podzadania zresetowane');
      eq(res.spawned.seriesId, S.getTask(t.id).seriesId);
    });
    test('Ponowne wykonanie nie tworzy duplikatu; cofnięcie usuwa nietknięte wystąpienie', () => {
      const t = S.addTask({ title: 'Tygodniowe', dueDate: TODAY, recurrence: { type: 'weekly' } });
      const count = S.get().tasks.length;
      S.toggleDone(t.id); eq(S.get().tasks.length, count + 1);
      S.toggleDone(t.id); eq(S.get().tasks.length, count, 'cofnięcie usuwa');
      S.toggleDone(t.id); eq(S.get().tasks.length, count + 1, 'ponowne wykonanie tworzy jedno');
    });
    const next = (type, from, extra) => S.nextOccurrenceDate(Object.assign({ type, days: [], interval: 1, unit: 'day', anchorDay: 0 }, extra || {}), from);
    test('Dni robocze: piątek → poniedziałek', () => eq(next('weekdays', '2026-09-18'), '2026-09-21'));
    test('Wybrane dni (wt, cz): wtorek → czwartek → wtorek', () => { eq(next('daysOfWeek', '2026-09-15', { days: [2, 4] }), '2026-09-17'); eq(next('daysOfWeek', '2026-09-17', { days: [2, 4] }), '2026-09-22'); });
    test('Co dwa tygodnie', () => eq(next('biweekly', '2026-12-28'), '2027-01-11'));
    test('Co miesiąc z zachowaniem 31. dnia (styczeń → luty przestępny → marzec)', () => {
      const r = { anchorDay: 31 };
      const feb = next('monthly', '2028-01-31', r); eq(feb, '2028-02-29');
      eq(next('monthly', feb, r), '2028-03-31');
    });
    test('Co rok: 29.02 → 28.02 następnego roku', () => eq(next('yearly', '2028-02-29', { anchorDay: 29 }), '2029-02-28'));
    test('Własny interwał: co 3 dni / co 2 miesiące', () => { eq(next('custom', '2026-09-14', { interval: 3, unit: 'day' }), '2026-09-17'); eq(next('custom', '2026-12-10', { interval: 2, unit: 'month' }), '2027-02-10'); });
    test('Zadanie cykliczne bez terminu liczy od dziś', () => { const t = S.addTask({ title: 'bez daty', recurrence: { type: 'daily' } }); eq(S.toggleDone(t.id).spawned.dueDate, '2026-09-15'); });
  });

  /* ---------------- Filtry, wyszukiwanie, sortowanie ---------------- */
  group('Wyszukiwanie, filtry i sortowanie', () => {
    const st = fresh();
    const proj = S.saveProject({ name: 'Sowie Fiszki' });
    S.addTask({ title: 'Emoji do słówek', description: 'Dokończyć generator', projectId: proj.id, area: 'school', priority: 'high', tags: ['fiszki'], dueDate: '2026-09-10', estimate: 60 });
    S.addTask({ title: 'Żółw — karta pracy', area: 'school', priority: 'urgent', person: 'Wicedyrektor', dueDate: TODAY, estimate: 10, links: ['https://example.com'] });
    S.addTask({ title: 'Cebula i ćma: zakupy', area: 'private', subcategory: 'Zakupy', priority: 'low', tags: ['fiszki'], estimate: 15 });
    S.addTask({ title: 'Anglia — bilety', area: 'private', notes: 'Sprawdzić loty', dueDate: '2026-10-01', status: 'done' });
    test('Wyszukiwanie bez polskich znaków („zolw”)', () => eq(F.apply(st.tasks, { q: 'zolw' }, st).map((t) => t.title), ['Żółw — karta pracy']));
    test('Wyszukiwanie w opisie, projekcie, osobie i notatkach', () => {
      eq(F.apply(st.tasks, { q: 'generator' }, st).length, 1);
      eq(F.apply(st.tasks, { q: 'sowie' }, st).length, 1);
      eq(F.apply(st.tasks, { q: 'wicedyrektor' }, st).length, 1);
      eq(F.apply(st.tasks, { q: 'loty', showDone: true }, st).length, 1);
    });
    test('Łączenie filtrów: szkoła + tag + priorytet', () => {
      eq(F.apply(st.tasks, { area: 'school', tag: 'fiszki' }, st).length, 1);
      eq(F.apply(st.tasks, { area: 'school', tag: 'fiszki', priority: 'urgent' }, st).length, 0);
      eq(F.apply(st.tasks, { tag: 'fiszki' }, st).length, 2);
    });
    test('Filtry: zaległe, bez terminu, krótkie, z linkami, zakres dat, ukończone', () => {
      eq(F.apply(st.tasks, { overdue: true }, st).length, 1);
      eq(F.apply(st.tasks, { noDate: true }, st).length, 1);
      eq(F.apply(st.tasks, { short: true }, st).length, 2);
      eq(F.apply(st.tasks, { hasLinks: true }, st).length, 1);
      eq(F.apply(st.tasks, { dateFrom: '2026-09-11', dateTo: '2026-09-30' }, st).length, 1);
      eq(F.apply(st.tasks, { status: 'done' }, st).length, 1);
      eq(F.apply(st.tasks, {}, st).length, 3, 'domyślnie bez ukończonych');
    });
    test('Presety: dzisiaj (z zaległymi), ważne, bez terminu', () => {
      eq(F.apply(st.tasks, { preset: 'today' }, st).length, 2);
      eq(F.apply(st.tasks, { preset: 'important' }, st).length, 1);
      eq(F.apply(st.tasks, { preset: 'nodate' }, st).length, 1);
    });
    test('Sortowanie po terminie (bez terminu na końcu)', () => eq(F.sort(F.apply(st.tasks, {}, st), 'due').map((t) => t.dueDate), ['2026-09-10', TODAY, '']));
    test('Sortowanie po priorytecie', () => eq(F.sort(F.apply(st.tasks, {}, st), 'priority').map((t) => t.priority), ['urgent', 'high', 'low']));
    test('Sortowanie alfabetyczne z polskimi znakami', () => eq(F.sort(F.apply(st.tasks, {}, st), 'alpha').map((t) => t.title[0]), ['C', 'E', 'Ż']));
    test('Sortowanie po czasie wykonania', () => eq(F.sort(F.apply(st.tasks, {}, st), 'estimate').map((t) => t.estimate), [10, 15, 60]));
    test('Ukończone zawsze na końcu', () => { const s = F.sort(F.apply(st.tasks, { showDone: true }, st), 'alpha'); eq(s[s.length - 1].status, 'done'); });
  });

  /* ---------------- Planowanie dnia i statystyki ---------------- */
  group('Zaplanuj mój dzień i statystyki', () => {
    const st = fresh();
    S.addTask({ title: 'Zaległe pilne', dueDate: '2026-09-10', priority: 'urgent', estimate: 30, energy: 'medium' });
    S.addTask({ title: 'Dziś krótkie', dueDate: TODAY, estimate: 10, energy: 'low' });
    S.addTask({ title: 'Duży projekt', estimate: 240, energy: 'high' });
    S.addTask({ title: 'Szkolne na jutro', area: 'school', dueDate: '2026-09-15', estimate: 45 });
    test('Plan mieści się w dostępnym czasie', () => { const r = DayPlanner.plan(st.tasks, { minutes: 60, energy: 'medium', area: '' }, TODAY); ok(r.usedMinutes <= 60); eq(r.chosen[0].task.title, 'Zaległe pilne'); });
    test('Zadanie wymagające dużej energii jest pomijane przy małej energii', () => { const r = DayPlanner.plan(st.tasks, { minutes: 480, energy: 'low', area: '' }, TODAY); ok(!r.chosen.some((c) => c.task.title === 'Duży projekt')); });
    test('Filtr obszaru (tylko szkoła)', () => { const r = DayPlanner.plan(st.tasks, { minutes: 480, energy: 'high', area: 'school' }, TODAY); eq(r.chosen.map((c) => c.task.title), ['Szkolne na jutro']); });
    test('Statystyki: wykonane dziś, zaległe, seria', () => {
      const a = S.addTask({ title: 'z', dueDate: TODAY });
      S.toggleDone(a.id);
      const s = Stats.compute(st, U.nowWarsaw().date);
      ok(s.doneToday >= 0);
      const streak = Stats.streak([{ status: 'done', completedAt: Date.parse('2026-09-13T10:00:00Z') }, { status: 'done', completedAt: Date.parse('2026-09-12T10:00:00Z') }], TODAY);
      eq(streak.current, 2, 'seria nie przerywa się, gdy dziś jeszcze nic nie ukończono');
    });
  });

  /* ---------------- Zapis, kopie zapasowe ---------------- */
  group('Zapis, eksport i import JSON', () => {
    const st = fresh();
    S.addTask({ title: 'Trwałe zadanie', description: 'Opis ąęśćżźńół', dueDate: TODAY });
    test('Zapis po odświeżeniu (save → load)', () => {
      S.save();
      const again = S.load();
      ok(again.tasks.some((t) => t.title === 'Trwałe zadanie' && t.description === 'Opis ąęśćżźńół'), 'zadanie odczytane z localStorage');
    });
    test('Eksport i ponowny import JSON zachowuje dane', () => {
      const json = S.exportJSON();
      const back = S.parseBackup(json);
      eq(back.tasks.map((t) => [t.id, t.title, t.dueDate]), S.get().tasks.map((t) => [t.id, t.title, t.dueDate]));
      eq(back.projects.length, S.get().projects.length);
    });
    test('Import błędnego pliku: niepoprawny JSON', () => throws(() => S.parseBackup('{uszkodzony'), /poprawny plik JSON/));
    test('Import błędnego pliku: brak listy zadań', () => throws(() => S.parseBackup('{"cos":1}'), /kopię zapasową/));
    test('Import błędnego pliku: tablica zamiast obiektu', () => throws(() => S.parseBackup('[1,2,3]'), /kopię zapasową/));
    test('Uszkodzone elementy są naprawiane podczas normalizacji', () => {
      const s = S.parseBackup(JSON.stringify({ tasks: [null, 5, { title: 'ok', dueDate: '2026-13-45', priority: 'x', tags: 'a, b', links: ['javascript:alert(1)', 'https://ok.pl'] }] }));
      eq(s.tasks.length, 3);
      const t = s.tasks[2];
      eq(t.dueDate, ''); eq(t.priority, 'normal'); eq(t.tags, ['a', 'b']); eq(t.links.map((l) => l.url), ['https://ok.pl']);
    });
    test('Uszkodzone dane w localStorage nie zawieszają aplikacji', () => {
      localStorage.setItem(S.STORAGE_KEY, '{to nie json');
      localStorage.removeItem(S.STORAGE_KEY + '.poprzednia');
      const s = S.load();
      ok(Array.isArray(s.tasks), 'stan domyślny');
      ok(/uszkodzone/.test(S.getLoadWarning()), 'komunikat ostrzeżenia');
      Object.keys(localStorage).filter((k) => k.startsWith('organizer.uszkodzone.')).forEach((k) => localStorage.removeItem(k));
    });
    test('Scalanie kopii dodaje tylko nowe elementy', () => {
      fresh();
      const t = S.addTask({ title: 'A' });
      const copy = S.parseBackup(S.exportJSON());
      copy.tasks.push(S.normalizeTask({ title: 'B' }));
      const r = S.mergeState(copy);
      eq(r.tasks, 1); ok(S.getTask(t.id));
    });
  });

  /* ---------------- Import z Plannera ---------------- */
  group('Import z Plannera (arkusz TO DO) i CSV', () => {
    const st = fresh();
    const rows = [];
    rows[0] = ['Overview', undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'Zadania / To do list'];
    rows[1] = ['#', 'Date', 'Day', 'Task/Bill', undefined, 'Usuń', 'Due to'];
    rows[2] = [1, 46273, 'Tuesday', 'Innowacja - Sowie Fiszki', false, false, '-6 days'];
    rows[3] = [2, 46542, 'Friday', 'Ogólnopolski Projekt\nZgłoszenie - https://przyklad.pl/projekt/zgloszenie \nKRONIKA', true, false];
    rows[4] = [3, 46389, 'Saturday', undefined, false, false];
    rows[5] = [4, 46274, 'Wednesday', 'Do usunięcia', false, true];
    rows[6] = [5, 46273, 'Tuesday', 'Innowacja - Sowie Fiszki', false, false];
    const cands = Import.markDuplicates(Import.candidatesFromRows(rows, 'xlsx'), st);
    test('Pomija wiersze bez treści', () => eq(cands.length, 4));
    test('Konwersja daty Excela (46273 → 08.09.2026)', () => eq(cands[0].date, '2026-09-08'));
    test('Kolumny wykonania i „Usuń”', () => { eq(cands[1].done, true); eq(cands[2].deleted, true); eq(cands[0].done, false); });
    test('Długa notatka: tytuł z pierwszej linii, pełna treść w opisie, wykryty link', () => {
      eq(cands[1].title, 'Ogólnopolski Projekt'); ok(cands[1].description.includes('KRONIKA')); eq(cands[1].links, ['https://przyklad.pl/projekt/zgloszenie']);
    });
    test('Duplikat wewnątrz pliku', () => eq(cands[3].duplicate, true));
    test('Import dodaje zaznaczone i pomija duplikaty, raport się zgadza', () => {
      cands.forEach((c) => { c.selected = !c.deleted; });
      const r = Import.importCandidates(cands, { area: 'school', subcategory: 'Projekty edukacyjne', tag: 'import-planner', source: 'xlsx' });
      eq([r.added, r.skipped, r.duplicates, r.errors.length], [2, 1, 1, 0]);
      const imported = st.tasks.find((t) => t.title === 'Ogólnopolski Projekt');
      eq(imported.status, 'done'); eq(imported.links.length, 1); ok(imported.tags.includes('import-planner'));
    });
    test('Ponowny import tego samego pliku nie tworzy duplikatów', () => {
      const again = Import.markDuplicates(Import.candidatesFromRows(rows, 'xlsx'), st);
      again.forEach((c) => { c.selected = true; });
      const r = Import.importCandidates(again, { area: 'school' });
      eq(r.added, 1, 'tylko wiersz oznaczony „Usuń” był wcześniej pominięty');
    });
    test('CSV z nagłówkami, cudzysłowami i średnikami', () => {
      const csv = 'Tytuł;Opis;Termin;Wykonane;Obszar;Priorytet\n"Zebranie; rodzice";"Linia 1\nLinia 2 https://szkola.pl";24.09.2026;nie;Szkoła;Pilny\nZakupy;;;tak;Prywatne;';
      const c = Import.candidatesFromCSV(csv);
      eq(c.length, 2); eq(c[0].title, 'Zebranie; rodzice'); eq(c[0].date, '2026-09-24'); eq(c[0].area, 'school'); eq(c[0].priority, 'urgent'); eq(c[0].links, ['https://szkola.pl']); eq(c[1].done, true);
    });
    test('Eksport CSV chroni przed formułami i poprawnie cytuje', () => {
      const t = S.normalizeTask({ title: '=HYPERLINK("x")', description: 'a;b\n"c"' });
      const csv = Import.tasksToCSV([t], st);
      ok(csv.includes("\"'=HYPERLINK(\"\"x\"\")\""), 'formuła zneutralizowana');
      const back = Import.parseCSV(csv);
      eq(back[1][2], 'a;b\n"c"');
    });
  });

  /* ---------------- Bezpieczeństwo i długie treści ---------------- */
  group('Bezpieczeństwo tekstu i długie opisy', () => {
    fresh();
    const evil = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
    test('Escapowanie HTML', () => { const e = U.esc(evil); ok(!e.includes('<'), 'brak znaczników'); ok(e.includes('&lt;script&gt;')); });
    test('Linkify nie przepuszcza znaczników ani javascript:', () => {
      const h = U.linkify(evil + ' javascript:alert(3) https://ok.pl/a?b=1&c=2');
      ok(!/<(img|script)/i.test(h)); ok(!/href="javascript/i.test(h)); ok(h.includes('href="https://ok.pl/a?b=1&amp;c=2"'));
    });
    test('safeUrl odrzuca niebezpieczne protokoły', () => { eq(U.safeUrl('javascript:alert(1)'), ''); eq(U.safeUrl('data:text/html,x'), ''); eq(U.safeUrl('www.szkola.pl'), 'https://www.szkola.pl'); eq(U.safeUrl('file:///C:/a.pdf'), 'file:///C:/a.pdf'); });
    test('Wiersz zadania z HTML w tytule, opisie i tagach jest bezpieczny', () => {
      const t = S.addTask({ title: evil, description: evil, tags: ['<b>x</b>'], person: '"><svg onload=alert(1)>' });
      UI.expanded.add(t.id);
      const html = UI.taskRow(t) + UI.taskCard(t);
      const div = document.createElement('div');
      div.innerHTML = html;
      eq(div.querySelectorAll('img, script, b, svg[onload]').length, 0, 'żadnych wstrzykniętych elementów');
      ok(div.textContent.includes('<script>'), 'tekst wyświetlony dosłownie');
    });
    test('Bardzo długi opis i wiele linków', () => {
      const links = Array.from({ length: 40 }, (_, i) => `https://przyklad${i}.pl/strona?id=${i}`);
      const long = 'Lorem ipsum '.repeat(8000) + '\n' + links.join('\n');
      const t = S.addTask({ title: 'Długi', description: long });
      eq(S.getTask(t.id).description.length, long.length, 'opis nie został obcięty');
      eq(U.extractUrls(long).length, 40);
      const div = document.createElement('div');
      div.innerHTML = U.linkify(long);
      eq(div.querySelectorAll('a[target=_blank][rel~=noopener]').length, 40);
    });
  });

  /* ---------------- Mowa i godzina słownie ---------------- */
  group('Zegar mówiący i minutnik (5 języków)', () => {
    const SP = window.Org.Speech;
    test('Polski 12h i 24h', () => {
      eq(SP.timePhrase('pl', 7, 0, '12'), 'godzina siódma');
      eq(SP.timePhrase('pl', 19, 45, '12'), 'godzina siódma czterdzieści pięć');
      eq(SP.timePhrase('pl', 19, 45, '24'), 'godzina dziewiętnasta czterdzieści pięć');
      eq(SP.timePhrase('pl', 21, 21, '24'), 'godzina dwudziesta pierwsza dwadzieścia jeden');
      eq(SP.timePhrase('pl', 0, 5, '24'), 'godzina dwudziesta czwarta pięć');
    });
    test('Angielski (brytyjski)', () => {
      eq(SP.timePhrase('en', 7, 5), "it's five past seven");
      eq(SP.timePhrase('en', 7, 7), "it's seven minutes past seven");
      eq(SP.timePhrase('en', 7, 40), "it's twenty to eight");
      eq(SP.timePhrase('en', 7, 59), "it's one minute to eight");
      eq(SP.timePhrase('en', 12, 45), "it's a quarter to one");
    });
    test('Niemiecki z poprawną gramatyką („ein Uhr”, „einundzwanzig”)', () => {
      eq(SP.timePhrase('de', 13, 0, '12'), 'Es ist ein Uhr');
      eq(SP.timePhrase('de', 7, 21, '12'), 'Es ist einundzwanzig nach sieben');
      eq(SP.timePhrase('de', 7, 30, '12'), 'Es ist halb acht');
    });
    test('Francuski („une heure”, minuit, moins le quart)', () => {
      eq(SP.timePhrase('fr', 1, 0), 'Il est une heure');
      eq(SP.timePhrase('fr', 0, 0), 'Il est minuit');
      eq(SP.timePhrase('fr', 13, 45), 'Il est deux heures moins le quart');
      eq(SP.timePhrase('fr', 12, 50), 'Il est une heure moins dix');
    });
    test('Rosyjski (formy liczebników)', () => {
      eq(SP.timePhrase('ru', 21, 32, '24'), 'Сейчас двадцать один час тридцать две минуты');
      eq(SP.timePhrase('ru', 0, 0, '24'), 'Сейчас полночь');
    });
    test('Komunikaty minutnika istnieją dla wszystkich języków', () => {
      eq(SP.timerText('pl').minutes(1), 'została jedna minuta');
      eq(SP.timerText('pl').minutes(2), 'zostały 2 minuty');
      eq(SP.timerText('pl').minutes(5), 'zostało 5 minut');
      eq(SP.timerText('pl').seconds(30), 'zostało 30 sekund');
      ['en', 'de', 'fr', 'ru'].forEach((l) => { ok(SP.timerText(l).minutes(3) && SP.timerText(l).seconds(10) && SP.timerText(l).done, l); });
    });
    test('Dzielenie długiego tekstu na fragmenty do odczytu', () => {
      const long = 'To jest zdanie numer jeden o lekcji. '.repeat(30);
      const chunks = SP.chunkText(long);
      ok(chunks.length > 1, 'więcej niż jeden fragment');
      ok(chunks.every((c) => c.length <= 180), 'fragmenty ≤ 180 znaków');
      eq(chunks.join(' ').replace(/\s+/g, ' '), long.trim().replace(/\s+/g, ' '), 'nic nie zginęło');
    });
  });

  /* ---------------- Rozwój: XP, poziomy, seria, wyzwania ---------------- */
  group('Rozwój: XP, poziomy, seria, żetony i wyzwania', () => {
    const { Progress: P, Habits: H, Journal: J, Rituals: R, Focus: FO } = window.Org;
    fresh();
    test('Progi poziomów (100 · poziom²)', () => { eq([0, 99, 100, 399, 400, 900].map(P.levelFromXP), [1, 1, 2, 2, 3, 4]); });
    test('XP przyznawane raz na klucz, cofnięcie odbiera punkty', () => {
      eq(P.award('test:a', 30), 30); eq(P.award('test:a', 30), 0); eq(P.totalXP(), 30);
      eq(P.revoke('test:a'), 30); eq(P.totalXP(), 0);
    });
    test('Ukończenie zadania daje XP wg priorytetu; cofnięcie odbiera', () => {
      const t = S.addTask({ title: 'Pilne', priority: 'urgent' });
      S.toggleDone(t.id); eq(P.totalXP(), 100);
      S.toggleDone(t.id); eq(P.totalXP(), 0, 'po cofnięciu');
      S.toggleDone(t.id); eq(P.totalXP(), 100, 'bez podwójnego naliczenia');
    });
    test('Nawyk: XP tylko raz dziennie mimo odznaczania', () => {
      fresh();
      const h = H.save({ name: 'Czytanie' });
      H.toggle(h.id); H.toggle(h.id); H.toggle(h.id);
      eq(P.totalXP(), 5); ok(H.get(h.id).doneDates.includes(U.today()));
    });
    test('Seria nawyku liczy od wczoraj, gdy dziś jeszcze niezaznaczony', () => {
      fresh();
      const h = H.save({ name: 'Spacer', doneDates: [U.addDays(TODAY, -1), U.addDays(TODAY, -2), U.addDays(TODAY, -3)] });
      eq(H.streak(H.get(h.id), TODAY), 3);
      H.toggle(h.id, TODAY);
      eq(H.streak(H.get(h.id), TODAY), 4);
    });
    test('Nawyk miesięczny: jeden wpis na miesiąc i seria miesięcy', () => {
      fresh();
      const h = H.save({ name: 'Rachunki', type: 'monthly', doneDates: ['2026-08-10', '2026-07-05'] });
      ok(H.isDone(H.get(h.id), '2026-08-31')); ok(!H.isDone(H.get(h.id), TODAY));
      eq(H.streak(H.get(h.id), TODAY), 2, 'bieżący miesiąc jeszcze otwarty');
      H.toggle(h.id, TODAY); eq(H.streak(H.get(h.id), TODAY), 3);
      H.toggle(h.id, '2026-09-20'); ok(!H.isDone(H.get(h.id), TODAY), 'ponowne kliknięcie w tym miesiącu cofa');
    });
    test('Seria aktywnych dni z różnych źródeł (zadanie, dziennik, nawyk)', () => {
      fresh();
      const h = H.save({ name: 'Woda', doneDates: [U.addDays(TODAY, -2)] });
      void h;
      J.save({ content: 'Refleksja' });
      const t = S.addTask({ title: 'x' }); S.toggleDone(t.id);
      S.get().tasks[0].completedAt = Date.parse(U.addDays(TODAY, -1) + 'T10:00:00Z');
      const st = P.streak(U.nowWarsaw().date);
      ok(st.best >= 1);
    });
    test('Żeton zamrożenia ratuje serię po jednym dniu przerwy', () => {
      fresh();
      H.save({ name: 'Nawyk', doneDates: [U.addDays(TODAY, -2), U.addDays(TODAY, -3), U.addDays(TODAY, -4)] });
      const info = P.freezeCheck(TODAY);
      ok(info, 'zagrożenie wykryte'); eq(info.day, U.addDays(TODAY, -1)); eq(info.streak, 3); eq(info.tokens, 2);
      ok(P.useFreeze(info.day));
      eq(P.streak(U.addDays(TODAY, -1)).current, 4, 'wczorajszy dzień zaliczony żetonem');
      eq(S.get().progress.freeze.tokens, 1);
      eq(P.freezeCheck(TODAY), null, 'po użyciu brak kolejnego pytania');
    });
    test('Wyzwanie wymaga kolejnych dni; przerwa kończy je niepowodzeniem', () => {
      fresh();
      const c = { id: 'c1', template: 'journal21', startDate: U.addDays(TODAY, -2), status: 'active' };
      S.get().journal.push(J.normalizeEntry({ content: 'a', date: Date.parse(U.addDays(TODAY, -2) + 'T09:00:00Z') }));
      const pr = P.challengeProgress(c, TODAY);
      eq(pr.done, 1); eq(pr.failedOn, U.addDays(TODAY, -1));
      S.get().journal.push(J.normalizeEntry({ content: 'b', date: Date.parse(U.addDays(TODAY, -1) + 'T09:00:00Z') }));
      const pr2 = P.challengeProgress(c, TODAY);
      eq([pr2.done, pr2.failedOn], [2, ''], 'dzisiejszy brak jeszcze nie przerywa');
    });
    test('Osiągnięcia odblokowują się raz i dają 50 XP', () => {
      fresh();
      const t = S.addTask({ title: 'Pierwsze', priority: 'low' });
      S.toggleDone(t.id);
      P.evaluate();
      ok(S.get().progress.achievements.first_task, 'pierwszy krok');
      const xp = P.totalXP();
      P.evaluate();
      eq(P.totalXP(), xp, 'ponowna ocena nie dodaje punktów');
      eq(xp, 10 + 50);
    });
  });

  /* ---------------- Nawyki, woda, mapa, skupienie, dziennik, rytuały ---------------- */
  group('Nawodnienie, mapa aktywności, skupienie, dziennik, rytuały', () => {
    const { Habits: H, Focus: FO, Journal: J, Rituals: R, Progress: P } = window.Org;
    fresh();
    test('8 szklanek wody zalicza nawyk z „wod” w nazwie', () => {
      const h = H.save({ name: 'Wypić 2 litry wody' });
      let res;
      for (let i = 0; i < 8; i++) res = H.toggleWater(i);
      eq(res.count, 8); eq(res.habitCompleted.id, h.id); ok(H.get(h.id).doneDates.includes(U.today()));
      eq(P.totalXP(), 80, '8 × 10 XP za wodę');
    });
    test('Mapa aktywności: 13 tygodni, ostatnia kolumna zawiera dziś', () => {
      const weeks = H.heatmap(TODAY);
      eq(weeks.length, 13); ok(weeks.every((w) => w.length === 7));
      ok(weeks[12].some((d) => d.iso === TODAY), 'dzisiejszy dzień widoczny');
      eq(weeks[0][0].iso, U.addDays(U.startOfWeek(TODAY), -84));
      eq([0, 1, 2, 3, 4, 5, 6, 7, 20].map(H.heatLevel), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
    });
    test('Sesja skupienia: czas z różnicy znaczników, XP 1/min, pomodoro od chwili ustawienia', () => {
      fresh();
      FO.start({ minutes: 25 });
      const r = FO.running();
      r.startedAt = Date.now() - 125000;
      ok(FO.remaining() <= 25 * 60 && FO.remaining() > 22 * 60, 'pozostały czas');
      const s = FO.stop();
      ok(s.duration >= 124 && s.duration <= 127, 'czas sesji');
      eq(P.totalXP(), 2);
      ok(FO.secondsOn(U.isoFromTimestamp(s.start)) >= 124);
      eq(FO.fmtClock(3725), '01:02:05');
    });
    test('Zbyt krótka sesja nie jest zapisywana', () => { fresh(); FO.start(); eq(FO.stop(), null); eq(S.get().focus.sessions.length, 0); });
    test('Dziennik: nowy wpis +10 XP, edycja bez XP, eksport TXT i bezpieczny HTML', () => {
      fresh();
      const { entry } = J.save({ content: 'Dobra lekcja <script>alert(1)</script>', mood: 4, translations: { en: 'Good lesson', de: '' } });
      eq(P.totalXP(), 10);
      J.save({ id: entry.id, content: 'Poprawiona treść', mood: 5 });
      eq(P.totalXP(), 10); eq(J.get(entry.id).mood, 5); ok(J.get(entry.id).editedAt);
      eq(Object.keys(J.get(entry.id).translations), ['en'], 'puste tłumaczenia pominięte');
      const txt = J.toTXT(J.list());
      ok(txt.includes('Poprawiona treść') && txt.includes('English'));
      J.save({ content: '<img src=x onerror=alert(1)>' });
      const html = J.toHTML(J.list(), ['pl', 'en']);
      ok(!/<img src=x/.test(html) && html.includes('&lt;img'), 'HTML zabezpieczony');
      throws(() => J.save({ content: '   ' }), /Napisz/);
    });
    test('Koniec dnia tworzy zadanie na jutro i ustawia je jako najważniejsze', () => {
      fresh();
      R.saveEvening({ score: 8, win: 'Udana lekcja', lesson: 'Wcześniej kserować', newTitle: 'Sprawdzić wypracowania' });
      const today = U.today();
      const mit = R.mitTask(U.addDays(today, 1));
      ok(mit, 'MIT na jutro'); eq(mit.dueDate, U.addDays(today, 1));
      eq(S.get().rituals.evening[today].score, 8);
      eq(P.totalXP(), 20);
    });
    test('Start dnia i przegląd tygodnia (klucz = poniedziałek)', () => {
      fresh();
      R.saveMorning({ mood: 4, newTitle: 'Plan lekcji' });
      ok(R.mitTask(U.today())); ok(S.get().rituals.morning[U.today()]);
      R.saveWeekly({ worked: 'a', change: 'b', focus: 'c' });
      ok(S.get().rituals.weekly[U.startOfWeek(U.today())]);
      eq(P.totalXP(), 65);
    });
    test('Pokusy: XP tylko za „uniknąłem”, cofnięcie odbiera', () => {
      fresh();
      R.addTemptation('Telefon');
      const id = R.temptationsOn(U.today())[0].id;
      eq(R.setTemptation(id, 'avoided'), 'avoided'); eq(P.totalXP(), 5);
      eq(R.setTemptation(id, 'gave_in'), 'gave_in'); eq(P.totalXP(), 0);
    });
    test('Afirmacja dnia jest stała w ciągu dnia; energia pokazuje wzorce po 7 dniach', () => {
      fresh();
      eq(R.affirmationOfDay(TODAY), R.affirmationOfDay(TODAY));
      ok(R.affirmationOfDay(TODAY, 1) !== R.affirmationOfDay(TODAY) || S.get().rituals.affirmations.length === 1);
      for (let i = 0; i < 8; i++) R.logEnergy('morning', (i % 5) + 1, U.addDays(TODAY, -i));
      const ins = R.energyInsight(TODAY);
      ok(ins.ready); ok(ins.best.avg >= ins.worst.avg);
      eq(R.energyWindow(9).id, 'morning'); eq(R.energyWindow(23), null);
    });
    test('Projekcja za rok liczona z okna danych (bez zawyżania)', () => {
      fresh();
      for (let i = 0; i < 14; i++) { const t = S.addTask({ title: 'z' + i }); S.toggleDone(t.id); S.getTask(t.id).completedAt = Date.parse(U.addDays(U.today(), -i) + 'T10:00:00Z'); }
      const p = R.projection(U.today());
      eq(p.windowDays, 14); eq(Math.round(p.perDay.tasks * 100) / 100, 1); eq(p.year.tasks, 365);
    });
    test('Kopia zapasowa zachowuje nowe sekcje i zdjęcia', () => {
      fresh();
      H.save({ name: 'Nawyk kopii' });
      J.save({ content: 'Wpis kopii' });
      S.get().clock.alarms.push({ id: 'a1', time: '07:30', text: 'Pobudka', days: [true, true, true, true, true, false, false], language: 'pl', enabled: true });
      const json = S.exportJSON().replace('"media": {}', '"media": {"vis_1":"data:image/jpeg;base64,AAAA"}');
      const back = S.parseBackup(json);
      eq(back.habits.list[0].name, 'Nawyk kopii'); eq(back.journal[0].content, 'Wpis kopii'); eq(back.clock.alarms[0].text, 'Pobudka');
      ok(back.progress && back.rituals && back.focus, 'sekcje obecne');
      ok(back._media === undefined || typeof back._media === 'object');
      const bad = S.parseBackup(JSON.stringify({ tasks: [], habits: { list: [{ name: '<b>x</b>', doneDates: ['zła-data', '2026-09-01'] }] }, progress: { awards: { k: { xp: 'abc', day: 'x' } } } }));
      eq(bad.habits.list[0].doneDates, ['2026-09-01']); eq(Object.keys(bad.progress.awards), []);
    });
  });

  /* ---------------- Punkty XP za zadanie i cytat dnia ---------------- */
  group('Własne punkty XP za zadanie i cytat dnia', () => {
    const { Progress: P, Rituals: R } = window.Org;
    fresh();
    test('normalizeTask zachowuje punkty 10/25/50/100, inne wartości → 0 (automatycznie)', () => {
      eq([10, 25, 50, 100, '50', 0, 7, 'x', undefined].map((p) => S.normalizeTask({ title: 'x', points: p }).points), [10, 25, 50, 100, 50, 0, 0, 0, 0]);
    });
    test('Własne punkty mają pierwszeństwo przed priorytetem; bez punktów XP wg priorytetu', () => {
      const a = S.addTask({ title: 'Łatwe, ale pilne', priority: 'urgent', points: 10 });
      S.toggleDone(a.id); eq(P.totalXP(), 10);
      const b = S.addTask({ title: 'Stare zadanie bez punktów', priority: 'high' });
      S.toggleDone(b.id); eq(P.totalXP(), 60);
      S.toggleDone(a.id); eq(P.totalXP(), 50, 'cofnięcie odbiera własne punkty');
    });
    test('Punkty przechodzą do kopii zadania i kolejnego wystąpienia', () => {
      const t = S.addTask({ title: 'Cykliczne', dueDate: TODAY, recurrence: { type: 'daily' }, points: 100 });
      eq(S.duplicateTask(t.id).points, 100);
      eq(S.toggleDone(t.id).spawned.points, 100);
    });
    test('Cytat dnia: stały w ciągu dnia, „Następny” zmienia cytat, lista zawiera cytaty z MBG', () => {
      eq(R.quoteOfDay(TODAY), R.quoteOfDay(TODAY));
      ok(R.quoteOfDay(TODAY, 1) !== R.quoteOfDay(TODAY));
      eq(R.quoteOfDay(TODAY, R.QUOTES.length), R.quoteOfDay(TODAY), 'po pełnym obrocie wraca ten sam');
      ok(R.QUOTES.includes('Idź, kiedy inni stoją. Stań na podium, kiedy inni odpadają.'));
      eq(new Set(R.QUOTES).size, R.QUOTES.length, 'bez powtórzeń');
      eq(R.splitQuote('Dyscyplina jest mostem między celami a osiągnięciami. — Jim Rohn'), { text: 'Dyscyplina jest mostem między celami a osiągnięciami.', author: 'Jim Rohn' });
      eq(R.splitQuote('Nie czekaj na motywację — zbuduj nawyk.').author, '', 'myślnik w środku zdania to nie autor');
    });
  });

  /* ---------------- Import z „Motywacji bez granic” ---------------- */
  group('Import z „Motywacji bez granic” (MBG)', () => {
    const { Progress: P, MbgImport: M, Habits: H, Media } = window.Org;
    // Syntetyczna kopia w kształcie DEFAULT_STATE z MBG (bez prawdziwych danych)
    const MBG_DEFAULT_AFF = ['Jestem osobą która kończy to, co zaczyna.', 'Każdy mały krok przybliża mnie do celu.', 'Konsekwencja > intensywność.'];
    const backup = () => ({
      tasks: [
        { id: 'm1', title: 'Napisać raport', description: 'Opis zadania', why: 'Bo termin', subtasks: [{ id: 's1', title: 'Wstęp', done: true }, { id: 's2', title: '  ', done: false }], projectId: 'pr1', startDate: '2026-09-10', endDate: '2026-09-12', status: 'done', points: 50, completedAt: '2026-09-12T18:30:00.000Z', createdAt: '2026-09-10T08:00:00.000Z' },
        { id: 'm2', title: 'Zadzwonić do szkoły', description: '', startDate: '2026-09-13', endDate: '2026-09-20', status: 'active', points: 10, completedAt: null, createdAt: '2026-09-13T08:00:00.000Z' },
        { id: 'm3', title: '<img src=x onerror=alert(1)>', startDate: '2026-09-15', endDate: '2026-09-14', status: 'active', points: 999, createdAt: '2026-09-13T09:00:00.000Z' },
        { id: 'm4', title: '   ', status: 'active', points: 25 }
      ],
      activities: [
        { id: 'a1', taskId: 'm1', taskTitle: 'Napisać raport', start: '2026-09-12T22:30:00.000Z', end: '2026-09-12T23:30:00.000Z', duration: 3600 },
        { id: 'a2', taskId: null, taskTitle: 'Sesja ogólna', start: '2026-09-13T07:00:00.000Z', end: '2026-09-13T07:25:00.000Z', duration: 1500 },
        { id: 'a3', taskId: null, taskTitle: 'Zero', start: '2026-09-13T08:00:00.000Z', end: '2026-09-13T08:00:00.000Z', duration: 0 }
      ],
      journal: [{ id: 'j1', date: '2026-09-13T19:00:00.000Z', content: 'Dobry dzień', mood: 4, translations: { en: 'Good day' } }],
      challenges: [
        { id: 'c1', template: '7days', name: '7 dni bez wymówek', days: 7, check: 'task', startDate: '2026-08-01', doneDates: ['2026-08-01', '2026-08-02', '2026-08-03', '2026-08-04', '2026-08-05', '2026-08-06', '2026-08-07'] },
        { id: 'c2', template: '21journal', name: '21 dni dziennika', days: 21, check: 'journal', startDate: '2026-09-13', doneDates: ['2026-09-13'] },
        { id: 'c3', template: 'nieznane', name: 'Coś innego', days: 5, startDate: '2026-09-01', doneDates: [] }
      ],
      habits: [
        { id: 'h1', name: 'Wypić 2 litry wody', icon: '💧', group: 'day', type: 'daily', doneDates: ['2026-09-12', '2026-09-13', 'zła-data'] },
        { id: 'h2', name: 'Umyć zęby wieczorem', icon: '🌙', group: 'night', type: 'daily', doneDates: ['2026-09-13'] }
      ],
      habitsSeeded: true,
      hydration: { '2026-09-13': [true, true, false, false, false, false, false, false], 'zły-klucz': [true] },
      gamification: { xp: 1000, level: 4, points: 1000, streak: 2, lastActiveDate: '2026-09-13', achievements: ['first_task', 'deep_work', 'tylko_w_mbg'] },
      settings: { dailyGoal: 3, notifications: false, currentMood: null },
      dailyMIT: { '2026-09-12': 'm1' },
      morningMoods: { '2026-09-12': 4 },
      eveningReviews: { '2026-09-12': { score: 8, win: 'Raport gotowy', lose: 'Za późno poszedłem spać', tomorrowMIT: 'm2', savedAt: '2026-09-12T20:00:00.000Z' } },
      weeklyReviews: { '2026-09-06': { worked: 'Plan dnia', change: 'Więcej snu', focus: 'Raport', savedAt: '2026-09-06T19:00:00.000Z' } },
      freezeTokens: 1, freezeTokensMonth: '2026-09', freezesUsed: ['2026-09-05'],
      energyLog: { '2026-09-12': { morning: 3, noon: 4, evening: 9 } },
      temptations: [{ id: 't1', text: 'Telefon w łóżku', date: '2026-09-12', status: 'avoided' }],
      projects: [{ id: 'pr1', name: 'Praca dyplomowa', color: '#c0707a', createdAt: '2026-09-01T10:00:00.000Z' }],
      affirmations: MBG_DEFAULT_AFF.concat(['Moja własna afirmacja']),
      visionBoard: [{ id: 'v1', imageDataUrl: 'data:image/jpeg;base64,AAAA', caption: 'Góry' }, { id: 'v2', imageDataUrl: 'javascript:alert(1)', caption: 'zły' }],
      timer: { running: false, startedAt: null, taskId: null }
    });
    const text = () => JSON.stringify(backup(), null, 2);

    test('Rozpoznaje kopię MBG, także zapisaną jako wartość „mbg_state_v1” i z BOM', () => {
      fresh();
      const p = M.parse(text());
      eq([p.counts.tasks, p.counts.tasksDone, p.counts.sessions, p.counts.journal, p.counts.habits, p.counts.xp], [3, 1, 2, 1, 2, 1000]);
      eq(M.parse(JSON.stringify({ mbg_state_v1: text() })).fingerprint, p.fingerprint, 'opakowanie localStorage');
      eq(M.parse('﻿' + text()).fingerprint, p.fingerprint, 'BOM na początku');
    });
    test('Odrzuca błędne pliki i kopię Motywakcji z czytelnym komunikatem', () => {
      throws(() => M.parse('{uszkodzony'), /poprawny plik JSON/);
      throws(() => M.parse('[1,2]'), /Motywacji bez granic/);
      throws(() => M.parse('{"cos":1}'), /nie wygląda na kopię/);
      throws(() => M.parse(S.exportJSON()), /Przywróć z kopii JSON/);
    });
    test('Podgląd liczy, co zostanie dodane, i nie zmienia danych', () => {
      fresh();
      const before = JSON.stringify(S.get());
      const r = M.preview(M.parse(text()));
      eq([r.tasks, r.sessions, r.journal, r.habitsNew, r.projects, r.vision, r.xp], [3, 2, 1, 2, 1, 1, 1000]);
      eq(JSON.stringify(S.get()), before, 'stan bez zmian');
    });
    let r1;
    test('Zadania: daty, status, punkty, energia, projekt, podzadania, „dlaczego” w notatkach', () => {
      fresh();
      r1 = M.apply(M.parse(text()));
      const t = S.getTask('mbg-t-m1');
      ok(t, 'zadanie ze stałym id');
      eq([t.status, t.points, t.energy, t.area, t.startDate, t.dueDate, t.source], ['done', 50, 'high', 'private', '2026-09-10', '2026-09-12', 'mbg']);
      eq(t.completedAt, Date.parse('2026-09-12T18:30:00.000Z'));
      eq(t.createdAt, Date.parse('2026-09-10T08:00:00.000Z'));
      eq(t.subtasks.map((x) => [x.title, x.done]), [['Wstęp', true]]);
      ok(t.notes.includes('Bo termin'));
      const proj = S.getProject(t.projectId);
      eq([proj.id, proj.name, proj.area, proj.color], ['mbg-p-pr1', 'Praca dyplomowa', 'private', '#c0707a']);
      const t2 = S.getTask('mbg-t-m2');
      eq([t2.status, t2.points, t2.energy, t2.completedAt], ['todo', 10, 'low', null]);
      const t3 = S.getTask('mbg-t-m3');
      eq([t3.title, t3.points, t3.startDate, t3.dueDate], ['<img src=x onerror=alert(1)>', 25, '', '2026-09-14'], 'treść dosłownie, start po terminie usunięty');
      eq(S.get().tasks.filter((x) => x.source === 'mbg').length, 3, 'pusty tytuł pominięty');
    });
    test('Sesje skupienia: znaczniki ISO → ms, dzień wg czasu polskiego, powiązanie z zadaniem', () => {
      const s = S.get().focus.sessions.find((x) => x.id === 'mbg-a-a1');
      eq([s.start, s.duration, s.taskId], [Date.parse('2026-09-12T22:30:00.000Z'), 3600, 'mbg-t-m1']);
      eq(U.isoFromTimestamp(s.start), '2026-09-13', '22:30 UTC = 00:30 w Polsce następnego dnia');
      eq(S.get().focus.sessions.length, 2, 'sesja 0 s pominięta');
    });
    test('Dziennik, nawyki, woda', () => {
      const j = S.get().journal.find((x) => x.id === 'mbg-j-j1');
      eq([j.content, j.mood, j.translations.en], ['Dobry dzień', 4, 'Good day']);
      const h1 = H.get('mbg-h-h1'), h2 = H.get('mbg-h-h2');
      eq([h1.icon, h1.group, h1.doneDates], ['water', 'day', ['2026-09-12', '2026-09-13']]);
      eq([h2.icon, h2.group], ['moon', 'evening'], 'grupa „night” → wieczór');
      eq(H.waterCount('2026-09-13'), 2);
      ok(!S.get().habits.hydration['zły-klucz'], 'zły klucz pominięty');
    });
    test('Rytuały: MIT, Start i Koniec dnia, przegląd tygodnia (klucz = poniedziałek), energia, pokusy, afirmacje', () => {
      const R = S.get().rituals;
      eq(R.mit['2026-09-12'], 'mbg-t-m1');
      eq(R.morning['2026-09-12'].mood, 4);
      eq([R.evening['2026-09-12'].score, R.evening['2026-09-12'].win, R.evening['2026-09-12'].lesson, R.evening['2026-09-12'].tomorrowMIT], [8, 'Raport gotowy', 'Za późno poszedłem spać', 'mbg-t-m2']);
      ok(R.weekly['2026-09-07'] && !R.weekly['2026-09-06'], 'niedziela z MBG (UTC) → poniedziałek');
      eq(R.weekly['2026-09-07'].focus, 'Raport');
      eq(R.energy['2026-09-12'], { morning: 3, noon: 4 }, 'wartość spoza skali pominięta');
      eq(R.temptations.map((t) => [t.id, t.status]), [['mbg-tm-t1', 'avoided']]);
      eq(R.affirmations.filter((a) => a === 'Moja własna afirmacja').length, 1);
      ok(!R.affirmations.includes('Konsekwencja > intensywność.'), 'domyślne afirmacje MBG pominięte');
    });
    test('Tablica inspiracji: obraz do Org.Media, niebezpieczny adres odrzucony', () => {
      const R = S.get().rituals;
      eq(R.vision.map((v) => [v.id, v.caption]), [['mbg-vis-v1', 'Góry']]);
      eq(Media.get('mbg-vis-v1'), 'data:image/jpeg;base64,AAAA');
    });
    test('Osiągnięcia, wyzwania, żetony', () => {
      const pr = S.get().progress;
      ok(pr.achievements.first_task && pr.achievements.deep_work, 'osiągnięcia z MBG');
      ok(!pr.achievements.tylko_w_mbg);
      ok(r1.skipped.some((x) => /tylko_w_mbg/.test(x)) && r1.skipped.some((x) => /Coś innego/.test(x)), 'pominięte w raporcie');
      const c1 = pr.challenges.find((c) => c.id === 'mbg-ch-c1'), c2 = pr.challenges.find((c) => c.id === 'mbg-ch-c2');
      eq([c1.template, c1.status], ['tasks7', 'done']);
      eq([c2.template, c2.status, c2.startDate], ['journal21', 'active', '2026-09-13'], 'trwające — dzień 1 zaliczony wpisem');
      ok(pr.freeze.used.includes('2026-09-05'));
      eq([pr.freeze.month, pr.freeze.tokens], ['2026-09', 1], 'mniejsza liczba żetonów w bieżącym miesiącu');
    });
    test('XP: nagrody Motywakcji za elementy + „reszta” z MBG = suma z pliku', () => {
      const aw = S.get().progress.awards;
      eq(aw['task:mbg-t-m1'], { xp: 50, day: '2026-09-12' });
      eq(aw['focus:mbg-a-a1'], { xp: 60, day: '2026-09-13' });
      eq([aw['journal:mbg-j-j1'].xp, aw['morning:2026-09-12'].xp, aw['evening:2026-09-12'].xp, aw['weekly:2026-09-07'].xp, aw['temptation:mbg-tm-t1'].xp, aw['ach:first_task'].xp, aw['challenge:mbg-ch-c1'].xp], [10, 15, 20, 50, 5, 50, 500]);
      eq(aw['mbg:rest'].xp, 1000 - (50 + 60 + 25 + 10 + 15 + 20 + 50 + 5 + 100 + 500));
      eq(P.totalXP(), 1000); eq(r1.xp, 1000);
      P.compact('2027-06-01');
      ok(S.get().progress.awards['mbg:rest'], '„reszta” nie znika przy scalaniu starych nagród');
      eq(P.totalXP(), 1000);
    });
    test('Zapis przez Org.Store (localStorage → konto)', () => {
      ok((localStorage.getItem(S.STORAGE_KEY) || '').includes('mbg-t-m1'));
      ok(S.get().importKeys.some((k) => k.startsWith(M.MARKER)), 'znacznik pliku');
    });
    test('Ponowny import tego samego pliku nie tworzy duplikatów ani punktów', () => {
      const n = [S.get().tasks.length, S.get().focus.sessions.length, S.get().journal.length, S.get().habits.list.length, S.get().progress.challenges.length, S.get().projects.length];
      const p = M.parse(text());
      eq(M.preview(p).alreadyImported, true);
      const r = M.apply(p);
      eq([r.tasks, r.sessions, r.journal, r.habitsNew, r.vision, r.xp, r.alreadyImported], [0, 0, 0, 0, 0, 0, true]);
      ok(r.duplicates >= 7);
      eq([S.get().tasks.length, S.get().focus.sessions.length, S.get().journal.length, S.get().habits.list.length, S.get().progress.challenges.length, S.get().projects.length], n);
      eq(P.totalXP(), 1000);
      eq(S.get().importKeys.filter((k) => k.startsWith(M.MARKER)).length, 1);
    });
    test('Cofnięte w Motywakcji zadanie i usunięty wpis nie wracają po ponownym imporcie', () => {
      S.toggleDone('mbg-t-m1');
      eq(P.totalXP(), 950);
      S.moveToTrash('journal', 'mbg-j-j1');
      M.apply(M.parse(text()));
      eq(S.getTask('mbg-t-m1').status, 'todo');
      eq(P.totalXP(), 950, 'bez ponownych punktów');
      ok(!S.get().journal.some((j) => j.id === 'mbg-j-j1'), 'wpis z kosza nie wraca');
    });
    test('Nowsza kopia MBG: dopisuje nowe elementy i aktualizuje „resztę” XP', () => {
      const b = backup();
      b.journal.push({ id: 'j2', date: '2026-09-14T06:00:00.000Z', content: 'Nowy wpis', mood: 5 });
      b.gamification.xp = 1100;
      const r = M.apply(M.parse(JSON.stringify(b)));
      eq([r.journal, r.xp], [1, 100], '10 XP za wpis + 90 XP reszty');
      eq(S.get().progress.awards['mbg:rest'].xp, 255);
    });
    test('Ten sam nawyk i projekt (po nazwie) są scalane, a nie dublowane', () => {
      fresh();
      H.save({ name: 'Wypić 2 litry wody', doneDates: ['2026-09-01'] });
      S.saveProject({ name: 'praca dyplomowa', area: 'school' });
      const r = M.apply(M.parse(text()));
      eq([r.habitsNew, r.habitsMerged, r.projects], [1, 1, 0]);
      const h = S.get().habits.list.find((x) => x.name === 'Wypić 2 litry wody');
      eq(h.doneDates, ['2026-09-01', '2026-09-12', '2026-09-13']);
      eq(S.getTask('mbg-t-m1').area, 'school', 'obszar z istniejącego projektu');
    });
    test('Błąd w połowie importu nie zostawia połowicznych zmian', () => {
      fresh();
      const before = JSON.stringify(S.get());
      const p = M.parse(text());
      p.mbg.habits = null; // zadania już dopisane, nawyki rzucą wyjątek
      throws(() => M.apply(p));
      eq(JSON.stringify(S.get()), before);
    });
    Media.remove('mbg-vis-v1');
  });

  /* ---------------- Raport ---------------- */
  U.setTodayOverride(null);
  try { Object.keys(localStorage).filter((k) => k.startsWith('organizer.testy')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ignoruj */ }
  let pass = 0, fail = 0;
  document.getElementById('out').innerHTML = results.map((g) => `<section><h2>${U.esc(g.name)}</h2><ul>${g.items.map((i) => { if (i.ok) pass++; else fail++; return `<li class="${i.ok ? 'pass' : 'fail-item'}">${U.esc(i.name)}${i.ok ? '' : ` — <code>${U.esc(i.detail)}</code>`}</li>`; }).join('')}</ul></section>`).join('');
  const sum = document.getElementById('summary');
  sum.className = 'summary ' + (fail ? 'fail' : 'ok');
  sum.textContent = fail ? `Niepowodzenia: ${fail} · zaliczone: ${pass}` : `Wszystkie testy zaliczone: ${pass}`;
  window.__testResults = { pass, fail, failures: results.flatMap((g) => g.items.filter((i) => !i.ok).map((i) => `${g.name} / ${i.name}: ${i.detail}`)) };

  /* ---------------- Opcjonalny test pliku .xlsx ---------------- */
  document.getElementById('xlsx').addEventListener('change', async (e) => {
    const out = document.getElementById('xlsx-result');
    try {
      const r = await Import.parseXlsxFile(e.target.files[0]);
      out.textContent = `Arkusz: ${r.sheet}\nZnaleziono zadań z treścią: ${r.candidates.length}\nWykonane: ${r.candidates.filter((c) => c.done).length}, oznaczone „Usuń”: ${r.candidates.filter((c) => c.deleted).length}\nPierwsze: ${r.candidates.slice(0, 3).map((c) => U.fmtDate(c.date) + ' ' + c.title).join(' | ')}`;
    } catch (err) { out.textContent = 'Błąd: ' + err.message; }
  });
})();
