/* =========================================================================
   view-tasks.js — uniwersalny moduł list zadań: lista, tabela, karty,
   Kanban, agenda, kalendarz + panel filtrów, sortowanie i „Moje widoki”.
   Wykorzystywany przez widoki: Dzisiaj, Jutro, Ten tydzień, Wszystkie,
   Szkoła, Prywatne, projekty i zapisane widoki.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, F = Org.Filters, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const MODES = [
    { id: 'list', label: 'Lista', icon: 'list' },
    { id: 'table', label: 'Tabela', icon: 'table' },
    { id: 'cards', label: 'Karty', icon: 'grid' },
    { id: 'kanban', label: 'Kanban', icon: 'kanban' },
    { id: 'agenda', label: 'Agenda', icon: 'agenda' },
    { id: 'calendar', label: 'Kalendarz', icon: 'calendar' }
  ];
  const memory = {}; // stan filtrów w obrębie sesji, klucz = widok

  function loadPrefs(key) { try { return JSON.parse(global.localStorage.getItem('organizer.ui.' + key) || '{}'); } catch (e) { return {}; } }
  function savePrefs(key, st) { try { global.localStorage.setItem('organizer.ui.' + key, JSON.stringify({ mode: st.mode, sort: st.sort, dir: st.dir, filtersOpen: st.filtersOpen })); } catch (e) { /* ignoruj */ } }

  function mount(container, cfg) {
    const prefs = loadPrefs(cfg.key);
    const st = memory[cfg.key] || (memory[cfg.key] = {
      filters: Object.assign(F.emptyFilters(), cfg.initialFilters || {}),
      sort: cfg.sort || prefs.sort || 'due', dir: prefs.dir || 'asc',
      mode: cfg.mode || prefs.mode || cfg.defaultMode || S.get().settings.defaultTaskView || 'list',
      filtersOpen: !!prefs.filtersOpen, calMonth: U.startOfMonth(U.today())
    });
    if (cfg.initialFilters && cfg.resetFilters) st.filters = Object.assign(F.emptyFilters(), cfg.initialFilters);
    const modes = MODES.filter((m) => !cfg.modes || cfg.modes.includes(m.id));
    if (!modes.some((m) => m.id === st.mode)) st.mode = modes[0].id;

    container.innerHTML = `
      <section class="view view-tasks">
        <header class="view-head">
          <div class="view-head-text">
            ${cfg.kicker ? `<div class="kicker">${cfg.kicker}</div>` : ''}
            <h1 class="view-title">${cfg.titleHtml || esc(cfg.title)}</h1>
            ${cfg.subtitle ? `<p class="view-sub">${esc(cfg.subtitle)}</p>` : ''}
          </div>
          <div class="head-actions">
            ${cfg.headActions || ''}
            <button type="button" class="btn btn-primary" data-action="new-task" ${attrs(cfg.addDefaults)}>${icon('plus')}Dodaj zadanie</button>
          </div>
        </header>
        ${cfg.headerExtra ? `<div class="header-extra" data-role="header-extra">${cfg.headerExtra()}</div>` : ''}
        <div class="toolbar">
          <label class="search-inline"><span class="sr-only">Filtruj w tym widoku</span>${icon('search')}<input type="search" data-f="q" value="${esc(st.filters.q)}" placeholder="Szukaj w tym widoku"></label>
          <button type="button" class="btn btn-soft" data-role="toggle-filters" aria-expanded="${st.filtersOpen}" aria-controls="fp-${esc(cfg.key)}">${icon('filter')}Filtry<span class="count-pill" data-role="filter-count"></span></button>
          <div class="sort-box">
            <label class="sr-only" for="sort-${esc(cfg.key)}">Sortowanie</label>
            <select class="input input-sm" id="sort-${esc(cfg.key)}" data-role="sort">${F.SORTS.map((s) => `<option value="${s.id}" ${s.id === st.sort ? 'selected' : ''}>${s.label}</option>`).join('')}</select>
            <button type="button" class="icon-btn sm" data-role="dir" aria-label="Odwróć kierunek sortowania" title="Kierunek sortowania">${icon('sort')}</button>
          </div>
          <div class="seg modes" role="tablist" aria-label="Sposób wyświetlania">
            ${modes.map((m) => `<button type="button" role="tab" class="seg-btn icon-only" data-mode="${m.id}" aria-selected="${m.id === st.mode}" title="${m.label}">${icon(m.icon)}<span class="seg-label">${m.label}</span></button>`).join('')}
          </div>
          <button type="button" class="icon-btn" data-role="more" aria-haspopup="menu" aria-expanded="false" aria-label="Więcej opcji widoku">${icon('more')}</button>
        </div>
        <div class="filter-panel" id="fp-${esc(cfg.key)}" data-role="filter-panel" ${st.filtersOpen ? '' : 'hidden'}></div>
        <div class="active-filters" data-role="active-filters"></div>
        <div class="results" data-role="results" aria-live="polite"></div>
      </section>`;

    const root = container.querySelector('.view-tasks');
    const $ = (sel) => root.querySelector(sel);

    function visibleTasks(forMode) {
      const state = S.get();
      const f = Object.assign({}, st.filters, cfg.fixedFilters || {});
      if (forMode === 'kanban' && !f.status) f.showDone = true;
      let tasks = F.apply(state.tasks, f, state);
      if (cfg.extraFilter) tasks = tasks.filter(cfg.extraFilter);
      return F.sort(tasks, st.sort, st.dir);
    }

    function renderFilterPanel() {
      const state = S.get();
      const f = st.filters;
      const fixed = cfg.fixedFilters || {};
      const areaForCats = fixed.area || f.area;
      const catOpts = areaForCats
        ? UI.options(S.subcategories(areaForCats), f.subcategory, 'Wszystkie')
        : `<option value="">Wszystkie</option>${['school', 'private'].map((a) => `<optgroup label="${S.AREAS[a]}">${S.subcategories(a).map((n) => `<option value="${esc(n)}" ${n === f.subcategory ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}`;
      const chk = (k, label, ic) => `<label class="filter-check"><input type="checkbox" data-f="${k}" ${f[k] ? 'checked' : ''}><span>${icon(ic)}${label}</span></label>`;
      $('[data-role=filter-panel]').innerHTML = `
        <div class="filter-grid">
          ${fixed.area ? '' : `<label class="field"><span class="field-label">Szkoła / prywatne</span><select class="input input-sm" data-f="area">${UI.options([{ id: 'school', label: 'Szkoła' }, { id: 'private', label: 'Prywatne' }], f.area, 'Wszystko')}</select></label>`}
          <label class="field"><span class="field-label">Kategoria</span><select class="input input-sm" data-f="subcategory">${catOpts}</select></label>
          ${fixed.projectId ? '' : `<label class="field"><span class="field-label">Projekt</span><select class="input input-sm" data-f="projectId"><option value="">Wszystkie</option><option value="__none" ${f.projectId === '__none' ? 'selected' : ''}>Bez projektu</option>${state.projects.filter((p) => !p.archived).map((p) => `<option value="${esc(p.id)}" ${p.id === f.projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`}
          <label class="field"><span class="field-label">Status</span><select class="input input-sm" data-f="status">${UI.options(S.STATUSES, f.status, 'Aktywne (bez ukończonych)')}</select></label>
          <label class="field"><span class="field-label">Priorytet</span><select class="input input-sm" data-f="priority">${UI.options(S.PRIORITIES, f.priority, 'Każdy')}</select></label>
          <label class="field"><span class="field-label">Tag</span><select class="input input-sm" data-f="tag">${UI.options(state.tags.slice().sort((a, b) => a.localeCompare(b, 'pl')), f.tag, 'Każdy')}</select></label>
          <label class="field"><span class="field-label">Osoba</span><select class="input input-sm" data-f="person">${UI.options(S.allPeople(), f.person, 'Każda')}</select></label>
          <label class="field"><span class="field-label">Klasa</span><select class="input input-sm" data-f="classId">${UI.options(state.classes.map((c) => ({ id: c.id, label: c.name })), f.classId, 'Każda')}</select></label>
          <label class="field"><span class="field-label">Termin od</span><input class="input input-sm" data-fdate="dateFrom" value="${esc(U.fmtDate(f.dateFrom))}" placeholder="DD.MM.RRRR"></label>
          <label class="field"><span class="field-label">Termin do</span><input class="input input-sm" data-fdate="dateTo" value="${esc(U.fmtDate(f.dateTo))}" placeholder="DD.MM.RRRR"></label>
        </div>
        <div class="filter-checks">
          ${chk('overdue', 'Tylko zaległe', 'alert')}${chk('noDate', 'Bez terminu', 'inbox')}${chk('important', 'Ważne', 'star')}
          ${chk('short', `Krótkie (do ${state.settings.shortTaskMinutes} min)`, 'bolt')}${chk('hasLinks', 'Z linkami', 'link')}${chk('hasSubtasks', 'Z podzadaniami', 'list')}
          ${chk('showDone', 'Pokaż ukończone', 'check')}${chk('includeArchived', 'Pokaż zarchiwizowane', 'archive')}
        </div>
        <div class="filter-foot"><button type="button" class="btn btn-ghost sm" data-role="clear-filters">${icon('x')}Wyczyść filtry</button><button type="button" class="btn btn-soft sm" data-role="save-view">${icon('save')}Zapisz jako „Mój widok”</button></div>`;
    }

    function renderActiveChips() {
      const f = st.filters;
      const state = S.get();
      const chips = [];
      const add = (k, text) => chips.push(`<button type="button" class="filter-chip" data-clear="${k}" aria-label="Usuń filtr: ${esc(text)}">${esc(text)}${icon('x')}</button>`);
      if (f.area) add('area', S.AREAS[f.area]);
      if (f.subcategory) add('subcategory', f.subcategory);
      if (f.projectId) add('projectId', f.projectId === '__none' ? 'Bez projektu' : (S.getProject(f.projectId) || {}).name || 'Projekt');
      if (f.status) add('status', S.label(S.STATUSES, f.status));
      if (f.priority) add('priority', 'Priorytet: ' + S.label(S.PRIORITIES, f.priority));
      if (f.tag) add('tag', '#' + f.tag);
      if (f.person) add('person', f.person);
      if (f.classId) add('classId', 'Klasa ' + S.className(f.classId));
      if (f.dateFrom) add('dateFrom', 'od ' + U.fmtDate(f.dateFrom));
      if (f.dateTo) add('dateTo', 'do ' + U.fmtDate(f.dateTo));
      [['overdue', 'Zaległe'], ['noDate', 'Bez terminu'], ['important', 'Ważne'], ['short', 'Krótkie'], ['hasLinks', 'Z linkami'], ['hasSubtasks', 'Z podzadaniami'], ['showDone', 'Z ukończonymi'], ['includeArchived', 'Z archiwum']].forEach(([k, l]) => { if (f[k]) add(k, l); });
      if (f.q) add('q', `„${f.q}”`);
      $('[data-role=active-filters]').innerHTML = chips.join('');
      const n = F.activeCount(f);
      $('[data-role=filter-count]').textContent = n ? String(n) : '';
      void state;
    }

    function renderResults() {
      const res = $('[data-role=results]');
      const tasks = visibleTasks(st.mode);
      if (st.mode === 'calendar') { Org.CalendarView.renderEmbedded(res, tasks, st); return; }
      if (!tasks.length && st.mode !== 'kanban') {
        const filtered = F.activeCount(st.filters) || st.filters.q;
        res.innerHTML = UI.emptyState(cfg.emptyIcon || 'inbox', filtered ? 'Brak zadań spełniających filtry' : (cfg.emptyTitle || 'Brak zadań'), filtered ? 'Zmień lub wyczyść filtry, aby zobaczyć więcej.' : (cfg.emptyText || ''),
          filtered ? '<button type="button" class="btn btn-soft" data-role="clear-filters">Wyczyść filtry</button>' : `<button type="button" class="btn btn-primary" data-action="new-task" ${attrs(cfg.addDefaults)}>${icon('plus')}Dodaj zadanie</button>`);
        return;
      }
      const renderer = { list: renderList, table: renderTable, cards: renderCards, kanban: renderKanban, agenda: renderAgenda }[st.mode];
      res.innerHTML = `<p class="result-count">${tasks.length} ${U.plural(tasks.length, 'zadanie', 'zadania', 'zadań')}</p>` + renderer(tasks);
    }

    function renderList(tasks) {
      if (cfg.groupToday) return groupsHtml(todayGroups(tasks));
      if (st.sort !== 'due' || st.dir === 'desc') return `<div class="task-list">${tasks.map((t) => UI.taskRow(t)).join('')}</div>`;
      return groupsHtml(dueGroups(tasks));
    }
    function groupsHtml(groups) {
      return groups.filter((g) => g.items.length).map((g) => `
        <section class="task-group group-${g.id}">
          <h2 class="group-title">${icon(g.icon)}${esc(g.label)}<span class="count-pill">${g.items.length}</span></h2>
          <div class="task-list">${g.items.map((t) => UI.taskRow(t)).join('')}</div>
        </section>`).join('');
    }
    function todayGroups(tasks) {
      const today = U.today();
      return [
        { id: 'overdue', label: 'Zaległe', icon: 'alert', items: tasks.filter((t) => F.isOpen(t) && t.dueDate && t.dueDate < today) },
        { id: 'today', label: 'Na dzisiaj', icon: 'sun', items: tasks.filter((t) => F.isOpen(t) && t.dueDate === today) },
        { id: 'other', label: 'Pozostałe', icon: 'list', items: tasks.filter((t) => F.isOpen(t) && (!t.dueDate || t.dueDate > today)) },
        { id: 'done', label: 'Ukończone', icon: 'check', items: tasks.filter((t) => !F.isOpen(t)) }
      ];
    }
    function dueGroups(tasks) {
      const today = U.today();
      const soon = S.get().settings.soonDays;
      const open = tasks.filter(F.isOpen);
      return [
        { id: 'overdue', label: 'Zaległe', icon: 'alert', items: open.filter((t) => t.dueDate && t.dueDate < today) },
        { id: 'today', label: 'Dzisiaj', icon: 'sun', items: open.filter((t) => t.dueDate === today) },
        { id: 'tomorrow', label: 'Jutro', icon: 'sunrise', items: open.filter((t) => t.dueDate === U.addDays(today, 1)) },
        { id: 'soon', label: `Najbliższe ${soon} dni`, icon: 'calendar', items: open.filter((t) => t.dueDate > U.addDays(today, 1) && t.dueDate <= U.addDays(today, soon)) },
        { id: 'later', label: 'Później', icon: 'week', items: open.filter((t) => t.dueDate > U.addDays(today, soon)) },
        { id: 'none', label: 'Bez terminu', icon: 'inbox', items: open.filter((t) => !t.dueDate) },
        { id: 'done', label: 'Ukończone i anulowane', icon: 'check', items: tasks.filter((t) => !F.isOpen(t)) }
      ];
    }
    function renderTable(tasks) {
      const th = (key, label) => {
        const on = st.sort === key;
        return `<th scope="col" ${on ? `aria-sort="${st.dir === 'asc' ? 'ascending' : 'descending'}"` : ''}><button type="button" class="th-sort ${on ? 'is-on' : ''}" data-sortkey="${key}">${label}${on ? icon(st.dir === 'asc' ? 'chevronDown' : 'chevronDown', st.dir === 'asc' ? '' : 'rot180') : ''}</button></th>`;
      };
      return `<div class="table-wrap"><table class="task-table">
        <thead><tr><th scope="col"><span class="sr-only">Wykonane</span></th>${th('alpha', 'Tytuł')}<th scope="col">Kategoria</th><th scope="col">Projekt</th>${th('due', 'Termin')}${th('priority', 'Priorytet')}${th('status', 'Status')}${th('estimate', 'Czas')}<th scope="col">Tagi</th><th scope="col"><span class="sr-only">Akcje</span></th></tr></thead>
        <tbody>${tasks.map((t) => `
          <tr class="${t.status === 'done' ? 'is-done' : ''} due-${F.dueInfo(t).key}" data-task-id="${esc(t.id)}">
            <td><label class="check sm"><input type="checkbox" data-action="toggle-done" data-id="${esc(t.id)}" ${t.status === 'done' ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Wykonane: ${esc(t.title)}</span></label></td>
            <td class="td-title"><button type="button" class="task-title" data-action="open-task" data-id="${esc(t.id)}">${t.important ? icon('starFill', 'imp-inline') : ''}${esc(t.title)}</button></td>
            <td>${UI.areaBadge(t.area, t.subcategory)}</td>
            <td>${UI.projectChip(t.projectId) || '<span class="muted">—</span>'}</td>
            <td>${UI.dueChip(t)}</td>
            <td>${UI.priorityBadge(t.priority, true)}</td>
            <td>${UI.statusBadge(t.status, true)}</td>
            <td class="nowrap">${esc(U.fmtDuration(t.estimate)) || '<span class="muted">—</span>'}</td>
            <td>${UI.tagsHtml(t.tags)}</td>
            <td><button type="button" class="icon-btn sm" data-action="task-menu" data-id="${esc(t.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="Szybkie działania">${icon('more')}</button></td>
          </tr>`).join('')}</tbody></table></div>`;
    }
    function renderCards(tasks) { return `<div class="card-grid">${tasks.map(UI.taskCard).join('')}</div>`; }
    function renderKanban(tasks) {
      const cols = S.STATUSES.filter((s) => s.id !== 'cancelled' || st.filters.status === 'cancelled' || tasks.some((t) => t.status === 'cancelled'));
      return `<div class="kanban">${cols.map((c) => {
        let items = tasks.filter((t) => t.status === c.id);
        let more = 0;
        if (c.id === 'done' && items.length > 30) { more = items.length - 30; items = items.slice(0, 30); }
        return `<section class="kanban-col status-col-${c.id}" data-drop-status="${c.id}" aria-label="${c.label}">
          <h2 class="kanban-head">${icon(UI.STATUS_ICON[c.id])}${c.label}<span class="count-pill">${tasks.filter((t) => t.status === c.id).length}</span></h2>
          <div class="kanban-items">${items.map(UI.taskCard).join('') || '<p class="kanban-empty">Przeciągnij tutaj zadanie</p>'}${more ? `<p class="muted small">…i ${more} starszych</p>` : ''}</div>
        </section>`;
      }).join('')}</div>`;
    }
    function renderAgenda(tasks) {
      const byDate = {};
      const noDate = [];
      tasks.forEach((t) => { if (t.dueDate) (byDate[t.dueDate] = byDate[t.dueDate] || []).push(t); else noDate.push(t); });
      const today = U.today();
      const dates = Object.keys(byDate).sort();
      if (st.dir === 'desc') dates.reverse();
      return `<div class="agenda">${dates.map((d) => {
        const diff = U.diffDays(today, d);
        const rel = diff === 0 ? 'Dzisiaj' : diff === 1 ? 'Jutro' : diff === -1 ? 'Wczoraj' : diff < 0 ? `${-diff} dni temu` : `za ${diff} dni`;
        const items = byDate[d].slice().sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
        return `<section class="agenda-day ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}">
          <div class="agenda-date"><span class="agenda-dnum">${+d.slice(8)}</span><span class="agenda-dname">${esc(U.dayName(d))}</span><span class="agenda-month">${esc(U.MONTHS_GEN[+d.slice(5, 7) - 1])} ${d.slice(0, 4)}</span><span class="agenda-rel">${rel}</span></div>
          <div class="agenda-items">${items.map((t) => `<div class="agenda-item">${t.time ? `<span class="agenda-time">${esc(t.time)}</span>` : '<span class="agenda-time muted">—</span>'}${UI.taskRow(t)}</div>`).join('')}
          <button type="button" class="btn btn-ghost sm add-inline" data-action="new-task" data-date="${d}" ${attrs(cfg.addDefaults, ['dueDate'])}>${icon('plus')}Dodaj na ten dzień</button></div>
        </section>`;
      }).join('')}${noDate.length ? `<section class="agenda-day"><div class="agenda-date"><span class="agenda-dnum">${icon('inbox')}</span><span class="agenda-dname">Bez terminu</span></div><div class="agenda-items">${noDate.map((t) => UI.taskRow(t)).join('')}</div></section>` : ''}</div>`;
    }

    function update() {
      renderActiveChips();
      renderResults();
      if (cfg.headerExtra) { const h = $('[data-role=header-extra]'); if (h) h.innerHTML = cfg.headerExtra(); }
    }
    function setFilter(key, value) { st.filters[key] = value; if (key === 'area') st.filters.subcategory = ''; update(); }

    /* --- zdarzenia --- */
    root.addEventListener('input', U.debounce((e) => { if (e.target.dataset.f === 'q') setFilter('q', e.target.value); }, 180));
    root.addEventListener('change', (e) => {
      const el = e.target;
      if (el.dataset.f && el.dataset.f !== 'q') {
        setFilter(el.dataset.f, el.type === 'checkbox' ? el.checked : el.value);
        if (el.dataset.f === 'area') renderFilterPanel();
      }
      if (el.dataset.fdate) {
        const v = U.parseNaturalDate(el.value);
        el.classList.toggle('is-invalid-input', v === null);
        if (v !== null) { el.value = U.fmtDate(v); setFilter(el.dataset.fdate, v); }
      }
      if (el.dataset.role === 'sort') { st.sort = el.value; savePrefs(cfg.key, st); update(); }
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      if (b.dataset.mode) {
        st.mode = b.dataset.mode;
        savePrefs(cfg.key, st);
        root.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-selected', x.dataset.mode === st.mode));
        update();
      } else if (b.dataset.role === 'toggle-filters') {
        st.filtersOpen = !st.filtersOpen;
        savePrefs(cfg.key, st);
        b.setAttribute('aria-expanded', st.filtersOpen);
        const p = $('[data-role=filter-panel]');
        p.hidden = !st.filtersOpen;
        if (st.filtersOpen) renderFilterPanel();
      } else if (b.dataset.role === 'dir') {
        st.dir = st.dir === 'asc' ? 'desc' : 'asc'; savePrefs(cfg.key, st); update();
      } else if (b.dataset.sortkey) {
        if (st.sort === b.dataset.sortkey) st.dir = st.dir === 'asc' ? 'desc' : 'asc'; else { st.sort = b.dataset.sortkey; st.dir = 'asc'; }
        $('[data-role=sort]').value = st.sort;
        savePrefs(cfg.key, st);
        update();
      } else if (b.dataset.clear) {
        const k = b.dataset.clear;
        st.filters[k] = F.emptyFilters()[k];
        if (k === 'q') { const qi = $('[data-f=q]'); if (qi) qi.value = ''; }
        if (!$('[data-role=filter-panel]').hidden) renderFilterPanel();
        update();
      } else if (b.dataset.role === 'clear-filters') {
        clearFilters();
      } else if (b.dataset.role === 'save-view') {
        saveAsView();
      } else if (b.dataset.role === 'more') {
        UI.openMenu(b, [
          { label: 'Zapisz jako „Mój widok”', icon: 'save', fn: saveAsView },
          { label: 'Eksportuj widoczne zadania do CSV', icon: 'download', fn: exportVisible },
          { label: st.filtersOpen ? 'Ukryj filtry' : 'Pokaż filtry', icon: 'filter', fn: () => $('[data-role=toggle-filters]').click() },
          { label: 'Wyczyść filtry', icon: 'x', fn: clearFilters }
        ]);
      }
    });
    function clearFilters() {
      st.filters = Object.assign(F.emptyFilters(), cfg.initialFilters && cfg.keepPresetOnClear ? { preset: cfg.initialFilters.preset } : {});
      const qi = $('[data-f=q]');
      if (qi) qi.value = '';
      if (!$('[data-role=filter-panel]').hidden) renderFilterPanel();
      update();
      UI.toast('Wyczyszczono filtry', { type: 'info' });
    }
    async function saveAsView() {
      const name = await UI.prompt({ title: 'Zapisz „Mój widok”', label: 'Nazwa widoku', placeholder: 'np. Dokumenty szkolne do końca miesiąca', confirmLabel: 'Zapisz widok' });
      if (!name) return;
      const filters = Object.assign({}, st.filters, cfg.fixedFilters || {});
      const v = S.saveView({ name, filters, sort: st.sort, mode: st.mode });
      UI.toast(`Zapisano widok „${v.name}” — znajdziesz go w menu`, { action: { label: 'Otwórz', fn: () => { location.hash = '#/view/' + v.id; } } });
    }
    function exportVisible() {
      const tasks = visibleTasks(st.mode);
      if (!tasks.length) { UI.toast('Brak zadań do eksportu', { type: 'warn' }); return; }
      U.downloadFile(`zadania-${cfg.key}-${U.today()}.csv`, Org.Import.tasksToCSV(tasks, S.get()), 'text/csv;charset=utf-8');
      UI.toast(`Wyeksportowano ${tasks.length} ${U.plural(tasks.length, 'zadanie', 'zadania', 'zadań')} do CSV`);
    }

    /* --- przeciąganie w Kanbanie --- */
    root.addEventListener('dragstart', (e) => {
      const card = e.target.closest('[data-task-id]');
      if (!card) return;
      e.dataTransfer.setData('text/plain', card.dataset.taskId);
      e.dataTransfer.effectAllowed = 'move';
      card.classList.add('is-dragging');
    });
    root.addEventListener('dragend', (e) => { const c = e.target.closest('[data-task-id]'); if (c) c.classList.remove('is-dragging'); root.querySelectorAll('.is-drop').forEach((x) => x.classList.remove('is-drop')); });
    root.addEventListener('dragover', (e) => { const col = e.target.closest('[data-drop-status]'); if (col) { e.preventDefault(); col.classList.add('is-drop'); } });
    root.addEventListener('dragleave', (e) => { const col = e.target.closest('[data-drop-status]'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('is-drop'); });
    root.addEventListener('drop', (e) => {
      const col = e.target.closest('[data-drop-status]');
      if (!col) return;
      e.preventDefault();
      const id = e.dataTransfer.getData('text/plain');
      const t = S.getTask(id);
      if (!t || t.status === col.dataset.dropStatus) return;
      const res = S.setStatus(id, col.dataset.dropStatus);
      UI.toast(`„${t.title}” → ${S.label(S.STATUSES, col.dataset.dropStatus)}`);
      if (res.spawned) UI.toast(`Następne wystąpienie: ${U.fmtDate(res.spawned.dueDate)}`, { type: 'info' });
    });

    if (st.filtersOpen) renderFilterPanel();
    update();
    return { update, state: st, refreshPanel: () => { if (st.filtersOpen) renderFilterPanel(); } };
  }

  function attrs(defaults, skip) {
    if (!defaults) return '';
    const map = { dueDate: 'date', area: 'area', projectId: 'project', classId: 'class', subcategory: 'subcategory' };
    return Object.keys(defaults).filter((k) => map[k] && defaults[k] && !(skip || []).includes(k)).map((k) => `data-${map[k]}="${esc(defaults[k])}"`).join(' ');
  }

  Org.TaskList = { mount, MODES, memory, attrs };
})(typeof window !== 'undefined' ? window : globalThis);
