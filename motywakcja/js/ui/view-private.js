/* =========================================================================
   view-private.js — sekcja „Prywatne”: zadania prywatne oraz rejestr
   rzeczy pożyczonych (z przypomnieniem o braku zwrotu).
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const TABS = [
    { id: 'tasks', label: 'Zadania prywatne', icon: 'home' },
    { id: 'loans', label: 'Rzeczy pożyczone', icon: 'handshake' }
  ];
  let loanScope = 'lent';

  function tabsHtml(active) {
    return `<nav class="tabs tabs-top" aria-label="Sekcje">${TABS.map((t) => `<a class="tab ${t.id === active ? 'is-active' : ''}" href="#/private?tab=${t.id}" ${t.id === active ? 'aria-current="page"' : ''}>${icon(t.icon)}${t.label}${t.id === 'loans' ? loansBadge() : ''}</a>`).join('')}</nav>`;
  }
  function loansBadge() {
    const n = S.get().loans.filter((l) => l.status === 'lent' && l.returnDate && l.returnDate < U.today()).length;
    return n ? `<span class="count-pill warn">${n}</span>` : '';
  }

  function render(main, params, query) {
    const tab = query && query.tab === 'loans' ? 'loans' : 'tasks';
    main.innerHTML = `${tabsHtml(tab)}<div data-role="body"></div>`;
    const body = main.querySelector('[data-role=body]');
    if (tab === 'tasks') {
      return Org.TaskList.mount(body, {
        key: 'private', title: 'Sprawy prywatne', kicker: `${icon('home')} Prywatne`, fixedFilters: { area: 'private' }, addDefaults: { area: 'private' },
        emptyTitle: 'Brak spraw prywatnych', emptyText: 'Dom, rodzina, urzędy, zakupy, finanse, podróże — dodaj pierwsze zadanie.', emptyIcon: 'home'
      });
    }
    renderLoans(body);
    return null;
  }

  function renderLoans(body) {
    const today = U.today();
    const all = S.get().loans;
    const items = all.filter((l) => loanScope === 'all' || l.status === loanScope)
      .sort((a, b) => (a.status === 'lent' ? 0 : 1) - (b.status === 'lent' ? 0 : 1) || (a.returnDate || '9999').localeCompare(b.returnDate || '9999'));
    const late = all.filter((l) => l.status === 'lent' && l.returnDate && l.returnDate < today);
    body.innerHTML = `
      <section class="view view-loans">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('handshake')} Prywatne</div><h1 class="view-title">Rzeczy pożyczone</h1><p class="view-sub">Książki, sprzęt i inne rzeczy, które komuś pożyczyłeś.</p></div>
          <div class="head-actions"><button type="button" class="btn btn-primary" data-role="add-loan">${icon('plus')}Dodaj pożyczoną rzecz</button></div>
        </header>
        ${late.length ? `<div class="notice notice-warn">${icon('alert')}<div><strong>Minął termin zwrotu:</strong> ${late.map((l) => `${esc(l.item)}${l.person ? ' — ' + esc(l.person) : ''} (${U.diffDays(l.returnDate, today)} ${U.plural(U.diffDays(l.returnDate, today), 'dzień', 'dni', 'dni')} po terminie)`).join('; ')}</div></div>` : ''}
        <div class="toolbar"><div class="seg" role="tablist" aria-label="Status">${[['lent', 'Pożyczone'], ['returned', 'Zwrócone'], ['all', 'Wszystkie']].map(([k, l]) => `<button type="button" role="tab" class="seg-btn" data-scope="${k}" aria-selected="${loanScope === k}">${l} <span class="count-pill">${k === 'all' ? all.length : all.filter((x) => x.status === k).length}</span></button>`).join('')}</div></div>
        ${items.length ? `<div class="table-wrap"><table class="task-table loans-table">
          <thead><tr><th scope="col">Rzecz</th><th scope="col">Komu</th><th scope="col">Pożyczono</th><th scope="col">Planowany zwrot</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Akcje</span></th></tr></thead>
          <tbody>${items.map((l) => {
      const overdue = l.status === 'lent' && l.returnDate && l.returnDate < today;
      return `<tr class="${l.status === 'returned' ? 'is-done' : ''} ${overdue ? 'due-overdue' : ''}">
              <td class="td-title"><strong>${esc(l.item)}</strong>${l.note ? `<div class="muted small rich-text">${U.linkify(l.note)}</div>` : ''}</td>
              <td>${esc(l.person) || '<span class="muted">—</span>'}</td>
              <td class="nowrap">${U.fmtDate(l.loanDate)}</td>
              <td class="nowrap">${l.returnDate ? `<span class="due-chip due-${l.status === 'returned' ? 'done' : overdue ? 'overdue' : Org.Filters.dueInfo({ status: 'todo', dueDate: l.returnDate }).key}">${icon(overdue ? 'alert' : 'calendar')}${U.fmtDate(l.returnDate)}${overdue ? ' · po terminie' : ''}</span>` : '<span class="muted">—</span>'}</td>
              <td>${l.status === 'returned' ? `<span class="badge ok">${icon('check')}Zwrócone${l.returnedAt ? ' ' + U.fmtDateShort(U.isoFromTimestamp(l.returnedAt)) : ''}</span>` : `<span class="badge warn">${icon('handshake')}Pożyczone</span>`}</td>
              <td class="nowrap">
                <button type="button" class="btn btn-soft sm" data-loan-toggle="${esc(l.id)}">${l.status === 'returned' ? 'Cofnij zwrot' : `${icon('check')}Zwrócone`}</button>
                <button type="button" class="icon-btn sm" data-loan-edit="${esc(l.id)}" aria-label="Edytuj">${icon('edit')}</button>
                <button type="button" class="icon-btn sm" data-loan-delete="${esc(l.id)}" aria-label="Usuń">${icon('trash')}</button>
              </td></tr>`;
    }).join('')}</tbody></table></div>`
      : UI.emptyState('handshake', loanScope === 'lent' ? 'Nikt nie ma teraz Twoich rzeczy' : 'Brak pozycji', 'Zapisuj pożyczone książki i rzeczy — Motywakcja przypomni o zwrocie.', `<button type="button" class="btn btn-primary" data-role="add-loan">${icon('plus')}Dodaj pozycję</button>`)}
      </section>`;
    body.querySelector('.view-loans').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.role === 'add-loan') openLoanEditor();
      if (b.dataset.scope) { loanScope = b.dataset.scope; renderLoans(body); }
      if (b.dataset.loanEdit) openLoanEditor(b.dataset.loanEdit);
      if (b.dataset.loanToggle) {
        const l = S.get().loans.find((x) => x.id === b.dataset.loanToggle);
        S.saveLoan({ id: l.id, status: l.status === 'returned' ? 'lent' : 'returned' });
        UI.toast(l.status === 'returned' ? `Oznaczono jako zwrócone: ${l.item}` : 'Cofnięto zwrot');
      }
      if (b.dataset.loanDelete) {
        const entry = S.moveToTrash('loan', b.dataset.loanDelete);
        if (entry) UI.toast(`Przeniesiono do kosza: „${entry.item.item}”`, { action: { label: 'Cofnij', fn: () => S.restoreFromTrash(entry.id) } });
      }
    });
  }

  function openLoanEditor(id) {
    const existing = id ? S.get().loans.find((l) => l.id === id) : null;
    const l = existing || S.normalizeLoan({ item: '' });
    const m = UI.openModal({
      title: existing ? 'Edytuj pozycję' : 'Pożyczona rzecz', size: 'md',
      body: `<form class="form" novalidate>
        <label class="field"><span class="field-label">Nazwa rzeczy <span class="req" aria-hidden="true">*</span></span><input class="input" name="item" value="${esc(existing ? l.item : '')}" maxlength="300" required autofocus placeholder="np. książka „Sztuka motywacji”"></label>
        <label class="field"><span class="field-label">Komu pożyczono</span><input class="input" name="person" value="${esc(l.person)}" maxlength="200" list="loan-people"><datalist id="loan-people">${S.allPeople().map((p) => `<option value="${esc(p)}">`).join('')}</datalist></label>
        <div class="grid-2">
          ${UI.dateField('loanDate', l.loanDate, 'Data pożyczenia', { chips: false })}
          ${UI.dateField('returnDate', l.returnDate, 'Planowana data zwrotu', { emptyHint: 'Bez terminu zwrotu' })}
        </div>
        <label class="field"><span class="field-label">Status</span><select class="input" name="status">${UI.options([{ id: 'lent', label: 'Pożyczone' }, { id: 'returned', label: 'Zwrócone' }], l.status)}</select></label>
        <label class="field"><span class="field-label">Notatka</span><textarea class="input" name="note" rows="3">${esc(l.note)}</textarea></label>
      </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('check')}Zapisz</button>`,
      onSubmit: save
    });
    function save() {
      const f = m.el.querySelector('form');
      UI.clearErrors(f);
      const item = f.item.value.trim();
      const ld = UI.readDateField(f, 'loanDate');
      const rd = UI.readDateField(f, 'returnDate');
      let ok = true;
      if (!item) { UI.showFieldError(f, 'item', 'Podaj nazwę rzeczy.'); ok = false; }
      if (!ld.ok) { f.querySelector('[data-datefield=loanDate]').classList.add('is-invalid'); ok = false; }
      if (!rd.ok) { f.querySelector('[data-datefield=returnDate]').classList.add('is-invalid'); ok = false; }
      if (!ok) return;
      S.saveLoan({ id: existing ? existing.id : undefined, item, person: f.person.value.trim(), loanDate: ld.value || U.today(), returnDate: rd.value, status: f.status.value, note: f.note.value });
      UI.toast(existing ? 'Zapisano' : 'Dodano do rejestru');
      m.close();
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
  }

  Org.PrivateView = { render, openLoanEditor };
})(typeof window !== 'undefined' ? window : globalThis);
