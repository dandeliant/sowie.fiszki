/* =========================================================================
   view-projects.js — moduł projektów: lista, szczegóły, kamienie milowe,
   notatki, linki, postęp (liczony z zadań i podzadań), archiwizacja.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, F = Org.Filters, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const listState = { scope: 'active', area: '' };

  function projectCard(p) {
    const prog = S.projectProgress(p.id);
    const state = S.get();
    const openTasks = state.tasks.filter((t) => t.projectId === p.id && F.isOpen(t) && !t.archived);
    const nextMs = p.milestones.filter((m) => !m.done).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))[0];
    const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < U.today()).length;
    return `
      <a class="project-card ${p.archived ? 'is-archived' : ''}" href="#/project/${esc(p.id)}" style="--pc:${esc(p.color)}">
        <div class="pcard-top">
          <span class="pcard-ico">${icon(p.icon)}</span>
          ${UI.ring(prog.percent, 54, 'Postęp projektu ' + p.name)}
        </div>
        <h2 class="pcard-name">${esc(p.name)}</h2>
        ${p.description ? `<p class="pcard-desc">${esc(p.description.slice(0, 120))}${p.description.length > 120 ? '…' : ''}</p>` : ''}
        <div class="task-meta">
          ${UI.areaBadge(p.area)}
          <span class="badge pstatus-${p.status}">${esc(S.label(S.PROJECT_STATUSES, p.status))}</span>
          ${p.dueDate ? `<span class="meta-item">${icon('calendar')}${U.fmtDate(p.dueDate)}</span>` : ''}
          ${p.archived ? '<span class="badge">Zarchiwizowany</span>' : ''}
        </div>
        <div class="pcard-stats">
          <span>${icon('list')}${openTasks.length} ${U.plural(openTasks.length, 'otwarte', 'otwarte', 'otwartych')}</span>
          <span>${icon('check')}${prog.done}/${prog.total}</span>
          ${overdue ? `<span class="warn-text">${icon('alert')}${overdue} po terminie</span>` : ''}
        </div>
        ${nextMs ? `<div class="pcard-ms">${icon('flag')}<span>${esc(nextMs.title)}</span>${nextMs.date ? `<small>${U.fmtDateShort(nextMs.date)}</small>` : ''}</div>` : ''}
      </a>`;
  }

  function renderList(main) {
    const state = S.get();
    const projects = state.projects.filter((p) => (listState.scope === 'archived' ? p.archived : listState.scope === 'active' ? !p.archived : true) && (!listState.area || p.area === listState.area))
      .sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.name.localeCompare(b.name, 'pl'));
    main.innerHTML = `
      <section class="view view-projects">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('folder')} Projekty</div><h1 class="view-title">Projekty</h1><p class="view-sub">Postęp liczony jest automatycznie z ukończonych zadań i podzadań.</p></div>
          <div class="head-actions"><button type="button" class="btn btn-primary" data-role="new-project">${icon('plus')}Nowy projekt</button></div>
        </header>
        <div class="toolbar">
          <div class="seg" role="tablist" aria-label="Zakres">${[['active', 'Aktywne'], ['all', 'Wszystkie'], ['archived', 'Zarchiwizowane']].map(([k, l]) => `<button type="button" role="tab" class="seg-btn" data-scope="${k}" aria-selected="${listState.scope === k}">${l}</button>`).join('')}</div>
          <div class="seg" role="radiogroup" aria-label="Obszar">${[['', 'Wszystko'], ['school', 'Szkoła'], ['private', 'Prywatne']].map(([k, l]) => `<button type="button" class="seg-btn" data-parea="${k}" aria-pressed="${listState.area === k}">${k ? `<i class="dot area-${k}"></i>` : ''}${l}</button>`).join('')}</div>
        </div>
        ${projects.length ? `<div class="project-grid">${projects.map(projectCard).join('')}</div>` : UI.emptyState('folder', listState.scope === 'archived' ? 'Brak zarchiwizowanych projektów' : 'Brak projektów', 'Projekty grupują zadania, kamienie milowe, notatki i linki.', `<button type="button" class="btn btn-primary" data-role="new-project">${icon('plus')}Utwórz projekt</button>`)}
      </section>`;
    main.querySelector('.view-projects').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.role === 'new-project') openProjectEditor();
      if (b.dataset.scope) { listState.scope = b.dataset.scope; renderList(main); }
      if (b.dataset.parea !== undefined) { listState.area = b.dataset.parea; renderList(main); }
    });
  }

  function renderDetail(main, id) {
    const p = S.getProject(id);
    if (!p) {
      main.innerHTML = `<section class="view">${UI.emptyState('folder', 'Nie znaleziono projektu', 'Projekt mógł zostać usunięty lub przeniesiony do kosza.', '<a class="btn btn-soft" href="#/projects">Wróć do projektów</a>')}</section>`;
      return null;
    }
    const state = S.get();
    const prog = S.projectProgress(p.id);
    const materials = state.materials.filter((m) => m.projectId === p.id);
    const msDone = p.milestones.filter((m) => m.done).length;
    main.innerHTML = `
      <section class="view view-project" style="--pc:${esc(p.color)}">
        <a class="back-link" href="#/projects">${icon('chevronLeft')}Wszystkie projekty</a>
        <header class="project-hero">
          <span class="phero-ico">${icon(p.icon)}</span>
          <div class="phero-text">
            <div class="kicker">${UI.areaBadge(p.area)} <span class="badge pstatus-${p.status}">${esc(S.label(S.PROJECT_STATUSES, p.status))}</span>${p.archived ? ' <span class="badge">Zarchiwizowany</span>' : ''}</div>
            <h1 class="view-title">${esc(p.name)}</h1>
            ${p.description ? `<div class="rich-text view-sub">${U.linkify(p.description)}</div>` : ''}
            <div class="phero-progress">
              ${UI.progressBar(prog.percent, 'Postęp projektu')}
              <span><strong>${prog.percent}%</strong> · ${prog.done} z ${prog.total} ${U.plural(prog.total, 'zadania', 'zadań', 'zadań')} ukończonych${prog.units > prog.done ? ' (z częściowym postępem podzadań)' : ''}${p.dueDate ? ` · termin ${U.fmtDate(p.dueDate)}` : ''}</span>
            </div>
          </div>
          <div class="head-actions">
            <button type="button" class="btn btn-soft" data-role="edit">${icon('edit')}Edytuj</button>
            <button type="button" class="icon-btn" data-role="more" aria-haspopup="menu" aria-expanded="false" aria-label="Więcej działań na projekcie">${icon('more')}</button>
          </div>
        </header>

        <div class="project-layout">
          <div class="project-tasks" data-role="tasks"></div>
          <aside class="project-side">
            <section class="card">
              <h2 class="card-title">${icon('flag')}Kamienie milowe <span class="count-pill">${msDone}/${p.milestones.length}</span></h2>
              <ul class="milestones">${p.milestones.slice().sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')).map((m) => `
                <li class="${m.done ? 'is-done' : ''}">
                  <label class="check sm"><input type="checkbox" data-ms-toggle="${esc(m.id)}" ${m.done ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Osiągnięty: ${esc(m.title)}</span></label>
                  <span class="ms-title">${esc(m.title)}</span>
                  ${m.date ? `<span class="due-chip due-${m.done ? 'done' : F.dueInfo({ status: 'todo', dueDate: m.date }).key}">${U.fmtDate(m.date)}</span>` : ''}
                  <button type="button" class="icon-btn xs" data-ms-remove="${esc(m.id)}" aria-label="Usuń kamień milowy ${esc(m.title)}">${icon('x')}</button>
                </li>`).join('') || '<li class="muted small">Brak kamieni milowych.</li>'}</ul>
              <form class="ms-add" data-role="ms-add">
                <input class="input input-sm" name="title" placeholder="Nowy kamień milowy" aria-label="Nazwa kamienia milowego" maxlength="300">
                <input class="input input-sm" name="date" placeholder="DD.MM.RRRR" aria-label="Data kamienia milowego">
                <button type="submit" class="btn btn-soft sm">${icon('plus')}Dodaj</button>
              </form>
            </section>
            <section class="card">
              <h2 class="card-title">${icon('note')}Notatki <span class="save-state muted small" data-role="pnote-state" aria-live="polite"></span></h2>
              <label class="sr-only" for="pnotes">Notatki projektu</label>
              <textarea id="pnotes" class="input notes-area" data-role="pnotes" rows="6" placeholder="Pomysły, ustalenia, kontakty… (zapis automatyczny)">${esc(p.notes)}</textarea>
            </section>
            <section class="card">
              <h2 class="card-title">${icon('link')}Linki</h2>
              <div class="link-list vertical">${p.links.map((l) => `<div class="link-row"><a class="link-pill" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${icon('external')}${esc(l.title || U.hostOf(l.url))}</a><button type="button" class="icon-btn xs" data-link-remove="${esc(l.id)}" aria-label="Usuń link">${icon('x')}</button></div>`).join('') || '<p class="muted small">Brak linków.</p>'}</div>
              <form class="ms-add" data-role="link-add">
                <input class="input input-sm" name="url" placeholder="https://…" aria-label="Adres linku">
                <input class="input input-sm" name="title" placeholder="Nazwa" aria-label="Nazwa linku" maxlength="300">
                <button type="submit" class="btn btn-soft sm">${icon('plus')}Dodaj</button>
              </form>
            </section>
            <section class="card">
              <h2 class="card-title">${icon('book')}Materiały <a class="card-link" href="#/materials">Wszystkie ${icon('chevronRight')}</a></h2>
              ${materials.length ? `<ul class="simple-list">${materials.map((m) => `<li>${m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.title)}</a>` : esc(m.title)}</li>`).join('')}</ul>` : '<p class="muted small">Brak materiałów powiązanych z projektem.</p>'}
              <button type="button" class="btn btn-ghost sm" data-role="add-material">${icon('plus')}Dodaj materiał</button>
            </section>
          </aside>
        </div>
      </section>`;

    const root = main.querySelector('.view-project');
    const ctl = Org.TaskList.mount(root.querySelector('[data-role=tasks]'), {
      key: 'project-' + p.id, title: 'Zadania projektu', fixedFilters: { projectId: p.id }, addDefaults: { projectId: p.id, area: p.area },
      modes: ['list', 'kanban', 'cards', 'table', 'agenda'], emptyTitle: 'Projekt nie ma jeszcze zadań', emptyText: 'Dodaj zadania, aby śledzić postęp.', emptyIcon: 'folder'
    });

    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || b.closest('[data-role=tasks]')) return;
      if (b.dataset.role === 'edit') openProjectEditor(p.id);
      else if (b.dataset.role === 'add-material') Org.MaterialsView.openEditor(null, { projectId: p.id, area: p.area });
      else if (b.dataset.msRemove) { p.milestones = p.milestones.filter((m) => m.id !== b.dataset.msRemove); S.saveProject({ id: p.id, milestones: p.milestones }); }
      else if (b.dataset.linkRemove) S.saveProject({ id: p.id, links: p.links.filter((l) => l.id !== b.dataset.linkRemove) });
      else if (b.dataset.role === 'more') {
        UI.openMenu(b, [
          { label: 'Edytuj projekt', icon: 'edit', fn: () => openProjectEditor(p.id) },
          { label: 'Dodaj zadanie do projektu', icon: 'plus', fn: () => Org.TaskEditor.open({ defaults: { projectId: p.id, area: p.area } }) },
          { label: p.archived ? 'Przywróć z archiwum' : 'Archiwizuj projekt', icon: 'archive', fn: () => { S.saveProject({ id: p.id, archived: !p.archived }); UI.toast(p.archived ? 'Przywrócono projekt' : 'Zarchiwizowano projekt'); } },
          { label: 'Eksportuj zadania projektu (CSV)', icon: 'download', fn: () => { const tasks = S.get().tasks.filter((t) => t.projectId === p.id); U.downloadFile(`projekt-${U.norm(p.name).replace(/[^a-z0-9]+/g, '-')}.csv`, Org.Import.tasksToCSV(tasks, S.get()), 'text/csv'); UI.toast('Wyeksportowano zadania projektu'); } },
          { separator: true },
          { label: 'Usuń projekt (do kosza)', icon: 'trash', danger: true, fn: () => removeProject(p.id) }
        ]);
      }
    });
    root.addEventListener('change', (e) => {
      if (e.target.dataset.msToggle) {
        const ms = p.milestones.find((m) => m.id === e.target.dataset.msToggle);
        if (ms) { ms.done = e.target.checked; S.saveProject({ id: p.id, milestones: p.milestones }); UI.toast(ms.done ? 'Kamień milowy osiągnięty' : 'Cofnięto', { timeout: 2000 }); }
      }
    });
    root.querySelector('[data-role=ms-add]').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const title = f.title.value.trim();
      const date = f.date.value.trim() ? U.parseNaturalDate(f.date.value) : '';
      if (!title) { f.title.focus(); return; }
      if (date === null) { UI.toast('Nie rozpoznano daty kamienia milowego', { type: 'error' }); f.date.focus(); return; }
      S.saveProject({ id: p.id, milestones: p.milestones.concat([{ title, date, done: false }]) });
      UI.toast('Dodano kamień milowy');
    });
    root.querySelector('[data-role=link-add]').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const url = U.safeUrl(f.url.value);
      if (!url) { UI.toast('Podaj poprawny adres (http, https, mailto lub file)', { type: 'error' }); f.url.focus(); return; }
      S.saveProject({ id: p.id, links: p.links.concat([{ url, title: f.title.value.trim() }]) });
      UI.toast('Dodano link');
    });
    const notes = root.querySelector('[data-role=pnotes]');
    const stateEl = root.querySelector('[data-role=pnote-state]');
    const saveNotes = U.debounce(() => { const pr = S.getProject(p.id); if (pr) { pr.notes = notes.value; pr.updatedAt = Date.now(); S.save(); stateEl.textContent = 'Zapisano'; } }, 400);
    notes.addEventListener('input', () => { stateEl.textContent = 'Zapisywanie…'; saveNotes(); });
    return ctl;
  }

  function removeProject(id) {
    const p = S.getProject(id);
    const taskIds = S.get().tasks.filter((t) => t.projectId === id).map((t) => t.id);
    const entry = S.moveToTrash('project', id);
    if (!entry) return;
    location.hash = '#/projects';
    UI.toast(`Projekt „${p.name}” przeniesiono do kosza (zadania pozostały)`, {
      action: { label: 'Cofnij', fn: () => { S.restoreFromTrash(entry.id); taskIds.forEach((tid) => { const t = S.getTask(tid); if (t) t.projectId = id; }); S.commit('restore'); } }
    });
  }

  function openProjectEditor(id) {
    const existing = id ? S.getProject(id) : null;
    const p = existing || S.normalizeProject({ name: '', color: S.PROJECT_COLORS[S.get().projects.length % S.PROJECT_COLORS.length], status: 'active' });
    const m = UI.openModal({
      title: existing ? 'Edytuj projekt' : 'Nowy projekt', size: 'md',
      body: `<form class="form" novalidate>
        <label class="field"><span class="field-label">Nazwa <span class="req" aria-hidden="true">*</span></span><input class="input input-lg" name="name" value="${esc(existing ? p.name : '')}" maxlength="200" required autofocus></label>
        <label class="field"><span class="field-label">Opis</span><textarea class="input" name="description" rows="3">${esc(p.description)}</textarea></label>
        <div class="grid-3">
          <label class="field"><span class="field-label">Obszar</span><select class="input" name="area">${UI.options([{ id: 'school', label: 'Szkoła' }, { id: 'private', label: 'Prywatne' }], p.area)}</select></label>
          <label class="field"><span class="field-label">Status</span><select class="input" name="status">${UI.options(S.PROJECT_STATUSES, p.status)}</select></label>
          ${UI.dateField('dueDate', p.dueDate, 'Termin', { chips: false, emptyHint: 'Bez terminu' })}
        </div>
        <fieldset class="fs"><legend>Kolor</legend><div class="swatches">${S.PROJECT_COLORS.map((c) => `<label class="swatch" style="--sw:${c}"><input type="radio" name="color" value="${c}" ${p.color === c ? 'checked' : ''}><span><span class="sr-only">${c}</span></span></label>`).join('')}</div></fieldset>
        <fieldset class="fs"><legend>Ikona</legend><div class="icon-picks">${S.PROJECT_ICONS.map((ic) => `<label class="icon-pick"><input type="radio" name="icon" value="${ic}" ${p.icon === ic ? 'checked' : ''}><span>${icon(ic)}<span class="sr-only">${ic}</span></span></label>`).join('')}</div></fieldset>
      </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('check')}${existing ? 'Zapisz' : 'Utwórz projekt'}</button>`,
      onSubmit: save
    });
    function save() {
      const f = m.el.querySelector('form');
      UI.clearErrors(f);
      const name = f.name.value.trim();
      const due = UI.readDateField(f, 'dueDate');
      if (!name) { UI.showFieldError(f, 'name', 'Podaj nazwę projektu.'); f.name.focus(); return; }
      if (!due.ok) { f.querySelector('[data-datefield]').classList.add('is-invalid'); return; }
      const saved = S.saveProject({ id: existing ? existing.id : undefined, name, description: f.description.value, area: f.area.value, status: f.status.value, dueDate: due.value, color: f.querySelector('[name=color]:checked').value, icon: f.querySelector('[name=icon]:checked').value });
      UI.toast(existing ? 'Zapisano projekt' : `Utworzono projekt „${saved.name}”`);
      m.close();
      if (!existing) location.hash = '#/project/' + saved.id;
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
  }

  Org.ProjectsView = { renderList, renderDetail, openEditor: openProjectEditor };
})(typeof window !== 'undefined' ? window : globalThis);
