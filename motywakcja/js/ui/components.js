/* =========================================================================
   components.js — wspólne elementy interfejsu: toasty, okna modalne,
   potwierdzenia, menu kontekstowe, znaczniki, wiersze i karty zadań,
   pole daty z rozpoznawaniem języka naturalnego.
   Wszystkie treści użytkownika przechodzą przez U.esc() lub U.linkify().
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, F = Org.Filters, icon = Org.icon;
  const esc = U.esc;

  /* ---------- Rejestr akcji (delegowanie zdarzeń) ---------- */
  const actions = (Org.actions = Org.actions || {});

  /* ---------- Toasty ---------- */
  function toast(message, opts) {
    opts = opts || {};
    const box = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = `toast toast-${opts.type || 'ok'}`;
    el.setAttribute('role', opts.type === 'error' ? 'alert' : 'status');
    const ic = { ok: 'check', error: 'alert', info: 'info', warn: 'alert' }[opts.type || 'ok'];
    el.innerHTML = `${icon(ic)}<span class="toast-msg">${esc(message)}</span>${opts.action ? `<button type="button" class="toast-action">${esc(opts.action.label)}</button>` : ''}<button type="button" class="toast-close" aria-label="Zamknij powiadomienie">${icon('x')}</button>`;
    const close = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 220); };
    el.querySelector('.toast-close').addEventListener('click', close);
    if (opts.action) el.querySelector('.toast-action').addEventListener('click', () => { opts.action.fn(); close(); });
    box.appendChild(el);
    while (box.children.length > 4) box.firstElementChild.remove();
    setTimeout(close, opts.timeout || (opts.action ? 7000 : 4000));
  }

  /* ---------- Okna modalne (stos) ---------- */
  const modalStack = [];
  function openModal(o) {
    const root = document.getElementById('modal-root');
    const wrap = document.createElement('div');
    wrap.className = `modal-backdrop ${o.variant === 'drawer' ? 'is-drawer' : ''}`;
    const titleId = U.uid('mt');
    wrap.innerHTML = `
      <div class="modal modal-${o.size || 'md'}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
        <header class="modal-head">
          <div class="modal-title-wrap">${o.kicker ? `<div class="modal-kicker">${o.kicker}</div>` : ''}<h2 id="${titleId}" class="modal-title">${o.titleHtml || esc(o.title || '')}</h2></div>
          <button type="button" class="icon-btn modal-close" aria-label="Zamknij okno (Esc)">${icon('x')}</button>
        </header>
        <div class="modal-body">${o.body || ''}</div>
        ${o.footer ? `<footer class="modal-foot">${o.footer}</footer>` : ''}
      </div>`;
    const prevFocus = document.activeElement;
    const handle = {
      el: wrap.querySelector('.modal'), wrap, onSubmit: o.onSubmit, onClose: o.onClose,
      close(result) {
        const i = modalStack.indexOf(handle);
        if (i < 0) return;
        modalStack.splice(i, 1);
        wrap.classList.add('leaving');
        setTimeout(() => wrap.remove(), 180);
        if (!modalStack.length) document.body.classList.remove('has-modal');
        if (o.onClose) o.onClose(result);
        if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus();
      }
    };
    wrap.querySelector('.modal-close').addEventListener('click', () => handle.close());
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) wrap.dataset.downOnBackdrop = '1'; });
    wrap.addEventListener('click', (e) => { if (e.target === wrap && wrap.dataset.downOnBackdrop === '1' && !o.persistent) handle.close(); wrap.dataset.downOnBackdrop = ''; });
    wrap.addEventListener('keydown', (e) => trapFocus(e, handle.el));
    root.appendChild(wrap);
    document.body.classList.add('has-modal');
    modalStack.push(handle);
    if (o.onMount) o.onMount(handle.el, handle);
    requestAnimationFrame(() => {
      const target = handle.el.querySelector('[autofocus]') || handle.el.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select') || handle.el.querySelector('.modal-close');
      if (target) target.focus({ preventScroll: true });
    });
    return handle;
  }
  function trapFocus(e, modal) {
    if (e.key !== 'Tab') return;
    const f = Array.from(modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  }
  function topModal() { return modalStack[modalStack.length - 1] || null; }
  function closeTopModal() { const m = topModal(); if (m) { m.close(); return true; } return false; }

  function confirmDialog(o) {
    return new Promise((resolve) => {
      let result = false;
      const m = openModal({
        title: o.title || 'Potwierdź', size: 'sm',
        body: `<p class="confirm-msg">${o.messageHtml || esc(o.message || '')}</p>`,
        footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-ok autofocus>${esc(o.confirmLabel || 'Potwierdź')}</button>`,
        onSubmit: () => { result = true; m.close(); },
        onClose: () => resolve(result)
      });
      m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
      m.el.querySelector('[data-ok]').addEventListener('click', () => { result = true; m.close(); });
      setTimeout(() => m.el.querySelector('[data-ok]').focus(), 30);
    });
  }
  function promptDialog(o) {
    return new Promise((resolve) => {
      let result = null;
      const m = openModal({
        title: o.title, size: 'sm',
        body: `<form class="form" novalidate><label class="field"><span class="field-label">${esc(o.label)}</span><input class="input" name="value" value="${esc(o.value || '')}" maxlength="${o.maxLength || 120}" placeholder="${esc(o.placeholder || '')}" autofocus required></label><p class="field-error" hidden></p></form>`,
        footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${esc(o.confirmLabel || 'Zapisz')}</button>`,
        onSubmit: submit,
        onClose: () => resolve(result)
      });
      function submit() {
        const v = m.el.querySelector('input').value.trim();
        if (!v) { const err = m.el.querySelector('.field-error'); err.textContent = 'To pole jest wymagane.'; err.hidden = false; return; }
        result = v; m.close();
      }
      m.el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
      m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
      m.el.querySelector('[data-ok]').addEventListener('click', submit);
    });
  }

  /* ---------- Menu kontekstowe ---------- */
  let menuState = null;
  function openMenu(anchor, items, opts) {
    closeMenu();
    const pop = document.createElement('div');
    pop.className = 'popover';
    pop.setAttribute('role', 'menu');
    pop.innerHTML = items.map((it, i) => it.separator ? '<div class="menu-sep" role="separator"></div>'
      : it.heading ? `<div class="menu-heading">${esc(it.heading)}</div>`
        : `<button type="button" role="menuitem" class="menu-item ${it.danger ? 'is-danger' : ''} ${it.active ? 'is-active' : ''}" data-i="${i}">${it.icon ? icon(it.icon) : '<span class="ico"></span>'}<span>${esc(it.label)}</span>${it.hint ? `<kbd>${esc(it.hint)}</kbd>` : ''}</button>`).join('');
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = opts && opts.alignLeft ? r.left : r.right - pw;
    let top = r.bottom + 6;
    if (left < 8) left = 8;
    if (left + pw > window.innerWidth - 8) left = window.innerWidth - pw - 8;
    if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 6);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    anchor.setAttribute('aria-expanded', 'true');
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const it = items[+b.dataset.i];
      closeMenu();
      if (it && it.fn) it.fn();
    });
    pop.addEventListener('keydown', (e) => {
      const btns = Array.from(pop.querySelectorAll('.menu-item'));
      const i = btns.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { btns[(i + 1) % btns.length].focus(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { btns[(i - 1 + btns.length) % btns.length].focus(); e.preventDefault(); }
      if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); anchor.focus(); }
    });
    menuState = { pop, anchor };
    const first = pop.querySelector('.menu-item');
    if (first) first.focus();
  }
  function closeMenu() {
    if (!menuState) return false;
    menuState.anchor.setAttribute('aria-expanded', 'false');
    menuState.pop.remove();
    menuState = null;
    return true;
  }
  document.addEventListener('mousedown', (e) => { if (menuState && !menuState.pop.contains(e.target) && !menuState.anchor.contains(e.target)) closeMenu(); });
  window.addEventListener('resize', closeMenu);
  document.addEventListener('scroll', (e) => { if (menuState && !menuState.pop.contains(e.target)) closeMenu(); }, true);

  /* ---------- Znaczniki ---------- */
  const PRIO_ICON = { urgent: 'bolt', high: 'flag', normal: 'flag', low: 'flag' };
  const STATUS_ICON = { todo: 'circle', in_progress: 'play', waiting: 'hourglass', done: 'check', cancelled: 'ban' };
  function dueChip(t) {
    const d = F.dueInfo(t, U.today(), S.get().settings.soonDays);
    const date = t.dueDate && t.status !== 'done' ? `<span class="due-date">${U.fmtDateShort(t.dueDate)}${t.time ? ' · ' + esc(t.time) : ''}</span>` : '';
    const ic = { overdue: 'alert', today: 'sun', tomorrow: 'sunrise', soon: 'calendar', later: 'calendar', none: 'inbox', done: 'check', neutral: 'ban' }[d.key];
    return `<span class="due-chip due-${d.key}" title="${t.dueDate ? esc(U.fmtDateLong(t.dueDate)) : 'Bez terminu'}">${icon(ic)}<span>${esc(d.label)}</span>${date}</span>`;
  }
  function priorityBadge(p, showNormal) {
    if (p === 'normal' && !showNormal) return '';
    return `<span class="badge prio prio-${p}">${icon(PRIO_ICON[p])}${esc(S.label(S.PRIORITIES, p))}</span>`;
  }
  function statusBadge(s, showTodo) {
    if (s === 'todo' && !showTodo) return '';
    return `<span class="badge status status-${s}">${icon(STATUS_ICON[s])}${esc(S.label(S.STATUSES, s))}</span>`;
  }
  function areaBadge(area, sub) {
    return `<span class="area-tag area-${area}"><span class="dot" aria-hidden="true"></span>${esc(S.AREAS[area])}${sub ? ` · ${esc(sub)}` : ''}</span>`;
  }
  function projectChip(projectId) {
    const p = projectId && S.getProject(projectId);
    if (!p) return '';
    return `<a class="project-chip" href="#/project/${esc(p.id)}" style="--pc:${esc(p.color)}">${icon(p.icon)}${esc(p.name)}</a>`;
  }
  function tagsHtml(tags) { return tags.length ? `<span class="tags">${tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</span>` : ''; }
  function emptyState(ic, title, text, actionHtml) {
    return `<div class="empty">${icon(ic, 'empty-ico')}<h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${actionHtml || ''}</div>`;
  }
  function progressBar(percent, label) {
    const p = U.clamp(Math.round(percent || 0), 0, 100);
    return `<div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(label || 'Postęp')}"><span style="width:${p}%"></span></div>`;
  }
  function ring(percent, size, label) {
    const p = U.clamp(Math.round(percent || 0), 0, 100);
    const r = 15.9155;
    return `<svg class="ring" viewBox="0 0 36 36" width="${size || 56}" height="${size || 56}" role="img" aria-label="${esc(label || 'Postęp')}: ${p}%"><circle class="ring-bg" cx="18" cy="18" r="${r}"/>${p > 0 ? `<circle class="ring-fg" cx="18" cy="18" r="${r}" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="25"/>` : ''}<text x="18" y="20.5" text-anchor="middle">${p}%</text></svg>`;
  }

  /* ---------- Wiersz zadania ---------- */
  const expanded = new Set();
  function taskMeta(t) {
    const bits = [areaBadge(t.area, t.subcategory)];
    const pc = projectChip(t.projectId);
    if (pc) bits.push(pc);
    if (t.classId && S.className(t.classId)) bits.push(`<span class="meta-item">${icon('users')}Klasa ${esc(S.className(t.classId))}</span>`);
    if (t.estimate) bits.push(`<span class="meta-item">${icon('clock')}${esc(U.fmtDuration(t.estimate))}</span>`);
    if (t.subtasks.length) bits.push(`<span class="meta-item">${icon('list')}${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length}</span>`);
    const lc = t.links.length + U.extractUrls(t.description + ' ' + t.notes).filter((u) => !t.links.some((l) => l.url === U.safeUrl(u))).length;
    if (lc) bits.push(`<span class="meta-item">${icon('link')}${lc}</span>`);
    if (t.recurrence.type !== 'none') bits.push(`<span class="meta-item" title="${esc(S.label(S.RECURRENCE, t.recurrence.type))}">${icon('repeat')}<span class="sr-only">Zadanie cykliczne</span></span>`);
    if (t.reminder.enabled) bits.push(`<span class="meta-item" title="Przypomnienie">${icon('alarm')}<span class="sr-only">Przypomnienie</span></span>`);
    if (t.person) bits.push(`<span class="meta-item">${icon('user')}${esc(t.person)}</span>`);
    if (t.location) bits.push(`<span class="meta-item">${icon('pin')}${esc(t.location)}</span>`);
    if (t.demo) bits.push('<span class="badge demo">Dane demonstracyjne</span>');
    return bits.join('');
  }
  function taskDetailsInner(t) {
    const urlsInText = U.extractUrls(t.description + '\n' + t.notes);
    return `
      ${t.description ? `<div class="rich-text">${U.linkify(t.description)}</div>` : ''}
      ${t.subtasks.length ? `<ul class="subtasks">${t.subtasks.map((s) => `<li><label class="sub-check"><input type="checkbox" data-action="toggle-subtask" data-id="${esc(t.id)}" data-sub="${esc(s.id)}" ${s.done ? 'checked' : ''}><span class="${s.done ? 'is-done' : ''}">${esc(s.title)}</span></label></li>`).join('')}</ul>` : ''}
      ${t.links.length ? `<div class="link-list">${t.links.map((l) => `<a class="link-pill" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${icon('external')}${esc(l.title || U.hostOf(l.url))}</a>`).join('')}</div>` : ''}
      ${t.notes ? `<div class="notes-box"><div class="mini-label">Notatki</div><div class="rich-text">${U.linkify(t.notes)}</div></div>` : ''}
      ${!t.description && !t.subtasks.length && !t.links.length && !t.notes ? '<p class="muted">Brak dodatkowych szczegółów.</p>' : ''}
      ${urlsInText.length && !t.links.length ? `<p class="muted small">${icon('link')} Wykryto ${urlsInText.length} ${U.plural(urlsInText.length, 'link', 'linki', 'linków')} w treści.</p>` : ''}`;
  }
  function taskRow(t, opts) {
    opts = opts || {};
    const done = t.status === 'done';
    const open = expanded.has(t.id);
    const hasDetails = t.description || t.subtasks.length || t.links.length || t.notes;
    return `
    <article class="task-row due-${F.dueInfo(t, U.today()).key} ${done ? 'is-done' : ''} ${t.status === 'cancelled' ? 'is-cancelled' : ''} ${t.important ? 'is-important' : ''}" data-task-id="${esc(t.id)}" ${opts.draggable ? 'draggable="true"' : ''}>
      <label class="check" title="${done ? 'Cofnij ukończenie' : 'Oznacz jako wykonane'}">
        <input type="checkbox" data-action="toggle-done" data-id="${esc(t.id)}" ${done ? 'checked' : ''}>
        <span class="check-box" aria-hidden="true">${icon('check')}</span>
        <span class="sr-only">${done ? 'Cofnij ukończenie: ' : 'Oznacz jako wykonane: '}${esc(t.title)}</span>
      </label>
      <div class="task-main">
        <div class="task-title-line">
          ${t.important ? `<span class="imp-star" title="Ważne">${icon('starFill')}<span class="sr-only">Ważne</span></span>` : ''}
          <button type="button" class="task-title" data-action="open-task" data-id="${esc(t.id)}">${esc(t.title)}</button>
        </div>
        <div class="task-meta">${taskMeta(t)}${t.tags.length ? tagsHtml(t.tags) : ''}</div>
      </div>
      <div class="task-side">
        ${dueChip(t)}
        ${priorityBadge(t.priority)}
        ${statusBadge(t.status)}
        <div class="task-actions">
          <button type="button" class="icon-btn sm ${hasDetails ? '' : 'is-faint'}" data-action="expand-task" data-id="${esc(t.id)}" aria-expanded="${open}" aria-label="${open ? 'Zwiń szczegóły' : 'Rozwiń szczegóły'}">${icon('chevronDown', open ? 'rot180' : '')}</button>
          <button type="button" class="icon-btn sm" data-action="task-menu" data-id="${esc(t.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="Szybkie działania">${icon('more')}</button>
        </div>
      </div>
      ${open ? `<div class="task-details">${taskDetailsInner(t)}</div>` : ''}
    </article>`;
  }
  function taskCard(t) {
    const done = t.status === 'done';
    const prog = t.subtasks.length ? Math.round((t.subtasks.filter((s) => s.done).length / t.subtasks.length) * 100) : null;
    return `
    <article class="task-card due-${F.dueInfo(t, U.today()).key} ${done ? 'is-done' : ''} area-edge-${t.area}" data-task-id="${esc(t.id)}" draggable="true">
      <div class="card-top">
        <label class="check sm"><input type="checkbox" data-action="toggle-done" data-id="${esc(t.id)}" ${done ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Oznacz jako wykonane: ${esc(t.title)}</span></label>
        ${dueChip(t)}
        <button type="button" class="icon-btn sm" data-action="task-menu" data-id="${esc(t.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="Szybkie działania">${icon('more')}</button>
      </div>
      <button type="button" class="tcard-title" data-action="open-task" data-id="${esc(t.id)}">${t.important ? icon('starFill', 'imp-inline') : ''}${esc(t.title)}</button>
      ${t.description ? `<p class="card-desc">${esc(t.description.slice(0, 180))}${t.description.length > 180 ? '…' : ''}</p>` : ''}
      <div class="task-meta">${taskMeta(t)}</div>
      ${prog !== null ? progressBar(prog, 'Podzadania') : ''}
      <div class="card-foot">${priorityBadge(t.priority, true)}${statusBadge(t.status, true)}${tagsHtml(t.tags.slice(0, 3))}</div>
    </article>`;
  }

  /* ---------- Pole daty ---------- */
  function dateField(name, iso, label, opts) {
    opts = opts || {};
    const id = U.uid('df');
    return `
    <div class="field date-field-wrap" data-datefield="${esc(name)}">
      <label class="field-label" for="${id}">${esc(label)}</label>
      <div class="date-field">
        <input class="input" id="${id}" name="${esc(name)}" value="${esc(U.fmtDate(iso))}" placeholder="${esc(opts.placeholder || 'np. jutro, w piątek, 24.09.2026')}" autocomplete="off" aria-describedby="${id}-hint">
        <button type="button" class="icon-btn sm date-pick" data-action="pick-date" aria-label="Wybierz datę z kalendarza">${icon('calendar')}</button>
        <input type="date" class="native-date" tabindex="-1" aria-hidden="true" value="${esc(iso || '')}">
      </div>
      <div class="date-hint" id="${id}-hint">${iso ? esc(U.cap(U.fmtDateLong(iso))) : esc(opts.emptyHint || 'Bez terminu')}</div>
      ${opts.chips === false ? '' : `<div class="chips">
        <button type="button" class="chip" data-action="date-chip" data-value="dziś">Dziś</button>
        <button type="button" class="chip" data-action="date-chip" data-value="jutro">Jutro</button>
        <button type="button" class="chip" data-action="date-chip" data-value="w piątek">W piątek</button>
        <button type="button" class="chip" data-action="date-chip" data-value="za tydzień">Za tydzień</button>
        <button type="button" class="chip" data-action="date-chip" data-value="">Bez daty</button>
      </div>`}
    </div>`;
  }
  function updateDateHint(wrap) {
    const input = wrap.querySelector('.date-field .input');
    const hint = wrap.querySelector('.date-hint');
    const parsed = U.parseNaturalDate(input.value);
    wrap.classList.toggle('is-invalid', parsed === null);
    if (parsed === null) hint.textContent = 'Nie rozpoznano daty — wpisz np. 24.09.2026, jutro, w piątek';
    else if (parsed === '') hint.textContent = 'Bez terminu';
    else hint.textContent = U.cap(U.fmtDateLong(parsed));
    const nat = wrap.querySelector('.native-date');
    if (nat) nat.value = parsed || '';
    return parsed;
  }
  document.addEventListener('input', (e) => {
    const wrap = e.target.closest('[data-datefield]');
    if (wrap && e.target.matches('.date-field .input')) updateDateHint(wrap);
  });
  document.addEventListener('focusout', (e) => {
    const wrap = e.target.closest && e.target.closest('[data-datefield]');
    if (wrap && e.target.matches('.date-field .input')) {
      const p = updateDateHint(wrap);
      if (p) e.target.value = U.fmtDate(p);
    }
  });
  document.addEventListener('change', (e) => {
    if (!e.target.matches('.native-date')) return;
    const wrap = e.target.closest('[data-datefield]');
    wrap.querySelector('.date-field .input').value = U.fmtDate(e.target.value);
    updateDateHint(wrap);
  });
  actions['date-chip'] = (el) => {
    const wrap = el.closest('[data-datefield]');
    const input = wrap.querySelector('.date-field .input');
    const p = U.parseNaturalDate(el.dataset.value);
    input.value = p ? U.fmtDate(p) : '';
    updateDateHint(wrap);
  };
  actions['pick-date'] = (el) => {
    const nat = el.parentElement.querySelector('.native-date');
    try { if (typeof nat.showPicker === 'function') { nat.showPicker(); return; } } catch (err) { /* przeglądarka bez showPicker */ }
    nat.classList.add('is-visible');
    nat.focus();
  };
  /** Odczyt pola daty: {ok, value} */
  function readDateField(form, name) {
    const input = form.querySelector(`[data-datefield="${name}"] .date-field .input`);
    if (!input) return { ok: true, value: '' };
    const v = U.parseNaturalDate(input.value);
    return v === null ? { ok: false, value: '' } : { ok: true, value: v };
  }

  /* ---------- Formularze ---------- */
  function options(list, selected, emptyLabel) {
    return (emptyLabel !== undefined ? `<option value="">${esc(emptyLabel)}</option>` : '') +
      list.map((o) => { const v = typeof o === 'string' ? o : o.id; const l = typeof o === 'string' ? o : o.label || o.name; return `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
  }
  function projectOptions(selected, emptyLabel) {
    const st = S.get();
    const list = st.projects.filter((p) => !p.archived || p.id === selected);
    const grp = (area) => list.filter((p) => p.area === area).map((p) => `<option value="${esc(p.id)}" ${p.id === selected ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    return `<option value="">${esc(emptyLabel || 'Bez projektu')}</option><optgroup label="Szkoła">${grp('school')}</optgroup><optgroup label="Prywatne">${grp('private')}</optgroup>`;
  }
  function showFieldError(form, name, msg) {
    const field = form.querySelector(`[name="${name}"]`);
    const wrap = field ? field.closest('.field') : null;
    if (!wrap) return;
    wrap.classList.add('is-invalid');
    let err = wrap.querySelector('.field-error');
    if (!err) { err = document.createElement('p'); err.className = 'field-error'; wrap.appendChild(err); }
    err.textContent = msg;
    err.hidden = false;
    if (field.id) field.setAttribute('aria-describedby', (field.getAttribute('aria-describedby') || '') + ' ' + field.id + '-err');
    err.id = (field.id || U.uid('f')) + '-err';
  }
  function clearErrors(form) {
    form.querySelectorAll('.is-invalid').forEach((x) => x.classList.remove('is-invalid'));
    form.querySelectorAll('.field-error').forEach((x) => { x.hidden = true; });
  }

  Org.UI = {
    toast, openModal, confirm: confirmDialog, prompt: promptDialog, topModal, closeTopModal, openMenu, closeMenu,
    dueChip, priorityBadge, statusBadge, areaBadge, projectChip, tagsHtml, emptyState, progressBar, ring,
    taskRow, taskCard, taskMeta, taskDetailsInner, expanded, dateField, readDateField, updateDateHint,
    options, projectOptions, showFieldError, clearErrors, STATUS_ICON, PRIO_ICON
  };
})(typeof window !== 'undefined' ? window : globalThis);
