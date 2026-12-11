/* ============================================================
   💼 Studio — widoki: Pulpit, Przychody, Koszty (+ formularze)
   ============================================================ */
(function () {
  'use strict';
  const ST = window.ST;
  const U = ST.U, M = ST.M, UI = ST.UI, H = ST.H;
  const V = ST.V = ST.V || {};
  const esc = U.esc, money = U.money;

  /* ======================= PULPIT ======================= */
  V.dashboard = function (el) {
    const d = ST.data, t = U.today(), Y = ST.ui.year, curY = U.yearOf(t);
    const rows = H.rows();
    const m = U.monthOf(t), q = U.quarterOf(t);
    const mFrom = t.slice(0, 8) + '01', mTo = U.iso(new Date(curY, m, 0));
    const [qFrom, qTo] = U.quarterRange(curY, q);
    const yFrom = curY + '-01-01', yTo = curY + '-12-31';
    const st = M.statusInfo(d, t);
    const revY = M.revenue(rows, yFrom, yTo), costY = M.costTotal(d, yFrom, yTo);
    const kpi = (label, icon, value, foot, cls) => '<div class="kpi"><div class="kpi__top"><span class="kpi__label">' + label + '</span><span class="kpi__icon ' + (cls || '') + '">' + icon + '</span></div>' +
      '<div class="kpi__value">' + value + '</div><div class="kpi__foot">' + foot + '</div></div>';

    // limity
    const un = M.unregInfo(d, rows, curY), uq = un.quarters[q - 1];
    const vat = M.vatInfo(d, rows, curY);
    let limits = '';
    if (uq.active) {
      limits += '<div class="st-limit"><div class="row-between"><b>Działalność nierejestrowana — ' + U.QUARTERS[q - 1] + ' kw. ' + curY + '</b><span class="mono">' + Math.round(uq.pct * 100) + '%</span></div>' +
        UI.progress(uq.pct, 'Limit działalności nierejestrowanej') +
        '<div class="small muted mt-1">' + money(uq.revenue) + ' z ' + money(uq.limit) + ' · ' + (uq.over ? '<b class="st-bad-text">przekroczono o ' + money(-uq.left) + '</b>' : 'zostało <b>' + money(uq.left) + '</b>') + '</div>' +
        (uq.window && uq.window.assumed ? '<div class="tiny dim">Liczę cały kwartał — wpisz daty w Ustawieniach → Status działalności.</div>' : '') +
        (uq.over ? '<div class="st-note st-note--bad mt-2">⚠️ Limit przekroczony. Od dnia przekroczenia to już działalność gospodarcza — w ciągu 7 dni złóż wniosek o wpis do CEIDG (sprawdź na biznes.gov.pl i z księgową).</div>' : '') +
        '</div>';
    }
    if (vat.applies) {
      limits += '<div class="st-limit"><div class="row-between"><b>Zwolnienie z VAT — ' + curY + '</b><span class="mono">' + Math.round(vat.pct * 100) + '%</span></div>' +
        UI.progress(vat.pct, 'Limit zwolnienia z VAT') +
        '<div class="small muted mt-1">' + money(vat.revenue) + ' z ' + money(vat.limit) + (vat.proportional ? ' (proporcjonalnie od ' + U.fmtDate(vat.start) + ')' : '') + ' · ' +
        (vat.over ? '<b class="st-bad-text">przekroczono</b>' : 'zostało <b>' + money(vat.left) + '</b>') + '</div></div>';
    }
    if (!limits) limits = '<p class="muted small">Brak limitów do pokazania w tym roku.</p>';

    // terminy
    const dls = M.deadlines(d, U.addDays(t, -60), U.addDays(t, 400)).filter((x) => !x.done && x.date >= U.addDays(t, -60));
    const upcoming = dls.filter((x) => x.date < t).concat(dls.filter((x) => x.date >= t)).slice(0, 6);
    const dlHtml = upcoming.length ? '<ul class="st-dl">' + upcoming.map((x) => {
      const late = x.date < t;
      return '<li class="st-dl__item' + (late ? ' is-late' : '') + '"><span class="st-dl__date">' + U.fmtDate(x.date) + '<small>' + (late ? 'zaległe' : H.rel(x.date)) + '</small></span>' +
        '<span class="st-dl__title">' + esc(x.title) + '</span>' +
        '<button class="btn btn--xs btn--ghost" data-act="dlDone" data-key="' + esc(x.key) + '" title="Oznacz jako zrobione">✓</button></li>';
    }).join('') + '</ul>' : '<p class="muted small">Brak terminów. Ustaw status działalności i formę opodatkowania w Ustawieniach.</p>';

    // ostatnie rachunki
    const recs = d.receipts.slice().sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || '') || b.seq - a.seq).slice(0, 5);
    const recHtml = recs.length ? '<table class="table table--compact"><tbody>' + recs.map((r) =>
      '<tr data-href="#/receipts/view/' + esc(r.id) + '" data-clickable><td class="nowrap"><b>' + esc(r.number) + '</b></td><td class="truncate" style="max-width:180px">' + esc((r.buyer && r.buyer.name) || '—') + '</td>' +
      '<td class="nowrap dim">' + U.fmtDate(r.issueDate) + '</td><td class="num">' + (r.status === 'cancelled' ? '<span class="badge badge--bad">anulowany</span>' : money(M.receiptTotal(r))) + '</td></tr>').join('') +
      '</tbody></table>' : '<p class="muted small">Jeszcze nie wystawiono rachunku.</p>';

    // źródła w roku Y
    const table = M.yearTable(d, rows, Y);
    const bySrc = Object.keys(table.total.bySource).map((k) => [k, table.total.bySource[k]]).sort((a, b) => b[1] - a[1]);
    const srcHtml = bySrc.length ? bySrc.map(([k, v]) => '<div class="stat-row"><span class="stat-row__label">' + esc(H.src(k)) + '</span><span class="stat-row__value">' + money(v) + '</span></div>' +
      '<div class="progress" style="margin:-4px 0 6px"><span style="width:' + (table.total.revenue ? (v / table.total.revenue * 100).toFixed(1) : 0) + '%"></span></div>').join('') : '<p class="muted small">Brak przychodów w ' + Y + ' r.</p>';

    // podsumowanie roku
    let sumRows = '';
    table.months.forEach((x) => {
      sumRows += '<tr><td>' + U.MONTHS[x.m - 1] + '</td><td class="num">' + money(x.revenue) + '</td><td class="num">' + money(x.costs) + '</td><td class="num">' + money(x.income) + '</td></tr>';
      if (x.m % 3 === 0) { const qq = table.quarters[x.m / 3 - 1]; sumRows += '<tr class="st-subtotal"><td>' + U.QUARTERS[qq.q - 1] + ' kwartał</td><td class="num">' + money(qq.revenue) + '</td><td class="num">' + money(qq.costs) + '</td><td class="num">' + money(qq.income) + '</td></tr>'; }
    });
    sumRows += '<tr class="st-total"><td>Rok ' + Y + '</td><td class="num">' + money(table.total.revenue) + '</td><td class="num">' + money(table.total.costs) + '</td><td class="num">' + money(table.total.income) + '</td></tr>';

    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>Twoja działalność</h2><p><span class="badge ' + (st.kind === 'jdg' ? 'badge--ok' : st.kind === 'unreg' ? 'badge--brand' : 'badge--warn') + '">' + esc(st.label) + '</span> ' +
      (st.sub ? '<span class="small dim">' + esc(st.sub) + '</span>' : '') + '</p></div>' +
      '<div class="page-head__actions"><button class="btn btn--sm" data-act="addIncome">+ Przychód</button><button class="btn btn--sm" data-act="addCost">+ Koszt</button>' +
      '<a class="btn btn--sm btn--brand" href="#/receipts/new">🧾 Nowy rachunek</a></div></div>' +
      H.noteStatus() + H.kpBanner() +
      '<div class="kpi-grid">' +
        kpi('Przychód — ' + U.MONTHS[m - 1], '💰', money(M.revenue(rows, mFrom, mTo)), 'Koszty: ' + money(M.costTotal(d, mFrom, mTo))) +
        kpi('Przychód — ' + U.QUARTERS[q - 1] + ' kwartał', '📆', money(M.revenue(rows, qFrom, qTo)), 'Koszty: ' + money(M.costTotal(d, qFrom, qTo)), 'kpi__icon--info') +
        kpi('Przychód — rok ' + curY, '📈', money(revY), 'Koszty: ' + money(costY), 'kpi__icon--ok') +
        kpi('Przychód − koszty — ' + curY, '🧮', money(revY - costY), 'Przed podatkiem i ZUS', 'kpi__icon--warn') +
      '</div>' +
      '<div class="grid grid-2 mt-4">' +
        '<div class="card"><div class="card__head"><div><h2>📏 Limity</h2><p>Działalność nierejestrowana (na kwartał) i zwolnienie z VAT (na rok)</p></div></div><div class="card__body">' + limits + '</div></div>' +
        '<div class="card"><div class="card__head"><div><h2>📅 Najbliższe terminy</h2><p>Daty przesunięte na dzień roboczy</p></div><a class="btn btn--xs btn--ghost" href="#/deadlines">Wszystkie →</a></div><div class="card__body card__body--tight">' + dlHtml + '</div></div>' +
      '</div>' +
      '<div class="grid grid-2 mt-4">' +
        '<div class="card"><div class="card__head"><div><h2>🧾 Ostatnie rachunki</h2></div><a class="btn btn--xs btn--ghost" href="#/receipts">Wszystkie →</a></div><div class="card__body card__body--tight">' + recHtml + '</div></div>' +
        '<div class="card"><div class="card__head"><div><h2>🗂️ Przychody wg źródeł — ' + Y + '</h2><p>' + H.kpLine() + '</p></div></div><div class="card__body">' + srcHtml + '</div></div>' +
      '</div>' +
      '<div class="section"><div class="section__head"><div><h2>Podsumowanie roku</h2><p>Miesiące, kwartały i cały rok — przychody liczone metodą kasową (data wpłaty)</p></div>' +
        '<div class="row gap-2">' + H.yearSelect('year', Y) + '<button class="btn btn--sm" data-act="csvSummary">⬇ CSV dla księgowej</button></div></div>' +
        '<div class="card"><div class="table-wrap"><table class="table table--compact"><thead><tr><th>Okres</th><th class="num">Przychód</th><th class="num">Koszty</th><th class="num">Przychód − koszty</th></tr></thead><tbody>' + sumRows + '</tbody></table></div></div>' +
      '</div>' + H.disclaimer();

    el.onclick = (e) => {
      const tr = e.target.closest('[data-href]');
      const b = e.target.closest('[data-act]');
      if (b) {
        const a = b.getAttribute('data-act');
        if (a === 'addIncome') V.incomeForm();
        if (a === 'addCost') V.costForm();
        if (a === 'dlDone') ST.App.commit((dd) => { const k = b.getAttribute('data-key'); if (k.startsWith('c:')) { const c = dd.customDeadlines.find((x) => 'c:' + x.id === k); if (c) c.done = true; } else dd.deadlinesDone[k] = U.today(); });
        if (a === 'csvSummary') U.download('studio-podsumowanie-' + Y + '.csv', M.csvSummary(ST.data, M.yearTable(ST.data, H.rows(), Y)), 'text/csv;charset=utf-8');
        return;
      }
      if (tr) ST.App.go(tr.getAttribute('data-href'));
    };
    el.onchange = (e) => { if (e.target.name === 'year') { ST.ui.year = +e.target.value; ST.App.render(); } };
  };

  /* ======================= PRZYCHODY ======================= */
  const WHY = { off: 'liczenie wyłączone', demo: 'dane demo', before: 'przed datą „od”', skip: 'pominięta', refund: 'zwrot' };
  V.income = function (el) {
    const d = ST.data, f = ST.ui.income, Y = ST.ui.year;
    const all = H.rows();
    const rows = all.filter((r) => U.yearOf(r.date) === Y && (!f.month || U.monthOf(r.date) === +f.month) && (!f.source || r.sourceId === f.source) &&
      (!f.origin || (f.origin === 'notcounted' ? !r.counted : r.kind === f.origin)));
    const total = U.sum(rows.filter((r) => r.counted), (r) => r.amount);
    const srcOpts = [['', 'Wszystkie źródła']].concat(d.settings.sources.map((s) => [s.id, M.sourceLabel(d, s.id)]));
    const monthOpts = [['', 'Cały rok']].concat(U.MONTHS.map((n, i) => [String(i + 1), n]));
    const originOpts = [['', 'Wszystkie'], ['manual', 'Wpisane ręcznie'], ['kp', 'Z Korepetycji'], ['sf', 'Płatności Premium'], ['receipt', 'Z rachunków'], ['notcounted', 'Niezliczane']];
    const line = (r) => {
      let badges = '', acts = '';
      if (r.kind === 'kp') {
        badges = '<span class="badge badge--brand" title="Wpłata z Korepetycji — tylko do odczytu">📒 z Korepetycji</span>' + (!r.counted ? ' <span class="badge">nie liczy się: ' + WHY[r.why] + '</span>' : '');
        acts = (r.receiptId ? '' : (r.counted ? '<a class="btn btn--xs" href="#/receipts/new?kpPayment=' + encodeURIComponent(r.id) + '" title="Wystaw rachunek z tej wpłaty">🧾 Rachunek</a>' : '')) +
          (r.why === 'skip' ? '<button class="btn btn--xs btn--ghost" data-act="kpUnskip" data-id="' + esc(r.id) + '" title="Licz tę wpłatę jako przychód">Licz</button>'
            : (r.counted ? '<button class="btn btn--xs btn--ghost" data-act="kpSkip" data-id="' + esc(r.id) + '" title="Nie licz tej wpłaty w Studio (np. to nie przychód z działalności)">Pomiń</button>' : '')) +
          '<a class="btn btn--xs btn--ghost" href="korepetycje.html#/payments" title="Otwórz w Korepetycjach">↗</a>';
      } else if (r.kind === 'sf') {
        badges = '<span class="badge badge--brand" title="Płatność za Premium przez Stripe — tylko do odczytu">🦉 płatność online</span>' +
          (!r.counted ? ' <span class="badge">nie liczy się: ' + WHY[r.why] + '</span>' : '') +
          (r.sf.fee ? ' <span class="badge" title="Prowizja Stripe — koszt, wpisz go w Kosztach zbiorczo z wyciągu Stripe">prowizja ' + money(r.sf.fee) + '</span>' : '');
        acts = '<a class="btn btn--xs btn--ghost" href="app.html?go=premium" title="Zamówienia w Sowich Fiszkach (⭐ Premium → 🛠️ Ustawienia)">↗</a>';
      } else if (r.kind === 'manual') {
        acts = (r.receiptId ? '' : '<button class="btn btn--xs" data-act="incReceipt" data-id="' + esc(r.id) + '" title="Wystaw rachunek do tego przychodu">🧾 Rachunek</button>') +
          '<button class="btn btn--xs btn--ghost" data-act="incEdit" data-id="' + esc(r.id) + '" title="Edytuj">✏️</button>' +
          '<button class="btn btn--xs btn--ghost" data-act="incDel" data-id="' + esc(r.id) + '" title="Usuń">🗑</button>';
      } else {
        badges = '<span class="badge badge--info">🧾 rachunek</span>' + (r.kpMissing ? ' <span class="badge badge--warn" title="Wpłaty nie ma (już) w Korepetycjach albo nie wczytano Korepetycji — liczę sam rachunek">bez wpłaty w Korepetycjach</span>' : '');
      }
      const doc = r.receiptId ? '<a class="st-link" href="#/receipts/view/' + esc(r.receiptId) + '">🧾 ' + esc(r.docNo) + '</a>' : esc(r.docNo || '');
      return '<tr class="' + (r.counted ? '' : 'st-muted-row') + '"><td class="nowrap">' + U.fmtDate(r.date) + '</td><td class="nowrap" title="' + esc(H.src(r.sourceId)) + '">' + esc(H.srcIcon(r.sourceId)) + ' ' + esc(r.sourceId.length <= 2 ? r.sourceId : '') + '</td>' +
        '<td><div>' + esc(r.desc || '—') + '</div><div class="tiny dim">' + badges + (r.method ? ' ' + esc(r.method) : '') + '</div></td>' +
        '<td>' + esc(r.counterparty || '') + '</td><td class="nowrap">' + doc + '</td><td class="num"><b>' + money(r.amount) + '</b></td><td class="actions-cell">' + (acts ? '<div class="st-acts">' + acts + '</div>' : '') + '</td></tr>';
    };
    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>Przychody ' + Y + '</h2><p id="stKp">' + H.kpLine() + '</p></div>' +
      '<div class="page-head__actions"><button class="btn btn--sm" data-act="kpRefresh">↻ Odśwież z Korepetycji</button>' +
      '<button class="btn btn--sm" data-act="csv">⬇ CSV</button><button class="btn btn--sm btn--brand" data-act="add">+ Dodaj przychód</button></div></div>' +
      H.kpBanner() +
      '<div class="st-filters">' + H.yearSelect('year', Y) + UI.select('month', monthOpts, f.month, { class: 'select select--sm st-w-auto' }) +
      UI.select('source', srcOpts, f.source, { class: 'select select--sm st-w-auto' }) + UI.select('origin', originOpts, f.origin, { class: 'select select--sm st-w-auto' }) +
      '<span class="st-filters__sum">Razem: <b>' + money(total) + '</b> · ' + rows.length + ' ' + U.plural(rows.length, ['pozycja', 'pozycje', 'pozycji']) + '</span></div>' +
      (rows.length ? '<div class="card"><div class="table-wrap"><table class="table table--compact st-table"><thead><tr><th>Data</th><th>Źródło</th><th>Opis</th><th>Kontrahent</th><th>Dokument</th><th class="num">Kwota</th><th></th></tr></thead><tbody>' +
        rows.map(line).join('') + '</tbody></table></div></div>'
        : '<div class="card">' + UI.empty('💰', 'Brak przychodów', 'Wpłaty z Korepetycji pojawią się tu same. Inne przychody (Premium, sklep, zlecenia…) dodaj przyciskiem „+ Dodaj przychód”.') + '</div>') +
      '<p class="tiny dim mt-3">Wpłaty z Korepetycji są tylko do odczytu — zmieniasz je w Korepetycjach. Wystawiony rachunek do wpłaty lub przychodu nie liczy się drugi raz.</p>';

    el.onchange = (e) => {
      const n = e.target.name;
      if (n === 'year') ST.ui.year = +e.target.value;
      else if (n in f) f[n] = e.target.value;
      ST.App.render();
    };
    el.onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      if (a === 'add') V.incomeForm();
      if (a === 'kpRefresh') { ST.Cloud.loadKP(); if (ST.Cloud.loadSF) ST.Cloud.loadSF(); }
      if (a === 'csv') U.download('studio-przychody-' + Y + (f.month ? '-' + U.pad(f.month) : '') + '.csv', M.csvIncomes(ST.data, rows), 'text/csv;charset=utf-8');
      if (a === 'kpSkip') ST.App.commit((dd) => { dd.kpSkip[id] = true; });
      if (a === 'kpUnskip') ST.App.commit((dd) => { delete dd.kpSkip[id]; });
      if (a === 'incEdit') V.incomeForm(ST.data.incomes.find((x) => x.id === id));
      if (a === 'incReceipt') ST.App.go('#/receipts/new?income=' + encodeURIComponent(id));
      if (a === 'incDel') {
        const inc = ST.data.incomes.find((x) => x.id === id);
        const rec = ST.data.receipts.find((r) => r.incomeId === id && r.status !== 'cancelled');
        const ok = await UI.confirm({ title: 'Usunąć przychód?', text: (inc ? U.fmtDate(inc.date) + ' · ' + money(inc.amount) + ' · ' + (inc.desc || '') : ''),
          warning: rec ? 'Do tego przychodu wystawiono rachunek ' + rec.number + ' — rachunek zostanie i od teraz sam będzie liczony jako przychód.' : '', confirmLabel: 'Usuń', danger: true });
        if (ok) ST.App.commit((dd) => { dd.incomes = dd.incomes.filter((x) => x.id !== id); });
      }
    };
  };

  V.incomeForm = function (inc) {
    const d = ST.data, edit = !!inc;
    inc = inc || { date: U.today(), sourceId: (H.visibleSources().find((s) => s.id !== M.KP_SOURCE) || {}).id || 'A', amount: '', desc: '', counterparty: '', method: 'transfer', docNo: '', note: '' };
    const srcOpts = d.settings.sources.filter((s) => !s.hidden || s.id === inc.sourceId).map((s) => [s.id, M.sourceLabel(d, s.id)]);
    UI.modal({
      title: edit ? 'Edytuj przychód' : 'Nowy przychód', subtitle: 'Wpłaty z Korepetycji dodają się same — tu wpisuj pozostałe',
      body: '<form class="form-grid" id="incForm" novalidate>' +
        UI.field('Data wpłaty', UI.input('date', inc.date, { type: 'date', required: true })) +
        UI.field('Kwota (zł)', UI.input('amount', inc.amount === '' ? '' : U.amount(inc.amount).replace(/ /g, ' '), { inputmode: 'decimal', placeholder: 'np. 120,00', required: true })) +
        UI.field('Źródło', UI.select('sourceId', srcOpts, inc.sourceId), '', 'span2') +
        UI.field('Opis', UI.input('desc', inc.desc, { placeholder: 'np. Premium — listopad, sesja zdjęciowa, wypłata Meta' }), '', 'span2') +
        UI.field('Kontrahent (kto zapłacił)', UI.input('counterparty', inc.counterparty, { placeholder: 'opcjonalnie' })) +
        UI.field('Sposób zapłaty', UI.select('method', Object.keys(M.PAY_METHODS).map((k) => [k, M.PAY_METHODS[k]]), inc.method)) +
        UI.field('Nr dokumentu', UI.input('docNo', inc.docNo, { placeholder: 'opcjonalnie (np. wyciąg, raport)' })) +
        UI.field('Notatka', UI.input('note', inc.note, { placeholder: 'opcjonalnie' })) +
        '<p class="tiny dim span2">Barter (np. produkt za film) to też przychód — wpisz jego wartość rynkową i wybierz „Barter”.</p></form>',
      footer: '<button type="button" class="btn" data-close>Anuluj</button><button type="button" class="btn btn--brand" data-save>' + (edit ? 'Zapisz' : 'Dodaj') + '</button>',
      onMount(api) {
        const form = api.el.querySelector('#incForm');
        const save = () => {
          UI.clearErrors(form);
          const v = UI.values(form);
          const amount = U.parseAmount(v.amount);
          if (!U.isDate(v.date)) return UI.fieldError(form, 'date', 'Wpisz datę.');
          if (!(amount > 0)) return UI.fieldError(form, 'amount', 'Wpisz kwotę większą od zera (np. 120,50).');
          ST.App.commit((dd) => {
            const rec = { date: v.date, sourceId: v.sourceId, amount: amount, desc: v.desc.trim(), counterparty: v.counterparty.trim(), method: v.method, docNo: v.docNo.trim(), note: v.note.trim() };
            if (edit) Object.assign(dd.incomes.find((x) => x.id === inc.id), rec, { updatedAt: new Date().toISOString() });
            else dd.incomes.push(Object.assign({ id: U.uid('inc'), createdAt: new Date().toISOString() }, rec));
          });
          api.close();
          UI.toast(edit ? 'Zapisano przychód' : 'Dodano przychód', { desc: money(amount) });
        };
        api.el.querySelector('[data-save]').addEventListener('click', save);
        form.addEventListener('submit', (e) => { e.preventDefault(); save(); });
        form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); } });
      }
    });
  };

  /* ======================= KOSZTY ======================= */
  V.costs = function (el) {
    const d = ST.data, f = ST.ui.costs, Y = ST.ui.year;
    const list = d.costs.filter((c) => U.yearOf(c.date) === Y && (!f.month || U.monthOf(c.date) === +f.month) && (!f.category || c.category === f.category))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const total = U.sum(list, (c) => c.amount);
    const byCat = {};
    list.forEach((c) => { byCat[c.category] = U.round2((byCat[c.category] || 0) + c.amount); });
    const catOpts = [['', 'Wszystkie kategorie']].concat(Object.keys(M.COST_CATEGORIES).map((k) => [k, M.COST_CATEGORIES[k].icon + ' ' + M.COST_CATEGORIES[k].label]));
    const monthOpts = [['', 'Cały rok']].concat(U.MONTHS.map((n, i) => [String(i + 1), n]));
    const cat = (k) => M.COST_CATEGORIES[k] || M.COST_CATEGORIES.other;
    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>Koszty ' + Y + '</h2><p>Wydatki na działalność — z datą, kontrahentem i numerem dokumentu</p></div>' +
      '<div class="page-head__actions"><button class="btn btn--sm" data-act="csv">⬇ CSV</button><button class="btn btn--sm btn--brand" data-act="add">+ Dodaj koszt</button></div></div>' +
      '<div class="st-note">💡 Na <b>ryczałcie</b> kosztów się nie odlicza — liczą się tylko na <b>skali</b> i <b>liniowym</b>. Dokumenty (faktury, paragony) przechowuj u siebie — w tej wersji Studio nie zapisuje plików.</div>' +
      '<div class="st-filters">' + H.yearSelect('year', Y) + UI.select('month', monthOpts, f.month, { class: 'select select--sm st-w-auto' }) +
      UI.select('category', catOpts, f.category, { class: 'select select--sm st-w-auto' }) +
      '<span class="st-filters__sum">Razem: <b>' + money(total) + '</b> · ' + list.length + ' ' + U.plural(list.length, ['pozycja', 'pozycje', 'pozycji']) + '</span></div>' +
      (list.length ? '<div class="grid grid-2-1"><div class="card"><div class="table-wrap"><table class="table table--compact st-table"><thead><tr><th>Data</th><th>Kategoria</th><th>Opis</th><th>Kontrahent</th><th>Dokument</th><th class="num">Kwota</th><th></th></tr></thead><tbody>' +
        list.map((c) => '<tr><td class="nowrap">' + U.fmtDate(c.date) + '</td><td class="nowrap" title="' + esc(cat(c.category).label) + '">' + cat(c.category).icon + ' <span class="hide-sm">' + esc(cat(c.category).label) + '</span></td>' +
          '<td>' + esc(c.desc || '—') + (c.sourceId ? '<div class="tiny dim">' + esc(H.src(c.sourceId)) + '</div>' : '') + '</td><td>' + esc(c.counterparty || '') + '</td><td>' + esc(c.docNo || '') + '</td>' +
          '<td class="num"><b>' + money(c.amount) + '</b></td><td class="actions-cell"><div class="st-acts"><button class="btn btn--xs btn--ghost" data-act="edit" data-id="' + esc(c.id) + '" title="Edytuj">✏️</button>' +
          '<button class="btn btn--xs btn--ghost" data-act="del" data-id="' + esc(c.id) + '" title="Usuń">🗑</button></div></td></tr>').join('') +
        '</tbody></table></div></div>' +
        '<div class="card"><div class="card__head"><h2>Wg kategorii</h2></div><div class="card__body">' +
        Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]).map((k) => '<div class="stat-row"><span class="stat-row__label">' + cat(k).icon + ' ' + esc(cat(k).label) + '</span><span class="stat-row__value">' + money(byCat[k]) + '</span></div>').join('') +
        '</div></div></div>'
        : '<div class="card">' + UI.empty('📉', 'Brak kosztów', 'Dodaj wydatek: datę, kwotę, kategorię, kontrahenta i numer dokumentu (np. faktury).') + '</div>');
    el.onchange = (e) => {
      const n = e.target.name;
      if (n === 'year') ST.ui.year = +e.target.value; else if (n in f) f[n] = e.target.value;
      ST.App.render();
    };
    el.onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      if (a === 'add') V.costForm();
      if (a === 'csv') U.download('studio-koszty-' + Y + (f.month ? '-' + U.pad(f.month) : '') + '.csv', M.csvCosts(ST.data, list), 'text/csv;charset=utf-8');
      if (a === 'edit') V.costForm(ST.data.costs.find((x) => x.id === id));
      if (a === 'del') {
        const c = ST.data.costs.find((x) => x.id === id);
        const ok = await UI.confirm({ title: 'Usunąć koszt?', text: c ? U.fmtDate(c.date) + ' · ' + money(c.amount) + ' · ' + (c.desc || '') : '', confirmLabel: 'Usuń', danger: true });
        if (ok) ST.App.commit((dd) => { dd.costs = dd.costs.filter((x) => x.id !== id); });
      }
    };
  };

  V.costForm = function (c) {
    const d = ST.data, edit = !!c;
    c = c || { date: U.today(), category: 'software', amount: '', desc: '', counterparty: '', docNo: '', sourceId: '' };
    const srcOpts = [['', '— wspólny / różne —']].concat(d.settings.sources.filter((s) => !s.hidden || s.id === c.sourceId).map((s) => [s.id, M.sourceLabel(d, s.id)]));
    UI.modal({
      title: edit ? 'Edytuj koszt' : 'Nowy koszt',
      body: '<form class="form-grid" id="costForm" novalidate>' +
        UI.field('Data', UI.input('date', c.date, { type: 'date', required: true })) +
        UI.field('Kwota (zł)', UI.input('amount', c.amount === '' ? '' : U.amount(c.amount).replace(/ /g, ' '), { inputmode: 'decimal', placeholder: 'np. 49,99', required: true })) +
        UI.field('Kategoria', UI.select('category', Object.keys(M.COST_CATEGORIES).map((k) => [k, M.COST_CATEGORIES[k].icon + ' ' + M.COST_CATEGORIES[k].label]), c.category)) +
        UI.field('Dotyczy źródła', UI.select('sourceId', srcOpts, c.sourceId || '')) +
        UI.field('Opis', UI.input('desc', c.desc, { placeholder: 'np. Canva Pro — listopad, mikrofon' }), '', 'span2') +
        UI.field('Kontrahent (sprzedawca)', UI.input('counterparty', c.counterparty, { placeholder: 'np. Canva, x-kom' })) +
        UI.field('Nr dokumentu', UI.input('docNo', c.docNo, { placeholder: 'np. FV 123/11/2026' })) +
        '</form>',
      footer: '<button type="button" class="btn" data-close>Anuluj</button><button type="button" class="btn btn--brand" data-save>' + (edit ? 'Zapisz' : 'Dodaj') + '</button>',
      onMount(api) {
        const form = api.el.querySelector('#costForm');
        const save = () => {
          UI.clearErrors(form);
          const v = UI.values(form);
          const amount = U.parseAmount(v.amount);
          if (!U.isDate(v.date)) return UI.fieldError(form, 'date', 'Wpisz datę.');
          if (!(amount > 0)) return UI.fieldError(form, 'amount', 'Wpisz kwotę większą od zera (np. 49,99).');
          ST.App.commit((dd) => {
            const rec = { date: v.date, category: v.category, amount: amount, desc: v.desc.trim(), counterparty: v.counterparty.trim(), docNo: v.docNo.trim(), sourceId: v.sourceId || '' };
            if (edit) Object.assign(dd.costs.find((x) => x.id === c.id), rec, { updatedAt: new Date().toISOString() });
            else dd.costs.push(Object.assign({ id: U.uid('cost'), createdAt: new Date().toISOString() }, rec));
          });
          api.close();
          UI.toast(edit ? 'Zapisano koszt' : 'Dodano koszt', { desc: money(amount) });
        };
        api.el.querySelector('[data-save]').addEventListener('click', save);
        form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); } });
      }
    });
  };
})();
