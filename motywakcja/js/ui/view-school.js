/* =========================================================================
   view-school.js — moduł „Szkoła”: pulpit szkolny, plan tygodniowy,
   wpisy lekcji (temat, materiały, zadanie domowe, statusy), klasy,
   miejsca pracy oraz zadania szkolne.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, F = Org.Filters, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const TABS = [
    { id: 'overview', label: 'Pulpit szkolny', icon: 'dashboard' },
    { id: 'plan', label: 'Plan tygodniowy', icon: 'week' },
    { id: 'tasks', label: 'Zadania szkolne', icon: 'list' },
    { id: 'classes', label: 'Klasy i miejsca pracy', icon: 'users' }
  ];
  let planWeek = null;

  function lessonLabel(l) {
    const cls = S.className(l.classId);
    return `${cls ? 'Klasa ' + cls : l.subject}`;
  }
  function tabsHtml(active, base) {
    return `<nav class="tabs" aria-label="Sekcje">${TABS.map((t) => `<a class="tab ${t.id === active ? 'is-active' : ''}" href="${base}?tab=${t.id}" ${t.id === active ? 'aria-current="page"' : ''}>${icon(t.icon)}${t.label}</a>`).join('')}</nav>`;
  }

  function render(main, params, query) {
    const tab = TABS.some((t) => t.id === (query && query.tab)) ? query.tab : 'overview';
    if (tab === 'tasks') {
      main.innerHTML = `<div data-role="tabs-top">${tabsHtml(tab, '#/school')}</div><div data-role="tasks"></div>`;
      main.querySelector('[data-role=tabs-top]').classList.add('tabs-top');
      const ctl = Org.TaskList.mount(main.querySelector('[data-role=tasks]'), {
        key: 'school', title: 'Zadania szkolne', kicker: `${icon('school')} Szkoła`, fixedFilters: { area: 'school' },
        initialFilters: query.classId ? { classId: query.classId } : undefined, resetFilters: !!query.classId,
        addDefaults: { area: 'school' }, emptyTitle: 'Brak zadań szkolnych', emptyText: 'Dodaj pierwsze zadanie związane ze szkołą.', emptyIcon: 'school'
      });
      return ctl;
    }
    main.innerHTML = `
      <section class="view view-school">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('school')} Szkoła</div><h1 class="view-title">${esc(TABS.find((t) => t.id === tab).label)}</h1>
          <p class="view-sub">${esc(S.get().settings.subject || 'Język angielski')} · ${S.get().workplaces.map((w) => esc(w.name)).join(' · ')}</p></div>
          <div class="head-actions">
            ${tab === 'plan' ? `<button type="button" class="btn btn-soft" data-role="add-lesson">${icon('plus')}Dodaj lekcję do planu</button>` : ''}
            <button type="button" class="btn btn-primary" data-action="new-task" data-area="school">${icon('plus')}Zadanie szkolne</button>
          </div>
        </header>
        ${tabsHtml(tab, '#/school')}
        <div data-role="body"></div>
      </section>`;
    const body = main.querySelector('[data-role=body]');
    if (tab === 'overview') renderOverview(body);
    if (tab === 'plan') renderPlan(body);
    if (tab === 'classes') renderClasses(body);
    main.querySelector('.view-school').addEventListener('click', onClick);
    return null;
  }

  function onClick(e) {
    const b = e.target.closest('button, [data-lesson]');
    if (!b) return;
    if (b.dataset.role === 'add-lesson') openLessonEditor(null, b.dataset.day ? +b.dataset.day : undefined);
    else if (b.dataset.editLesson) openLessonEditor(b.dataset.editLesson);
    else if (b.dataset.deleteLesson) deleteLesson(b.dataset.deleteLesson);
    else if (b.dataset.lesson) openLessonEntry(b.dataset.lesson, b.dataset.lessonDate);
    else if (b.dataset.week) { planWeek = b.dataset.week === 'today' ? U.startOfWeek(U.today()) : U.addDays(planWeek, b.dataset.week === 'next' ? 7 : -7); Org.App.refresh(); }
  }

  /* ---------- Pulpit szkolny ---------- */
  function listCard(title, ic, items, emptyText, href, extra) {
    return `<section class="card">
      <h2 class="card-title">${icon(ic)}${esc(title)} <span class="count-pill">${items.length}</span>${href ? `<a class="card-link" href="${href}">Wszystkie ${icon('chevronRight')}</a>` : ''}</h2>
      ${items.length ? `<div class="task-list compact">${items.slice(0, 6).map((t) => UI.taskRow(t)).join('')}</div>${items.length > 6 ? `<p class="muted small">+${items.length - 6} więcej</p>` : ''}` : `<p class="muted">${esc(emptyText)}</p>`}
      ${extra || ''}
    </section>`;
  }
  function renderOverview(body) {
    const state = S.get();
    const today = U.today();
    const open = F.sort(state.tasks.filter((t) => t.area === 'school' && !t.archived && F.isOpen(t)), 'due');
    const sub = (names) => open.filter((t) => names.includes(t.subcategory));
    const lessonsToday = S.lessonsOn(today);
    const toPrepare = [];
    for (let i = 0; i < 7; i++) {
      const d = U.addDays(today, i);
      S.lessonsOn(d).forEach((l) => { if (!S.lessonEntry(l.id, d).prepared) toPrepare.push({ l, d }); });
    }
    const byClass = {};
    open.filter((t) => t.classId || ['Uczniowie', 'Wychowawstwo', 'Rodzice'].includes(t.subcategory)).forEach((t) => {
      const key = t.classId ? 'Klasa ' + (S.className(t.classId) || '?') : t.subcategory;
      (byClass[key] = byClass[key] || []).push(t);
    });
    const events = F.sort(sub(['Konkursy', 'Wydarzenia szkolne', 'Rada pedagogiczna']), 'due');

    body.innerHTML = `
      <div class="dash-grid school-grid">
        <section class="card span-2">
          <h2 class="card-title">${icon('sun')}Dzisiejsze lekcje <span class="count-pill">${lessonsToday.length}</span><a class="card-link" href="#/school?tab=plan">Plan tygodnia ${icon('chevronRight')}</a></h2>
          ${lessonsToday.length ? `<div class="lesson-list">${lessonsToday.map((l) => lessonTodayRow(l, today)).join('')}</div>`
      : `<p class="muted">${state.lessons.length ? 'Dziś nie masz lekcji w planie.' : 'Plan tygodniowy jest pusty.'}</p>${state.lessons.length ? '' : `<a class="btn btn-soft sm" href="#/school?tab=plan">${icon('plus')}Uzupełnij plan lekcji</a>`}`}
        </section>
        <section class="card">
          <h2 class="card-title">${icon('alert')}Lekcje do przygotowania <span class="count-pill">${toPrepare.length}</span></h2>
          ${toPrepare.length ? `<ul class="simple-list">${toPrepare.slice(0, 8).map(({ l, d }) => `<li><button type="button" class="linklike" data-lesson="${esc(l.id)}" data-lesson-date="${d}">${esc(lessonLabel(l))} · ${esc(l.start)}</button><span class="muted small">${d === today ? 'dziś' : esc(U.DAY_SHORT[U.weekday(d) - 1] + ' ' + U.fmtDateShort(d))}</span></li>`).join('')}</ul>` : '<p class="muted">Wszystkie lekcje z najbliższych 7 dni są przygotowane.</p>'}
        </section>
        ${listCard('Sprawdziany do ułożenia', 'file', sub(['Sprawdziany i kartkówki']), 'Brak sprawdzianów i kartkówek do przygotowania.', null, `<button type="button" class="btn btn-ghost sm" data-action="new-task" data-area="school" data-subcategory="Sprawdziany i kartkówki">${icon('plus')}Dodaj sprawdzian</button>`)}
        ${listCard('Prace do sprawdzenia', 'check', sub(['Ocenianie']), 'Brak prac do sprawdzenia.', null, `<button type="button" class="btn btn-ghost sm" data-action="new-task" data-area="school" data-subcategory="Ocenianie">${icon('plus')}Dodaj pracę</button>`)}
        ${listCard('Dokumenty z terminem', 'note', sub(['Dokumentacja']).filter((t) => t.dueDate), 'Brak dokumentów z terminem.', null, `<button type="button" class="btn btn-ghost sm" data-action="new-task" data-area="school" data-subcategory="Dokumentacja">${icon('plus')}Dodaj dokument</button>`)}
        ${listCard('Konkursy i wydarzenia', 'trophy', events, 'Brak nadchodzących konkursów i wydarzeń.', null, `<button type="button" class="btn btn-ghost sm" data-action="new-task" data-area="school" data-subcategory="Wydarzenia szkolne">${icon('plus')}Dodaj wydarzenie</button>`)}
        <section class="card span-2">
          <h2 class="card-title">${icon('users')}Zadania dotyczące klas i uczniów</h2>
          ${Object.keys(byClass).length ? Object.keys(byClass).sort((a, b) => a.localeCompare(b, 'pl')).map((k) => `<h3 class="mini-title">${esc(k)} <span class="count-pill">${byClass[k].length}</span></h3><div class="task-list compact">${byClass[k].map((t) => UI.taskRow(t)).join('')}</div>`).join('')
      : '<p class="muted">Brak zadań przypisanych do klas. Przypisz klasę w pełnym formularzu zadania lub użyj „Zadanie dla klasy”.</p>'}
          <div class="class-quick">${state.classes.map((c) => `<button type="button" class="chip" data-action="new-task" data-class="${esc(c.id)}">${icon('plus')}Klasa ${esc(c.name)}</button>`).join('')}</div>
        </section>
      </div>
      <p class="muted small privacy-note">${icon('info')} Nie zapisuj tutaj wrażliwych danych uczniów (np. informacji o zdrowiu). Dane pozostają wyłącznie w tej przeglądarce.</p>`;
  }
  function lessonTodayRow(l, d) {
    const e = S.lessonEntry(l.id, d);
    const toggle = (field, label) => `<label class="mini-toggle ${e[field] ? 'is-on' : ''}"><input type="checkbox" data-entry-toggle="${field}" data-lesson-id="${esc(l.id)}" data-date="${d}" ${e[field] ? 'checked' : ''}>${icon(e[field] ? 'check' : 'circle')}${label}</label>`;
    return `<article class="lesson-row">
      <div class="lesson-time"><strong>${esc(l.start)}</strong><span>${esc(l.end)}</span></div>
      <div class="lesson-main">
        <button type="button" class="linklike lesson-title" data-lesson="${esc(l.id)}" data-lesson-date="${d}">${esc(lessonLabel(l))} — ${esc(l.subject)}</button>
        <div class="task-meta">${l.workplaceId ? `<span class="meta-item">${icon('school')}${esc(S.workplaceName(l.workplaceId))}</span>` : ''}${l.room ? `<span class="meta-item">${icon('pin')}sala ${esc(l.room)}</span>` : ''}${e.topic ? `<span class="meta-item">${icon('book')}${esc(e.topic)}</span>` : '<span class="meta-item muted">Brak tematu</span>'}</div>
        <div class="lesson-toggles">${toggle('prepared', 'Przygotowana')}${toggle('topicLogged', 'Temat w dzienniku')}${toggle('homeworkChecked', 'Praca domowa sprawdzona')}</div>
      </div>
      <button type="button" class="btn btn-ghost sm" data-action="new-task" data-class="${esc(l.classId)}" data-date="${d}" data-subcategory="Lekcje">${icon('plus')}Zadanie</button>
    </article>`;
  }
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.entryToggle) return;
    S.saveLessonEntry(el.dataset.lessonId, el.dataset.date, { [el.dataset.entryToggle]: el.checked });
    UI.toast(el.checked ? 'Oznaczono' : 'Cofnięto oznaczenie', { type: 'info', timeout: 1800 });
  });

  /* ---------- Plan tygodniowy ---------- */
  function renderPlan(body) {
    const state = S.get();
    if (!planWeek) planWeek = U.startOfWeek(U.today());
    const days = [1, 2, 3, 4, 5].concat(state.lessons.some((l) => l.day >= 6) ? [6, 7] : []);
    body.innerHTML = `
      <div class="toolbar">
        <div class="cal-nav">
          <button type="button" class="icon-btn" data-week="prev" aria-label="Poprzedni tydzień">${icon('chevronLeft')}</button>
          <button type="button" class="btn btn-soft sm" data-week="today">Bieżący tydzień</button>
          <button type="button" class="icon-btn" data-week="next" aria-label="Następny tydzień">${icon('chevronRight')}</button>
          <strong>${U.fmtDateShort(planWeek)} – ${U.fmtDate(U.addDays(planWeek, 6))}</strong>
        </div>
        <span class="muted small">Plan powtarza się co tydzień. Temat, materiały i statusy zapisywane są osobno dla każdej daty.</span>
      </div>
      ${state.lessons.length ? '' : `<div class="notice">${icon('info')}<div>Plan jest pusty. Dodaj lekcje — pojawią się na pulpicie szkolnym, w kalendarzu tygodnia i na osi czasu dnia.</div></div>`}
      <div class="plan-grid" style="--days:${days.length}">
        ${days.map((wd) => {
      const d = U.addDays(planWeek, wd - 1);
      const lessons = state.lessons.filter((l) => l.day === wd).sort((a, b) => a.start.localeCompare(b.start));
      return `<section class="plan-day ${d === U.today() ? 'is-today' : ''}">
            <h2 class="plan-day-head"><span>${esc(U.cap(U.DAY_NAMES[wd - 1]))}</span><small>${U.fmtDateShort(d)}</small></h2>
            ${lessons.map((l) => {
        const e = S.lessonEntry(l.id, d);
        const wp = state.workplaces.find((w) => w.id === l.workplaceId);
        return `<article class="plan-lesson" style="--wc:${esc(wp ? wp.color : '#7c6bb0')}">
                <button type="button" class="plan-lesson-main" data-lesson="${esc(l.id)}" data-lesson-date="${d}">
                  <span class="pl-time">${esc(l.start)}–${esc(l.end)}</span>
                  <span class="pl-title">${esc(lessonLabel(l))}</span>
                  <span class="pl-sub">${esc(l.subject)}${wp ? ' · ' + esc(wp.name) : ''}${l.room ? ' · s. ' + esc(l.room) : ''}</span>
                  ${e.topic ? `<span class="pl-topic">${esc(e.topic)}</span>` : ''}
                  <span class="pl-status">
                    <span class="st ${e.prepared ? 'on' : ''}" title="Przygotowana">${icon(e.prepared ? 'check' : 'circle')}<span class="sr-only">Przygotowana: ${e.prepared ? 'tak' : 'nie'}</span>P</span>
                    <span class="st ${e.topicLogged ? 'on' : ''}" title="Temat w dzienniku">${icon(e.topicLogged ? 'check' : 'circle')}<span class="sr-only">Temat w dzienniku: ${e.topicLogged ? 'tak' : 'nie'}</span>D</span>
                    <span class="st ${e.homeworkChecked ? 'on' : ''}" title="Praca domowa sprawdzona">${icon(e.homeworkChecked ? 'check' : 'circle')}<span class="sr-only">Praca domowa sprawdzona: ${e.homeworkChecked ? 'tak' : 'nie'}</span>ZD</span>
                  </span>
                </button>
                <div class="pl-actions">
                  <button type="button" class="icon-btn xs" data-edit-lesson="${esc(l.id)}" aria-label="Edytuj lekcję w planie">${icon('edit')}</button>
                  <button type="button" class="icon-btn xs" data-delete-lesson="${esc(l.id)}" aria-label="Usuń lekcję z planu">${icon('trash')}</button>
                </div>
              </article>`;
      }).join('') || '<p class="muted small">Brak lekcji</p>'}
            <button type="button" class="btn btn-ghost sm add-inline" data-role="add-lesson" data-day="${wd}">${icon('plus')}Dodaj</button>
          </section>`;
    }).join('')}
      </div>
      <p class="muted small">Legenda statusów: <strong>P</strong> — przygotowana, <strong>D</strong> — temat wpisany do dziennika, <strong>ZD</strong> — praca domowa sprawdzona.</p>`;
  }
  function openLessonEditor(id, day) {
    const state = S.get();
    const l = id ? state.lessons.find((x) => x.id === id) : S.normalizeLesson({ day: day || (U.weekday(U.today()) > 5 ? 1 : U.weekday(U.today())), subject: state.settings.subject });
    if (!l) return;
    if (!id && day) l.day = day;
    const m = UI.openModal({
      title: id ? 'Edytuj lekcję w planie' : 'Nowa lekcja w planie', size: 'md',
      body: `<form class="form" novalidate>
        <div class="grid-3">
          <label class="field"><span class="field-label">Dzień tygodnia</span><select class="input" name="day">${U.DAY_NAMES.map((n, i) => `<option value="${i + 1}" ${l.day === i + 1 ? 'selected' : ''}>${U.cap(n)}</option>`).join('')}</select></label>
          <label class="field"><span class="field-label">Początek</span><input class="input" type="time" name="start" value="${esc(l.start)}" required></label>
          <label class="field"><span class="field-label">Koniec</span><input class="input" type="time" name="end" value="${esc(l.end)}" required></label>
        </div>
        <div class="grid-2">
          <label class="field"><span class="field-label">Klasa / grupa</span><select class="input" name="classId">${UI.options(state.classes.map((c) => ({ id: c.id, label: c.name })), l.classId, '— brak —')}</select></label>
          <label class="field"><span class="field-label">Szkoła / miejsce pracy</span><select class="input" name="workplaceId">${UI.options(state.workplaces.map((w) => ({ id: w.id, label: w.name })), l.workplaceId, '— brak —')}</select></label>
        </div>
        <div class="grid-2">
          <label class="field"><span class="field-label">Przedmiot</span><input class="input" name="subject" value="${esc(l.subject)}" maxlength="120"></label>
          <label class="field"><span class="field-label">Sala</span><input class="input" name="room" value="${esc(l.room)}" maxlength="60"></label>
        </div>
        <p class="form-error" role="alert" hidden></p>
      </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('check')}Zapisz</button>`,
      onSubmit: save
    });
    function save() {
      const f = m.el.querySelector('form');
      const data = { id: id || undefined, day: +f.day.value, start: f.start.value, end: f.end.value, classId: f.classId.value, workplaceId: f.workplaceId.value, subject: f.subject.value.trim(), room: f.room.value.trim() };
      const err = f.querySelector('.form-error');
      if (!data.start || !data.end) { err.textContent = 'Podaj godzinę rozpoczęcia i zakończenia.'; err.hidden = false; return; }
      try { S.saveLesson(data); UI.toast(id ? 'Zapisano lekcję' : 'Dodano lekcję do planu'); m.close(); } catch (e) { err.textContent = e.message; err.hidden = false; }
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
  }
  async function deleteLesson(id) {
    const entry = S.moveToTrash('lesson', id);
    if (entry) UI.toast('Usunięto lekcję z planu', { action: { label: 'Cofnij', fn: () => S.restoreFromTrash(entry.id) } });
  }

  /** Wpis lekcji dla konkretnej daty. */
  function openLessonEntry(lessonId, date) {
    const l = S.get().lessons.find((x) => x.id === lessonId);
    if (!l) { UI.toast('Nie znaleziono lekcji w planie', { type: 'error' }); return; }
    const e = S.lessonEntry(lessonId, date);
    const tasks = S.get().tasks.filter((t) => t.classId && t.classId === l.classId && F.isOpen(t) && !t.archived);
    const m = UI.openModal({
      title: `${lessonLabel(l)} — ${l.subject}`, kicker: `${esc(U.cap(U.fmtDateLong(date)))} · ${esc(l.start)}–${esc(l.end)}${l.room ? ' · sala ' + esc(l.room) : ''}`, size: 'md',
      body: `<form class="form" novalidate>
        <label class="field"><span class="field-label">Temat planowanej lekcji</span><input class="input" name="topic" value="${esc(e.topic)}" maxlength="500" placeholder="np. Past Simple — regular verbs"></label>
        <label class="field"><span class="field-label">Potrzebne materiały</span><textarea class="input" name="materials" rows="3" placeholder="Karty pracy, prezentacja, link do nagrania…">${esc(e.materials)}</textarea></label>
        <label class="field"><span class="field-label">Zadanie domowe</span><textarea class="input" name="homework" rows="2">${esc(e.homework)}</textarea></label>
        <div class="lesson-toggles big">
          <label class="filter-check"><input type="checkbox" name="prepared" ${e.prepared ? 'checked' : ''}><span>${icon('check')}Lekcja przygotowana</span></label>
          <label class="filter-check"><input type="checkbox" name="topicLogged" ${e.topicLogged ? 'checked' : ''}><span>${icon('book')}Temat wpisany do dziennika</span></label>
          <label class="filter-check"><input type="checkbox" name="homeworkChecked" ${e.homeworkChecked ? 'checked' : ''}><span>${icon('check')}Praca domowa sprawdzona</span></label>
        </div>
        ${e.materials ? `<div class="notes-box"><div class="mini-label">Linki w materiałach</div><div class="rich-text">${U.linkify(e.materials)}</div></div>` : ''}
        ${tasks.length ? `<h3 class="mini-title">Otwarte zadania tej klasy</h3><div class="task-list compact">${tasks.map((t) => UI.taskRow(t)).join('')}</div>` : ''}
      </form>`,
      footer: `<button type="button" class="btn btn-soft" data-role="class-task">${icon('plus')}Zadanie dla tej klasy</button><button type="button" class="btn btn-ghost" data-close>Zamknij</button><button type="button" class="btn btn-primary" data-ok>${icon('check')}Zapisz</button>`,
      onSubmit: save
    });
    function save() {
      const f = m.el.querySelector('form');
      S.saveLessonEntry(lessonId, date, { topic: f.topic.value.trim(), materials: f.materials.value, homework: f.homework.value, prepared: f.prepared.checked, topicLogged: f.topicLogged.checked, homeworkChecked: f.homeworkChecked.checked });
      UI.toast('Zapisano wpis lekcji');
      m.close();
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
    m.el.querySelector('[data-role=class-task]').addEventListener('click', () => {
      Org.TaskEditor.open({ defaults: { area: 'school', classId: l.classId, dueDate: date, subcategory: 'Lekcje' }, mode: 'full' });
    });
  }

  /* ---------- Klasy i miejsca pracy ---------- */
  function renderClasses(body) {
    const state = S.get();
    const openByClass = (id) => state.tasks.filter((t) => t.classId === id && F.isOpen(t) && !t.archived).length;
    body.innerHTML = `
      <div class="dash-grid two">
        <section class="card">
          <h2 class="card-title">${icon('school')}Szkoły i miejsca pracy</h2>
          <ul class="edit-list named-list" data-list="workplaces">
            ${state.workplaces.map((w) => `<li data-id="${esc(w.id)}"><input type="color" class="color-input" value="${esc(w.color)}" aria-label="Kolor: ${esc(w.name)}" data-field="color"><input class="input input-sm" value="${esc(w.name)}" data-field="name" aria-label="Nazwa miejsca pracy" maxlength="120"><span class="muted small">${state.lessons.filter((l) => l.workplaceId === w.id).length} lekcji</span><button type="button" class="icon-btn sm" data-remove-named aria-label="Usuń ${esc(w.name)}">${icon('trash')}</button></li>`).join('')}
          </ul>
          <form class="inline-row" data-add-named="workplaces"><input class="input input-sm" name="name" placeholder="Nowe miejsce pracy" aria-label="Nowe miejsce pracy" maxlength="120"><button class="btn btn-soft sm" type="submit">${icon('plus')}Dodaj</button></form>
        </section>
        <section class="card">
          <h2 class="card-title">${icon('users')}Klasy i grupy</h2>
          <ul class="edit-list named-list" data-list="classes">
            ${state.classes.map((c) => `<li data-id="${esc(c.id)}"><input class="input input-sm cls-name" value="${esc(c.name)}" data-field="name" aria-label="Nazwa klasy" maxlength="60"><select class="input input-sm" data-field="workplaceId" aria-label="Szkoła klasy ${esc(c.name)}">${UI.options(state.workplaces.map((w) => ({ id: w.id, label: w.name })), c.workplaceId, '— szkoła —')}</select><a class="count-link" href="#/school?tab=tasks&classId=${esc(c.id)}">${openByClass(c.id)} zad.</a><button type="button" class="icon-btn sm" data-action="new-task" data-class="${esc(c.id)}" aria-label="Zadanie dla klasy ${esc(c.name)}">${icon('plus')}</button><button type="button" class="icon-btn sm" data-remove-named aria-label="Usuń klasę ${esc(c.name)}">${icon('trash')}</button></li>`).join('')}
          </ul>
          <form class="inline-row" data-add-named="classes"><input class="input input-sm" name="name" placeholder="np. VIIa, grupa rozszerzona" aria-label="Nowa klasa" maxlength="60"><button class="btn btn-soft sm" type="submit">${icon('plus')}Dodaj</button></form>
          <p class="muted small">Zmiany zapisują się automatycznie po opuszczeniu pola.</p>
        </section>
        <section class="card">
          <h2 class="card-title">${icon('settings')}Przedmiot domyślny</h2>
          <label class="field"><span class="field-label">Nazwa przedmiotu dla nowych lekcji</span><input class="input" data-subject value="${esc(state.settings.subject || '')}" maxlength="120"></label>
        </section>
      </div>`;
    const readList = (key) => Array.from(body.querySelectorAll(`[data-list=${key}] li`)).map((li) => {
      const obj = Object.assign({}, S.get()[key].find((x) => x.id === li.dataset.id));
      li.querySelectorAll('[data-field]').forEach((f) => { obj[f.dataset.field] = f.value; });
      return obj;
    });
    body.addEventListener('change', (e) => {
      const list = e.target.closest('[data-list]');
      if (list) {
        const items = readList(list.dataset.list);
        if (items.some((x) => !x.name.trim())) { UI.toast('Nazwa nie może być pusta', { type: 'warn' }); return; }
        S.saveNamedList(list.dataset.list, items, list.dataset.list === 'classes' ? 'cl' : 'wp');
        UI.toast('Zapisano zmiany', { timeout: 1500 });
      }
      if (e.target.dataset.subject !== undefined) { S.updateSettings({ subject: e.target.value.trim() }); UI.toast('Zapisano przedmiot', { timeout: 1500 }); }
    });
    body.addEventListener('submit', (e) => {
      const f = e.target.closest('[data-add-named]');
      if (!f) return;
      e.preventDefault();
      const name = f.name.value.trim();
      if (!name) { f.name.focus(); return; }
      const key = f.dataset.addNamed;
      S.saveNamedList(key, S.get()[key].concat([{ name, workplaceId: '', note: '' }]), key === 'classes' ? 'cl' : 'wp');
      UI.toast(`Dodano: ${name}`);
    });
    body.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-remove-named]');
      if (!b) return;
      const li = b.closest('li');
      const key = b.closest('[data-list]').dataset.list;
      const item = S.get()[key].find((x) => x.id === li.dataset.id);
      const used = key === 'classes' ? S.get().tasks.some((t) => t.classId === item.id) || S.get().lessons.some((l) => l.classId === item.id) : S.get().lessons.some((l) => l.workplaceId === item.id) || S.get().classes.some((c) => c.workplaceId === item.id);
      const ok = await UI.confirm({ title: `Usunąć „${item.name}”?`, message: used ? 'Ten element jest używany w zadaniach, klasach lub planie lekcji — powiązania zostaną wyczyszczone.' : 'Element zostanie usunięty z listy.', confirmLabel: 'Usuń', danger: true });
      if (!ok) return;
      const st = S.get();
      if (key === 'classes') { st.tasks.forEach((t) => { if (t.classId === item.id) t.classId = ''; }); st.lessons.forEach((l) => { if (l.classId === item.id) l.classId = ''; }); }
      else { st.lessons.forEach((l) => { if (l.workplaceId === item.id) l.workplaceId = ''; }); st.classes.forEach((c) => { if (c.workplaceId === item.id) c.workplaceId = ''; }); }
      S.saveNamedList(key, st[key].filter((x) => x.id !== item.id), key === 'classes' ? 'cl' : 'wp');
      UI.toast('Usunięto');
    });
  }

  Org.SchoolView = { render, openLessonEntry, openLessonEditor };
})(typeof window !== 'undefined' ? window : globalThis);
