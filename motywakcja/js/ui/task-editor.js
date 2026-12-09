/* =========================================================================
   task-editor.js — dodawanie/edycja zadań (tryb szybki i pełny),
   panel szczegółów zadania oraz wspólne akcje na zadaniach.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, UI = Org.UI, icon = Org.icon, esc = U.esc;
  const actions = Org.actions;

  const ESTIMATES = [0, 5, 10, 15, 30, 45, 60, 90, 120, 180, 240];

  /* ---------- Edytor ---------- */
  function openTaskEditor(opts) {
    opts = opts || {};
    const st = S.get();
    const existing = opts.taskId ? S.getTask(opts.taskId) : null;
    const t = existing ? JSON.parse(JSON.stringify(existing)) : S.normalizeTask(Object.assign({ title: '', dueDate: '', area: 'school', priority: 'normal' }, opts.defaults || {}));
    if (!existing) t.title = (opts.defaults && opts.defaults.title) || '';
    let mode = existing ? 'full' : (opts.mode || localStorageGet('organizer.editorMode') || 'quick');
    const people = S.allPeople();

    const body = `
    <form class="form task-form mode-${mode}" novalidate autocomplete="off">
      <div class="seg mode-switch" role="tablist" aria-label="Tryb formularza">
        <button type="button" role="tab" class="seg-btn" data-mode="quick" aria-selected="${mode === 'quick'}">${icon('bolt')}Szybkie dodawanie</button>
        <button type="button" role="tab" class="seg-btn" data-mode="full" aria-selected="${mode === 'full'}">${icon('layers')}Pełne dodawanie</button>
      </div>

      <label class="field">
        <span class="field-label">Tytuł zadania <span class="req" aria-hidden="true">*</span></span>
        <input class="input input-lg" name="title" value="${esc(t.title)}" maxlength="500" required placeholder="Co trzeba zrobić?" autofocus>
      </label>

      <div class="grid-2">
        ${UI.dateField('dueDate', t.dueDate, 'Termin wykonania')}
        <div class="field">
          <span class="field-label" id="area-lbl">Kategoria główna</span>
          <div class="seg area-seg" role="radiogroup" aria-labelledby="area-lbl">
            ${['school', 'private'].map((a) => `<label class="seg-radio area-${a}"><input type="radio" name="area" value="${a}" ${t.area === a ? 'checked' : ''}><span>${icon(a === 'school' ? 'school' : 'home')}${S.AREAS[a]}</span></label>`).join('')}
          </div>
          <label class="field mt-s"><span class="field-label">Podkategoria</span>
            <select class="input" name="subcategory">${subcatOptions(t.area, t.subcategory)}</select>
          </label>
        </div>
      </div>

      <div class="field">
        <span class="field-label" id="prio-lbl">Priorytet</span>
        <div class="seg prio-seg" role="radiogroup" aria-labelledby="prio-lbl">
          ${S.PRIORITIES.map((p) => `<label class="seg-radio prio-opt-${p.id}"><input type="radio" name="priority" value="${p.id}" ${t.priority === p.id ? 'checked' : ''}><span>${icon(UI.PRIO_ICON[p.id])}${p.label}</span></label>`).join('')}
        </div>
        <label class="field full-only mt-s" ${Org.Progress && !Org.Progress.enabled() ? 'hidden' : ''}><span class="field-label">Punkty XP za ukończenie</span>
          <select class="input input-sm" name="points">${pointsOptions(t.points)}</select>
        </label>
      </div>

      <div class="full-only">
        <label class="field"><span class="field-label">Opis</span>
          <textarea class="input" name="description" rows="4" placeholder="Szczegóły, kontekst, adresy stron — linki staną się klikalne">${esc(t.description)}</textarea>
        </label>

        <fieldset class="fs"><legend>${icon('folder')}Organizacja</legend>
          <div class="grid-3">
            <label class="field"><span class="field-label">Projekt</span><select class="input" name="projectId">${UI.projectOptions(t.projectId)}<option value="__new">+ Nowy projekt…</option></select></label>
            <label class="field school-only"><span class="field-label">Klasa / grupa</span><select class="input" name="classId">${UI.options(st.classes.map((c) => ({ id: c.id, label: c.name + (c.workplaceId ? ' — ' + S.workplaceName(c.workplaceId) : '') })), t.classId, 'Brak')}</select></label>
            <label class="field"><span class="field-label">Status</span><select class="input" name="status">${UI.options(S.STATUSES, t.status)}</select></label>
          </div>
          <div class="grid-3">
            <label class="field"><span class="field-label">Miejsce wykonania</span><input class="input" name="location" value="${esc(t.location)}" maxlength="200" placeholder="np. szkoła, dom"></label>
            <label class="field"><span class="field-label">Osoba powiązana</span><input class="input" name="person" value="${esc(t.person)}" maxlength="200" list="people-list" placeholder="np. dyrektor, wicedyrektor"><datalist id="people-list">${people.map((p) => `<option value="${esc(p)}">`).join('')}</datalist></label>
            <label class="field check-field"><input type="checkbox" name="important" ${t.important ? 'checked' : ''}><span>${icon('star')}Oznacz jako ważne</span></label>
          </div>
        </fieldset>

        <fieldset class="fs"><legend>${icon('calendar')}Czas i powtarzanie</legend>
          <div class="grid-3">
            ${UI.dateField('startDate', t.startDate, 'Data rozpoczęcia', { chips: false, emptyHint: 'Nie ustawiono' })}
            <label class="field"><span class="field-label">Godzina</span><input class="input" type="time" name="time" value="${esc(t.time)}"></label>
            <label class="field"><span class="field-label">Do godziny</span><input class="input" type="time" name="endTime" value="${esc(t.endTime)}"></label>
          </div>
          <div class="grid-3">
            <label class="field"><span class="field-label">Przewidywany czas</span><select class="input" name="estimate">${ESTIMATES.concat(ESTIMATES.includes(t.estimate) ? [] : [t.estimate]).map((m) => `<option value="${m}" ${m === t.estimate ? 'selected' : ''}>${m ? U.fmtDuration(m) : 'Nie określono'}</option>`).join('')}</select></label>
            <div class="field"><span class="field-label" id="en-lbl">Poziom energii</span>
              <div class="seg" role="radiogroup" aria-labelledby="en-lbl">${S.ENERGY.map((e) => `<label class="seg-radio"><input type="radio" name="energy" value="${e.id}" ${t.energy === e.id ? 'checked' : ''}><span>${'<i class="en-dot"></i>'.repeat(e.weight)}${e.label}</span></label>`).join('')}</div>
            </div>
            <div class="field"><span class="field-label">Przypomnienie</span>
              <div class="inline-row">
                <label class="check-inline"><input type="checkbox" name="reminderEnabled" ${t.reminder.enabled ? 'checked' : ''}> Włącz</label>
                <select class="input input-sm" name="reminderDays" aria-label="Kiedy przypomnieć">${[0, 1, 2, 3, 7].map((d) => `<option value="${d}" ${t.reminder.daysBefore === d ? 'selected' : ''}>${d === 0 ? 'w dniu terminu' : d === 1 ? 'dzień wcześniej' : `${d} dni wcześniej`}</option>`).join('')}</select>
              </div>
            </div>
          </div>
          <div class="grid-2">
            <label class="field"><span class="field-label">Powtarzanie</span><select class="input" name="recurrenceType">${UI.options(S.RECURRENCE, t.recurrence.type)}</select></label>
            <div class="field rec-extra">
              <div class="rec-days" ${t.recurrence.type === 'daysOfWeek' ? '' : 'hidden'}>
                <span class="field-label">Dni tygodnia</span>
                <div class="day-picks">${U.DAY_SHORT.map((d, i) => `<label class="day-pick"><input type="checkbox" name="recDays" value="${i + 1}" ${t.recurrence.days.includes(i + 1) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
              </div>
              <div class="rec-custom inline-row" ${t.recurrence.type === 'custom' ? '' : 'hidden'}>
                <span class="field-label">Co</span>
                <input class="input input-sm" type="number" min="1" max="365" name="recInterval" value="${t.recurrence.interval}" aria-label="Interwał">
                <select class="input input-sm" name="recUnit" aria-label="Jednostka">${UI.options([{ id: 'day', label: 'dni' }, { id: 'week', label: 'tygodni' }, { id: 'month', label: 'miesięcy' }, { id: 'year', label: 'lat' }], t.recurrence.unit)}</select>
              </div>
            </div>
          </div>
        </fieldset>

        <fieldset class="fs"><legend>${icon('list')}Kroki / podzadania</legend>
          <ul class="edit-list subtask-edit">${t.subtasks.map(subtaskEditRow).join('')}</ul>
          <div class="inline-row"><input class="input" data-role="new-subtask" placeholder="Dodaj krok i naciśnij Enter" maxlength="500" aria-label="Nowy krok"><button type="button" class="btn btn-soft" data-role="add-subtask">${icon('plus')}Dodaj</button></div>
        </fieldset>

        <fieldset class="fs"><legend>${icon('tag')}Tagi i linki</legend>
          <div class="field"><span class="field-label">Tagi</span>
            <div class="tag-input" data-role="tags">${t.tags.map(tagChip).join('')}<input list="tags-list" data-role="tag-entry" placeholder="wpisz tag, Enter" aria-label="Dodaj tag" maxlength="60"></div>
            <datalist id="tags-list">${st.tags.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
          </div>
          <div class="field"><span class="field-label">Linki</span>
            <ul class="edit-list link-edit">${t.links.map(linkEditRow).join('')}</ul>
            <button type="button" class="btn btn-soft" data-role="add-link">${icon('link')}Dodaj link</button>
          </div>
        </fieldset>

        <label class="field"><span class="field-label">Notatki</span>
          <textarea class="input" name="notes" rows="4" placeholder="Luźne notatki, pomysły, ustalenia">${esc(t.notes)}</textarea>
        </label>
        ${existing ? `<p class="muted small meta-dates">Utworzono: ${U.fmtDateTime(existing.createdAt)} · Ostatnia zmiana: ${U.fmtDateTime(existing.updatedAt)}${existing.completedAt ? ' · Ukończono: ' + U.fmtDateTime(existing.completedAt) : ''}</p>` : ''}
      </div>
      <p class="form-error" role="alert" hidden></p>
    </form>`;

    const modal = UI.openModal({
      title: existing ? 'Edytuj zadanie' : 'Nowe zadanie', size: 'lg', kicker: existing ? esc(S.AREAS[existing.area]) : 'Dodawanie',
      body,
      footer: `<span class="foot-hint"><kbd>Ctrl</kbd>+<kbd>S</kbd> zapisuje</span><button type="button" class="btn btn-ghost" data-role="cancel">Anuluj</button><button type="button" class="btn btn-primary" data-role="save">${icon('check')}${existing ? 'Zapisz zmiany' : 'Dodaj zadanie'}</button>`,
      onSubmit: submit
    });
    const form = modal.el.querySelector('form');
    const q = (sel) => form.querySelector(sel);

    function setMode(m) {
      mode = m;
      form.classList.toggle('mode-quick', m === 'quick');
      form.classList.toggle('mode-full', m === 'full');
      form.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === m));
      if (!existing) localStorageSet('organizer.editorMode', m);
    }
    function syncAreaVisibility() {
      const area = q('[name=area]:checked').value;
      form.querySelectorAll('.school-only').forEach((el) => { el.hidden = area !== 'school'; });
    }
    syncAreaVisibility();

    form.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mode) setMode(b.dataset.mode);
      if (b.dataset.role === 'add-subtask') addSubtaskFromInput();
      if (b.dataset.role === 'remove-row') b.closest('li').remove();
      if (b.dataset.role === 'add-link') { q('.link-edit').insertAdjacentHTML('beforeend', linkEditRow({ title: '', url: '' })); q('.link-edit li:last-child input[name=linkUrl]').focus(); }
      if (b.dataset.role === 'remove-tag') b.closest('.tag-chip').remove();
    });
    form.addEventListener('change', async (e) => {
      const el = e.target;
      if (el.name === 'area') {
        const sel = q('[name=subcategory]');
        sel.innerHTML = subcatOptions(el.value, '');
        syncAreaVisibility();
      }
      if (el.name === 'subcategory' && el.value === '__new') {
        const area = q('[name=area]:checked').value;
        const name = await UI.prompt({ title: `Nowa podkategoria (${S.AREAS[area]})`, label: 'Nazwa podkategorii', confirmLabel: 'Dodaj' });
        if (name) { try { S.addCategory(area, name); UI.toast(`Dodano kategorię „${name}”`); } catch (err) { UI.toast(err.message, { type: 'error' }); } }
        el.innerHTML = subcatOptions(area, name && S.subcategories(area).includes(name) ? name : '');
      }
      if (el.name === 'projectId' && el.value === '__new') {
        const name = await UI.prompt({ title: 'Nowy projekt', label: 'Nazwa projektu', confirmLabel: 'Utwórz' });
        let id = '';
        if (name) { const p = S.saveProject({ name, area: q('[name=area]:checked').value }); id = p.id; UI.toast(`Utworzono projekt „${name}”`); }
        el.innerHTML = UI.projectOptions(id) + '<option value="__new">+ Nowy projekt…</option>';
      }
      if (el.name === 'recurrenceType') {
        q('.rec-days').hidden = el.value !== 'daysOfWeek';
        q('.rec-custom').hidden = el.value !== 'custom';
      }
    });
    form.addEventListener('keydown', (e) => {
      if (e.target.dataset.role === 'new-subtask' && e.key === 'Enter') { e.preventDefault(); addSubtaskFromInput(); }
      if (e.target.dataset.role === 'tag-entry') {
        if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTagFromInput(); }
        if (e.key === 'Backspace' && !e.target.value) { const chips = form.querySelectorAll('.tag-chip'); if (chips.length) chips[chips.length - 1].remove(); }
      }
      if (e.key === 'Enter' && e.target.name === 'title') { e.preventDefault(); submit(); }
    });
    q('[data-role=tag-entry]').addEventListener('blur', addTagFromInput);
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    modal.el.querySelector('[data-role=save]').addEventListener('click', submit);
    modal.el.querySelector('[data-role=cancel]').addEventListener('click', () => modal.close());

    function addSubtaskFromInput() {
      const input = q('[data-role=new-subtask]');
      const v = input.value.trim();
      if (!v) return;
      q('.subtask-edit').insertAdjacentHTML('beforeend', subtaskEditRow({ id: '', title: v, done: false }));
      input.value = '';
      input.focus();
    }
    function addTagFromInput() {
      const input = q('[data-role=tag-entry]');
      const v = input.value.replace(/,/g, '').trim().replace(/^#/, '');
      if (!v) return;
      const exists = Array.from(form.querySelectorAll('.tag-chip')).some((c) => c.dataset.tag === v);
      if (!exists) input.insertAdjacentHTML('beforebegin', tagChip(v));
      input.value = '';
    }

    function submit() {
      UI.clearErrors(form);
      addTagFromInput();
      const errBox = form.querySelector('.form-error');
      errBox.hidden = true;
      const title = q('[name=title]').value.trim();
      const due = UI.readDateField(form, 'dueDate');
      const start = UI.readDateField(form, 'startDate');
      let ok = true;
      if (!title) { UI.showFieldError(form, 'title', 'Podaj tytuł zadania.'); ok = false; }
      if (!due.ok) { q('[data-datefield=dueDate]').classList.add('is-invalid'); ok = false; }
      if (!start.ok) { q('[data-datefield=startDate]').classList.add('is-invalid'); ok = false; }
      if (start.ok && due.ok && start.value && due.value && start.value > due.value) { errBox.textContent = 'Data rozpoczęcia nie może być późniejsza niż termin.'; errBox.hidden = false; ok = false; }
      const time = q('[name=time]').value, endTime = q('[name=endTime]').value;
      if (time && endTime && endTime <= time) { errBox.textContent = 'Godzina zakończenia musi być późniejsza niż godzina rozpoczęcia.'; errBox.hidden = false; ok = false; }
      const linkRows = Array.from(form.querySelectorAll('.link-edit li'));
      const links = [];
      linkRows.forEach((li) => {
        const url = li.querySelector('[name=linkUrl]').value.trim();
        if (!url) return;
        if (!U.safeUrl(url)) { li.classList.add('is-invalid'); errBox.textContent = 'Niepoprawny adres linku (dozwolone http, https, mailto, file).'; errBox.hidden = false; ok = false; return; }
        links.push({ id: li.dataset.id || undefined, title: li.querySelector('[name=linkTitle]').value.trim(), url });
      });
      const recType = q('[name=recurrenceType]').value;
      const recDays = Array.from(form.querySelectorAll('[name=recDays]:checked')).map((x) => +x.value);
      if (recType === 'daysOfWeek' && !recDays.length) { errBox.textContent = 'Wybierz przynajmniej jeden dzień tygodnia dla powtarzania.'; errBox.hidden = false; ok = false; }
      if (!ok) {
        if (form.querySelector('.full-only .is-invalid') || !errBox.hidden) setMode('full');
        const firstInvalid = form.querySelector('.is-invalid input, .is-invalid');
        if (firstInvalid && firstInvalid.focus) firstInvalid.focus();
        return;
      }
      const data = {
        title, dueDate: due.value, area: q('[name=area]:checked').value, priority: q('[name=priority]:checked').value,
        subcategory: q('[name=subcategory]').value === '__new' ? '' : q('[name=subcategory]').value
      };
      if (mode === 'full' || existing) {
        Object.assign(data, {
          description: q('[name=description]').value,
          projectId: q('[name=projectId]').value === '__new' ? '' : q('[name=projectId]').value,
          classId: data.area === 'school' ? q('[name=classId]').value : '',
          status: q('[name=status]').value, location: q('[name=location]').value.trim(), person: q('[name=person]').value.trim(),
          important: q('[name=important]').checked, startDate: start.value, time, endTime,
          estimate: +q('[name=estimate]').value, energy: q('[name=energy]:checked').value, points: +q('[name=points]').value || 0,
          reminder: { enabled: q('[name=reminderEnabled]').checked, daysBefore: +q('[name=reminderDays]').value },
          recurrence: { type: recType, days: recDays, interval: +q('[name=recInterval]').value || 1, unit: q('[name=recUnit]').value },
          subtasks: Array.from(form.querySelectorAll('.subtask-edit li')).map((li) => ({ id: li.dataset.id || undefined, title: li.querySelector('[name=subTitle]').value, done: li.querySelector('[name=subDone]').checked })),
          tags: Array.from(form.querySelectorAll('.tag-chip')).map((c) => c.dataset.tag),
          links, notes: q('[name=notes]').value
        });
      } else if (opts.defaults) {
        ['projectId', 'classId', 'time', 'status'].forEach((k) => { if (opts.defaults[k]) data[k] = opts.defaults[k]; });
      }
      try {
        if (existing) {
          const res = S.updateTask(existing.id, data);
          UI.toast('Zapisano zmiany');
          if (res.spawned) UI.toast(`Utworzono następne wystąpienie: ${U.fmtDate(res.spawned.dueDate)}`, { type: 'info' });
        } else {
          const nt = S.addTask(data);
          UI.toast(`Dodano zadanie „${nt.title}”${nt.dueDate ? ' na ' + U.fmtDate(nt.dueDate) : ''}`, { action: { label: 'Otwórz', fn: () => openTaskDetails(nt.id) } });
        }
        modal.close(true);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.hidden = false;
      }
    }
    return modal;
  }

  /** Punkty XP jak w „Motywacji bez granic”: 0 = automatycznie wg priorytetu. */
  const POINT_LABELS = { 10: 'Łatwe', 25: 'Średnie', 50: 'Trudne', 100: 'Ekstremalne' };
  function pointsOptions(selected) {
    const auto = Org.Progress ? Object.keys(Org.Progress.PRIORITY_XP).map((k) => Org.Progress.PRIORITY_XP[k]).join(' / ') : '10 / 25 / 50 / 100';
    return `<option value="0" ${!selected ? 'selected' : ''}>Automatycznie wg priorytetu (${auto} XP)</option>${S.TASK_POINTS.map((p) => `<option value="${p}" ${selected === p ? 'selected' : ''}>${POINT_LABELS[p]} — ${p} XP</option>`).join('')}`;
  }
  function subcatOptions(area, selected) {
    const list = S.subcategories(area);
    return `<option value="">— wybierz —</option>${list.map((n) => `<option value="${esc(n)}" ${n === selected ? 'selected' : ''}>${esc(n)}</option>`).join('')}${selected && !list.includes(selected) ? `<option value="${esc(selected)}" selected>${esc(selected)}</option>` : ''}<option value="__new">+ Nowa podkategoria…</option>`;
  }
  function subtaskEditRow(s) {
    return `<li data-id="${esc(s.id || '')}"><label class="check-inline"><input type="checkbox" name="subDone" ${s.done ? 'checked' : ''} aria-label="Wykonany krok"></label><input class="input input-sm" name="subTitle" value="${esc(s.title)}" maxlength="500" aria-label="Treść kroku"><button type="button" class="icon-btn sm" data-role="remove-row" aria-label="Usuń krok">${icon('x')}</button></li>`;
  }
  function linkEditRow(l) {
    return `<li data-id="${esc(l.id || '')}"><input class="input input-sm" name="linkTitle" value="${esc(l.title)}" placeholder="Nazwa (opcjonalnie)" maxlength="300" aria-label="Nazwa linku"><input class="input input-sm" name="linkUrl" value="${esc(l.url)}" placeholder="https://…" aria-label="Adres URL"><button type="button" class="icon-btn sm" data-role="remove-row" aria-label="Usuń link">${icon('x')}</button></li>`;
  }
  function tagChip(tag) { return `<span class="tag-chip" data-tag="${esc(tag)}">#${esc(tag)}<button type="button" data-role="remove-tag" aria-label="Usuń tag ${esc(tag)}">${icon('x')}</button></span>`; }
  function localStorageGet(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } }
  function localStorageSet(k, v) { try { global.localStorage.setItem(k, v); } catch (e) { /* ignoruj */ } }

  /* ---------- Szczegóły zadania ---------- */
  let detailsModal = null;
  function detailsBody(t) {
    const st = S.get();
    const project = S.getProject(t.projectId);
    const materials = st.materials.filter((m) => m.taskId === t.id);
    const row = (ic, label, value) => (value ? `<div class="kv">${icon(ic)}<span class="kv-k">${label}</span><span class="kv-v">${value}</span></div>` : '');
    return `
      <div class="details-top">
        <label class="check lg"><input type="checkbox" data-action="toggle-done" data-id="${esc(t.id)}" ${t.status === 'done' ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Oznacz jako wykonane</span></label>
        <div class="details-badges">${UI.dueChip(t)}${UI.priorityBadge(t.priority, true)}${UI.statusBadge(t.status, true)}${t.important ? `<span class="badge imp">${icon('starFill')}Ważne</span>` : ''}${t.demo ? '<span class="badge demo">Dane demonstracyjne</span>' : ''}</div>
      </div>
      <div class="details-actions">
        <button type="button" class="btn btn-primary sm" data-action="edit-task" data-id="${esc(t.id)}">${icon('edit')}Edytuj</button>
        ${t.status !== 'done' ? `<button type="button" class="btn btn-soft sm" data-action="focus-task" data-id="${esc(t.id)}">${icon('timer')}Skupienie 25 min</button>` : ''}
        <button type="button" class="btn btn-soft sm" data-action="reschedule" data-id="${esc(t.id)}">${icon('calendar')}Zmień termin</button>
        <button type="button" class="btn btn-soft sm" data-action="move-project" data-id="${esc(t.id)}">${icon('folder')}Projekt</button>
        <button type="button" class="btn btn-soft sm" data-action="duplicate-task" data-id="${esc(t.id)}">${icon('copy')}Duplikuj</button>
        <button type="button" class="btn btn-soft sm" data-action="archive-task" data-id="${esc(t.id)}">${icon(t.archived ? 'restore' : 'archive')}${t.archived ? 'Przywróć z archiwum' : 'Archiwizuj'}</button>
        <button type="button" class="btn btn-ghost sm danger-text" data-action="delete-task" data-id="${esc(t.id)}">${icon('trash')}Usuń</button>
      </div>
      <div class="field status-quick"><span class="field-label">Status</span><div class="seg wrap">${S.STATUSES.map((s) => `<button type="button" class="seg-btn ${t.status === s.id ? 'is-on' : ''}" data-action="set-status" data-id="${esc(t.id)}" data-status="${s.id}" aria-pressed="${t.status === s.id}">${icon(UI.STATUS_ICON[s.id])}${s.label}</button>`).join('')}</div></div>
      <div class="details-grid">
        ${row('layers', 'Kategoria', UI.areaBadge(t.area, t.subcategory))}
        ${row('folder', 'Projekt', project ? UI.projectChip(project.id) : '')}
        ${row('users', 'Klasa', t.classId ? esc(S.className(t.classId)) : '')}
        ${row('calendar', 'Termin', t.dueDate ? esc(U.cap(U.fmtDateLong(t.dueDate))) + (t.time ? ', ' + esc(t.time) + (t.endTime ? '–' + esc(t.endTime) : '') : '') : '')}
        ${row('play', 'Rozpoczęcie', t.startDate ? esc(U.fmtDate(t.startDate)) : '')}
        ${row('clock', 'Czas', esc(U.fmtDuration(t.estimate)))}
        ${row('bolt', 'Energia', esc(S.label(S.ENERGY, t.energy)))}
        ${row('award', 'Punkty XP', t.points && (!Org.Progress || Org.Progress.enabled()) ? `${t.points} XP (${esc(POINT_LABELS[t.points].toLowerCase())})` : '')}
        ${row('pin', 'Miejsce', esc(t.location))}
        ${row('user', 'Osoba', esc(t.person))}
        ${row('repeat', 'Powtarzanie', t.recurrence.type !== 'none' ? esc(recurrenceText(t.recurrence)) : '')}
        ${row('alarm', 'Przypomnienie', t.reminder.enabled ? (t.reminder.daysBefore ? `${t.reminder.daysBefore} ${U.plural(t.reminder.daysBefore, 'dzień', 'dni', 'dni')} przed terminem` : 'w dniu terminu') : '')}
        ${row('tag', 'Tagi', t.tags.length ? UI.tagsHtml(t.tags) : '')}
      </div>
      <section class="details-section">${UI.taskDetailsInner(t)}</section>
      ${materials.length ? `<section class="details-section"><h3 class="mini-title">Powiązane materiały</h3><div class="link-list">${materials.map((m) => m.url ? `<a class="link-pill" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${icon('external')}${esc(m.title)}</a>` : `<span class="link-pill">${icon('note')}${esc(m.title)}</span>`).join('')}</div></section>` : ''}
      <p class="muted small meta-dates">Utworzono: ${U.fmtDateTime(t.createdAt)} · Zmieniono: ${U.fmtDateTime(t.updatedAt)}${t.completedAt ? ' · Ukończono: ' + U.fmtDateTime(t.completedAt) : ''}${t.source ? ' · Źródło: import ' + esc(t.source.toUpperCase()) : ''}</p>`;
  }
  function recurrenceText(r) {
    if (r.type === 'daysOfWeek') return 'W dni: ' + r.days.map((d) => U.DAY_SHORT[d - 1]).join(', ');
    if (r.type === 'custom') return `Co ${r.interval} ${({ day: 'dni', week: 'tyg.', month: 'mies.', year: 'lat' })[r.unit]}`;
    return S.label(S.RECURRENCE, r.type);
  }
  function openTaskDetails(id) {
    const t = S.getTask(id);
    if (!t) { UI.toast('Nie znaleziono zadania', { type: 'error' }); return; }
    if (detailsModal) detailsModal.close();
    detailsModal = UI.openModal({
      title: t.title, size: 'md', variant: 'drawer', kicker: `${icon(t.area === 'school' ? 'school' : 'home')} ${esc(S.AREAS[t.area])}`,
      body: detailsBody(t),
      onSubmit: () => { detailsModal.close(); openTaskEditor({ taskId: id }); },
      onClose: () => { detailsModal = null; }
    });
    detailsModal.taskId = id;
  }
  S.on(() => {
    if (!detailsModal) return;
    const t = S.getTask(detailsModal.taskId);
    if (!t) { detailsModal.close(); return; }
    detailsModal.el.querySelector('.modal-title').textContent = t.title;
    const bodyEl = detailsModal.el.querySelector('.modal-body');
    const scroll = bodyEl.scrollTop;
    bodyEl.innerHTML = detailsBody(t);
    bodyEl.scrollTop = scroll;
  });

  /* ---------- Zmiana terminu / projektu ---------- */
  function openReschedule(id) {
    const t = S.getTask(id);
    if (!t) return;
    const m = UI.openModal({
      title: 'Zmień termin', size: 'sm',
      body: `<form class="form" novalidate><p class="muted">${esc(t.title)}</p>${UI.dateField('dueDate', t.dueDate, 'Nowy termin')}<label class="field"><span class="field-label">Godzina (opcjonalnie)</span><input class="input" type="time" name="time" value="${esc(t.time)}"></label></form>`,
      footer: '<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>Zapisz termin</button>',
      onSubmit: save
    });
    function save() {
      const form = m.el.querySelector('form');
      const d = UI.readDateField(form, 'dueDate');
      if (!d.ok) { form.querySelector('[data-datefield]').classList.add('is-invalid'); return; }
      S.updateTask(id, { dueDate: d.value, time: form.querySelector('[name=time]').value });
      UI.toast(d.value ? `Nowy termin: ${U.fmtDate(d.value)} (${U.dayName(d.value)})` : 'Usunięto termin');
      m.close();
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
    m.el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); save(); });
  }
  function openMoveProject(id) {
    const t = S.getTask(id);
    if (!t) return;
    const m = UI.openModal({
      title: 'Przenieś do projektu', size: 'sm',
      body: `<form class="form"><p class="muted">${esc(t.title)}</p><label class="field"><span class="field-label">Projekt</span><select class="input" name="projectId">${UI.projectOptions(t.projectId)}</select></label></form>`,
      footer: '<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>Przenieś</button>',
      onSubmit: save
    });
    function save() {
      const pid = m.el.querySelector('[name=projectId]').value;
      S.updateTask(id, { projectId: pid });
      UI.toast(pid ? `Przeniesiono do projektu „${S.getProject(pid).name}”` : 'Usunięto powiązanie z projektem');
      m.close();
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
  }

  /* ---------- Operacje z komunikatami ---------- */
  function toggleDoneWithToast(id) {
    const before = S.getTask(id);
    if (!before) return;
    const res = S.toggleDone(id);
    if (!res) return;
    if (res.task.status === 'done') {
      UI.toast(`Wykonane: „${res.task.title}”`, { action: { label: 'Cofnij', fn: () => S.toggleDone(id) } });
      if (res.spawned) UI.toast(`Zadanie cykliczne — następne wystąpienie: ${U.fmtDate(res.spawned.dueDate)}`, { type: 'info' });
    } else UI.toast('Cofnięto ukończenie', { type: 'info' });
  }
  function deleteTaskWithUndo(id) {
    const entry = S.moveToTrash('task', id);
    if (entry) UI.toast(`Przeniesiono do kosza: „${entry.item.title}”`, { action: { label: 'Cofnij', fn: () => { S.restoreFromTrash(entry.id); UI.toast('Przywrócono zadanie'); } } });
  }
  function taskMenuItems(t) {
    const today = U.today();
    return [
      { label: t.status === 'done' ? 'Cofnij ukończenie' : 'Oznacz jako wykonane', icon: t.status === 'done' ? 'restore' : 'check', fn: () => toggleDoneWithToast(t.id) },
      { label: 'Szczegóły', icon: 'eye', fn: () => openTaskDetails(t.id) },
      { label: 'Sesja skupienia 25 min', icon: 'timer', fn: () => Org.FocusView.startFocus({ taskId: t.id, minutes: 25 }) },
      { label: 'Najważniejsze dziś', icon: 'crown', fn: () => { Org.Rituals.setMIT(today, t.id); UI.toast('Ustawiono jako najważniejsze zadanie dnia'); } },
      { label: 'Edytuj', icon: 'edit', fn: () => openTaskEditor({ taskId: t.id }) },
      { label: 'Duplikuj', icon: 'copy', fn: () => { const c = S.duplicateTask(t.id); UI.toast('Utworzono kopię zadania', { action: { label: 'Otwórz', fn: () => openTaskEditor({ taskId: c.id }) } }); } },
      { separator: true },
      { heading: 'Termin' },
      { label: 'Na dzisiaj', icon: 'sun', fn: () => { S.updateTask(t.id, { dueDate: today }); UI.toast('Termin: dzisiaj'); } },
      { label: 'Na jutro', icon: 'sunrise', fn: () => { S.updateTask(t.id, { dueDate: U.addDays(today, 1) }); UI.toast(`Termin: jutro (${U.fmtDate(U.addDays(today, 1))})`); } },
      { label: 'Za tydzień', icon: 'week', fn: () => { const d = U.addDays(t.dueDate && t.dueDate > today ? t.dueDate : today, 7); S.updateTask(t.id, { dueDate: d }); UI.toast(`Termin: ${U.fmtDate(d)}`); } },
      { label: 'Wybierz datę…', icon: 'calendar', fn: () => openReschedule(t.id) },
      { separator: true },
      { label: 'Przenieś do projektu…', icon: 'folder', fn: () => openMoveProject(t.id) },
      { label: t.important ? 'Usuń oznaczenie „ważne”' : 'Oznacz jako ważne', icon: 'star', fn: () => S.updateTask(t.id, { important: !t.important }) },
      { label: t.archived ? 'Przywróć z archiwum' : 'Przenieś do archiwum', icon: 'archive', fn: () => { S.archiveTask(t.id, !t.archived); UI.toast(t.archived ? 'Przywrócono z archiwum' : 'Przeniesiono do archiwum', { action: { label: 'Cofnij', fn: () => S.archiveTask(t.id, t.archived) } }); } },
      { label: 'Usuń (do kosza)', icon: 'trash', danger: true, fn: () => deleteTaskWithUndo(t.id) }
    ];
  }

  /* ---------- Rejestracja akcji ---------- */
  actions['toggle-done'] = (el) => toggleDoneWithToast(el.dataset.id);
  actions['toggle-subtask'] = (el) => S.toggleSubtask(el.dataset.id, el.dataset.sub);
  actions['open-task'] = (el) => openTaskDetails(el.dataset.id);
  actions['edit-task'] = (el) => { if (detailsModal) detailsModal.close(); openTaskEditor({ taskId: el.dataset.id }); };
  actions['new-task'] = (el) => {
    const d = {};
    if (el && el.dataset) {
      if (el.dataset.date) d.dueDate = el.dataset.date;
      if (el.dataset.area) d.area = el.dataset.area;
      if (el.dataset.project) { d.projectId = el.dataset.project; const p = S.getProject(el.dataset.project); if (p && !el.dataset.area) d.area = p.area; }
      if (el.dataset.class) { d.classId = el.dataset.class; d.area = 'school'; }
      if (el.dataset.time) d.time = el.dataset.time;
      if (el.dataset.subcategory) d.subcategory = el.dataset.subcategory;
    }
    openTaskEditor({ defaults: d, mode: el && el.dataset && el.dataset.mode });
  };
  actions['expand-task'] = (el) => {
    const id = el.dataset.id;
    if (UI.expanded.has(id)) UI.expanded.delete(id); else UI.expanded.add(id);
    const row = el.closest('.task-row');
    const t = S.getTask(id);
    if (row && t) row.outerHTML = UI.taskRow(t, { draggable: row.hasAttribute('draggable') });
    const again = document.querySelector(`.task-row[data-task-id="${CSS.escape(id)}"] [data-action=expand-task]`);
    if (again) again.focus();
  };
  actions['task-menu'] = (el) => { const t = S.getTask(el.dataset.id); if (t) UI.openMenu(el, taskMenuItems(t)); };
  actions['reschedule'] = (el) => openReschedule(el.dataset.id);
  actions['move-project'] = (el) => openMoveProject(el.dataset.id);
  actions['duplicate-task'] = (el) => { const c = S.duplicateTask(el.dataset.id); if (c) UI.toast('Utworzono kopię zadania', { action: { label: 'Otwórz', fn: () => openTaskDetails(c.id) } }); };
  actions['archive-task'] = (el) => { const t = S.getTask(el.dataset.id); if (!t) return; S.archiveTask(t.id, !t.archived); UI.toast(t.archived ? 'Przeniesiono do archiwum' : 'Przywrócono z archiwum'); };
  actions['delete-task'] = (el) => deleteTaskWithUndo(el.dataset.id);
  actions['set-status'] = (el) => {
    const res = S.setStatus(el.dataset.id, el.dataset.status);
    UI.toast(`Status: ${S.label(S.STATUSES, el.dataset.status)}`);
    if (res.spawned) UI.toast(`Zadanie cykliczne — następne wystąpienie: ${U.fmtDate(res.spawned.dueDate)}`, { type: 'info' });
  };

  Org.TaskEditor = { open: openTaskEditor, details: openTaskDetails, reschedule: openReschedule, toggleDone: toggleDoneWithToast, remove: deleteTaskWithUndo, menuItems: taskMenuItems, recurrenceText };
})(typeof window !== 'undefined' ? window : globalThis);
