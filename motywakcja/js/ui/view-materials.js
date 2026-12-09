/* =========================================================================
   view-materials.js — materiały i linki, linki wykryte w zadaniach,
   szybki notatnik z automatycznym zapisem.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const TABS = [
    { id: 'library', label: 'Materiały', icon: 'book' },
    { id: 'links', label: 'Linki z zadań', icon: 'link' },
    { id: 'notes', label: 'Notatnik', icon: 'note' }
  ];
  const f = { q: '', area: '', projectId: '', tag: '', fav: false };

  function render(main, params, query) {
    const tab = TABS.some((t) => t.id === (query && query.tab)) ? query.tab : 'library';
    main.innerHTML = `
      <section class="view view-materials">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('link')} Materiały i linki</div><h1 class="view-title">${esc(TABS.find((t) => t.id === tab).label)}</h1><p class="view-sub">Strony, dokumenty, nagrania i notatki w jednym miejscu. Linki otwierają się w nowej karcie.</p></div>
          <div class="head-actions"><button type="button" class="btn btn-primary" data-role="add">${icon('plus')}Dodaj materiał</button></div>
        </header>
        <nav class="tabs" aria-label="Sekcje">${TABS.map((t) => `<a class="tab ${t.id === tab ? 'is-active' : ''}" href="#/materials?tab=${t.id}" ${t.id === tab ? 'aria-current="page"' : ''}>${icon(t.icon)}${t.label}</a>`).join('')}</nav>
        <div data-role="body"></div>
      </section>`;
    const root = main.querySelector('.view-materials');
    const body = root.querySelector('[data-role=body]');
    if (tab === 'library') renderLibrary(body);
    if (tab === 'links') renderTaskLinks(body);
    if (tab === 'notes') renderNotes(body);
    root.querySelector('[data-role=add]').addEventListener('click', () => openEditor());
  }

  function filtered() {
    const tokens = U.norm(f.q).split(/\s+/).filter(Boolean);
    return S.get().materials.filter((m) => {
      if (f.area && m.area !== f.area) return false;
      if (f.projectId && m.projectId !== f.projectId) return false;
      if (f.tag && !m.tags.includes(f.tag)) return false;
      if (f.fav && !m.favorite) return false;
      if (tokens.length) {
        const p = S.getProject(m.projectId);
        const hay = U.norm([m.title, m.description, m.url, m.tags.join(' '), m.subcategory, p ? p.name : ''].join(' '));
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    }).sort((a, b) => (b.favorite - a.favorite) || b.createdAt - a.createdAt);
  }

  function renderLibrary(body) {
    const state = S.get();
    const tagsInUse = [...new Set(state.materials.flatMap((m) => m.tags))].sort((a, b) => a.localeCompare(b, 'pl'));
    body.innerHTML = `
      <div class="toolbar">
        <label class="search-inline"><span class="sr-only">Szukaj materiałów</span>${icon('search')}<input type="search" data-mf="q" value="${esc(f.q)}" placeholder="Szukaj w materiałach"></label>
        <select class="input input-sm" data-mf="area" aria-label="Obszar">${UI.options([{ id: 'school', label: 'Szkoła' }, { id: 'private', label: 'Prywatne' }], f.area, 'Szkoła i prywatne')}</select>
        <select class="input input-sm" data-mf="projectId" aria-label="Projekt">${UI.options(state.projects.map((p) => ({ id: p.id, label: p.name })), f.projectId, 'Wszystkie projekty')}</select>
        <select class="input input-sm" data-mf="tag" aria-label="Tag">${UI.options(tagsInUse, f.tag, 'Każdy tag')}</select>
        <label class="filter-check"><input type="checkbox" data-mf="fav" ${f.fav ? 'checked' : ''}><span>${icon('star')}Ulubione</span></label>
      </div>
      <div data-role="list"></div>`;
    const listEl = body.querySelector('[data-role=list]');
    const draw = () => {
      const items = filtered();
      listEl.innerHTML = items.length ? `<div class="material-grid">${items.map(materialCard).join('')}</div>`
        : UI.emptyState('book', state.materials.length ? 'Brak materiałów spełniających filtry' : 'Biblioteka materiałów jest pusta', state.materials.length ? 'Zmień filtry wyszukiwania.' : 'Dodaj link do strony, dokumentu Google, nagrania lub pliku. Możesz też zapisać linki wykryte w zadaniach.', state.materials.length ? '' : `<a class="btn btn-soft" href="#/materials?tab=links">${icon('link')}Zobacz linki z zadań</a>`);
    };
    draw();
    body.addEventListener('input', U.debounce((e) => { if (e.target.dataset.mf === 'q') { f.q = e.target.value; draw(); } }, 150));
    body.addEventListener('change', (e) => {
      const k = e.target.dataset.mf;
      if (!k || k === 'q') return;
      f[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      draw();
    });
    body.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.matFav) S.toggleFavorite(b.dataset.matFav);
      if (b.dataset.matEdit) openEditor(b.dataset.matEdit);
      if (b.dataset.matDelete) {
        const entry = S.moveToTrash('material', b.dataset.matDelete);
        if (entry) UI.toast(`Przeniesiono do kosza: „${entry.item.title}”`, { action: { label: 'Cofnij', fn: () => S.restoreFromTrash(entry.id) } });
      }
    });
  }
  function materialCard(m) {
    const p = S.getProject(m.projectId);
    const t = m.taskId ? S.getTask(m.taskId) : null;
    return `
      <article class="material-card area-edge-${m.area}">
        <div class="mat-top">
          <span class="mat-ico">${icon(m.url ? (/youtu/.test(m.url) ? 'film' : /docs\.google|drive\.google|\.pdf|\.docx?/i.test(m.url) ? 'file' : 'link') : 'note')}</span>
          <div class="mat-head">
            <h2 class="mat-title">${esc(m.title)}</h2>
            ${m.url ? `<span class="mat-host">${esc(U.hostOf(m.url))}</span>` : ''}
          </div>
          <button type="button" class="icon-btn sm ${m.favorite ? 'is-fav' : ''}" data-mat-fav="${esc(m.id)}" aria-pressed="${m.favorite}" aria-label="${m.favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}">${icon(m.favorite ? 'starFill' : 'star')}</button>
        </div>
        ${m.description ? `<div class="rich-text mat-desc">${U.linkify(m.description)}</div>` : ''}
        <div class="task-meta">${UI.areaBadge(m.area, m.subcategory)}${p ? UI.projectChip(p.id) : ''}${t ? `<button type="button" class="meta-item linklike" data-action="open-task" data-id="${esc(t.id)}">${icon('list')}${esc(t.title.slice(0, 40))}</button>` : ''}</div>
        ${UI.tagsHtml(m.tags)}
        <div class="mat-foot">
          <span class="muted small">Dodano ${U.fmtDate(U.isoFromTimestamp(m.createdAt))}</span>
          <span class="mat-actions">
            ${m.url ? `<a class="btn btn-primary sm" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${icon('external')}Otwórz</a>` : ''}
            <button type="button" class="icon-btn sm" data-mat-edit="${esc(m.id)}" aria-label="Edytuj materiał">${icon('edit')}</button>
            <button type="button" class="icon-btn sm" data-mat-delete="${esc(m.id)}" aria-label="Usuń materiał">${icon('trash')}</button>
          </span>
        </div>
      </article>`;
  }

  /** Linki zebrane automatycznie z opisów, notatek i pól linków w zadaniach. */
  function collectTaskLinks() {
    const saved = new Set(S.get().materials.map((m) => m.url));
    const rows = [];
    S.get().tasks.forEach((t) => {
      const urls = new Set(t.links.map((l) => l.url));
      U.extractUrls(t.description + '\n' + t.notes).forEach((u) => { const s = U.safeUrl(u); if (s) urls.add(s); });
      urls.forEach((url) => rows.push({ url, task: t, saved: saved.has(url), title: (t.links.find((l) => l.url === url) || {}).title || '' }));
    });
    return rows;
  }
  function renderTaskLinks(body) {
    const rows = collectTaskLinks();
    const byTask = {};
    rows.forEach((r) => { (byTask[r.task.id] = byTask[r.task.id] || []).push(r); });
    body.innerHTML = rows.length ? `
      <p class="muted">Motywakcja automatycznie wykrywa adresy URL w opisach, notatkach i linkach zadań (${rows.length} ${U.plural(rows.length, 'link', 'linki', 'linków')}). Zapisz ważne jako materiał, aby dodać opis, tagi i oznaczyć jako ulubione.</p>
      <div class="link-groups">${Object.values(byTask).map((list) => `
        <section class="card">
          <h2 class="card-title"><button type="button" class="linklike" data-action="open-task" data-id="${esc(list[0].task.id)}">${esc(list[0].task.title)}</button>${list[0].task.status === 'done' ? ' <span class="badge ok">Wykonane</span>' : ''}</h2>
          <ul class="url-list">${list.map((r) => `
            <li>
              <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" class="url-link">${icon('external')}<span><strong>${esc(r.title || U.hostOf(r.url))}</strong><small>${esc(r.url)}</small></span></a>
              ${r.saved ? `<span class="badge ok">${icon('check')}Zapisany</span>` : `<button type="button" class="btn btn-soft sm" data-save-url="${esc(r.url)}" data-task="${esc(r.task.id)}">${icon('save')}Zapisz jako materiał</button>`}
            </li>`).join('')}</ul>
        </section>`).join('')}</div>`
      : UI.emptyState('link', 'Brak linków w zadaniach', 'Gdy wkleisz adres strony w opisie lub notatkach zadania, pojawi się tutaj.');
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-save-url]');
      if (!b) return;
      const t = S.getTask(b.dataset.task);
      openEditor(null, { url: b.dataset.saveUrl, taskId: t ? t.id : '', area: t ? t.area : 'school', projectId: t ? t.projectId : '', title: U.hostOf(b.dataset.saveUrl) });
    });
  }

  function renderNotes(body) {
    body.innerHTML = `
      <section class="card notepad">
        <h2 class="card-title">${icon('note')}Notatnik <span class="save-state muted small" data-role="note-state" aria-live="polite">Zapisano</span></h2>
        <label class="sr-only" for="notepad">Notatnik</label>
        <textarea id="notepad" class="input notes-area big" data-role="notes" placeholder="Pisz swobodnie — tekst zapisuje się automatycznie podczas pisania. To ten sam notatnik co „Szybkie notatki” na pulpicie.">${esc(S.get().notes)}</textarea>
        <div class="notepad-foot"><span class="muted small" data-role="count"></span>
          <button type="button" class="btn btn-ghost sm" data-role="note-task">${icon('plus')}Utwórz zadanie z zaznaczenia</button></div>
        <div class="notes-box"><div class="mini-label">Linki w notatniku</div><div class="rich-text" data-role="links"></div></div>
      </section>`;
    const ta = body.querySelector('[data-role=notes]');
    Org.DashboardView.bindNotes(ta, body.querySelector('[data-role=note-state]'));
    const info = () => {
      const words = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
      body.querySelector('[data-role=count]').textContent = `${words} ${U.plural(words, 'słowo', 'słowa', 'słów')} · ${ta.value.length} znaków`;
      const urls = U.extractUrls(ta.value);
      body.querySelector('[data-role=links]').innerHTML = urls.length ? urls.map((u) => U.linkify(u)).join('<br>') : '<span class="muted small">Brak linków.</span>';
    };
    ta.addEventListener('input', U.debounce(info, 300));
    info();
    body.querySelector('[data-role=note-task]').addEventListener('click', () => {
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim();
      if (!sel) { UI.toast('Zaznacz fragment notatki, z którego chcesz utworzyć zadanie', { type: 'info' }); return; }
      const { title, description } = Org.Import.splitText(sel);
      Org.TaskEditor.open({ defaults: { title, description }, mode: 'full' });
    });
  }

  function openEditor(id, defaults) {
    const state = S.get();
    const existing = id ? state.materials.find((m) => m.id === id) : null;
    const m = existing || S.normalizeMaterial(Object.assign({ title: '' }, defaults || {}));
    if (!existing && defaults && defaults.title) m.title = defaults.title;
    if (!existing && !(defaults && defaults.title)) m.title = '';
    const tasks = state.tasks.filter((t) => !t.archived).sort((a, b) => a.title.localeCompare(b.title, 'pl'));
    const modal = UI.openModal({
      title: existing ? 'Edytuj materiał' : 'Nowy materiał', size: 'md',
      body: `<form class="form" novalidate>
        <label class="field"><span class="field-label">Adres URL</span><input class="input" name="url" value="${esc(m.url)}" placeholder="https://…" ${existing ? '' : 'autofocus'}></label>
        <label class="field"><span class="field-label">Tytuł materiału <span class="req" aria-hidden="true">*</span></span><input class="input" name="title" value="${esc(m.title)}" maxlength="300" required></label>
        <label class="field"><span class="field-label">Opis</span><textarea class="input" name="description" rows="3">${esc(m.description)}</textarea></label>
        <div class="grid-2">
          <label class="field"><span class="field-label">Obszar</span><select class="input" name="area">${UI.options([{ id: 'school', label: 'Szkoła' }, { id: 'private', label: 'Prywatne' }], m.area)}</select></label>
          <label class="field"><span class="field-label">Kategoria</span><select class="input" name="subcategory">${UI.options(S.subcategories(m.area), m.subcategory, '— brak —')}</select></label>
        </div>
        <div class="grid-2">
          <label class="field"><span class="field-label">Projekt</span><select class="input" name="projectId">${UI.projectOptions(m.projectId)}</select></label>
          <label class="field"><span class="field-label">Powiązane zadanie</span><select class="input" name="taskId">${UI.options(tasks.map((t) => ({ id: t.id, label: t.title.slice(0, 80) })), m.taskId, '— brak —')}</select></label>
        </div>
        <label class="field"><span class="field-label">Tagi (oddziel przecinkami)</span><input class="input" name="tags" value="${esc(m.tags.join(', '))}" list="mat-tags"><datalist id="mat-tags">${state.tags.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></label>
        <label class="filter-check"><input type="checkbox" name="favorite" ${m.favorite ? 'checked' : ''}><span>${icon('star')}Ulubiony</span></label>
        <p class="form-error" role="alert" hidden></p>
      </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('check')}Zapisz</button>`,
      onSubmit: save
    });
    const form = modal.el.querySelector('form');
    form.area.addEventListener('change', () => { form.subcategory.innerHTML = UI.options(S.subcategories(form.area.value), '', '— brak —'); });
    form.url.addEventListener('blur', () => { if (!form.title.value.trim() && U.safeUrl(form.url.value)) form.title.value = U.hostOf(form.url.value); });
    function save() {
      UI.clearErrors(form);
      const err = form.querySelector('.form-error');
      err.hidden = true;
      const urlRaw = form.url.value.trim();
      const url = U.safeUrl(urlRaw);
      if (urlRaw && !url) { UI.showFieldError(form, 'url', 'Niepoprawny adres. Dozwolone: http, https, mailto, file.'); return; }
      const title = form.title.value.trim() || (url ? U.hostOf(url) : '');
      if (!title) { UI.showFieldError(form, 'title', 'Podaj tytuł lub adres URL.'); return; }
      try {
        S.saveMaterial({ id: existing ? existing.id : undefined, url, title, description: form.description.value, area: form.area.value, subcategory: form.subcategory.value, projectId: form.projectId.value, taskId: form.taskId.value, tags: form.tags.value, favorite: form.favorite.checked });
        UI.toast(existing ? 'Zapisano materiał' : 'Dodano materiał');
        modal.close();
      } catch (e) { err.textContent = e.message; err.hidden = false; }
    }
    modal.el.querySelector('[data-close]').addEventListener('click', () => modal.close());
    modal.el.querySelector('[data-ok]').addEventListener('click', save);
  }

  Org.MaterialsView = { render, openEditor, collectTaskLinks };
})(typeof window !== 'undefined' ? window : globalThis);
