/* =========================================================================
   view-settings.js — ustawienia: profil, motyw, kategorie, tagi, widoki,
   kopie zapasowe (JSON), eksport CSV, import z Plannera (.xlsx / .csv),
   kosz, dane demonstracyjne i ukryte „Usuń wszystkie dane”.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const SHORTCUTS = [
    ['N', 'Nowe zadanie'], ['/', 'Wyszukiwarka'], ['T', 'Widok „Dzisiaj”'], ['K', 'Kalendarz'], ['P', 'Pulpit'],
    ['F', 'Skupienie (timer)'], ['D', 'Dziennik'], ['H', 'Nawyki'],
    ['Esc', 'Zamknięcie okna lub menu'], ['Ctrl + S', 'Zapis / potwierdzenie formularza'], ['?', 'Lista skrótów']
  ];

  function render(main) {
    const state = S.get();
    const s = state.settings;
    let size = 0;
    try { size = (global.localStorage.getItem(S.STORAGE_KEY) || '').length; } catch (e) { size = 0; }
    main.innerHTML = `
      <section class="view view-settings">
        <header class="view-head"><div class="view-head-text"><div class="kicker">${icon('settings')} Ustawienia</div><h1 class="view-title">Ustawienia</h1><p class="view-sub">Dane zapisują się na Twoim koncie Sowie Fiszki (widzisz je tylko Ty) i w tej przeglądarce. Zdjęcia tablicy inspiracji zostają na tym urządzeniu.</p></div></header>
        <div class="settings-grid">

          <section class="card" id="set-profile">
            <h2 class="card-title">${icon('user')}Profil i wygląd</h2>
            <form class="form" data-form="profile">
              <label class="field"><span class="field-label">Imię w powitaniu</span><input class="input" name="userName" value="${esc(s.userName)}" maxlength="60"></label>
              <div class="field"><span class="field-label" id="th-lbl">Motyw</span>
                <div class="seg" role="radiogroup" aria-labelledby="th-lbl">${[['light', 'Jasny', 'sun'], ['dark', 'Ciemny', 'moon'], ['system', 'Systemowy', 'settings']].map(([v, l, ic]) => `<label class="seg-radio"><input type="radio" name="theme" value="${v}" ${s.theme === v ? 'checked' : ''}><span>${icon(ic)}${l}</span></label>`).join('')}</div></div>
              <div class="grid-3">
                <label class="field"><span class="field-label">Domyślny widok list</span><select class="input" name="defaultTaskView">${UI.options(Org.TaskList.MODES.map((m) => ({ id: m.id, label: m.label })), s.defaultTaskView)}</select></label>
                <label class="field"><span class="field-label">„Najbliższe dni” (liczba)</span><input class="input" type="number" min="2" max="31" name="soonDays" value="${s.soonDays}"></label>
                <label class="field"><span class="field-label">Krótkie zadanie (min)</span><input class="input" type="number" min="5" max="120" step="5" name="shortTaskMinutes" value="${s.shortTaskMinutes}"></label>
              </div>
            </form>
          </section>

          <section class="card" id="set-notify">
            <h2 class="card-title">${icon('bell')}Przypomnienia</h2>
            <p class="muted">Ikona dzwonka na górnym pasku zawsze pokazuje zaległe zadania, dzisiejsze terminy, przypomnienia i niezwrócone rzeczy.</p>
            <label class="filter-check"><input type="checkbox" data-role="browser-notify" ${s.browserNotifications ? 'checked' : ''} ${'Notification' in global ? '' : 'disabled'}><span>${icon('alarm')}Powiadomienia systemowe (gdy Motywakcja jest otwarta)</span></label>
            ${'Notification' in global ? '' : '<p class="muted small">Ta przeglądarka nie obsługuje powiadomień systemowych.</p>'}
          </section>

          <section class="card span-2" id="set-motivation">
            <h2 class="card-title">${icon('sparkle')}Motywacja i rytm dnia</h2>
            <div class="toggle-grid">
              ${[['gamification', 'Punkty XP, poziomy i osiągnięcia', 'award'], ['morningFlow', 'Start dnia — automatycznie rano (do 14:00)', 'sunrise'], ['eveningFlow', 'Koniec dnia — automatycznie wieczorem (18:00–23:59)', 'moon'], ['weeklyFlow', 'Przegląd tygodnia — w niedzielę wieczorem', 'week'], ['energyPrompt', 'Szybki pomiar energii 3 razy dziennie', 'bolt'], ['yearReview', 'Podsumowanie roku (20 grudnia – 15 stycznia)', 'star'], ['activityReminder', 'Przypomnienie systemowe, gdy do 21:00 nic nie zrobiono', 'bell'], ['waterReminders', 'Przypomnienia systemowe o wodzie', 'water']].map(([k, l, ic]) => `<label class="filter-check"><input type="checkbox" data-setting="${k}" ${s[k] !== false ? 'checked' : ''}><span>${icon(ic)}${l}</span></label>`).join('')}
            </div>
            <div class="inline-row mt-s"><label class="field-label" for="daily-goal">Cel dzienny (ukończone zadania)</label><input class="input input-sm" type="number" min="1" max="20" id="daily-goal" data-role="daily-goal" value="${s.dailyGoal || 3}"></div>
            <p class="muted small">Przypomnienia systemowe wymagają włączenia powiadomień poniżej i działają, gdy Motywakcja jest otwarta.</p>
            <div class="btn-row">
              <button type="button" class="btn btn-soft sm" data-action="flow-morning">${icon('sunrise')}Start dnia</button>
              <button type="button" class="btn btn-soft sm" data-action="flow-evening">${icon('moon')}Koniec dnia</button>
              <button type="button" class="btn btn-soft sm" data-action="flow-weekly">${icon('week')}Przegląd tygodnia</button>
              <button type="button" class="btn btn-soft sm" data-action="flow-rescue">${icon('lifebuoy')}Nic mi się nie chce</button>
              <button type="button" class="btn btn-soft sm" data-action="flow-year">${icon('star')}Podsumowanie roku</button>
            </div>
          </section>

          <section class="card" id="set-cards">
            <h2 class="card-title">${icon('dashboard')}Karty na pulpicie</h2>
            <div class="toggle-grid one">${Org.DashboardView.DASH_CARDS.map((c) => `<label class="filter-check"><input type="checkbox" data-card="${c.id}" ${(s.dashboardCards || {})[c.id] !== false ? 'checked' : ''}><span>${esc(c.label)}</span></label>`).join('')}</div>
          </section>

          <section class="card" id="set-affirmations">
            <h2 class="card-title">${icon('quote')}Afirmacje</h2>
            <label class="field"><span class="field-label">Jedna afirmacja w wierszu</span><textarea class="input" rows="8" data-role="affirmations">${esc(state.rituals.affirmations.join('\n'))}</textarea></label>
            <div class="btn-row"><button type="button" class="btn btn-soft sm" data-role="save-affirmations">${icon('save')}Zapisz afirmacje</button><button type="button" class="btn btn-ghost sm" data-role="reset-affirmations">Przywróć domyślne</button></div>
          </section>

          <section class="card span-2" id="set-inspiration">
            <h2 class="card-title">${icon('image')}Tablica inspiracji <span class="muted small">${state.rituals.vision.length}/${Org.Rituals.VISION_LIMIT}</span></h2>
            ${state.rituals.vision.length ? `<div class="vision-edit">${state.rituals.vision.map((v) => `<div class="vision-item"><div class="vision-img" style="background-image:url('${Org.Media.get(v.id)}')"></div><input class="input input-sm" data-caption="${esc(v.id)}" value="${esc(v.caption)}" maxlength="120" placeholder="Podpis (opcjonalnie)" aria-label="Podpis zdjęcia"><button type="button" class="icon-btn sm" data-vision-remove="${esc(v.id)}" aria-label="Usuń zdjęcie">${icon('trash')}</button></div>`).join('')}</div>` : '<p class="muted">Brak zdjęć. Dodaj zdjęcia, które przypominają ci o celach — np. wymarzona podróż, ukończony projekt.</p>'}
            <label class="btn btn-soft file-btn mt-s">${icon('upload')}Dodaj zdjęcia<input type="file" accept="image/*" multiple data-role="vision-upload" class="sr-only"></label>
            <p class="muted small">Zdjęcia są zmniejszane i przechowywane lokalnie w przeglądarce${Org.Media.isPersistent() ? '' : ' (uwaga: ta przeglądarka nie udostępnia trwałej bazy — zdjęcia znikną po zamknięciu karty)'}. Trafiają też do kopii zapasowej JSON.</p>
          </section>

          <section class="card span-2" id="set-app">
            <h2 class="card-title">${icon('download')}Aplikacja na urządzeniu (PWA)</h2>
            ${appCardBody()}
          </section>

          <section class="card span-2" id="set-backup">
            <h2 class="card-title">${icon('save')}Kopia zapasowa i eksport</h2>
            <p class="muted">Każda zmiana zapisuje się automatycznie na Twoim koncie Sowie Fiszki (i w tej przeglądarce) — zobaczysz ją na każdym urządzeniu. Kopia JSON przyda się jako dodatkowe zabezpieczenie.</p>
            <div class="btn-row">
              <button type="button" class="btn btn-primary" data-role="export-json">${icon('download')}Pobierz kopię zapasową (JSON)</button>
              <label class="btn btn-soft file-btn">${icon('upload')}Przywróć z kopii JSON<input type="file" accept=".json,application/json" data-role="import-json" class="sr-only"></label>
              <button type="button" class="btn btn-soft" data-role="export-csv">${icon('table')}Eksportuj wszystkie zadania (CSV)</button>
              <button type="button" class="btn btn-soft" data-role="export-widget">${icon('download')}Dane dla widżetu (JSON)</button>
            </div>
            <p class="muted small">Dane: ${state.tasks.length} zadań · ${state.projects.length} projektów · ${state.materials.length} materiałów · ${state.loans.length} pożyczonych rzeczy · ${state.lessons.length} lekcji w planie · rozmiar ok. ${Math.max(1, Math.round(size / 1024))} KB (localStorage, klucz <code>${esc(S.STORAGE_KEY)}</code>)</p>
          </section>

          <section class="card span-2" id="set-import">
            <h2 class="card-title">${icon('upload')}Import zadań z Plannera (Excel lub CSV)</h2>
            <p class="muted">Wybierz plik <code>.xlsx</code> (np. <em>Kopia_Moje_-_To_do_Simple_Calendar_planner…</em>). Motywakcja odczyta arkusz <strong>TO DO</strong>: datę, treść zadania, pole wykonania i pole „Usuń”. Przed importem zobaczysz podgląd i wybierzesz, co dodać. Plik jest czytany wyłącznie lokalnie.</p>
            <div class="btn-row">
              <label class="btn btn-primary file-btn">${icon('upload')}Wybierz plik .xlsx lub .csv<input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-role="import-planner" class="sr-only"></label>
            </div>
            <details class="algo-info"><summary>${icon('info')}Format CSV</summary>
              <p>Pierwszy wiersz może zawierać nagłówki: <code>Tytuł; Opis; Termin; Wykonane; Usunięte; Obszar; Kategoria; Priorytet; Tagi</code> (wystarczy tytuł lub opis). Bez nagłówków kolumny to: <code>data; opis; wykonane; usunięte</code>. Separator: średnik, przecinek lub tabulator. Daty: <code>DD.MM.RRRR</code>. Plik CSV z eksportu organizera również można zaimportować.</p>
            </details>
          </section>

          ${Org.MbgImport ? `<section class="card span-2" id="set-mbg">
            <h2 class="card-title">${icon('upload')}Import z „Motywacji bez granic”</h2>
            <p class="muted">Przenieś dane z aplikacji „Motywacja bez granic”: zadania z punktami XP, sesje skupienia, dziennik z nastrojem, nawyki i wodę, Start i Koniec dnia, przeglądy tygodnia, energię, pokusy, własne afirmacje, projekty, tablicę inspiracji, wyzwania, osiągnięcia i punkty. Dane są <strong>dopisywane</strong> do obecnych — nic nie zostanie nadpisane, a ponowny import tego samego pliku nie utworzy duplikatów.</p>
            <ol class="muted small">
              <li>W „Motywacji bez granic” otwórz <strong>Ustawienia</strong> → <strong>Eksport / Import danych</strong> → „Eksportuj wszystko (JSON)”. Pobierze się plik <code>mbg-backup-RRRR-MM-DD.json</code>.</li>
              <li>Tutaj wybierz ten plik. Przed importem zobaczysz, co zostanie dodane.</li>
            </ol>
            <div class="btn-row">
              <label class="btn btn-primary file-btn">${icon('upload')}Wybierz plik kopii MBG (.json)<input type="file" accept=".json,application/json" data-role="import-mbg" class="sr-only"></label>
            </div>
            <p class="muted small">Plik jest czytany wyłącznie w przeglądarce. Po imporcie dane zapiszą się na Twoim koncie jak każda inna zmiana.</p>
          </section>` : ''}

          <section class="card span-2" id="set-cats">
            <h2 class="card-title">${icon('layers')}Kategorie</h2>
            <div class="cat-cols">${['school', 'private'].map((a) => `<div>
              <h3 class="mini-title">${area(a)}</h3>
              <ul class="edit-list cat-list" data-area="${a}">${state.categories[a].map((c) => `<li data-id="${esc(c.id)}"><input class="input input-sm" value="${esc(c.name)}" data-cat-name aria-label="Nazwa kategorii" maxlength="100"><span class="muted small">${state.tasks.filter((t) => t.area === a && t.subcategory === c.name).length}</span><button type="button" class="icon-btn sm" data-cat-remove aria-label="Usuń kategorię ${esc(c.name)}">${icon('trash')}</button></li>`).join('')}</ul>
              <form class="inline-row" data-cat-add="${a}"><input class="input input-sm" name="name" placeholder="Nowa kategoria" aria-label="Nowa kategoria: ${S.AREAS[a]}" maxlength="100"><button class="btn btn-soft sm" type="submit">${icon('plus')}Dodaj</button></form></div>`).join('')}</div>
          </section>

          <section class="card" id="set-tags">
            <h2 class="card-title">${icon('tag')}Tagi</h2>
            <div class="tag-cloud">${state.tags.length ? state.tags.slice().sort((x, y) => x.localeCompare(y, 'pl')).map((t) => `<span class="tag-chip">#${esc(t)}<button type="button" data-tag-remove="${esc(t)}" aria-label="Usuń tag ${esc(t)}">${icon('x')}</button></span>`).join('') : '<p class="muted small">Brak tagów.</p>'}</div>
            <form class="inline-row mt-s" data-role="tag-add"><input class="input input-sm" name="name" placeholder="Nowy tag" aria-label="Nowy tag" maxlength="60"><button class="btn btn-soft sm" type="submit">${icon('plus')}Dodaj</button></form>

            <h3 class="mini-title">Moje widoki</h3>
            ${state.savedViews.length ? `<ul class="simple-list">${state.savedViews.map((v) => `<li><a href="#/view/${esc(v.id)}">${esc(v.name)}</a><button type="button" class="icon-btn sm" data-view-remove="${esc(v.id)}" aria-label="Usuń widok ${esc(v.name)}">${icon('trash')}</button></li>`).join('')}</ul>` : '<p class="muted small">Zapisz zestaw filtrów w dowolnej liście zadań („Filtry” → „Zapisz jako Mój widok”).</p>'}
          </section>

          <section class="card" id="set-trash">
            <h2 class="card-title">${icon('trash')}Kosz i dane przykładowe</h2>
            <label class="field"><span class="field-label">Automatycznie usuwaj z kosza po (dniach)</span><input class="input" type="number" min="1" max="365" data-role="retention" value="${s.trashRetentionDays}"></label>
            <p class="muted small">W koszu: ${state.trash.length} · <a href="#/archive?tab=trash">Otwórz kosz</a></p>
            ${S.hasDemo() ? `<button type="button" class="btn btn-soft" data-action="remove-demo">${icon('trash')}Usuń przykładowe dane</button>` : '<p class="muted small">Brak danych demonstracyjnych.</p>'}
          </section>

          <section class="card" id="set-keys">
            <h2 class="card-title">${icon('keyboard')}Skróty klawiaturowe</h2>
            <ul class="kbd-list">${SHORTCUTS.map(([k, l]) => `<li><kbd>${esc(k)}</kbd><span>${esc(l)}</span></li>`).join('')}</ul>
            <p class="muted small">Skróty nie działają podczas pisania w polach tekstowych (poza Esc i Ctrl + S).</p>
          </section>

          <section class="card span-2 danger-zone">
            <details>
              <summary>${icon('alert')}Strefa zagrożenia</summary>
              <p class="muted">Usunięcie wszystkich danych wyczyści zadania, projekty, materiały, plan lekcji, notatki i kosz w tej przeglądarce. Przed usunięciem zostanie zaproponowane pobranie kopii.</p>
              <button type="button" class="btn btn-danger" data-role="wipe">${icon('trash')}Usuń wszystkie dane</button>
            </details>
          </section>
        </div>
      </section>`;
    bind(main.querySelector('.view-settings'));
  }
  function appCardBody() {
    const pwa = (Org.App && Org.App.pwa) || {};
    if (pwa.installed) return `<p>${icon('check')} Motywakcja działa jako zainstalowana aplikacja. Dane zapisują się na Twoim koncie Sowie Fiszki.</p>`;
    if (pwa.fileMode) {
      return `<p class="muted">Motywakcja jest otwarta z pliku na dysku — nie da się jej zainstalować jako aplikacji. Aby zainstalować ją na komputerze lub telefonie, otwórz wersję online (adres znajdziesz w pliku README).</p>
        <p class="muted small">Wersja online i plik z dysku mają osobne dane. Aby przenieść zadania, pobierz kopię JSON tutaj i przywróć ją w wersji online.</p>`;
    }
    return `<p class="muted">Zainstaluj Motywakcję, aby uruchamiać ją jak zwykłą aplikację — z własną ikoną i w osobnym oknie. Dane zapisują się na Twoim koncie Sowie Fiszki, więc są takie same na każdym urządzeniu.</p>
      ${pwa.deferredPrompt ? `<button type="button" class="btn btn-primary" data-action="install-app">${icon('download')}Zainstaluj aplikację</button>`
        : `<ul class="muted small install-help"><li><strong>Chrome / Edge (komputer, Android):</strong> ikona instalacji w pasku adresu albo menu ⋮ → „Zainstaluj aplikację” / „Dodaj do ekranu głównego”.</li><li><strong>iPhone / iPad (Safari):</strong> przycisk Udostępnij → „Do ekranu początkowego”.</li></ul>`}`;
  }
  function area(a) { return `${icon(a === 'school' ? 'school' : 'home')} ${S.AREAS[a]}`; }

  function bind(root) {
    root.querySelector('[data-form=profile]').addEventListener('change', (e) => {
      const f = e.currentTarget;
      const patch = {
        userName: f.userName.value.trim(), theme: f.querySelector('[name=theme]:checked').value, defaultTaskView: f.defaultTaskView.value,
        soonDays: U.clamp(parseInt(f.soonDays.value, 10) || 7, 2, 31), shortTaskMinutes: U.clamp(parseInt(f.shortTaskMinutes.value, 10) || 15, 5, 120)
      };
      S.updateSettings(patch);
      Org.App.applyTheme();
      UI.toast('Zapisano ustawienia', { timeout: 1500 });
    });
    root.querySelector('[data-role=browser-notify]').addEventListener('change', async (e) => {
      if (e.target.checked && 'Notification' in global) {
        let perm = Notification.permission;
        try { if (perm === 'default') perm = await Notification.requestPermission(); } catch (err) { perm = 'denied'; }
        if (perm !== 'granted') { e.target.checked = false; UI.toast('Przeglądarka nie zezwoliła na powiadomienia', { type: 'warn' }); return; }
      }
      S.updateSettings({ browserNotifications: e.target.checked });
      UI.toast(e.target.checked ? 'Włączono powiadomienia systemowe' : 'Wyłączono powiadomienia systemowe');
    });
    root.querySelector('[data-role=retention]').addEventListener('change', (e) => {
      const v = U.clamp(parseInt(e.target.value, 10) || 30, 1, 365);
      S.updateSettings({ trashRetentionDays: v });
      const purged = S.purgeTrash();
      if (purged) S.commit('trash');
      UI.toast(`Kosz: automatyczne usuwanie po ${v} dniach${purged ? ` (usunięto ${purged} starszych)` : ''}`);
    });
    root.addEventListener('change', async (e) => {
      const t = e.target;
      if (t.dataset.setting) {
        S.updateSettings({ [t.dataset.setting]: t.checked });
        if (t.checked && ['activityReminder', 'waterReminders'].includes(t.dataset.setting) && !S.get().settings.browserNotifications) UI.toast('Włącz też powiadomienia systemowe w sekcji „Przypomnienia”', { type: 'info' });
        else UI.toast('Zapisano', { timeout: 1200 });
      }
      if (t.dataset.card) {
        S.updateSettings({ dashboardCards: Object.assign({}, S.get().settings.dashboardCards, { [t.dataset.card]: t.checked }) });
        UI.toast('Zapisano układ pulpitu', { timeout: 1200 });
      }
      if (t.dataset.role === 'daily-goal') { S.updateSettings({ dailyGoal: U.clamp(parseInt(t.value, 10) || 3, 1, 20) }); UI.toast('Zapisano cel dzienny', { timeout: 1200 }); }
      if (t.dataset.caption) Org.Rituals.setVisionCaption(t.dataset.caption, t.value);
      if (t.dataset.role === 'vision-upload') {
        const files = Array.from(t.files || []);
        t.value = '';
        let added = 0;
        for (const f of files) {
          try { await Org.Rituals.addVision(f); added++; } catch (err) { UI.toast(err.message, { type: 'warn' }); break; }
        }
        if (added) UI.toast(`Dodano ${added} ${U.plural(added, 'zdjęcie', 'zdjęcia', 'zdjęć')} do tablicy inspiracji`);
      }
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.role === 'save-affirmations') {
        try { const n = Org.Rituals.setAffirmations(root.querySelector('[data-role=affirmations]').value); UI.toast(`Zapisano afirmacje (${n})`); } catch (err) { UI.toast(err.message, { type: 'warn' }); }
      }
      if (b.dataset.role === 'reset-affirmations') { Org.Rituals.setAffirmations(Org.Rituals.DEFAULT_AFFIRMATIONS.join('\n')); UI.toast('Przywrócono domyślne afirmacje'); }
      if (b.dataset.visionRemove) {
        const ok = await UI.confirm({ title: 'Usunąć zdjęcie?', message: 'Zdjęcie zostanie trwale usunięte z tablicy inspiracji.', confirmLabel: 'Usuń', danger: true });
        if (ok) { Org.Rituals.removeVision(b.dataset.visionRemove); UI.toast('Usunięto zdjęcie'); }
      }
      if (b.dataset.role === 'export-widget') {
        const st = Org.Progress.streak();
        const info = Org.Progress.levelInfo();
        const data = { app: 'Motywakcja', streak: st.current, bestStreak: st.best, level: info.level, xp: info.xp, xpToday: Org.Progress.xpOn(U.today()), tasksDoneToday: Org.Rituals.tasksDoneOn(U.today()), lastActive: [...Org.Progress.activityDays()].sort().pop() || '', updatedAt: new Date().toISOString() };
        U.downloadFile('motywakcja-widget.json', JSON.stringify(data, null, 2), 'application/json');
        UI.toast('Pobrano dane dla widżetu (np. do aplikacji KWGT lub Scriptable)');
      }
      if (b.dataset.role === 'export-json') exportBackup();
      if (b.dataset.role === 'export-csv') {
        const tasks = S.get().tasks;
        if (!tasks.length) { UI.toast('Brak zadań do eksportu', { type: 'warn' }); return; }
        U.downloadFile(`motywakcja-zadania-${U.today()}.csv`, Org.Import.tasksToCSV(tasks, S.get()), 'text/csv;charset=utf-8');
        UI.toast(`Wyeksportowano ${tasks.length} zadań do CSV`);
      }
      if (b.dataset.tagRemove) {
        const ok = await UI.confirm({ title: `Usunąć tag #${b.dataset.tagRemove}?`, message: 'Tag zostanie usunięty ze wszystkich zadań i materiałów.', confirmLabel: 'Usuń tag', danger: true });
        if (ok) { S.removeTag(b.dataset.tagRemove); UI.toast('Usunięto tag'); }
      }
      if (b.dataset.viewRemove) { S.removeView(b.dataset.viewRemove); UI.toast('Usunięto widok'); }
      if (b.dataset.catRemove !== undefined) {
        const li = b.closest('li');
        const a = b.closest('[data-area]').dataset.area;
        const cat = S.get().categories[a].find((c) => c.id === li.dataset.id);
        const used = S.get().tasks.filter((t) => t.area === a && t.subcategory === cat.name).length;
        const ok = await UI.confirm({ title: `Usunąć kategorię „${cat.name}”?`, message: used ? `Kategoria jest używana w ${used} zadaniach — zadania pozostaną, ale zachowają starą nazwę kategorii.` : 'Kategoria zniknie z list wyboru.', confirmLabel: 'Usuń', danger: true });
        if (ok) { S.removeCategory(a, cat.id); UI.toast('Usunięto kategorię'); }
      }
      if (b.dataset.role === 'wipe') wipeFlow();
    });
    root.addEventListener('change', (e) => {
      if (e.target.dataset.catName !== undefined) {
        const li = e.target.closest('li');
        const a = e.target.closest('[data-area]').dataset.area;
        const v = e.target.value.trim();
        if (!v) { UI.toast('Nazwa kategorii nie może być pusta', { type: 'warn' }); return; }
        S.renameCategory(a, li.dataset.id, v);
        UI.toast('Zmieniono nazwę kategorii (także w zadaniach)');
      }
      if (e.target.dataset.role === 'import-json') { handleBackupFile(e.target.files[0]); e.target.value = ''; }
      if (e.target.dataset.role === 'import-planner') { handlePlannerFile(e.target.files[0]); e.target.value = ''; }
      if (e.target.dataset.role === 'import-mbg') { handleMbgFile(e.target.files[0]); e.target.value = ''; }
    });
    root.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        if (f.dataset.catAdd) { S.addCategory(f.dataset.catAdd, f.name.value); UI.toast('Dodano kategorię'); }
        if (f.dataset.role === 'tag-add') { S.addTag(f.name.value); UI.toast('Dodano tag'); }
      } catch (err) { UI.toast(err.message, { type: 'error' }); }
    });
  }

  /* ---------- Kopie zapasowe ---------- */
  function exportBackup() {
    U.downloadFile(`motywakcja-kopia-${U.today()}.json`, S.exportJSON(), 'application/json');
    UI.toast('Pobrano kopię zapasową');
  }
  function readFileText(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Nie udało się odczytać pliku.'));
      r.readAsText(file, 'utf-8');
    });
  }
  async function handleBackupFile(file) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { UI.toast('Plik jest zbyt duży (limit 50 MB)', { type: 'error' }); return; }
    let incoming;
    try {
      incoming = S.parseBackup(await readFileText(file));
    } catch (err) {
      UI.openModal({ title: 'Nie można wczytać kopii', size: 'sm', body: `<div class="notice notice-warn">${icon('alert')}<div><strong>${esc(err.message)}</strong><br>Twoje obecne dane nie zostały zmienione.</div></div>` });
      return;
    }
    const cur = S.get();
    const m = UI.openModal({
      title: 'Przywracanie kopii zapasowej', size: 'md',
      body: `<p>Plik <strong>${esc(file.name)}</strong> zawiera:</p>
        <table class="mini-table"><thead><tr><th scope="col"></th><th scope="col">W pliku</th><th scope="col">Obecnie</th></tr></thead><tbody>
        ${[['Zadania', 'tasks'], ['Projekty', 'projects'], ['Materiały', 'materials'], ['Rzeczy pożyczone', 'loans'], ['Lekcje w planie', 'lessons'], ['Kosz', 'trash']].map(([l, k]) => `<tr><td>${l}</td><td>${incoming[k].length}</td><td>${cur[k].length}</td></tr>`).join('')}
        </tbody></table>
        <div class="notice">${icon('info')}<div><strong>Zastąp</strong> — obecne dane zostaną nadpisane danymi z pliku.<br><strong>Scal</strong> — dodane zostaną tylko elementy, których jeszcze nie ma.</div></div>
        <label class="check-inline mt-s"><input type="checkbox" data-role="pre-backup" checked> Najpierw pobierz kopię obecnych danych</label>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-soft" data-role="merge">${icon('layers')}Scal</button><button type="button" class="btn btn-danger" data-role="replace">${icon('restore')}Zastąp dane</button>`
    });
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-role=merge]').addEventListener('click', () => {
      if (m.el.querySelector('[data-role=pre-backup]').checked) exportBackup();
      const r = S.mergeState(incoming);
      m.close();
      UI.toast(`Scalono: +${r.tasks} zadań, +${r.projects} projektów, +${r.materials} materiałów, +${r.loans} rzeczy, +${r.lessons} lekcji`);
    });
    m.el.querySelector('[data-role=replace]').addEventListener('click', async () => {
      const ok = await UI.confirm({ title: 'Nadpisać obecne dane?', message: 'Wszystkie obecne dane zostaną zastąpione zawartością kopii. Tej operacji nie można cofnąć (chyba że masz pobraną kopię).', confirmLabel: 'Tak, zastąp dane', danger: true });
      if (!ok) return;
      if (m.el.querySelector('[data-role=pre-backup]').checked) exportBackup();
      S.replaceState(incoming);
      Org.App.applyTheme();
      m.close();
      UI.toast('Przywrócono dane z kopii zapasowej');
    });
  }

  /* ---------- Import z Plannera ---------- */
  async function handlePlannerFile(file) {
    if (!file) return;
    let parsed;
    try {
      if (/\.xlsx$/i.test(file.name)) parsed = await Org.Import.parseXlsxFile(file);
      else if (/\.(csv|txt)$/i.test(file.name)) parsed = { sheet: 'CSV', sheets: [], candidates: Org.Import.candidatesFromCSV(await readFileText(file)) };
      else throw new Error('Nieobsługiwany typ pliku. Wybierz plik .xlsx lub .csv.');
    } catch (err) {
      UI.openModal({ title: 'Nie udało się odczytać pliku', size: 'sm', body: `<div class="notice notice-warn">${icon('alert')}<div><strong>${esc(err.message)}</strong><br>Jeśli to plik z Google Sheets, pobierz go jako „Microsoft Excel (.xlsx)” lub „CSV”.</div></div>` });
      return;
    }
    openImportPreview(file.name, parsed);
  }
  function openImportPreview(fileName, parsed) {
    const cands = Org.Import.markDuplicates(parsed.candidates, S.get());
    cands.forEach((c) => { c.selected = !c.deleted && !c.duplicate; c.area = c.area || ''; });
    if (!cands.length) { UI.toast('W pliku nie znaleziono zadań z treścią', { type: 'warn' }); return; }
    const m = UI.openModal({
      title: 'Podgląd importu', kicker: `${esc(fileName)}${parsed.sheet ? ' · arkusz „' + esc(parsed.sheet.trim()) + '”' : ''}`, size: 'xl', persistent: true,
      body: `
        <div class="import-opts">
          <label class="field"><span class="field-label">Domyślna kategoria główna</span><select class="input input-sm" data-imp="area">${UI.options([{ id: 'school', label: 'Szkoła' }, { id: 'private', label: 'Prywatne' }], 'school')}</select></label>
          <label class="field"><span class="field-label">Podkategoria</span><select class="input input-sm" data-imp="subcategory">${UI.options(S.subcategories('school'), '', '— brak —')}</select></label>
          <label class="field"><span class="field-label">Projekt</span><select class="input input-sm" data-imp="projectId">${UI.projectOptions('')}</select></label>
          <label class="field"><span class="field-label">Dodaj tag</span><input class="input input-sm" data-imp="tag" value="import-planner" maxlength="60"></label>
        </div>
        <div class="import-bar">
          <span data-role="imp-summary"></span>
          <span class="btn-row">
            <button type="button" class="btn btn-ghost sm" data-sel="all">Zaznacz wszystkie</button>
            <button type="button" class="btn btn-ghost sm" data-sel="none">Odznacz wszystkie</button>
            <button type="button" class="btn btn-ghost sm" data-sel="smart">Bez usuniętych i duplikatów</button>
          </span>
        </div>
        <div class="table-wrap import-table-wrap"><table class="task-table import-table">
          <thead><tr><th scope="col"><span class="sr-only">Importuj</span></th><th scope="col">Wiersz</th><th scope="col">Termin</th><th scope="col">Treść</th><th scope="col">Stan w Excelu</th><th scope="col">Kategoria</th></tr></thead>
          <tbody>${cands.map((c, i) => `
            <tr class="${c.deleted ? 'is-deleted' : ''} ${c.duplicate ? 'is-dup' : ''}">
              <td><label class="check sm"><input type="checkbox" data-imp-row="${i}" ${c.selected ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Importuj wiersz ${c.row}</span></label></td>
              <td class="muted">${c.row}</td>
              <td class="nowrap">${c.date ? `${U.fmtDate(c.date)}<br><small class="muted">${esc(U.dayName(c.date))}</small>` : '<span class="muted">bez terminu</span>'}</td>
              <td class="imp-text"><strong>${esc(c.title)}</strong>${c.description ? `<details><summary>Pełna treść (${c.text.length} znaków)</summary><div class="rich-text">${U.linkify(c.text)}</div></details>` : ''}${c.links.length ? `<div class="muted small">${icon('link')} ${c.links.length} ${U.plural(c.links.length, 'link', 'linki', 'linków')}</div>` : ''}</td>
              <td>${c.done ? `<span class="badge ok">${icon('check')}Wykonane</span>` : ''}${c.deleted ? `<span class="badge warn">${icon('trash')}Oznaczone „Usuń”</span>` : ''}${c.duplicate ? `<span class="badge dup">${icon('copy')}Duplikat</span>` : ''}${!c.done && !c.deleted && !c.duplicate ? '<span class="muted small">do zrobienia</span>' : ''}</td>
              <td><select class="input input-sm" data-imp-area="${i}" aria-label="Kategoria dla wiersza ${c.row}"><option value="">domyślna</option><option value="school" ${c.area === 'school' ? 'selected' : ''}>Szkoła</option><option value="private" ${c.area === 'private' ? 'selected' : ''}>Prywatne</option></select></td>
            </tr>`).join('')}</tbody></table></div>
        <label class="check-inline"><input type="checkbox" data-imp="allowDuplicates"> Importuj również duplikaty</label>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-role="do-import">${icon('upload')}Importuj zaznaczone</button>`
    });
    const el = m.el;
    const summary = () => {
      const sel = cands.filter((c) => c.selected).length;
      el.querySelector('[data-role=imp-summary]').innerHTML = `Znaleziono <strong>${cands.length}</strong> · zaznaczono <strong>${sel}</strong> · duplikaty: <strong>${cands.filter((c) => c.duplicate).length}</strong> · oznaczone „Usuń”: <strong>${cands.filter((c) => c.deleted).length}</strong> · wykonane: <strong>${cands.filter((c) => c.done).length}</strong>`;
    };
    summary();
    el.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.impRow !== undefined) { cands[+t.dataset.impRow].selected = t.checked; summary(); }
      if (t.dataset.impArea !== undefined) cands[+t.dataset.impArea].area = t.value;
      if (t.dataset.imp === 'area') el.querySelector('[data-imp=subcategory]').innerHTML = UI.options(S.subcategories(t.value), '', '— brak —');
    });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sel]');
      if (!b) return;
      cands.forEach((c) => { c.selected = b.dataset.sel === 'all' ? true : b.dataset.sel === 'none' ? false : !c.deleted && !c.duplicate; });
      el.querySelectorAll('[data-imp-row]').forEach((x) => { x.checked = cands[+x.dataset.impRow].selected; });
      summary();
    });
    el.querySelector('[data-close]').addEventListener('click', () => m.close());
    el.querySelector('[data-role=do-import]').addEventListener('click', () => {
      const opts = {
        area: el.querySelector('[data-imp=area]').value, subcategory: el.querySelector('[data-imp=subcategory]').value,
        projectId: el.querySelector('[data-imp=projectId]').value, tag: el.querySelector('[data-imp=tag]').value.trim().replace(/^#/, ''),
        allowDuplicates: el.querySelector('[data-imp=allowDuplicates]').checked, source: /csv/i.test(parsed.sheet) ? 'csv' : 'xlsx'
      };
      if (!cands.some((c) => c.selected)) { UI.toast('Zaznacz przynajmniej jedno zadanie', { type: 'warn' }); return; }
      const report = Org.Import.importCandidates(cands, opts);
      m.close();
      UI.openModal({
        title: 'Raport importu', size: 'sm',
        body: `<ul class="report">
          <li class="ok">${icon('check')}Dodano: <strong>${report.added}</strong></li>
          <li>${icon('x')}Pominięto (niezaznaczone): <strong>${report.skipped}</strong></li>
          <li>${icon('copy')}Wykryte duplikaty (nie dodano): <strong>${report.duplicates}</strong></li>
          <li class="${report.errors.length ? 'err' : ''}">${icon('alert')}Błędy: <strong>${report.errors.length}</strong></li>
        </ul>${report.errors.length ? `<ul class="muted small">${report.errors.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`,
        footer: `<a class="btn btn-primary" href="#/tasks${opts.tag ? '?tag=' + encodeURIComponent(opts.tag) : ''}" data-close-report>Pokaż zaimportowane</a>`,
        onMount: (mel, h) => mel.querySelector('[data-close-report]').addEventListener('click', () => h.close())
      });
    });
  }

  /* ---------- Import z „Motywacji bez granic” ---------- */
  function mbgRows(c, r) {
    return [
      ['Zadania', c.tasks, r.tasks, c.tasksDone ? `w pliku ${c.tasksDone} wykonanych` : ''],
      ['Sesje skupienia', c.sessions, r.sessions, c.focusMinutes ? `łącznie ${Org.Focus.fmtMinutes(c.focusMinutes)}` : ''],
      ['Wpisy w dzienniku', c.journal, r.journal, ''],
      ['Nawyki', c.habits, r.habitsNew + r.habitsMerged, r.habitsMerged ? `${r.habitsMerged} ${U.plural(r.habitsMerged, 'scalony', 'scalone', 'scalonych')} z istniejącymi` : ''],
      ['Dni z wodą', c.hydrationDays, r.hydrationDays, ''],
      ['Projekty', c.projects, r.projects, ''],
      ['Najważniejsze zadanie dnia', c.mit, r.mit, ''],
      ['Start dnia (nastrój)', c.morning, r.morning, ''],
      ['Koniec dnia', c.evening, r.evening, ''],
      ['Przeglądy tygodnia', c.weekly, r.weekly, ''],
      ['Dni z pomiarem energii', c.energy, r.energy, ''],
      ['Pokusy', c.temptations, r.temptations, ''],
      ['Własne afirmacje', c.affirmations, r.affirmations, ''],
      ['Tablica inspiracji', c.vision, r.vision, r.visionSkipped ? `${r.visionSkipped} poza limitem ${Org.Rituals.VISION_LIMIT} zdjęć` : ''],
      ['Wyzwania', c.challenges, r.challenges, ''],
      ['Osiągnięcia', c.achievements, r.achievements, ''],
      ['Dni uratowane żetonem', c.freezeUsed, r.freezeUsed, '']
    ].filter((x) => x[1] || x[2]);
  }
  async function handleMbgFile(file) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { UI.toast('Plik jest zbyt duży (limit 50 MB)', { type: 'error' }); return; }
    let parsed, rep;
    try {
      parsed = Org.MbgImport.parse(await readFileText(file));
      rep = Org.MbgImport.preview(parsed);
    } catch (err) {
      UI.openModal({ title: 'Nie można wczytać pliku', size: 'sm', body: `<div class="notice notice-warn">${icon('alert')}<div><strong>${esc(err.message)}</strong><br>Twoje obecne dane nie zostały zmienione.</div></div>` });
      return;
    }
    const P = Org.Progress;
    const rows = mbgRows(parsed.counts, rep);
    const nothing = !rows.some((x) => x[2]) && !rep.xp;
    const levelAfter = P.levelFromXP(P.totalXP() + rep.xp);
    const m = UI.openModal({
      title: 'Import z „Motywacji bez granic”', kicker: esc(file.name), size: 'md',
      body: `${rep.alreadyImported && !nothing ? `<div class="notice">${icon('info')}<div>Ten plik był już importowany. Zostaną dodane tylko brakujące elementy.</div></div>` : ''}
        ${nothing ? `<div class="notice notice-demo">${icon('check')}<div><strong>Wszystkie dane z tego pliku są już w Motywakcji.</strong></div></div>` : ''}
        <table class="mini-table"><thead><tr><th scope="col"></th><th scope="col">W pliku</th><th scope="col">Zostanie dodane</th></tr></thead><tbody>
        ${rows.map(([l, inFile, add, note]) => `<tr><td>${esc(l)}${note ? `<br><small class="muted">${esc(note)}</small>` : ''}</td><td>${inFile}</td><td><strong>${add ? '+' + add : '—'}</strong></td></tr>`).join('')}
        ${P.enabled() || rep.xp ? `<tr><td>Punkty XP${rep.xpRest ? `<br><small class="muted">w tym ${rep.xpRest.toLocaleString('pl-PL')} XP za nawyki, wodę i inne drobne czynności z MBG</small>` : ''}</td><td>${parsed.counts.xp.toLocaleString('pl-PL')}</td><td><strong>${rep.xp ? '+' + rep.xp.toLocaleString('pl-PL') : '—'}</strong>${rep.xp ? `<br><small class="muted">poziom po imporcie: ${levelAfter}</small>` : ''}${rep.xp > parsed.counts.xp ? `<br><small class="muted">więcej niż w pliku — Motywakcja liczy punkty za każde zadanie, sesję i wpis według swoich zasad</small>` : ''}</td></tr>` : ''}
        </tbody></table>
        ${rep.skipped.length ? `<details class="algo-info"><summary>${icon('info')}Pominięte (${rep.skipped.length})</summary><ul class="muted small">${rep.skipped.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
        <p class="muted small">Zadania trafią do obszaru „Prywatne” (chyba że projekt z MBG ma odpowiednik w Motywakcji) i zachowają swoje punkty XP. Trwające wyzwania są od razu sprawdzane według zasad Motywakcji (kolejne dni bez przerwy).</p>
        <label class="check-inline mt-s"><input type="checkbox" data-role="pre-backup" ${nothing ? '' : 'checked'}> Najpierw pobierz kopię obecnych danych</label>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-role="do-mbg" ${nothing ? 'disabled' : ''}>${icon('upload')}Importuj</button>`
    });
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-role=do-mbg]').addEventListener('click', () => {
      if (m.el.querySelector('[data-role=pre-backup]').checked) exportBackup();
      let r;
      try { r = Org.MbgImport.apply(parsed); } catch (err) { console.error(err); UI.toast('Import nie powiódł się: ' + err.message, { type: 'error', timeout: 9000 }); return; }
      m.close();
      UI.toast(Org.MbgImport.summary(r), { timeout: 10000, action: { label: 'Szczegóły', fn: () => mbgReport(parsed.counts, r) } });
    });
  }
  function mbgReport(c, r) {
    const rows = mbgRows(c, r).filter((x) => x[2]);
    UI.openModal({
      title: 'Raport importu z MBG', size: 'sm',
      body: `<ul class="report">${rows.length ? rows.map(([l, , add]) => `<li class="ok">${icon('check')}${esc(l)}: <strong>+${add}</strong></li>`).join('') : `<li>${icon('info')}Nic nowego do dodania</li>`}
        ${r.xp ? `<li class="ok">${icon('award')}Punkty XP: <strong>+${r.xp.toLocaleString('pl-PL')}</strong></li>` : ''}
        ${r.challengesDone || r.challengesFailed ? `<li>${icon('flag')}Wyzwania: ukończone ${r.challengesDone}, przerwane ${r.challengesFailed}</li>` : ''}
        ${r.duplicates ? `<li>${icon('copy')}Już były w Motywakcji (pominięte): <strong>${r.duplicates}</strong></li>` : ''}</ul>
        ${r.skipped.length ? `<ul class="muted small">${r.skipped.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`
    });
  }

  /* ---------- Usuń wszystkie dane (podwójne potwierdzenie) ---------- */
  function wipeFlow() {
    const m = UI.openModal({
      title: 'Usuń wszystkie dane', size: 'sm',
      body: `<div class="notice notice-warn">${icon('alert')}<div>To usunie <strong>wszystkie</strong> zadania, projekty, materiały, plan lekcji, notatki, rzeczy pożyczone i kosz z tej przeglądarki.</div></div>
        <button type="button" class="btn btn-soft mt-s" data-role="dl">${icon('download')}Pobierz kopię przed usunięciem</button>
        <label class="field mt-s"><span class="field-label">Aby kontynuować, wpisz <strong>USUŃ</strong></span><input class="input" data-role="confirm-text" autocomplete="off"></label>`,
      footer: '<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-danger" data-role="next" disabled>Dalej</button>'
    });
    const input = m.el.querySelector('[data-role=confirm-text]');
    const next = m.el.querySelector('[data-role=next]');
    input.addEventListener('input', () => { next.disabled = input.value.trim().toUpperCase() !== 'USUŃ'; });
    m.el.querySelector('[data-role=dl]').addEventListener('click', exportBackup);
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    next.addEventListener('click', async () => {
      const ok = await UI.confirm({ title: 'Ostatnie potwierdzenie', message: 'Czy na pewno trwale usunąć wszystkie dane Motywakcji (także z Twojego konta)? Tej operacji nie można cofnąć.', confirmLabel: 'Tak, usuń wszystko', danger: true });
      if (!ok) return;
      m.close();
      S.wipeAll();
      Org.App.applyTheme();
      location.hash = '#/dashboard';
      UI.toast('Usunięto wszystkie dane');
    });
  }

  Org.SettingsView = { render, SHORTCUTS, exportBackup };
})(typeof window !== 'undefined' ? window : globalThis);
