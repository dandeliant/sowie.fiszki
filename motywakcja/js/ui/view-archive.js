/* =========================================================================
   view-archive.js — archiwum (zadania i projekty) oraz kosz z możliwością
   przywrócenia i trwałego usunięcia po potwierdzeniu.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const TYPE_LABEL = { task: 'Zadanie', project: 'Projekt', material: 'Materiał', loan: 'Rzecz pożyczona', lesson: 'Lekcja w planie' };
  const TYPE_ICON = { task: 'list', project: 'folder', material: 'book', loan: 'handshake', lesson: 'school' };

  function render(main, params, query) {
    const tab = query && query.tab === 'trash' ? 'trash' : query && query.tab === 'done' ? 'done' : 'archived';
    const state = S.get();
    main.innerHTML = `
      <nav class="tabs tabs-top" aria-label="Sekcje">
        <a class="tab ${tab === 'archived' ? 'is-active' : ''}" href="#/archive" ${tab === 'archived' ? 'aria-current="page"' : ''}>${icon('archive')}Zarchiwizowane<span class="count-pill">${state.tasks.filter((t) => t.archived).length + state.projects.filter((p) => p.archived).length}</span></a>
        <a class="tab ${tab === 'done' ? 'is-active' : ''}" href="#/archive?tab=done" ${tab === 'done' ? 'aria-current="page"' : ''}>${icon('check')}Wykonane<span class="count-pill">${state.tasks.filter((t) => t.status === 'done').length}</span></a>
        <a class="tab ${tab === 'trash' ? 'is-active' : ''}" href="#/archive?tab=trash" ${tab === 'trash' ? 'aria-current="page"' : ''}>${icon('trash')}Kosz<span class="count-pill">${state.trash.length}</span></a>
      </nav>
      <div data-role="body"></div>`;
    const body = main.querySelector('[data-role=body]');
    if (tab === 'done') {
      return Org.TaskList.mount(body, {
        key: 'done', title: 'Wykonane zadania', kicker: `${icon('check')} Archiwum`, fixedFilters: { status: 'done', includeArchived: true }, sort: 'created',
        modes: ['list', 'table', 'cards'], emptyTitle: 'Brak wykonanych zadań', emptyText: 'Ukończone zadania pojawią się tutaj.', emptyIcon: 'check'
      });
    }
    if (tab === 'archived') {
      const archivedProjects = state.projects.filter((p) => p.archived);
      body.innerHTML = `<div data-role="projects"></div><div data-role="tasks"></div>`;
      if (archivedProjects.length) {
        body.querySelector('[data-role=projects]').innerHTML = `<section class="card mb"><h2 class="card-title">${icon('folder')}Zarchiwizowane projekty</h2><ul class="simple-list">${archivedProjects.map((p) => `<li><a href="#/project/${esc(p.id)}">${esc(p.name)}</a><button type="button" class="btn btn-soft sm" data-unarchive-project="${esc(p.id)}">${icon('restore')}Przywróć</button></li>`).join('')}</ul></section>`;
        body.querySelector('[data-role=projects]').addEventListener('click', (e) => {
          const b = e.target.closest('[data-unarchive-project]');
          if (b) { S.saveProject({ id: b.dataset.unarchiveProject, archived: false }); UI.toast('Przywrócono projekt'); }
        });
      }
      return Org.TaskList.mount(body.querySelector('[data-role=tasks]'), {
        key: 'archive', title: 'Archiwum', kicker: `${icon('archive')} Archiwum`, subtitle: 'Zadania ukryte z bieżących list. Przywróć je z menu „…” przy zadaniu.',
        fixedFilters: { includeArchived: true, showDone: true }, extraFilter: (t) => t.archived,
        modes: ['list', 'table', 'cards'], emptyTitle: 'Archiwum jest puste', emptyText: 'Zadania przeniesione do archiwum pojawią się tutaj.', emptyIcon: 'archive'
      });
    }
    renderTrash(body);
    return null;
  }

  function trashTitle(entry) {
    const it = entry.item;
    if (entry.type === 'loan') return it.item;
    if (entry.type === 'project') return it.name;
    if (entry.type === 'lesson') return `${U.cap(U.DAY_NAMES[it.day - 1])} ${it.start}–${it.end}${S.className(it.classId) ? ', klasa ' + S.className(it.classId) : ''}`;
    return it.title;
  }
  function renderTrash(body) {
    const state = S.get();
    const days = state.settings.trashRetentionDays;
    body.innerHTML = `
      <section class="view">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('trash')} Archiwum</div><h1 class="view-title">Kosz</h1><p class="view-sub">Elementy są automatycznie usuwane po ${days} ${U.plural(days, 'dniu', 'dniach', 'dniach')} (zmienisz to w ustawieniach).</p></div>
          <div class="head-actions">${state.trash.length ? `<button type="button" class="btn btn-ghost danger-text" data-role="empty">${icon('trash')}Opróżnij kosz</button>` : ''}</div>
        </header>
        ${state.trash.length ? `<ul class="trash-list">${state.trash.map((e) => {
      const left = Math.max(0, days - Math.floor((Date.now() - e.deletedAt) / 86400000));
      return `<li class="trash-item">
            <span class="trash-ico">${icon(TYPE_ICON[e.type])}</span>
            <div class="trash-main"><strong>${esc(trashTitle(e))}</strong><span class="muted small">${TYPE_LABEL[e.type]} · usunięto ${U.fmtDateTime(e.deletedAt)} · zostanie ${left} ${U.plural(left, 'dzień', 'dni', 'dni')}</span></div>
            <button type="button" class="btn btn-soft sm" data-restore="${esc(e.id)}">${icon('restore')}Przywróć</button>
            <button type="button" class="icon-btn sm" data-purge="${esc(e.id)}" aria-label="Usuń trwale: ${esc(trashTitle(e))}">${icon('x')}</button>
          </li>`;
    }).join('')}</ul>` : UI.emptyState('trash', 'Kosz jest pusty', 'Usunięte zadania, projekty i materiały trafiają tutaj — możesz je przywrócić.')}
      </section>`;
    body.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.restore) {
        const entry = S.restoreFromTrash(b.dataset.restore);
        if (entry) UI.toast(`Przywrócono: ${trashTitle(entry)}`);
      }
      if (b.dataset.purge) {
        const entry = S.get().trash.find((x) => x.id === b.dataset.purge);
        const ok = await UI.confirm({ title: 'Usunąć trwale?', message: `„${trashTitle(entry)}” zostanie usunięte bez możliwości przywrócenia.`, confirmLabel: 'Usuń trwale', danger: true });
        if (ok) { S.deleteFromTrash(entry.id); UI.toast('Usunięto trwale'); }
      }
      if (b.dataset.role === 'empty') {
        const ok = await UI.confirm({ title: 'Opróżnić kosz?', message: `Wszystkie elementy (${S.get().trash.length}) zostaną trwale usunięte. Tej operacji nie można cofnąć.`, confirmLabel: 'Opróżnij kosz', danger: true });
        if (ok) { S.emptyTrash(); UI.toast('Kosz został opróżniony'); }
      }
    });
  }

  Org.ArchiveView = { render };
})(typeof window !== 'undefined' ? window : globalThis);
